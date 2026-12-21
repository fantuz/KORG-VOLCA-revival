'use strict'
// Re-read all three archived exceptions independently of synthetic replays.
const assert=require('node:assert/strict')
const test=require('node:test')
require('./benchmark')
require('./timing_compare')
const rows=require('../docs/studio-2.23/Repeat-2.22-vs-2.23.json')
  .filter(r=>r.edition==='Studio 2.23')
const intel=rows.find(r=>r.job===156497422336&&r.balanced.lateVoices)
const apple=rows.find(r=>r.job===156497422347&&r.balanced.lateVoices)
const offset=rows.find(r=>r.job===156497422336&&r.live?.traceCheck?.state==='offset')
const C=StudioTimingCompare,B=StudioBenchmark
const fromFile=(r,mode)=>C.review(r)[0].pairs[0][mode]
const copy=()=>structuredClone(offset.live)
module.exports={intel,apple,offset}

if(require.main===module){
  test('Intel missed its first deadline during setup, Apple silicon entered step 3 overdue',()=>{
    const exceptions=rows.flatMap(r=>[r.balanced,r.live??r.stage])
      .filter(t=>t.lateVoices||t.traceCheck.state!=='aligned')
    assert.equal(exceptions.length,3)
    const i=fromFile(intel,'balanced'),a=fromFile(apple,'balanced')
    assert.deepEqual([intel.browser,i.rate,i.entry,i.events[0].readyMs,i.evidence.probes[0].setupMs],
      ['electron',44100,35,-5.635,40.635])
    const step3=a.events.find(e=>e.step===3)
    assert.deepEqual([apple.browser,a.rate,apple.balanced.markerTrace[1].wakeMs,step3.readyMs,step3.shiftMs],
      ['chromium',48000,102.2,-2.833,2.833])
    assert.deepEqual(i.evidence.deadlines,['late during setup',null])
    assert.deepEqual(a.evidence.deadlines,[null,'late entry'])
    for(const t of [i,a]){
      assert.deepEqual([t.trace.state,t.attacks,t.lateVoices,t.restarts],['aligned',6,1,0])
      assert.equal(t.evidence.opening.priorDriftFrames,0)
    }
    assert.deepEqual([i.evidence.opening.graphMs,i.evidence.opening.wavMs],[49.864,46.961])
    assert.deepEqual([a.evidence.opening.graphMs,a.evidence.opening.wavMs],[41.438,41.438])
  })

  test('all 20 observed Live attacks share the first displacement without assigning a single step',()=>{
    const before=copy()
    const t=fromFile(offset,'live')
    assert.deepEqual(t.trace,{state:'offset',unmatched:20,dueMinusAttackMs:115.511,mappedGapMs:-6.394})
    assert.deepEqual(t.evidence.opening,{state:'consistent',armFrame:5632,firstFrame:256,firstJumpSample:128,
      onsetFrame:7856,wavSample:2224,priorDriftFrames:5376,graphMs:50.431,wavMs:50.431,equalDrift:20,count:20})
    assert.deepEqual(t.evidence.probes.map(p=>[p.monitor.attack,p.wavPeak]),[[true,0],[true,0]])
    assert.equal(t.evidence.frameDelta,0)
    assert.ok(t.events.every(e=>e.deviation===null))
    assert.equal(t.attribution,'check alignment')
    assert.deepEqual(offset.live,before)
    const csv=C.startsCsv(C.review([intel,apple,offset]))
    for(const text of ['opening_firstJumpSample','late entry','late during setup',
      '"consistent","5632","256","128","7856","2224","5376","50.431","50.431","20","20"'])
      assert.ok(csv.includes(text),text)
  })

  test('an onset conflict and missing, censored or impossible clock maps cannot corroborate the graph',()=>{
    for(const mutate of [
      t=>t.firstSignal.sample++,t=>t.firstSignal.frame++
    ]){
      const t=copy()
      mutate(t)
      assert.deepEqual(B.openingClocks(t),{state:'conflict'})
      assert.equal(B.traceReport(t,20).state,'offset')
    }
    for(const mutate of [
      t=>delete t.firstSignal,t=>delete t.continuity.frameChanges,t=>t.continuity.frameChanges.pop(),
      t=>t.continuity.frameChanges[0][0]=0,t=>t.continuity.frameChanges.reverse(),
      t=>t.continuity.frames--,t=>t.continuity.firstFrame++,t=>t.continuity.driftFrames++,t=>t.continuity.jumpFrames--,
      t=>t.firstSignal.sample=0,t=>t.firstSignal.armFrame=t.firstSignal.frame+1,
      t=>t.attackMs[1]=t.attackMs[0],t=>t.attacks--,t=>t.referenceAttacks--,t=>t.status='incomplete'
    ]){
      const t=copy()
      mutate(t)
      assert.equal(B.openingClocks(t),undefined,mutate.toString())
    }
  })

  test('the boundary sample uses the new frame, subsequent movement stays visible',()=>{
    const t=copy(),c=t.continuity
    c.frameChanges=[[t.firstSignal.sample,t.firstSignal.frame],[4096,4096+c.firstFrame]]
    Object.assign(c,{jumps:2,driftFrames:0,jumpFrames:10752})
    assert.equal(B.openingClocks(t).equalDrift,1)
    c.frameChanges[0][0]++
    c.frameChanges[0][1]++
    assert.deepEqual(B.openingClocks(t),{state:'conflict'})
  })
}
