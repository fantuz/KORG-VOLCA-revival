'use strict'
// Replay timestamp evidence only. Neither browser playback nor a WAV is needed.
const test=require('node:test')
const assert=require('node:assert/strict')
require('./benchmark')
require('./timing_compare')
const B=StudioBenchmark,C=StudioTimingCompare
const archived=require('../docs/studio-2.23/Repeat-2.22-vs-2.23.json').find(r=>
  r.job===156497422336&&r.edition==='Studio 2.23'&&r.live?.traceCheck?.state==='offset').live
const {firstFrame,frameChanges:[[at,frame]]}=archived.continuity
const jump=frame-firstFrame-at

// Isolate the original first block jump. Keep its frame count at both rates,
// so changing the rate must change the offset in milliseconds. The 48 kHz
// case is a controlled replay, not another observation on the Intel host.
function replay(rate,kind){
  const displaced=kind==='offset'||kind==='missing'
  const frames=rate*8
  const continuity={firstFrame,frames,jumps:displaced?1:0,frameChanges:displaced?[[at,frame]]:[],
    jumpFrames:displaced?jump:0,driftFrames:displaced?jump:0}
  const trace=archived.markerTrace.map(({step,dueMs},i)=>({
    step,dueMs:dueMs-archived.markerTrace[0].dueMs+archived.leadMs+(displaced?jump*1000/rate:0),
    shiftMs:kind==='late'&&i===2?80.5:0
  }))
  const attacks=archived.attackMs.map((ms,i)=>({
    ms:ms+trace[i].shiftMs+(kind==='gap'&&i>=10?140:0),db:-10
  })).filter((_,i)=>kind!=='missing'||(i!==0&&i!==2))
  const ref={attacks:archived.referenceMs.map(ms=>({ms,db:-10}))}
  const result=B.compare({rate,frames,trace,attacks,continuity},ref,true)
  if(displaced){
    const sample=Math.round(attacks[0].ms*rate/1000)
    result.firstSignal={sample,frame:firstFrame+jump+sample,armFrame:archived.firstSignal.armFrame}
  }
  return {...result,steps:56,late:0,restarts:0,leadMs:archived.leadMs,startupMs:archived.startupMs,
    maxGapMs:archived.maxGapMs,lateVoices:kind==='late'?1:0}
}

for(const rate of [44100,48000])for(const first of ['balanced','live']){
  for(const kind of ['offset','missing','gap','late']){
    test('sustained alignment · '+rate+' Hz · '+first+' first · '+kind,()=>{
      const pair={format:'studio-timing/1',workload:'sustained',first}
      for(const mode of first==='live'?['live','balanced']:['balanced','live'])
        pair[mode]=replay(rate,mode==='live'?kind:'control')
      const before=structuredClone(pair)
      const [group]=C.review(pair)
      const {live,balanced}=group.pairs[0]
      const summary=C.byOrder(group).find(r=>r.mode==='live')
      assert.deepEqual([summary.first,summary.rate,summary.total,summary.expected],[first,rate,1,20])
      assert.equal(balanced.trace.state,'aligned')
      assert.deepEqual(pair,before)
      if(kind==='missing'){
        // An intact clock map cannot recover an absent detection.
        assert.deepEqual([live.trace.state,live.status,live.attacks],['missing','incomplete',18])
        assert.deepEqual([summary.good,summary.missing,summary.worst],[0,1,null])
        assert.equal(live.trace.mappedGapMs,undefined)
        assert.equal(B.openingClocks(pair.live),undefined)
        assert.equal(pair.live.maxResidualMs,undefined)
      }else if(kind==='offset'){
        assert.deepEqual([live.trace.state,live.attacks,summary.offsets],['offset',20,1])
        const opening=B.openingClocks(pair.live)
        assert.deepEqual([opening.firstFrame,opening.firstJumpSample,opening.priorDriftFrames,
          opening.equalDrift],[256,128,5376,20])
        assert.ok(Math.abs(live.trace.dueMinusAttackMs-live.trace.mappedGapMs-jump*1000/rate)<.002)
        assert.equal(live.worst,balanced.worst)
        if(rate===archived.rate){
          assert.deepEqual(pair.live.attackMs,archived.attackMs)
          assert.deepEqual(pair.live.markerTrace.map(m=>+m.dueMs.toFixed(3)),archived.markerTrace.map(m=>m.dueMs))
          assert.deepEqual(live.trace,archived.traceCheck)
        }
      }else if(kind==='gap'){
        assert.deepEqual([live.trace.state,live.trace.unmatched,summary.loose],['unmatched',10,1])
        assert.ok(live.worst>=70)
      }else{
        assert.deepEqual([live.trace.state,live.marker,summary.lateVoices],['aligned',3,1])
        assert.ok(Math.abs(live.worst-80.5)<.3)
      }
      if(kind!=='late')assert.ok(live.events.every(e=>e.deviation===null))
    })
  }
}
