'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','benchmark','long_rehearsal'])require('./'+name)
const {minutes}=require('./timing-2.27.json')
const apple=minutes.find(m=>m.host==='Apple silicon'&&m.source==='Chromium'&&m.report.workload==='reference').report
const intel=minutes.find(m=>m.host==='Intel Mac'&&m.source==='Chromium'&&m.report.workload==='dense').report
const base=StudioBenchmark.fixture(true),dense=StudioBenchmark.denseFixture(true)
const {steps}=Score.timeline(dense)
const local={mode:'internal',buses:[]}
const routes=[{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},null]

test('one plan alternates identical workload and mode orders on both renderers',()=>{
  for(const [platform,arch,pairs] of [['darwin','arm64',9],['darwin','x64',12],['win32','x64',9]]){
    const plan=StudioBenchmark.matchedPlan(platform,arch)
    assert.equal(plan.length,pairs)
    for(const [i,row] of plan.entries()){
      const alternate=i===6||i===7?'stage':'live'
      assert.deepEqual(row,{first:i%2?alternate:'balanced',alternate,dense:i>=4,sustained:i>=8})
    }
  }
})

// The old reports retain adjacent clock samples and maximum callback gaps
// per block. Exact placement inside an interval and queue depth are unknown.
// Feed the measured intervals directly. Place the block 2 and 3 Apple
// maxima inside those blocks. Intervening ordinary polls supply no alarms.
function before(r){
  const t=new StudioTiming()
  const guide=Score.timeline(StudioLongRehearsal.session('balanced',8).repeat(base))
  const due=i=>guide.secondsAt(i*24)+(r===apple?.035:.128)
  t.begin({})
  let wall=0,audio=0
  const intervals=r===apple?r.before20.slice(0,23):r.after20.slice(0,18)
  if(r===intel)for(const c of r.clocks.slice(0,5)){
    wall+=c.playbackMs
    audio+=c.audioClockMs/1000
  }
  t.sampleClock(wall,audio)
  function advance(to){
    while(due(t.steps)<=to){
      const start=due(t.steps)
      t.observeStep(start,start)
    }
  }
  for(const [i,[elapsed,delta]] of intervals.entries()){
    // Each gap ends 500 ms into its chosen interval.
    if(r===apple&&(i===12||i===18)){
      const gap=r.clocks[i===12?1:2].maxGapMs
      t.previousWake=wall+500-gap-20
      for(const offset of [500-gap,500]){
        const now=audio+delta/1000*offset/elapsed
        advance(now)
        t.wake(wall+offset,due(t.steps),now)
      }
    }
    wall+=elapsed
    audio+=delta/1000
    advance(audio)
    t.sampleClock(wall,audio)
  }
  return {t,wall,audio,due}
}

// Both measured restart callbacks coincide with the end of an interval.
// Construct a possible *previous* wake, then vary the earlier polling phase.
// Intel's audio advance during the final wall gap is a model assumption.
function replay(r,priorMargin,phase,legacy){
  const {t,wall,audio,due}=before(r)
  const event=r.restartLog.events[0]
  const [duration,change]=r===apple?r.before20[23]:r.after20[18]
  const stop=wall+duration,entry=audio+change/1000
  const preceding=stop-event.gapMs
  const prior=due(event.step-1)-priorMargin/1000
  assert.ok(Math.abs((entry-due(event.step-1))*1000-event.lateMs)<.01)
  // Bridge the measured anchor to the chosen position with ordinary polls.
  // Keep the major gap out of this interpolation.
  const readings=[]
  const beat=()=>due(t.steps)
  function poll(stamp,now){
    t.wake(stamp,beat(),now)
    if(legacy)t.fastLossUntil=t.gapCoverUntil=null
    for(let budget=4;budget--&&beat()<now+t.horizon;){
      const when=beat()
      const restart=t.observeStep(when,now)
      const actual=restart?t.restartAt(when,now):when
      readings.push({step:t.steps,margin:(when-now)*1000})
      // At Apple step 183 the isolated probe took another 96 ms to set
      // up after entry. Keep that cost even when scheduling it earlier.
      if(t.steps===event.step&&r===apple)t.observeVoice(actual,now+.096)
      if(t.steps===event.step)return true
    }
  }
  // The preceding wake in the sparse trace is 141.6 ms ahead. Its
  // observed 355.6 ms gap covers 214 ms beyond the deadline.
  t.previousWake=wall
  for(let stamp=wall+phase;stamp<preceding;stamp+=20)
    if(poll(stamp,audio+(prior-audio)*(stamp-wall)/(preceding-wall)))break
  if(t.steps<event.step)poll(preceding,prior)
  if(t.steps<event.step)poll(stop,entry)
  assert.equal(t.steps,event.step)
  return {t,attack:readings.at(-1)}
}

