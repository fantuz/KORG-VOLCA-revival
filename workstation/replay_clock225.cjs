// Replay real scheduled steps from the 2.24 archive without an audio device.
// The gap and all seven missed deadlines are measured. Adjacent headroom is modeled.
'use strict'
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
for(const name of ['project','benchmark','latency','long_rehearsal'])require('./'+name)
const api=StudioLongRehearsal
const run=require('./clock-restarts-2.24.json').find(t=>t.host==='macos-26'&&t.round===5)
const source=api.review(run.report)
const round=x=>Math.round(1000*x)/1000

function replay({gap=249.6,extra=0,delay=10}={}){
  const events=source.late
  const notices=[]
  const s=api.session('live',8,null,'dense',r=>notices.push(r))
  const song=s.repeat(StudioBenchmark.fixture(true)),band=s.repeat(StudioBenchmark.denseFixture(true))
  const score=Score.timeline(song),load=Score.timeline(band)
  const timing=new StudioTiming()
  timing.select('live')
  timing.begin()
  const origin=s.origin=1
  s.arm(origin,0,'balanced')
  const wake=stamp=>{
    const now=origin+stamp/1000
    s.observeClock(now,stamp)
    timing.wake(stamp,null,now)
  }
  const entry=events[0].dueMs-events[0].stepMs-extra
  // Keep the two clocks equal. Use real bar boundaries to isolate the
  // scheduling warning from both cumulative and sustained slowdown.
  let stamp=0
  for(let i=0;i<226;i++){
    const when=origin+score.secondsAt(24*i)
    const target=Math.max(0,Math.min((when-origin)*1000-36,entry-gap))
    for(;stamp<target;stamp+=10)wake(stamp)
    ok(!timing.observeStep(when,when-.036))
    s.step(i,false,null,when)
  }
  wake(entry-gap)
  const misses=[]
  function step(j,at,setup){
    wake(at)
    const beat=24*j
    const due=origin+score.secondsAt(beat)
    const entryMs=round(1000*(due-origin)-at)
    const now=origin+at/1000
    ok(!timing.observeStep(due,now))
    const elapsed=timing.stepTime(t=>score.secondsAt(beat+t)-score.secondsAt(beat))
    let voice=0
    function play(target,step,remaining,probe){
      for(const [i,part] of target.scenes[step.scene].entries()){
        const n=Score.timeAt(target,i,step.position)
        if(n===null)continue
        for(const hit of Score.events(part,i,n,remaining+n,{linked:target.linked})){
          const expected=due+elapsed(hit.offset)
          const ready=origin+setup(++voice)/1000
          const kind=probe?'probe':'ordinary'
          timing.observeVoice(expected,ready)
          s.voice(j,voice,kind,i,hit,expected,ready,Math.max(ready,expected),entryMs,timing.wakeGapMs)
          if(ready>expected)misses.push([j+1,voice,kind,i+1,hit.note,hit.offset,
            round((expected-origin)*1000),round((ready-origin)*1000),round((expected-ready)*1000)])
        }
      }
    }
    play(band,load.steps[j],7-load.steps[j].position,false)
    s.step(j,false,null,due)
    play(song,score.steps[j],score.steps.length-j,true)
  }
  // Voice two is the only unreported hit on this step. Its 12-tick
  // offset protects it even if setup ended with the first voice.
  step(226,entry,n=>(events.find(e=>e.voice===n)??events[0]).readyMs-extra)
  const ready=events.at(-1).readyMs-extra
  wake(ready+1)
  const first=api.reviewPartial(s.snapshot('snapshot'))
  // The next ready times were not retained. Use one common setup time
  // and compare different waits after the last recorded voice.
  step(227,ready+delay,()=>ready+delay+8)
  wake(ready+delay+10)
  const partial=api.reviewPartial(s.snapshot('snapshot'))
  return {first,partial,notices,misses,restarts:timing.restarts,late:timing.lateVoices,
    phase:timing.restartLog().endOffsetMs}
}
module.exports={source,replay}
if(require.main===module){
  const r=replay()
  eq(r.misses.length,7)
  console.log(JSON.stringify({source:{job:run.job,host:run.host,round:run.round},
    historical:api.schedulingStall(source),model:{stall:r.partial.stall,
      waitAfterProbeMs:10,nextSetupMs:8,restarts:r.restarts,endOffsetMs:r.phase}}))
}
