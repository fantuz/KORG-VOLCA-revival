'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+file)
const {session,setupTrace,parse,csv}=StudioLongRehearsal
const band=session('balanced',8).repeat(StudioBenchmark.denseFixture(true))
const score=session('balanced',8).repeat(StudioBenchmark.fixture(true))
const grid=Score.timeline(band),probe=Score.timeline(score)
const arm=require('./timing-2.29.json').minutes.find(row=>
  row.host==='Apple silicon'&&row.source==='Chromium'&&row.report.workload==='dense').report
const intel=require('./intel-2.29.json').results[1].minute
const step=n=>grid.steps[n-1]
const due=(n,offset=0)=>grid.secondsAt((n-1)*24+offset)
const round=x=>Math.round(x*1000)/1000
const events=grid.steps.map(({scene,position},k)=>{
  const hits=[]
  const add=(song,{scene,position},remaining,marker)=>{
    for(const [i,lane] of song.scenes[scene].entries()){
      const n=Score.timeAt(song,i,position)
      if(n===null)continue
      for(const hit of Score.events(lane,i,n,n+remaining,{linked:song.linked}))
        hits.push({track:i+1,note:hit.note,offset:hit.offset,marker})
    }
  }
  add(band,{scene,position},7-position,false)
  add(score,probe.steps[k],grid.steps.length-k-1,true)
  return hits
})
const route={mode:'internal',buses:[]}
function ready(n,mode='balanced'){
  const t=new StudioTiming()
  t.select(mode)
  for(let i=1;i<n;i++){
    t.observeStep(due(i),due(i)-.070)
    for(const hit of events[i-1])t.observeVoice(due(i,hit.offset),due(i)-.070)
    t.previewNext(band,step(i+1))
  }
  return t
}

test('Apple silicon step 146 keeps the original 20 backing hits before note 43',()=>{
  const hits=events[145],late=arm.late[0]
  assert.deepEqual([hits.length,hits.at(-1),late.step,late.stepMs,late.marginMs],
    [21,{track:1,note:43,offset:0,marker:true},146,122.167,-29.833])
  const entry=due(146)-late.stepMs/1000
  const prior=entry-late.wakeMs/1000
  const cost=(late.stepMs-late.marginMs)/1000
  for(const before of [true,false]){
    const t=ready(146)
    if(before)t.fillPreview=false
    assert.equal(t.horizon,before?.208:.400)
    // Only the final wake is known. Assume a steady clock, all backing
    // voices ready immediately and the same 152 ms to finish the probe.
    t.wake(0,due(146),prior)
    let at=prior
    if(!t.canRead(due(146),at,band,step(146))){
      at=entry
      t.wake(late.wakeMs,due(146),at)
    }
    assert.equal(t.observeStep(due(146),at),false)
    for(const note of hits)t.observeVoice(due(146,note.offset),at+(note.marker?cost:0))
    assert.equal(t.stepVoices,21)
    assert.equal(t.lateVoices,before?1:0)
    assert.equal(round((due(146)-at-cost)*1000),before?-29.833:72.267)
  }
})

function traceIntel(before){
  const t=ready(93)
  const readings=intel.restartLog.wakes[0],timeline=[]
  t.previousWake=0
  let wall=0,n=93
  for(const w of readings){
    if(n>95)break
    let now=due(93)-w.marginMs/1000
    wall+=w.gapMs
    t.wake(wall,due(n),now)
    if(before)t.tailUntil=null
    // Preserve the measured 23.22 ms between steps 93 and 94. Use the
    // five observed readiness times, without guessing their cause.
    while(n<=95&&t.canRead(due(n),now,band,step(n))){
      const restart=t.observeStep(due(n),now)
      const when=restart?t.restartAt(due(n),now):due(n)
      const hits=events[n-1]
      for(const [i,hit] of hits.entries()){
        const lag=n===94&&i>=2?(intel.stall.entryMs-intel.late[i-2].marginMs)/1000:0
        timeline.push([n,hit.track,hit.note,hit.offset])
        t.observeVoice(when+due(n,hit.offset)-due(n),now+lag)
      }
      t.previewNext(band,step(++n))
      if(n===94)now+=.02322
      if(n===95)now+=.557279
    }
  }
  return {t,timeline}
}
test('Intel 94–95 replay isolates residual lateness from a restart',()=>{
  assert.deepEqual(intel.late.map(hit=>[hit.track,hit.note,hit.offsetTicks]),
    events[93].slice(2).map(h=>[h.track,h.note,h.offset]))
  const old=traceIntel(true),next=traceIntel(false)
  assert.deepEqual(old.timeline,next.timeline)
  assert.deepEqual([old.t.lateVoices,round(old.t.minMarginMs),old.t.restarts],[5,-386.785,1])
  assert.deepEqual(old.t.restartLog().events,intel.restartLog.events)
  assert.deepEqual([next.t.tailSteps,next.t.lateVoices,round(next.t.minMarginMs),next.t.restarts],[2,5,-79.12,0])
})

