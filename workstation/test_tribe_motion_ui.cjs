// node workstation/test_tribe_motion_ui.cjs [Studio URL]
'use strict'
const {chromium}=require('playwright')
const {join}=require('node:path')
const {readFile}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {deepStrictEqual:eq,match,ok}=require('node:assert/strict')
require('./project.js')
require('./midi.js')

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const url=new URL(process.argv[2]||pathToFileURL(join(__dirname,'../studio.html')).href)
    url.hash='ribbon'
    const page=await browser.newPage({viewport:{width:1280,height:960},acceptDownloads:true,
      offline:url.protocol==='file:',serviceWorkers:'block'})
    const errors=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    await page.addInitScript(()=>{
      globalThis.portCalls=[]
      for(const [object,method] of [[navigator,'requestMIDIAccess'],[navigator.mediaDevices,'getUserMedia']])
        if(object)Object.defineProperty(object,method,{value:async()=>{
          portCalls.push(method)
          throw Error('Unexpected device request')
        }})
    })
    const $=s=>page.locator(s)
    const click=s=>$(s).click()
    const download=async selector=>{
      const [file]=await Promise.all([page.waitForEvent('download'),click(selector)])
      return readFile(await file.path())
    }
    await page.goto(url.href,{timeout:30000})
    await click('.setLoad')
    await page.waitForFunction(()=>document.getElementById('title').value==='Ribbon Relay')
    await click('[data-rack=tribes]')
    await click('#openMotion')
    await $('#tribeMotion[open]').waitFor()
    await $('#motionUnit').selectOption('4')
    await $('#motionCC').selectOption('74')
    match(await $('#motionState').innerText(),/Flux.*8 active pads.*24 controller points/)
    eq(await $('#motionCount').innerText(),'24 points')
    eq(await $('#motionLevels input').count(),8)
    const level=$('#motionLevels input').first()
    eq(await level.inputValue(),'124')
    await level.press('Home')
    eq(await level.inputValue(),'0')
    await click('#motionUndo')
    eq(await level.inputValue(),'124')

    // Render each synth alone. Leave pads and the ribbon untouched and
    // remove only its controller lane in the comparison render.
    const measured=await page.evaluate(async()=>{
      const render=async song=>{
        const wav=await StudioMix.render(song,-1,1,1)
        return new Int16Array(await wav.arrayBuffer(),44)
      }
      const report=[]
      for(const i of [4,8]){
        const song=Score.clone(p),take=Score.motionTake(song,0,i)
        song.mix[i].solo=true
        const cc=take.points[0].cc
        const native=await render(song)
        take.points=[]
        const plain=await render(song)
        for(const pad of take.pads)pad.volume=0
        const silent=await render(song)
        let changed=0,peak=0
        for(let j=0;j<native.length;j++){
          if(Math.abs(native[j]-plain[j])>8)changed++
          peak=Math.max(peak,Math.abs(native[j]))
        }
        report.push({cc,changed,peak,silent:silent.every(x=>x===0)})
      }
      return report
    })
    eq(measured.map(m=>m.cc),[74,1])
    for(const lane of measured)ok(lane.changed>1000&&lane.peak>100&&lane.silent,JSON.stringify(lane))

    await level.press('End')
    await $('#motionCC').selectOption('11')
    await $('#motionTick').fill('13')
    await $('#motionValue').fill('0')
    await click('#motionSet')
    eq(await $('#motionCount').innerText(),'1 point')
    await click('#motionDelete')
    eq(await $('#motionCount').innerText(),'0 points')
    await click('#motionUndo')
    eq(await $('#motionValue').inputValue(),'0')

    await $('#motionUnit').selectOption('8')
    await $('#motionCC').selectOption('1')
    eq(await level.inputValue(),'92')
    const before=await $('#motionCurve').getAttribute('d')
    const plot=$('#motionPlot')
    await plot.scrollIntoViewIfNeeded()
    const box=await plot.boundingBox()
    await page.mouse.move(box.x+.1*box.width,box.y+.8*box.height)
    await page.mouse.down()
    await page.mouse.move(box.x+.4*box.width,box.y+.2*box.height,{steps:4})
    await page.mouse.up()
    const curve=await $('#motionCurve').getAttribute('d')
    ok(curve!==before)
    ok(parseInt(await $('#motionCount').innerText())>60)
    await click('#motionClear')
    eq(await $('#motionCurve').getAttribute('d'),'')
    await click('#motionUndo')
    eq(await $('#motionCurve').getAttribute('d'),curve)
    for(const width of [360,768,1280]){
      await page.setViewportSize({width,height:960})
      ok(await $('#tribeMotion').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await click('#tribeMotion [data-close]')
    const saved=Score.validate(JSON.parse(await download('#save')))
    const a=Score.motionTake(saved,0,4),b=Score.motionTake(saved,0,8)
    eq(a.pads[0].volume,127)
    eq(a.points.filter(e=>e.cc===11),[{at:13,cc:11,value:0}])
    eq(a.points.filter(e=>e.cc===74).length,24)
    ok(b.points.length>60)
    ok(b.points.every(e=>e.cc===1))
    eq([Score.motionTake(saved,1,4).points.length,Score.motionTake(saved,1,8).points.length],[24,24])

    await click('#midi')
    await click('#toFiles')
    const bytes=await download('#saveMidi')
    eq(MidiFile.decode(bytes).project,saved)
    const lanes=MidiFile.readAutomation(bytes).lanes
    const expression=lanes.find(l=>l.channel===5&&l.cc===11)
    eq(expression.points.slice(0,2),[[0,0],[13000,0]])
    eq(expression.repeated,0)
    await page.keyboard.press('Escape')
    const cell=$('section[data-group="2"] .gridline').first().locator('.cells button').first()
    await cell.click()
    await click('#openMotion')
    await $('#motionUnit').selectOption('4')
    match(await $('#motionState').innerText(),/grid changed/i)
    ok(await $('#motionSet').isDisabled())
    await click('#tribeMotion [data-close]')
    await click('#undo')
    await click('#openMotion')
    await $('#motionUnit').selectOption('4')
    ok(await $('#motionSet').isEnabled())
    eq(await level.inputValue(),'127')
    eq(await page.evaluate(()=>portCalls),[])
    eq(errors,[])
    console.log('Studio synth motion, graph, levels, undo, stale grid and Project MIDI passed.',measured)
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
