// Muted software replay. Preserve the archived polls, but explicitly
// model setup cost and edit callbacks. No claim about physical latency.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const archive=require('./timing-2.36.json')
const cases=[[archive,3],[archive.otherHosts,47],[archive.secondBuild,53]].map(([group,step])=>{
  const row=group.jobs.find(j=>j.host==='Intel Mac').trials.find(r=>r.mode==='live'&&
    (r.restarts||r.lateWakes?.length||r.lateHistory?.length))
  const trace=row.restartLog?.wakes?.[0]??(row.lateWakes||row.lateHistory)[0].wakes
  assert.ok(trace.every(r=>r.nextStep===step))
  // A poll still had 114.822 ms in hand at step 47. A final voice
  // missed by 39.01 ms. Concentrate the entire difference before the
  // final voice as a stress case, not an observed per-voice cost.
  return {step,trace,costMs:step===47?153.832:0}
})
async function render({step,trace,costMs,enabled,editMs}){
  const p=StudioBenchmark.denseFixture(true),grid=Score.timeline(p),next=grid.steps[step-1]
  const {scene,position}=next,parts=p.scenes[scene],rate=48000,due=.5
  const t=new StudioTiming()
  t.select('live')
  t.steps=t.sinceRestart=step-1
  t.previousWake=0
  if(step===3)t.guard=4
  else t.dense=1
  t.futureSteps=Array(trace[0].depth).fill(due-.001)
  if(enabled)t.previewNext(p,next)
  let now,read
  for(const row of trace){
    now=due-row.marginMs/1000
    t.wake(t.previousWake+row.gapMs,due,now)
    if(t.canRead(due,now,p,next)){read=row;break}
  }
  if(!read)throw Error('No read')
  const restart=t.observeStep(due,now)
  const ctx=new OfflineAudioContext(2,rate,rate)
  Object.defineProperty(ctx,'currentTime',{get:()=>now,configurable:true})
  Object.defineProperty(ctx,'state',{value:'running',configurable:true})
  const graph=new StudioMix(ctx,p,true),merge=ctx.createChannelMerger(2)
  graph.output.connect(merge,0,0)
  merge.connect(ctx.destination)
  const elapsed=ticks=>ticks*Score.duration(p)/24,edit=StudioMix.editWindow(p,parts,elapsed,1)
  const hits=parts.flatMap((part,i)=>{
    const pos=Score.timeAt(p,i,position)
    return pos===null?[]:Score.playEvents(p,scene,i,pos,pos+1).map(event=>({event,i,pos}))
  })
  const drum=hits.find(h=>h.i>=12)
  if(!drum)throw Error('No synthetic percussion')
  let markerDue
  for(const [k,{event,i,pos}] of hits.entries()){
    if(k===hits.length-1)now+=costMs/1000
    const at=due+elapsed(event.offset)
    t.observeVoice(at,now)
    edit.occupied.add(i)
    // Offline scheduling cannot naturally miss a deadline. Clamp each
    // hit to the simulated clock and place a one-sample diagnostic pulse
    // on the second channel at the final hit's dispatchable time.
    const start=Math.max(due,now-elapsed(event.offset))
    graph.hit(p,i,event,start,Score.params(p,scene,i,pos),elapsed,i)
    markerDue=Math.max(at,now)
  }
  const mark=ctx.createBufferSource()
  mark.buffer=ctx.createBuffer(1,1,rate)
  mark.buffer.getChannelData(0)[0]=1
  mark.connect(merge,0,1)
  mark.start(markerDue)
  let editResult=null,retired=null
  if(editMs!==null){
    if(now>due-editMs/1000)throw Error('Edit requires its own healthy callback')
    now=due-editMs/1000
    const {i,pos}=drum,n=pos%parts[i].length
    const prior=[...graph.voices.live].filter(note=>note.origin===i)
    if(!prior.length)throw Error('No existing drum voice')
    parts[i].steps[n].velocity=28
    editResult=graph.editQueued(p,[{when:due,scene,position,edit}],scene,i,n,true,i,{replace:true})
    retired=prior.every(v=>!graph.voices.live.has(v))
  }
  delete ctx.currentTime
  delete ctx.state
  const buffer=await ctx.startRendering(),pulses=buffer.getChannelData(1),mix=buffer.getChannelData(0)
  const first=mix.findIndex(x=>Math.abs(x)>1e-6),sample=pulses.findIndex(x=>x>.5)
  if(first<0||sample<0||pulses.lastIndexOf(1)!==sample||!mix.every(Number.isFinite))throw Error('Missing render')
  return {step,enabled,costMs,marginMs:read.marginMs,restart,early:t.liveEarlyReads,voices:hits.length,
    late:t.lateVoices,firstSample:first,markerSample:sample,markerDelay:sample-Math.round(rate*due),
    editMs,editResult,retired}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage(),path=process.argv[2]||'studio.html'
    await page.goto(path.startsWith('https://')?path:pathToFileURL(path).href)
    for(const item of cases)for(const editMs of [false,null,5,6,7,12]){
      const enabled=editMs!==false
      const row=await page.evaluate(render,{...item,enabled,editMs:editMs||null})
      console.log(JSON.stringify(row))
      assert.equal(row.early,+enabled)
      assert.equal(row.late>0,!enabled)
      assert.equal(row.markerDelay>0,!enabled)
      if(editMs){
        assert.equal(row.editResult,editMs>6?'queued':'late')
        assert.equal(row.retired,editMs>6)
      }
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