test('the Balanced windows stop at manual launches, port changes and transport boundaries',()=>{
  for(const n of [93,146]){
    const prime=()=>{
      const t=ready(n)
      t.wake(0,due(n),due(n)-.41)
      t.wake(64,due(n),due(n)-.36)
      assert.equal(t.horizon,n===93?.512:.4)
      return t
    }
    for(const path of [{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},null]){
      const t=prime()
      t.wake(84,due(n),due(n)-.34,{...route,...path},!path)
      assert.equal(t.fillPreview,false)
      assert.equal(t.tailUntil,null)
    }
    for(const event of [{queued:1},{resumeBars:[{}]}]){
      const t=prime()
      t.previewNext(band,{...step(n),...event})
      assert.equal(t.tailUntil,null)
      assert.equal(t.fillPreview,false)
    }
    for(const mode of ['live','stage']){
      const t=ready(n,mode)
      assert.equal(t.fillPreview,false)
      assert.equal(t.afterPair,false)
    }
    const t=prime()
    if(n===93){
      for(const ms of [94,124,154,184,214])t.wake(ms,due(n),due(n)-.36+(ms-64)/1000)
      assert.equal(t.tailUntil,null)
    }
    t.begin({})
    assert.equal(t.horizon,.075)
  }
})

function synthetic(){
  const trace=setupTrace(),source=structuredClone(arm)
  for(const [i,hits] of events.entries()){
    const delayed=i===145
    trace.begin(i,0,delayed?122.167:100)
    let at=0
    for(const h of hits)if(!h.marker)trace.voice(i,null,at+=.0002)
    trace.meterIn(i,at)
    trace.meterOut(i,at+=.001)
    if(hits.at(-1).marker)trace.voice(i,at+.0002,delayed?.152:at+.001)
    trace.end(i)
  }
  source.setup=trace.finish({fillSteps:6,tailSteps:4,lateHistory:source.late})
  return source
}

test('setup profile stays bounded, validates imports and keeps CSV columns aligned',()=>{
  assert.equal(events.flat().length,5504)
  const r=synthetic()
  assert.equal(r.setup.peakStep,146)
  assert.deepEqual(r.setup.rows.map(v=>v.step),[94,95,146])
  assert.deepEqual(parse(JSON.stringify(r)),r)
  assert.deepEqual(parse(JSON.stringify(arm)),arm)
  const rows=csv(r).trim().split('\r\n')
  assert.ok(rows.every(row=>row.split(',').length===rows[0].split(',').length))
  assert.ok(rows.some(row=>row.includes('"probe-out"')))
  for(const change of [
    s=>s.peakStep=94,s=>s.tailSteps=-1,s=>s.rows.pop(),
    s=>s.rows[1].voiceMs.push(1),s=>s.rows[0].reference='private',
    s=>s.rows[0].voiceMs[1]=-1,s=>s.rows[0].meterOutMs=.001,
    s=>s.rows[2].probeInMs=null,s=>s.rows[2].probeOutMs=153
  ]){
    const bad=structuredClone(r)
    change(bad.setup)
    assert.throws(()=>parse(JSON.stringify(bad)))
  }
})
