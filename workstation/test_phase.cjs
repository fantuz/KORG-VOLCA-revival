'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
for(const name of ['project','latency','benchmark','long_rehearsal'])require('./'+name)

const archive=require('./rehearsals-2.19.json')
const saved=host=>archive.find(r=>r.host===host&&r.report.restarts).report
const map=Score.timeline(StudioLongRehearsal.session('live',8).repeat(StudioBenchmark.fixture(true)))
const ports={mode:'internal',buses:[]}
const normal=ticks=>ticks/192
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
function arm(mode='live',steps=16){
  const t=new StudioTiming()
  t.select(mode);t.begin({})
  for(let i=0;i<steps;i++)assert.equal(t.observeStep(i,i-.02),false)
  return t
}
function stall(t,late=.09,routes=ports,write=false){
  assert.equal(t.observeStep(20,20+late),true)
  const next=t.restartAt(20,20+late,routes,write)
  close(next,20+late+t.settings.lead)
}

test('Live restart has an unchanged lead, retains the miss and corrects only local playback',()=>{
  for(const [mode,steps,routes,write,late] of [
    ['stage'],['balanced'],['live',15],['live',16,ports,true],['live',16,ports,false,.21],
    ...[{notes:true},{mode:'send'},{mode:'follow'},{input:{}},{output:{}},{buses:[{}]}]
      .map(route=>['live',16,{...ports,...route}])
  ]){
    const t=arm(mode,steps)
    stall(t,late,routes,write)
    assert.equal(t.stepTime(normal),normal)
    assert.deepEqual([t.restarts,t.late,t.recovery],[1,1,null])
  }
  const t=arm()
  stall(t)
  const before=t.stepTime(normal)
  close(before(24),.125-.0625/40)
  assert.match(t.report(),/Live restart shift 102.0 ms/)
  t.reset()
  close(t.stepTime(normal)(24),before(24))
  assert.equal(t.observeStep(21,21),false)
  t.stepTime(normal,{...ports,input:{}})
  assert.equal(t.stepTime(normal),normal,'removing the route cannot resume a pending correction')
})

test('another stall cancels recovery, a new start never inherits the old shift',()=>{
  const t=arm()
  stall(t)
  for(let i=0;i<21;i++){t.stepTime(normal);t.observeStep(22+i,22+i)}
  stall(t)
  assert.equal(t.stepTime(normal),normal)
  assert.deepEqual([t.restarts,t.late],[2,2])
  for(let i=0;i<16;i++)t.observeStep(45+i,45+i)
  stall(t)
  assert.notEqual(t.stepTime(normal),normal)
  t.begin({})
  assert.equal(t.stepTime(normal),normal)
  stall(t)
  assert.equal(t.stepTime(normal),normal)
  const routed=arm()
  stall(routed)
  routed.wake(2000,2.01,2,{...ports,output:{}})
  assert.equal(routed.stepTime(normal),normal)
})

test('step durations stay above the tempo floor, including gates and later edits across boundaries',()=>{
  const t=arm()
  stall(t)
  const first=t.stepTime(k=>k/384)
  close(first(24),.0625)
  close(t.recovery.remaining,.102)
  const fast=Score.make()
  fast.bpm=40
  fast.timing=[{bar:1,tick:0,meter:'3/16'},{bar:1,tick:12,us:250000},{bar:1,tick:60,us:600000}]
  const {loopTime}=Score.timeline(fast)
  let when=0,initial
  for(let tick=0;tick<24*100;tick+=24){
    const local=k=>loopTime(tick+k)-loopTime(tick)
    const elapsed=t.stepTime(local)
    initial??=elapsed
    close(initial(tick),when)
    for(let k=1;k<=24;k++){
      const slice=elapsed(k)-elapsed(k-1),base=local(k)-local(k-1)
      assert.ok(slice>=1/384-1e-9&&slice>=base*(1-1/48)-1e-9&&slice<=base+1e-9)
    }
    when+=elapsed(24)
    assert.ok(t.recovery.remaining>=0&&t.recovery.remaining<=.102+1e-9)
    t.observeStep(when,when-.024)
  }
  close(t.recovery.remaining,0)
  close(when,loopTime(2400)-.102)
  assert.equal(t.stepTime(normal),normal)
})

// Keep the actual first deadlines and original hits. A missing late event
// means a block-level residual is a model input, never an exact event log.
function replay(target,shiftMs,voiceDelay=0){
  const t=arm('live',0)
  let due=0,settled=null,markers=0,peak=0
  for(let i=0;i<map.steps.length;i++){
    const base=map.secondsAt(24*i)
    const now=i+1===target?due+shiftMs/1000-t.settings.lead:due-.024
    if(t.observeStep(due,now))due=t.restartAt(due,now)
    if(t.recovery&&settled===null&&Math.abs(due-base)<1e-9)settled=i+1
    assert.ok(due>=base-1e-9)
    const elapsed=t.stepTime(k=>map.secondsAt(i*24+k)-base)
    const delay=i+1===target?voiceDelay/1000:0
    if(delay)t.observeVoice(due,due+delay)
    if([0,2,5,8,11].includes(i%14)){
      t.observeVoice(due,delay?due+delay:now)
      peak=Math.max(peak,due+delay-base)
      markers++
    }
    due+=elapsed(24)
  }
  assert.deepEqual([markers,t.late,t.restarts,t.lateVoices],[160,1,1,voiceDelay?2:0])
  close(due,map.seconds)
  assert.equal(t.recovery.remaining,0)
  return {settled,peak}
}

test('step 373 retains the late ordinary voice and probe, then rejoins the score',()=>{
  const [note,probe]=saved('Apple silicon').late
  assert.deepEqual([note.step,note.source,probe.step,probe.source],[373,'ordinary',373,'probe'])
  const shift=probe.dueMs-1000*map.secondsAt((probe.step-1)*24)
  close(shift,98.333)
  close(shift,12-probe.stepMs)
  const result=replay(probe.step,shift,probe.shiftMs)
  close(result.peak,.123666)
  assert.ok(result.settled>373&&result.settled<=448)
})

test('all 56 possible placements of the Intel block 6 restart regain phase without extra markers',()=>{
  const r=saved('Intel Mac Electron')
  assert.deepEqual([r.blocks[5].restarts,r.late.length,r.maxGapMs,r.maxResidualMs],[1,0,462,105.714])
  for(let step=281;step<=336;step++){
    const {settled}=replay(step,r.maxResidualMs)
    assert.ok(settled>step&&settled<=448)
  }
})
