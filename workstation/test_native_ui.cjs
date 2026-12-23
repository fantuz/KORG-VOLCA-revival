// Play and render a note with a pitch change across an internal tempo change.
// Give the hosted Studio URL or run with no argument for the standalone page.
'use strict'
const {chromium}=require('playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {deepStrictEqual:eq,match,ok}=require('node:assert/strict')
const fixture=require('./native_fixture.cjs')

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:960}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.on('dialog',d=>d.accept())
    await page.addInitScript(()=>{
      globalThis.midiCalls=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{midiCalls++;throw Error('Unexpected MIDI')}})
    })
    const url=new URL(process.argv[2]||pathToFileURL(join(__dirname,'../studio.html')).href)
    url.hash='ribbon'
    await page.goto(url.href)
    await page.click('.setLoad')
    await page.waitForFunction(()=>document.getElementById('title').value==='Ribbon Relay')
    match(await page.locator('#tribeNow').innerText(),/2 native Flux takes · 6 native drum rows/)
    const data=fixture()
    await page.setInputFiles('#file',{name:'native.volca.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(data))})
    await page.waitForFunction(()=>document.getElementById('title').value==='Native turns')
    await page.click('[data-rack=tribes]')
    const status=page.locator('#tribeNow')
    match(await status.innerText(),/2 native Flux/)
    const hat=page.locator('section[data-group="2"] .gridline').nth(3).locator('.cells button').first()
    const synth=page.locator('section[data-group="2"] .gridline').first().locator('.cells button').first()
    match(await hat.getAttribute('title'),/Hit ticks · 12, 16, 20/)
    match(await synth.getAttribute('title'),/Flux · 60.11 at tick 3, 60.49 at tick 7/)
    await hat.click()
    match(await status.innerText(),/1 on grid/)
    eq(await hat.locator('.takeTicks').count(),0)
    await page.click('#undo')
    eq(await hat.locator('.takeTicks').count(),1)
    await synth.click()
    match(await status.innerText(),/1 native Flux/)
    eq(await synth.locator('.takeTicks').count(),0)
    await page.click('#undo')
    for(const width of [360,768,1280]){
      await page.setViewportSize({width,height:960})
      ok(await status.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1))
      ok(await synth.locator('.takeTicks').isVisible())
    }
    // Observe real Web Audio voice requests without replacing any sounds.
    await page.evaluate(()=>{
      globalThis.calls=[]
      const hit=Voices.prototype.hit
      Voices.prototype.hit=function(...args){
        const [,at,gate,note,velocity,type,options]=args
        if(args[7]!==false)calls.push({at,gate,note,velocity,type,retune:options.retune})
        return hit.apply(this,args)
      }
    })
    await page.click('#play')
    await page.waitForFunction(()=>calls.some(c=>c.note===72.01))
    await page.click('#play')
    const live=await page.evaluate(()=>calls.splice(0))
    const voice=live.find(c=>c.note===60.11),map=Score.timeline(data)
    const near=(a,b)=>ok(Math.abs(a-b)<1e-6,a+' vs '+b)
    near(voice.gate,map.secondsAt(50)-map.secondsAt(3))
    eq(voice.retune.map(r=>r.note),[60.49,62.66])
    near(voice.retune[1].time,map.secondsAt(27)-map.secondsAt(3))
    const hats=live.filter(c=>c.type==='hat')
    eq(hats.length,3)
    hats.forEach((c,j)=>near(c.at-voice.at,map.secondsAt(12+j*4)-map.secondsAt(3)))
    const result=await page.evaluate(async()=>{
      const song=Score.clone(p),grid=Score.clone(p)
      delete grid.monotribeDrums
      delete grid.monotribeFlux
      const take=async score=>new Int16Array(await (await StudioMix.render(score,-1,1,1)).arrayBuffer(),44)
      const a=await take(song),rendered=calls.splice(0)
      const b=await take(grid)
      calls.length=0
      const range=StudioRehearsal.range(song,1,2,3,50)
      const loop=await StudioRehearsal.renderLoop(song,range)
      const resumed=calls.splice(0)
      const map=Score.timeline(song),steps=StudioMix.timeline(song,1,1,map)
      const frame=(n,at=0)=>Math.round(map.secondsAt(n*24+at)*44100)
      const block=await StudioMix.dryBlock(song,steps,[4,7],0,8,frame,44100,null,map.secondsAt)
      return {midiCalls,rendered,resumed,stem:calls,
        heard:[a,b,loop.getChannelData(0),block.getChannelData(0)].every(s=>s.some(x=>x!==0)),
        delta:a.reduce((n,v,i)=>n+(v!==b[i]),0)}
    })
    ok(result.heard&&result.delta>1000)
    eq(result.midiCalls,0)
    eq(result.rendered.length,32)
    eq(result.rendered.filter(c=>c.type==='snare').map(c=>c.velocity).slice(0,8),[42,42,42,42,21,21,21,21])
    eq(result.resumed[0].note,60.49)
    near(result.resumed[0].retune[0].time,2*(map.secondsAt(27)-map.secondsAt(24)))
    eq(result.stem[0].retune,voice.retune)
    eq(errors,[])
    console.log('Native Studio playback, retuning through tempo changes, 32 WAV attacks, half-speed cue, dry stem, isolated grid edits, Undo and three widths passed.')
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
