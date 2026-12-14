'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')
require('./project.js')
require('./midi.js')
require('./import.js')
require('./library.js')
require('./setlist.js')

async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1360,height:900},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    await page.addInitScript(()=>{
      window.discovery=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{discovery++;throw Error('Unexpected MIDI')}})
    })
    page.setDefaultTimeout(16000)
    const click=id=>page.click('#'+id)
    const file=process.argv[2]||'studio.html'
    const url=file.startsWith('https://')?file:pathToFileURL(resolve(file)).href
    await page.goto(url+'#prism')
    await page.waitForSelector('#sets[open]')
    assert.equal(await page.inputValue('#title'),'Night Transit')
    await click('setRows .setLoad')
    await page.waitForFunction(()=>p.name==='Prism Circuit')
    assert.equal(await page.inputValue('#voice'),'modular')
    assert.equal(await page.textContent('#kitCount'),'3')
    assert.ok(await page.isVisible('#editSynth'))
    if(process.env.STUDIO_PRISM_SCREEN)await page.screenshot({path:process.env.STUDIO_PRISM_SCREEN,fullPage:true})
    const song=await page.evaluate(()=>Score.snapshot(p))
    assert.equal(Score.sampleCount(Score.validate(song)),3)
    await click('save')
    await click('shareCancel')
    assert.ok(await page.isHidden('#shareAudio'))
    async function download(button,choice){
      if(choice)await click(button)
      const [file]=await Promise.all([page.waitForEvent('download'),click(choice||button)])
      return readFile(await file.path())
    }
    const full=JSON.parse(await download('save','shareInclude'))
    assert.deepEqual(full,song)
    const reduced=JSON.parse(await download('save','shareStrip'))
    assert.deepEqual(reduced,Score.withoutSamples(song))
    assert.deepEqual(importLibrary(JSON.parse(await download('fullDraft','shareStrip'))).project,reduced)
    await click('openSets')
    for(const [option,n] of [['shareStrip',0],['shareInclude',3]]){
      const data=JSON.parse(await download('setSave',option))
      assert.equal(Score.sampleCount(StudioSetlist.decode(data).items[0].score),n)
    }
    await click('sets .close')
    await click('midi')
    await click('toFiles')
    for(const [option,project] of [['shareStrip',reduced],['shareInclude',song]]){
      const midi=MidiFile.decode(await download('saveMidi',option))
      assert.equal(midi.embedded,true)
      assert.deepEqual(midi.project,project)
    }
    const plain=await download('plainMidi')
    assert.equal(MidiFile.inspect(plain).embedded,false)
    assert.ok(!plain.includes(song.mix[12].sample.pcm))
    assert.deepEqual(await page.evaluate(()=>p),song)
    await click('toTest')
    await page.selectOption('#timingLoad','dense')
    await click('runTiming')
    await page.waitForSelector('#runTiming:enabled')
    const timing=JSON.parse(await download('saveTiming'))
    assert.equal(timing.workload,'dense')
    for(const row of [timing.balanced,timing.live]){
      assert.equal(row.status,'ok',row.reason)
      assert.equal(row.attacks,6)
      assert.equal(row.voices,173)
      assert.ok(row.loadPeak>0)
    }
    await click('io .close')
    assert.ok(await page.evaluate(()=>!discovery&&!ports.access&&!ctx))
    await click('play')
    await page.waitForFunction(()=>playing&&shown!==null)
    await click('stop')
    await page.setViewportSize({width:360,height:780})
    await click('save')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&$('shareAudio').scrollWidth<=$('shareAudio').clientWidth+1))
    await page.keyboard.press('Escape')
    await page.selectOption('#voice','nubass')
    assert.ok(await page.evaluate(()=>!p.mix[0].patch))
    await click('undo')
    assert.deepEqual(await page.evaluate(()=>p),song)
    await page.goto(url)
    await page.reload()
    assert.deepEqual(await page.evaluate(()=>p),song)
    assert.deepEqual(errors,[])
    console.log('Portable audio choices, song, set, library, Project MIDI, plain MIDI, dense timing, playback and mobile undo passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
