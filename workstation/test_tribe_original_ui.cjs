// node workstation/test_tribe_original_ui.cjs [Studio URL]
// The Studio preview uses its data-only sequencer and an audio worker. Here
// the reference follows the Live Thumb program, renders in Node and joins
// the two four-second patterns directly, without Studio's source plan.
'use strict'
const {chromium}=require('playwright')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {deepStrictEqual:eq,match,ok}=require('node:assert/strict')
const model=require('../monotribe/performance.js')
const bridge=require('../monotribe/studio.js')
const audio=require('../monotribe/audio.js')
require('../monotribe/cpu.js')
require('./midi.js')

async function reference(source){
  const html=await readFile(resolve(__dirname,'../docs/monotribe.html'),'utf8')
  const program=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1])
  eq(source.order,[0,1,0])
  eq(source.chain,true)
  const patterns=source.patterns.map(row=>{
    const {frames}=model.checked(row,program)
    const samples=audio.render(frames,row.panel.bpm,44100,model.patch(row))
    eq(samples.length,4*44100)
    ok(samples.some(x=>Math.abs(x)>.01))
    return Buffer.from(audio.wav(samples))
  })
  ok(!patterns[0].equals(patterns[1]))
  const full=Buffer.concat([patterns[0].subarray(0,44),...source.order.map(i=>patterns[i].subarray(44))])
  full.writeUInt32LE(full.length-8,4)
  full.writeUInt32LE(full.length-44,40)
  return {patterns,full}
}

async function check(browser,url){
  const project=bridge.ribbonDemo(),source=project.monotribeOriginal
  const {patterns,full}=await reference(source)
  url.hash='ribbon'
  const page=await browser.newPage({viewport:{width:1280,height:960},acceptDownloads:true,
    offline:url.protocol==='file:',serviceWorkers:'block'})
  page.setDefaultTimeout(12000)
  let decline=false,confirmations=0
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>{
    if(d.message().startsWith('Remove the complete Live original')){
      confirmations++
      if(decline)return d.dismiss()
    }
    return d.accept()
  })
  await page.addInitScript(()=>{
    globalThis.devices=[]
    for(const [obj,key] of [[navigator,'requestMIDIAccess'],[navigator.mediaDevices,'getUserMedia']]){
      if(obj)Object.defineProperty(obj,key,{value:async()=>{
        devices.push(key)
        throw Error('Unexpected device request')
      }})
    }
  })
  const $=s=>page.locator(s)
  const click=s=>$(s).click()
  const download=async(selector,name)=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(selector)])
    if(name)eq(file.suggestedFilename(),name)
    return readFile(await file.path())
  }
  const save=async()=>JSON.parse(await download('#save'))
  const original=async()=>JSON.parse(await download('#originalSave','Monotribe-original.json'))
  const preview=$('#originalAudio'),menu=$('#originalOrder')
  const open=async()=>{
    await click('#openOriginal')
    await $('#tribeOriginal[open]').waitFor()
    eq(await menu.inputValue(),'')
    eq(await $('#originalVoices div').count(),2)
    match(await $('#originalInfo').textContent(),/2 patterns · 120 BPM · Chain 1 → 2 → 1/)
  }
  const closed=async()=>{
    await $('#tribeOriginal[open]').waitFor({state:'detached'})
    await page.waitForFunction(()=>!document.getElementById('originalAudio').hasAttribute('src'))
    ok(await preview.evaluate(a=>a.paused))
    ok(await $('#originalWav').isDisabled())
  }
  const verifyAudio=async (bytes,pattern='')=>{
    await $('#originalStatus').filter({hasText:/44\.1 kHz|unavailable/}).waitFor({timeout:35000})
    match(await $('#originalStatus').textContent(),/44\.1 kHz mono/)
    await page.waitForFunction(()=>document.getElementById('originalAudio').readyState>=1)
    eq(await preview.evaluate(a=>a.duration),(bytes.length-44)/88200)
    const name='Monotribe-original'+(pattern?'-'+pattern:'')+'.wav'
    const result=await download('#originalWav',name)
    eq(result.length,bytes.length)
    ok(result.equals(bytes),'WAV differs at byte '+result.findIndex((v,i)=>v!==bytes[i]))
  }

  await page.goto(url.href,{timeout:30000})
  await click('.setLoad')
  await page.waitForFunction(()=>document.getElementById('title').value==='Ribbon Relay')
  await click('[data-rack=tribes]')
  eq(await save(),project)
  await open()
  eq(await original(),source)
  await verifyAudio(full)
  await preview.evaluate(a=>a.play())
  await page.waitForFunction(()=>document.getElementById('originalAudio').currentTime>.025)
  for(const i of [1,0]){
    await menu.selectOption(String(i))
    ok(await preview.evaluate(a=>a.paused))
    await verifyAudio(patterns[i],String(i+1))
  }
  for(const width of [360,768,1280]){
    await page.setViewportSize({width,height:740})
    ok(await $('#tribeOriginal').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    ok(await preview.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1))
  }
  await click('#tribeOriginal [data-close]')
  await closed()
  eq(await save(),project)

  // A Studio grid edit may disable its take. The audition must still be
  // reconstructed from the saved Live voices and gestures.
  const synth=$('section[data-group="2"] .gridline').first().locator('.cells button').first()
  await synth.click()
  eq(await synth.locator('.takeTicks').count(),0)
  const edited=await save()
  eq(edited.monotribeOriginal,source)
  ok(!Score.sameSynth(edited.scenes[0][4],project.scenes[0][4]))
  await open()
  await verifyAudio(full)
  eq(await original(),source)
  decline=true
  await click('#originalRemove')
  ok(await $('#tribeOriginal[open]').isVisible())
  decline=false
  await click('#originalRemove')
  await closed()
  eq(confirmations,2)
  ok(await $('#openOriginal').isHidden())
  const stripped=structuredClone(edited)
  delete stripped.monotribeOriginal
  eq(await save(),stripped)
  await click('#undo')
  eq(await save(),edited)
  await open()
  eq(await original(),source)
  await page.keyboard.press('Escape')
  await closed()
  await click('#midi')
  await click('#toFiles')
  eq(MidiFile.decode(await download('#saveMidi')).project,edited)
  eq(await page.evaluate(()=>devices),[])
  eq(errors,[])
  console.log('Live original passed. CPU-checked chain and two WAVs, audition, Studio edits, removal, undo, Project MIDI and three widths.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    await check(browser,new URL(process.argv[2]||pathToFileURL(resolve(__dirname,'../studio.html')).href))
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