test('2.27 Apple reference and Intel dense replay keep the observed restart separate from the maximum gap',()=>{
  assert.equal(apple.restartLog.events[0].step,183)
  assert.deepEqual([intel.restartLog.events[0].step,intel.restartLog.events[0].gapMs,intel.maxGapMs],[416,409.9,576.3])
  for(let phase=0;phase<20;phase++)for(const r of [apple,intel]){
    const margin=r===apple?141.6:401+phase
    const old=replay(r,margin,phase,true),current=replay(r,margin,phase,false)
    assert.equal(old.t.restarts,1)
    const [original]=old.t.restartLog().events
    for(const key of ['step','gapMs','lateMs','shiftMs'])
      assert.ok(Math.abs(original[key]-r.restartLog.events[0][key])<.01,key)
    assert.equal(old.t.lateVoices,r.lateVoices)
    assert.equal(current.t.restarts,0)
    assert.ok(current.attack.margin>=margin-.001)
    if(r===apple)assert.equal(current.t.lateVoices,0)
  }
  assert.equal(replay(intel,459,5,false).t.restarts,1,'larger stalls remain visible')
})

test('extended queues expire and cancel on MIDI, editing, manual launches and restarts',()=>{
  for(const r of [apple,intel]){
    const window=r===apple?.400:.448
    for(const flags of routes){
      const {t,wall,audio,due}=before(r)
      assert.equal(t.horizon,window)
      t.wake(wall+20,due(t.steps),audio+.02,{...local,...flags},!flags)
      assert.ok(t.horizon<window)
    }
    for(const reason of ['scene','reset','restart','expiry']){
      const {t,wall,audio,due}=before(r)
      if(reason==='scene')t.previewNext(dense,{...steps[0],queued:3})
      if(reason==='reset')t.begin({})
      if(reason==='restart')t.restartAt(2,2.1)
      if(reason==='expiry')for(let n=20;n<=10200;n+=20)t.wake(wall+n,due(t.steps),audio+n/1000)
      assert.ok(t.horizon<window,reason)
    }
  }
})

test('restart diagnostics keep the last four real wake depths, validate imports and survive CSV',()=>{
  for(const source of [apple,intel]){
    const r=structuredClone(source)
    assert.deepEqual(StudioLongRehearsal.review(r),source)
    const t=new StudioTiming(),e=r.restartLog.events[0]
    t.begin({})
    const start=e.step
    for(let i=1;i<e.step-3;i++)t.observeStep(i,i)
    // Reproduce a count of three, two, one, zero future steps at the
    // beginning of four callbacks, in a separate diagnostic fixture.
    t.wake(0,start-.3,start-.33)
    for(const offset of [.3,.2,.1])t.observeStep(start-offset,start-.33)
    for(const [wall,time] of [[20,-.31],[120,-.21],[220,-.11],[220+e.gapMs,e.lateMs/1000]])
      t.wake(wall,start,start+time)
    t.observeStep(start,start+e.lateMs/1000)
    t.restartAt(start,start+e.lateMs/1000)
    const wakes=t.restartLog(true).wakes
    assert.deepEqual(wakes[0].map(w=>w.depth),[3,2,1,0])
    assert.match(t.report(),/At wake · 0 future steps/)
    r.restartLog.wakes=wakes
    assert.deepEqual(StudioLongRehearsal.parse(JSON.stringify(r)),r)
    const rows=StudioLongRehearsal.csv(r).trim().split('\r\n').map(row=>row.split(','))
    assert.equal(rows.filter(row=>row[0]==='"wake"').length,4)
    assert.ok(rows.every(row=>row.length===rows[0].length))
    for(const bad of [{depth:-1},{depth:99},{marginMs:1},{windowMs:432},{gapMs:1},{raw:42}]){
      const broken=structuredClone(r)
      Object.assign(broken.restartLog.wakes[0].at(-1),bad)
      assert.throws(()=>StudioLongRehearsal.review(broken))
    }
    assert.equal(t.restartLog().wakes,undefined)
    t.begin({})
    assert.equal(t.restartLog(true).wakes,undefined)
  }
})
