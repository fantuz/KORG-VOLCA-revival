// Disposable profile, muted output, in-memory synthetic WAVs and no device access.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')
require('./samples.js')

function wave(hz=76){
  const rate=44100,n=rate*1.75
  const b=Buffer.alloc(44+2*n)
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(2*rate,28)
  b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
  b.write('data',36);b.writeUInt32LE(2*n,40)
  for(let i=0;i<n;i++){
    const t=(i/rate+.51)%.65
    b.writeInt16LE(Math.round(24000*Math.exp(-5*t)*Math.sin(2*Math.PI*(hz*t-2*Math.exp(-30*t)))),44+2*i)
  }
  return b
}

async function testKit(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1180,height:870},serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.midiAttempts=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{midiAttempts++;throw Error('Unexpected MIDI')}})
    })
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https://')?file:pathToFileURL(resolve(file)).href)
    const click=selector=>page.locator(selector).click()
    const move=(id,value)=>page.locator('#kit'+id).evaluate((el,value)=>{
      el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))
    },value)
    const upload=async data=>{
      await page.setInputFiles('#kitWaveFile',{name:'private-studio-location.wav',mimeType:'audio/wav',buffer:data})
      await page.waitForFunction(()=>$('kitStatus').textContent.startsWith('Source'))
    }
    await click('#kit')
    assert.equal(await page.locator('#kitSlots button').count(),10)
    assert.equal(await page.locator('#kitSlots button[aria-pressed=true]').count(),1)
    assert.ok(await page.isDisabled('#kitListen'))
    await upload(wave())
    assert.equal(await page.inputValue('#kitEnd'),'1000')
    await move('Start',100);await move('End',720);await move('Gain',82)
    const shot='[data-slot="2"]'
    await click(shot)
    await upload(wave(132))
    await click('[data-slot="0"]')
    assert.equal(await page.inputValue('#kitGain'),'82')
    if(process.env.STUDIO_KIT_SCREEN)await page.screenshot({path:process.env.STUDIO_KIT_SCREEN})
    await click('#kitListen')
    await page.waitForFunction(()=>$('kitStatus').textContent.includes('Local preview'))
    assert.ok(await page.evaluate(()=>!StudioSamples.validate(p.mix[12].sample)&&!midiAttempts&&!ports.access))
    await click('#kitApply')
    assert.deepEqual(await page.evaluate(()=>[Score.sampleCount(p),p.mix[12].sample.gain,StudioSamples.duration(p.mix[12].sample)]),[2,82,.62])
    const [save]=await Promise.all([page.waitForEvent('download'),click('#kitExport')])
    assert.equal(save.suggestedFilename(),'Studio.kit.json')
    const raw=await readFile(await save.path())
    assert.ok(!raw.toString().includes('private-studio-location'))
    const kit=JSON.parse(raw.toString())
    const sample=StudioSamples.unpack(kit)[0]
    assert.deepEqual(sample,StudioSamples.slice(StudioSamples.fromWave(wave().buffer),2205,15876,82))
    await click('#kitClose');await click('#undo')
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),0)
    await click('#redo')
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),2)
    await page.setViewportSize({width:360,height:780})
    await click('#kit')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      $('kitDialog').scrollWidth<=$('kitDialog').clientWidth))
    await click('#kitRemove');await click('#kitApply')
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),1)
    const setKit=buffer=>page.setInputFiles('#kitFile',{name:'test.kit.json',mimeType:'application/json',buffer})
    await setKit(Buffer.from(JSON.stringify({...kit,slots:kit.slots.slice(1)})))
    await page.waitForFunction(()=>$('kitStatus').textContent.includes('Expected a Studio kit'))
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),1)
    await setKit(raw)
    await page.waitForFunction(()=>!$('kitApply').disabled)
    await click('#kitApply')
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),2)
    await page.setInputFiles('#kitWaveFile',{name:'broken.wav',mimeType:'audio/wav',buffer:Buffer.alloc(7)})
    await page.waitForFunction(()=>$('kitStatus').textContent.includes('RIFF'))
    assert.equal(await page.evaluate(()=>Score.sampleCount(p)),2)
    await click('#kitClose')
    await page.reload()
    assert.deepEqual(await page.evaluate(()=>p.mix[12].sample),sample)
    const peak=await page.evaluate(async()=>{
      const song=Score.clone(p)
      song.mix[12].solo=true
      const b=new Int16Array(await (await StudioMix.render(song,4,1,1)).arrayBuffer(),44)
      let peak=0
      for(const n of b)peak=Math.max(peak,Math.abs(n))
      return peak
    })
    assert.ok(peak>100&&peak<32767)
    assert.deepEqual(errors,[])
    console.log('Kit trim, gain, audition, undo, portable audio, privacy, mobile, damaged files, reload and WAV export passed',peak)
  }finally{await browser.close()}
}
testKit().catch(e=>{console.error(e);process.exitCode=1})
