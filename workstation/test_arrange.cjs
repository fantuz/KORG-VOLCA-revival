// Muted, isolated UI test. No Web MIDI access or user projects.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')

async function test(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:950}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(9000)
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https:')?file:pathToFileURL(path.resolve(file)).href)
    const click=s=>page.click('#'+s)
    async function point(bar,tick,tempo,meter){
      await page.fill('#editBar',String(bar))
      await page.fill('#editTick',String(tick))
      await page.fill('#editBpm',String(tempo))
      if(!tick)await page.fill('#editMeter',meter)
      await click('putPoint')
    }
    await click('arrange')
    await page.fill('#songText','AAB')
    await point(1,0,120,'3/4')
    await point(2,0,100,'7/8')
    await point(2,12,150)
    await point(3,0,120,'5/4')
    assert.equal(await page.locator('#points button').count(),4)
    assert.equal(await page.textContent('#bars'),'3 bars · 5.43 s')
    await point(2,336,90)
    assert.match(await page.textContent('#mapStatus'),/ends before tick/)
    await page.click('#mapStrip button:nth-child(2)')
    await page.click('#cuePanel summary')
    assert.equal(await page.locator('#cueSteps button').count(),14)
    await page.click('#cueSteps button:nth-child(5)')
    await click('putPoint')
    assert.match(await page.textContent('#cuePlay'),/step 5/)
    const aligned=await page.evaluate(()=>[...$('cueLabels').children].every((label,i)=>{
      const mark=document.querySelectorAll('#cueSteps button:first-child i')[i]
      const center=el=>el.getBoundingClientRect().y+el.getBoundingClientRect().height/2
      return Math.abs(center(label)-center(mark))<1
    }))
    assert.ok(aligned,'Every instrument must align with the corresponding activity row')
    assert.match(await page.textContent('#cueTime'),/Step 5 · 1\.93 s/)
    if(process.env.STUDIO_SCREEN)await page.locator('#song').screenshot({path:process.env.STUDIO_SCREEN})
    await page.setViewportSize({width:360,height:770})
    assert.ok(await page.evaluate(()=>$('song').scrollWidth<=$('song').clientWidth))
    await page.setViewportSize({width:1280,height:950})
    await click('setChain')
    const saved=await page.evaluate(()=>structuredClone(p))
    assert.deepEqual(saved.timing.map(e=>[e.bar,e.tick,e.meter||'',e.us]),
      [[1,0,'3/4',500000],[2,0,'7/8',600000],[2,12,'',400000],[3,0,'5/4',500000]])
    await click('undo')
    assert.equal(await page.evaluate(()=>p.timing),undefined)
    await click('redo')
    await page.reload()
    assert.deepEqual(await page.evaluate(()=>MidiFile.decode(MidiFile.encode(p)).project),saved)
    await click('timeBadge')
    await page.evaluate(()=>{
      for(const time of [10,610,1210]){
        const event=new MouseEvent('click')
        Object.defineProperty(event,'timeStamp',{value:time})
        $('tapTempo').dispatchEvent(event)
      }
    })
    assert.equal(await page.inputValue('#editBpm'),'100')
    await click('putPoint')
    await page.click('#points button:nth-child(3)')
    await click('dropPoint')
    assert.equal(await page.locator('#points button').count(),3)
    await page.click('#song .close')
    assert.deepEqual(await page.evaluate(()=>p),saved)
    await click('arrange')
    await page.click('#mapStrip button:nth-child(2)')
    await page.click('#cuePanel summary')
    await page.click('#cueSteps button:nth-child(4)')
    await click('cuePlay')
    await page.waitForFunction(()=>shown?.index===1&&shown.step>=1)
    assert.ok(await page.evaluate(()=>shown.step>=3))
    assert.equal(await page.evaluate(()=>shown.position-shown.step),12)
    assert.match(await page.textContent('#timeBadge'),/7\/8 · 150 BPM/)
    await click('chain')
    await page.waitForFunction(()=>shown?.step>=6)
    assert.equal(await page.evaluate(()=>shown.us),400000)
    await page.waitForFunction(()=>shown?.bar===2)
    assert.equal(await page.evaluate(()=>shown.meter),'3/4')
    await click('stop')
    // Simulate lookahead crossing a bar before Pause. No timers run here.
    const transitions=await page.evaluate(()=>{
      p.chaining=true
      p.bpm=240
      p.timing=[{bar:1,tick:0,meter:'3/4'},{bar:2,tick:0,us:1000000,meter:'4/4'}]
      clock=S.cursor(p)
      for(let n=0;n<11;n++)S.advance(clock,p)
      const next=ctx.currentTime+.3
      scheduleOne(next);scheduleOne(next+.0625)
      halt(false)
      const delta=scheduleOne(next)
      const result=[delta,clock.step,clock.index]
      halt(true)
      // A 96-tick Keys gate straddles a tempo change halfway through it.
      p.timing=[{bar:1,tick:0,us:500000},{bar:1,tick:48,us:1000000}]
      const cell={note:63}
      inputVoices.set(63,{voice:{stop(){}},written:cell,i:3,start:1000,map:arrangementMap(),phase:0})
      write=true;releaseInput(0,63,1750);write=false
      result.push(cell.gate)
      // A note scheduled in A must release before B, even across repeated A.
      p.timing=[{bar:1,tick:0,meter:'1/16'}]
      Object.assign(p.scenes[0][3].steps[0],{note:61,offset:0,gate:96})
      const original=graph.hit
      graph.hit=(project,i,event)=>{if(i===3&&event.note===61)result.push(event.gate)}
      clock=S.cursor(p)
      scheduleOne(next)
      graph.hit=original
      halt(true)
      return result
    })
    assert.deepEqual(transitions,[.0625,0,1,96,48])
    assert.deepEqual(errors,[])
    console.log('Meter edits, mobile layout, undo, reload, cue, chain exit, pause, overdub and short bars passed')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
