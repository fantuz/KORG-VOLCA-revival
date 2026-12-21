// node workstation/test_intel222_ui.cjs [2.21.html] studio.html
// Exercise both editors offline with modeled deadlines. Capture the Bass
// input in isolation from the rest of the actual mixer and tempo map.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {cases,replay,verify}=require('./test_intel222.cjs')

async function edit(mode){
  const local=mode==='local',midi=mode==='midi',song=Score.make()
  const dense=StudioBenchmark.denseFixture()
  // Keep the real rolls at steps 6 and 7. Build a nine-attack chord at 12.
  for(let i=1;i<song.scenes[0].length;i++)for(const [j,k] of [[0,0],[5,5],[6,6],[11,4]]){
    const from=dense.scenes[0][i],to=song.scenes[0][i]
    const n=Score.timeAt(dense,i,k),m=Score.timeAt(song,i,j)
    if(n!==null&&m!==null)to.steps[m%to.length]=structuredClone(from.steps[n%from.length])
  }
  song.scenes[0][1].steps[1].note=41
  song.mix[0].decay=0
  if(!local)song.scenes[0][0].steps[1].note=48
  Score.validate(song)
  if(!project(song)||!setTimingMode('live'))throw Error('Cannot open fixture')
  let now=0
  const ticks=[],notes=[],reads=[]
  if(midi){
    const out={id:'stub',state:'connected',clear(){},send([s,n],at){
      if(s===0xf8)ticks.push(at)
      if(s===0x90&&n===48)notes.push(at)
    }}
    ports.access={inputs:new Map(),outputs:new Map([[out.id,out]])}
    ports.connect('',out.id,'send',true)
  }
  write=mode==='overdub'
  Object.defineProperty(performance,'now',{value:()=>now})
  ctx=new OfflineAudioContext(2,48000*3,48000)
  Object.defineProperties(ctx,{
    currentTime:{configurable:true,get:()=>now/1000},
    state:{configurable:true,value:'running'}
  })
  graph=new StudioMix(ctx,p,true)
  voices=graph.voices
  graph.parts[0].input.connect(ctx.destination)
  meter=ctx.createAnalyser()
  levels=new Float32Array(meter.fftSize)
  recorder=new TakeRecorder(ctx,meter,saveTake)
  health={check:()=>true}
  const observe=timing.observeStep.bind(timing)
  timing.observeStep=(due,read)=>{
    reads.push(Math.round(timing.horizon*1000))
    return observe(due,read)
  }
  start()
  clearInterval(timer)
  const due=timing.startLead*1000+125
  for(;now<due-14.7;now+=8)schedule()
  now=due-14.7
  if(local)lines[0].pads[1].click()
  if(mode==='scene')bank[1].click()
  const decision=liveEdits.entries[0]?.text??null
  const chordDue=due+1250
  for(;now<chordDue-14.7;now+=8)schedule()
  now=chordDue-14.7
  if(local)lines[0].pads[11].click()
  const chordDecision=liveEdits.entries[0]?.text??null
  for(;timing.steps<17&&now<2200;now+=8)schedule()
  const last=frames[16].scene
  playing=false
  delete ctx.currentTime
  delete ctx.state
  const buffer=await ctx.startRendering()
  const signal=buffer.getChannelData(0).findIndex(x=>Math.abs(x)>.002)
  const chord=buffer.getChannelData(0).findIndex((x,i)=>i>48000&&Math.abs(x)>.002)
  return {mode,decision,chordDecision,chordMs:chord<0?null:+(chord/48).toFixed(3),
    last,windows:[reads[1],reads[6],reads[11]],
    due,signalMs:+(signal/48).toFixed(3),notes,clocks:ticks.slice(6,12).map(n=>+n.toFixed(3))}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.confirm=()=>true
      Object.defineProperty(navigator,'requestMIDIAccess',{
        value(){throw Error('Unexpected MIDI hardware access')}
      })
    })
    const files=process.argv.slice(2)
    if(!files.length)files.push('studio.html')
    for(const file of files){
      const url=pathToFileURL(file).href
      await page.goto(url)
      const edition=await page.title(),baseline=file!==files.at(-1)
      for(const item of cases){
        const result=await page.evaluate(replay,item)
        console.log(JSON.stringify({edition,case:'deadline',...result}))
        verify(result,baseline)
      }
      for(const mode of ['local','midi','overdub','scene']){
        await page.goto(url)
        const result=await page.evaluate(edit,mode)
        console.log(JSON.stringify({edition,case:'edit',...result}))
        const local=mode==='local',midi=mode==='midi',scene=mode==='scene'
        const due=local||scene?169:149
        assert.equal(result.due,due)
        assert.ok(result.signalMs>=due&&result.signalMs<due+1)
        assert.equal(result.last,scene?1:0)
        assert.deepEqual(result.windows,[!baseline&&(local||scene)?75:36,local?288:208,
          !baseline&&local?208:36])
        assert.equal(result.decision,local?'Queued':null)
        assert.equal(result.chordDecision,result.decision)
        if(local)assert.ok(result.chordMs>=due+1250&&result.chordMs<due+1251)
        else assert.equal(result.chordMs,null)
        assert.deepEqual(result.notes,midi?[due]:[])
        assert.deepEqual(result.clocks,midi?Array.from({length:6},(_,n)=>+(due+n*125/6).toFixed(3)):[])
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
