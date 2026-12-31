// Re-enter the actual Studio scheduler at the three preserved Intel cursors.
// Only the clocks and setup delays are injected. Use an independent audio
// channel for each drum tap so a removed voice cannot pass as a new one.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const evidence=require('./timing-2.36.json')
const cases=[[evidence,3],[evidence.otherHosts,47],[evidence.secondBuild,53]].map(([group,step])=>{
  const r=group.jobs.find(j=>j.host==='Intel Mac').trials.find(r=>r.mode==='live'&&
    (r.restarts||r.lateWakes?.length||r.lateHistory?.length))
  return {step,trace:r.restartLog?.wakes?.[0]??(r.lateWakes||r.lateHistory)[0].wakes}
})
async function run({step,trace,placement,early,editMs}){
  p=StudioBenchmark.denseFixture(true)
  if(!setTimingMode('live'))throw Error('Live unavailable')
  const grid=Score.timeline(p),index=grid.bars.findLastIndex(b=>b.tick<step*24)
  clock=Score.cue(grid,index,step-1-grid.bars[index].tick/24)
  const {position,scene:partScene}=clock
  const lane=p.scenes[partScene].findIndex((part,i)=>{
    const pos=Score.timeAt(p,i,position)
    return i>=12&&pos!==null&&Score.playEvents(p,partScene,i,pos,pos+1).length
  })
  const n=Score.timeAt(p,lane,position)%p.scenes[partScene][lane].length
  const id=cellId(partScene,lane,n),due=.5,rate=48000
  ctx=new OfflineAudioContext(3,rate*3,rate)
  let now=0,wall=0,hits=0,editing=false,outcome=null,firstLate,firstRestart
  Object.defineProperty(ctx,'currentTime',{get:()=>now,configurable:true})
  Object.defineProperty(ctx,'state',{value:'running',configurable:true})
  graph=new StudioMix(ctx,p,true)
  voices=graph.voices
  const merge=ctx.createChannelMerger(3)
  graph.output.connect(merge,0,0)
  merge.connect(ctx.destination)
  health={check:()=>true}
  playing=true
  timing.steps=timing.sinceRestart=step-1
  timing.previousWake=0
  if(step===3)timing.guard=4
  else timing.dense=1
  when=due
  timing.futureSteps=Array(trace[0].depth).fill(due-.001)
  if(early)timing.previewNext(p,clock,ports,false)
  const wake=timing.wake.bind(timing)
  timing.wake=(_, ...args)=>wake(wall,...args)
  const hit=graph.hit.bind(graph)
  graph.hit=(song,i,event,at,...args)=>{
    const target=!frames.length||editing
    if(target&&!editing){
      hits++
      if(step===47){
        if(placement==='spread')now+=.153832/9
        else if(hits===(placement==='first'?1:9))now+=.153832
      }
    }
    const result=hit(song,i,event,at,...args)
    if(target&&i===lane){
      const v=[...voices.live].at(-1)
      if(v.origin!==id)throw Error('Wrong target voice')
      v.bus.connect(merge,0,editing?2:1)
    }
    return result
  }
  for(const sample of trace){
    wall+=sample.gapMs
    now=due-sample.marginMs/1000
    schedule()
    if(frames.length)break
  }
  if(!frames.length)throw Error('No queued frame')
  firstLate=timing.lateVoices
  firstRestart=timing.restarts
  if(editMs){
    if(now>due-editMs/1000)throw Error('No time for the independent edit callback')
    editing=true
    now=due-editMs/1000
    p.scenes[partScene][lane].steps[n].velocity=32
    outcome=graph.editQueued(p,frames,partScene,lane,n,true,id,{replace:true})
    editing=false
  }else if(early){
    wall=trace.reduce((n,row)=>n+row.gapMs,0)
    now=Math.max(now,due-trace.at(-1).marginMs/1000)
    schedule()
  }
  // Continue with real chain cutovers. Verify the cursor sequence across
  // the wrapping bar, including the restart path after the missed deadline.
  while(now<1.95){
    now+=.012;wall+=12
    schedule()
  }
  let cursor=Score.cue(grid,index,step-1-grid.bars[index].tick/24)
  for(const f of frames){
    if(f.scene!==cursor.scene||f.step!==cursor.step||f.position!==cursor.position)throw Error('Skipped or repeated scene step')
    Score.advance(cursor,p,grid.bars[cursor.index].steps)
  }
  delete ctx.state;delete ctx.currentTime
  const audio=await ctx.startRendering()
  const taps=[0,1,2].map(i=>audio.getChannelData(i).findIndex(x=>Math.abs(x)>.000001))
  return {step,placement,early,editMs,outcome,hits,firstLate,firstRestart,
    startMs:+(frames[0].when*1000).toFixed(3),restarts:timing.restarts,late:timing.lateVoices,
    frames:frames.length,changes:frames.filter((f,i)=>i&&f.scene!==frames[i-1].scene).length,taps}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    const input=process.argv[2]||'studio.html'
    for(const item of cases)for(const placement of item.step===47?['first','spread','last']:['none']){
      for(const edit of [false,null,5,6,7,12]){
        await page.goto(input.startsWith('https://')?input:pathToFileURL(input).href)
        const row=await page.evaluate(run,{...item,placement,early:edit!==false,editMs:edit||null})
        console.log(JSON.stringify(row))
        const replaced=edit>6
        assert.ok(row.frames>=10&&row.changes>0&&row.taps[0]>=0)
        assert.equal(row.taps[1]>=0,!replaced)
        assert.equal(row.taps[2]>=0,replaced)
        if(edit)assert.equal(row.outcome,replaced?'queued':'late')
        if(row.early)assert.equal(row.firstLate+row.firstRestart,0)
        if(!row.early&&row.step===3)assert.equal(row.firstRestart,1)
      }
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
