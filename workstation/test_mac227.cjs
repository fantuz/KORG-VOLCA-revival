'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const f of ['project','latency','mix','benchmark'])require('./'+f)
const intel=require('./mac-stalls-2.26.json')
const load=StudioBenchmark.denseFixture(true),song=StudioBenchmark.fixture(true)
const score=Score.timeline(song),steps=Score.timeline(load).steps
const round=v=>Math.round(v*1000)/1000
// A voice at a positive offset can only increase the implied work. The
// last roll was requeued, so measure from its shifted deadline.
const cost=r=>round(r.stepMs-r.minMarginMs+(r.restarted?intel.live.restartLog.events.find(e=>e.step===r.step).shiftMs:0))
const work=Object.fromEntries(intel.live.rolls.map(r=>[r.step,cost(r)]))
const details=steps.map(({scene,position},i)=>{
  const events=load.scenes[scene].flatMap((lane,track)=>{
    const at=Score.timeAt(load,track,position)
    return at===null?[]:Score.events(lane,track,at,at+7-position,{linked:load.linked})
  })
  const marker=score.steps[i]
  events.push(...Score.events(song.scenes[marker.scene][0],0,marker.position,14))
  return events.map(e=>e.offset)
})
// Preserve the 4-step budget and the real hit offsets. The aggregate report
// does not locate the exact stalled hit. Place the cost before the last eight
// voices of step 41, use the measured lower bounds on other sampled rolls,
// and model every unmeasured step as 2 ms. These are synthetic workloads.
function replay(enabled,phase=0,shock=work[41],repeat=false){
  const t=new StudioTiming()
  t.select('live')
  const first=t.begin({},load,steps[0])
  let now=0,due=first,j=0
  const metrics=[]
  for(let wake=0;j<steps.length;wake=Math.max(now,wake+(t.settings.poll+(wake?0:phase))/1000)){
    now=wake
    t.wake(now*1000,due,now)
    for(let budget=4;budget--&&j<steps.length&&due<now+t.horizon;){
      const step=j+1,entry=now
      const margin=round((due-now)*1000)
      if(t.observeStep(due,now))due=t.restartAt(due,now)
      const elapsed=t.stepTime(ticks=>score.secondsAt(j*24+ticks)-score.secondsAt(j*24))
      const before=t.lateVoices
      const delay=step===41?shock:work[step]
      for(const [i,offset] of details[j].entries()){
        now=entry+((step===41&&i<details[j].length-intel.live.rolls.find(r=>r.step===41).lateVoices?2:delay)??2)/1000
        t.observeVoice(due+elapsed(offset),now)
      }
      metrics.push({step,margin,late:t.lateVoices-before})
      due+=elapsed(24)
      t.previewNext(load,steps[++j])
      if(!enabled)t.rollCover=false
      if(!repeat)t.extraRoll=false // Keep the 2.26 and 2.27 comparison reproducible.
    }
  }
  return {steps:t.steps,voices:t.voices,late:t.lateVoices,restarts:t.restarts,early:t.rollCoverSteps,metrics}
}

test('the 2.26 longest wake and the missed attack are different events',()=>{
  const {live,balanced}=intel
  assert.equal(live.maxGapMs,571.8)
  assert.deepEqual(live.longestWake,{windowMs:208,nextStep:44,marginMs:207.208})
  assert.deepEqual(live.rolls.filter(r=>r.lateVoices).map(r=>[r.step,r.lateVoices]),[[41,8],[42,11]])
  assert.deepEqual([work[28],work[34],work[41],work[42]],[52.245,63.855,414.025,40.635])
  assert.equal(live.restartLog.events[0].gapMs,54.4)
  assert.equal(balanced.longestWake.nextStep,3)
  const [first]=balanced.markers
  assert.deepEqual([first.step,first.entryMs,first.readyMs,first.wakeMs],[1,35,-75.295,null])
})

test('a second roll under modeled Intel pressure keeps the grid in all eight poll phases',()=>{
  for(let phase=0;phase<8;phase++){
    const previous=replay(false,phase),now=replay(true,phase)
    for(const r of [previous,now])assert.deepEqual([r.steps,r.voices],[56,688])
    assert.deepEqual([previous.late,previous.restarts],[19,1])
    assert.deepEqual([now.late,now.restarts],[2,0])
    assert.deepEqual(now.metrics.slice(40,42).map(x=>x.late),[2,0])
    assert.ok(now.metrics[40].margin>390&&now.metrics[40].margin<=400)
    assert.ok(previous.metrics[40].margin<=208)
    const early=r=>r.metrics.filter(x=>x.margin>112).length
    assert.deepEqual([early(previous),early(now)],[47,48])
    const current=replay(true,phase,work[41],true)
    assert.deepEqual([current.steps,current.voices,current.late,current.restarts],[56,688,0,0])
    assert.ok(current.metrics[40].margin>424&&current.metrics[40].margin<=432)
    assert.ok(replay(true,phase,700,true).restarts,'a longer stall must remain visible')
  }
})

const local={mode:'internal',buses:[]}
const switches=[{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},null]

