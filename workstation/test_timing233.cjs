'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)

test('shorter lead requires a steady, fresh, explicitly prepared local dense opening',()=>{
  const t=new StudioTiming(),ctx={state:'running',currentTime:.064}
  const job={owner:ctx,ready:true}
  for(let i=0;i<4;i++){
    ctx.currentTime=.064+i*.012
    t.sampleWarm(job,ctx,i*12)
    assert.equal(t.warmReady(job,ctx,i*12),i===3)
  }
  assert.ok(!t.warmReady(job,ctx,47))
  assert.ok(!t.warmReady(job,{...ctx},36))
  assert.ok(!t.warmReady({...job,ready:false},ctx,36))
  const dense=StudioBenchmark.denseFixture(),next={scene:0,position:0}
  const start=(score=dense,ports={},owner=ctx,stable=true)=>{
    t.select('live')
    t.startedClocks.delete(ctx)
    return t.begin(ctx,score,next,{mode:'internal',buses:[],...ports},false,ctx,owner,stable)
  }
  assert.equal(start(),.036)
  assert.equal(start(dense,{},ctx,false),.044)
  assert.equal(start(dense,{},null),.024)
  for(const p of [{notes:true},{output:{}},{input:{}},{buses:[{}]},{mode:'follow'}])
    assert.equal(start(dense,p),.024)
  assert.equal(start(StudioBenchmark.fixture()),.024)
  t.sampleWarm(job,ctx,48)
  assert.ok(!t.warmReady(job,ctx,48))
  ctx.currentTime=.2
  t.sampleWarm(job,ctx,136)
  assert.ok(!t.warmReady(job,ctx,136))
})
const {report}=Object.values(require('./paired-2.32.json').jobs).flat().find(r=>r.report?.restarts)
const [trace]=report.restartLog.wakes
const score=StudioLongRehearsal.session('balanced',8,undefined,'dense').repeat(StudioBenchmark.fixture(true))
const grid=Score.timeline(score),due=n=>grid.secondsAt((n-1)*24)
function warning(){
  const t=new StudioTiming()
  t.steps=t.sinceRestart=316
  t.firstDue=0
  t.previousWake=0
  t.futureSteps=[314,315,316].map(due)
  // Replay the saved depths and margins. The trace records the previous
  // window, not its cause. Supply those windows as input to the replay.
  for(const [i,row] of trace.slice(0,3).entries()){
    const audio=due(row.nextStep)-row.marginMs/1000
    t.tailUntil=i===2?null:1000
    t.clockCoverUntil=2000
    t.wake(t.previousWake+row.gapMs,due(row.nextStep),audio)
    assert.deepEqual(t.recentWakes.at(-1),row)
    if(i===1)for(const step of [317,318])assert.ok(!t.observeStep(due(step),audio))
  }
  t.clockCoverUntil=2000
  return t
}
test('Intel 319 replay buys one step and still records the remaining long stall',()=>{
  const audio=due(319)-trace[2].marginMs/1000
  for(const blocked of [true,false]){
    const t=warning()
    const read=n=>t.canRead(due(n),audio,score,grid.steps[n-1],null,false,blocked)
    assert.equal(read(319),!blocked)
    if(!blocked)assert.ok(!t.observeStep(due(319),audio))
    assert.ok(!read(320))
    const next=t.steps+1,now=due(319)-trace[3].marginMs/1000
    t.wake(t.previousWake+trace[3].gapMs,due(next),now)
    assert.ok(t.observeStep(due(next),now))
    t.restartAt(due(next),now)
    const [event]=t.restartLog().events
    assert.deepEqual([t.extraReads,event.step,event.gapMs,event.shiftMs],
      blocked?[0,319,1459.3,761.365]:[1,320,1459.3,636.365])
  }
})
test('no extra commitment across scene, loop, routing, record or queue limits',()=>{
  for(const [change,ports,write,late] of [[{position:0}],[{step:0}],[{queued:0}],[{resumeBars:[1]}],
    [{},{mode:'internal',buses:[],notes:true}],[{},null,true],[{},null,false,true]]){
    const t=warning(),next={...grid.steps[318],...change}
    assert.ok(!t.canRead(late ? .641 : .58,0,score,next,ports,write))
    assert.equal(t.extraReads,0)
  }
  const t=warning()
  t.cancelRollPair()
  assert.ok(!t.canRead(.58,0,score,grid.steps[318]))
})