test('only a costly local Live roll extends already protected clusters, then the reserve expires',()=>{
  function warn({count=20,ms=52.245,mode='live',next=steps[6],io=local}={}){
    const t=new StudioTiming()
    t.select(mode)
    t.begin({})
    t.wake(0)
    t.observeStep(.2,0)
    for(let i=0;i<count;i++)t.observeVoice(.2,ms/1000)
    t.previewNext(load,next,io)
    return t
  }
  for(const options of [{count:15},{ms:49.999},{mode:'balanced'},{mode:'stage'},
    {next:{...steps[6],queued:1}},{next:{...steps[6],resumeBars:[{}]}}])
    assert.equal(warn(options).recentRoll,null)
  const t=warn()
  for(let n=1;n<=8;n++){
    assert.ok(t.recentRoll)
    t.observeStep(1,.9)
    t.previewNext(load,steps[n===2?1:5])
    if(n===2)assert.equal(t.rollCover,false)
  }
  assert.equal(t.recentRoll,null)
  assert.match(t.report(),/busy steps protected after costly rolls/)
  for(const flags of switches){
    const u=warn()
    u.wake(70,null,null,{...local,...flags},!flags)
    assert.equal(u.recentRoll,null)
    assert.equal(u.rollCover,false)
  }
  const expired=warn()
  expired.wake(1600)
  assert.equal(expired.recentRoll,null)
  const stop=warn()
  stop.restartAt(.5,.6)
  assert.equal(stop.recentRoll,null)
})

const apple=require('./timing-2.26.json').minutes.find(r=>r.host==='Apple silicon'&&r.report.workload==='reference').report
function beforeGap(enabled=true){
  const t=new StudioTiming()
  t.begin({})
  let wall=0,audio=0
  t.sampleClock(0,0)
  // Take just the recorded samples before step 107. The intervening
  // callback placements and work distribution are unknown.
  for(const [ms,progress] of apple.before20.slice(0,14)){
    wall+=ms;audio+=progress/1000
    while(t.steps<106&&t.steps*14.25/106<audio)t.observeStep(audio,audio)
    t.sampleClock(wall,audio)
    if(!enabled)t.clockCoverUntil=null
  }
  return {t,wall,audio}
}
test('the Apple silicon clock samples arm protection before the late sparse attack',()=>{
  const {stall}=apple
  assert.deepEqual([stall.step,stall.entryMs,stall.marginMs,stall.wakeMs],[107,-3,-157.667,242.4])
  const setup=(stall.entryMs-stall.marginMs)/1000
  const due=.035+apple.late[0].dueMs/1000
  const entry=due-stall.entryMs/1000
  for(const enabled of [false,true]){
    const {t,wall,audio}=beforeGap(enabled)
    assert.equal(t.horizon,enabled?.4:.075)
    // Put a 242.4 ms gap so that a normally moving audio clock returns
    // exactly 3 ms past the deadline. Vary the preceding poll phase.
    for(let phase=0;phase<20;phase++){
      const {t}=beforeGap(enabled)
      let now=audio+phase/1000
      while(now+t.horizon<=due&&now<entry) {
        now=Math.min(entry-stall.wakeMs/1000,now+.020)
        if(now+t.horizon<=due&&now===entry-stall.wakeMs/1000)now=entry
      }
      t.wake(wall+(now-audio)*1000,due,now)
      t.observeStep(due,now)
      t.observeVoice(due,now+setup)
      assert.equal(t.lateVoices,enabled?0:1)
      if(enabled)assert.ok(t.minMarginMs>220)
      else assert.equal(round(t.minMarginMs),stall.marginMs)
    }
  }
})

test('clock protection ends on expiry, device changes, discontinuity and manual scene launches',()=>{
  for(const flags of switches){
    const {t,wall,audio}=beforeGap()
    t.wake(wall+10,15,audio+.01,{...local,...flags},!flags)
    assert.equal(t.clockCoverUntil,null)
  }
  for(const reason of ['expiry','scene','backwards','restart','stop']){
    const {t,wall,audio}=beforeGap()
    if(reason==='expiry')t.sampleClock(t.clockCoverUntil,audio+(t.clockCoverUntil-wall)/1000)
    if(reason==='scene')t.previewNext(song,{...score.steps[0],queued:3})
    if(reason==='backwards')t.sampleClock(wall+20,audio-.02)
    if(reason==='restart')t.restartAt(10,10.2)
    if(reason==='stop')t.begin({})
    assert.equal(t.clockCoverUntil,null)
  }
})

test('Balanced can prepare the first Bass during its original cold wait without changing the deadline',()=>{
  const t=new StudioTiming(),s=StudioBenchmark.fixture(),next=Score.cursor(s)
  const ctx={},voices={prepareBass(){this.prepared=true}}
  for(const flags of switches)assert.equal(t.bassStock(voices,ctx,s,next,{...local,...flags},!flags),undefined)
  const stock=t.bassStock(voices,ctx,s,next,local)
  assert.equal(voices.prepared,undefined)
  stock.prepareOpening()
  assert.ok(voices.prepared)
  assert.equal(t.begin(ctx,s,next,local),.035)
  t.observeStep(.035,0)
  assert.ok(t.openingTag)
  assert.equal(t.openingScene,null)
  t.observeStep(.2,.15)
  assert.equal(t.openingTag,undefined)
  assert.equal(t.bassStock(voices,ctx,s,next,local),undefined)
})
