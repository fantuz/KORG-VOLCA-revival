// Run from the checkout with node workstation/check_release230.cjs. No hardware required.
'use strict'
const assert=require('node:assert/strict')
require('./project')
require('../recovery/rig')
for(const name of ['tribe_sync','latency','benchmark','long_rehearsal'])require('./'+name)
const study=require('./timing-2.30.json')
const intel=require('./intel-2.30.json')
const locks=require('./windows-2.30.json')
const receipts=require('./installations-2.30.json')
const clips=require('./recordings-2.30.json')
const sum=(a,k)=>a.reduce((s,v)=>s+v[k],0)
const median=values=>{
  assert.ok(values.length>0&&values.every(Number.isFinite))
  const v=values.slice().sort((a,b)=>a-b)
  return +((v[(v.length-1)>>1]+v[v.length>>1])/2).toFixed(2)
}
assert.deepEqual(TribeSync.openFile(JSON.stringify(clips)),TribeSync.examplePair())
const panel=unit=>TribeSync.comparePanel(clips.earlier,clips.later,unit)
assert.deepEqual(panel('A')[1],{state:'Uncertain',common:4})
assert.deepEqual(panel('A')[2],{state:'Changed',forced:['Hat']})
assert.deepEqual(panel('B')[2],{state:'Changed',forced:[]})
const {passes,stalls,simulatedReceiver,longReceiver,studioDense,observer}=study.monotribePages
assert.deepEqual([sum(passes,'turns'),sum(passes,'loadBursts'),sum(passes,'missedSamples'),
  sum(passes,'wrongPitch'),sum(passes,'echoes')],[128,232,0,0,0])
assert.equal(stalls.length,5)
for(const t of stalls){
  const n=t.mode==='follower'&&t.triggerPulse===228?5:8
  assert.deepEqual([t.attacks,t.releases,t.missedFrames,t.wrongPitch,t.clockEchoes],[n,n,0,0,0])
}
assert.equal(longReceiver.length,4)
for(const t of [...simulatedReceiver,...longReceiver]){
  assert.deepEqual(t.attacks,t.releases)
  assert.deepEqual([t.pending,t.wrongPitch,t.missedFrames],[0,0,0])
  assert.equal(t.processedDuringPause,t.dueDuringPause)
  assert.equal(t.queuedBeforePause,t.dueDuringPause)
}
const replays=longReceiver.filter(t=>t.action==='replay')
assert.deepEqual(replays.map(t=>[t.attacks.length,t.start,t.stop,t.clock,t.audioEndMs,t.dueDuringPause]),
  [[8,1,1,366,0,96],[8,1,1,366,0,87]])
assert.equal(longReceiver.find(t=>t.action==='cancel').afterStop,0)
const loss=longReceiver.find(t=>t.action==='dropout')
assert.deepEqual([loss.attacks.length,loss.audioAfterPulseMs,loss.workerAfterPulseMs],[5,251.189,1205.795])
assert.deepEqual([observer.pairs,observer.complete,observer.clockChecksPerTake],[20,true,896])
const short=study.jobs.flatMap(j=>j.short)
assert.deepEqual([study.jobs.length,sum(short,'n'),sum(short,'ref')],[4,192,1600])
const minutes=study.minutes.map(m=>m.report)
assert.deepEqual([minutes.length,sum(minutes,'referenceAttacks')],[8,1280])
assert.deepEqual([sum(short,'attacks'),sum(short,'late'),sum(short,'restarts')],[1600,0,0])
assert.deepEqual([sum(minutes,'attacks'),sum(minutes,'lateVoices'),sum(minutes,'restarts')],[1280,0,0])
assert.equal(Math.max(...minutes.map(r=>r.maxResidualMs)),.295)
for(const report of [...minutes,studioDense]){
  StudioLongRehearsal.parse(JSON.stringify(report))
  assert.equal(!!report.setup,report.workload==='dense')
}
for(const job of study.jobs.filter(j=>j.matched)){
  const live=job.matched.filter(t=>t.mode==='live')
  for(const [i,runtime] of ['electron','chromium'].entries()){
    const row=job.short.find(s=>s.runtime===runtime&&s.mode==='live')
    assert.equal(live.length,row.n)
    assert.equal(median(live.map(t=>t.actionToAudioMs[i])),row.first)
  }
}

const combined={desktop:[],chromium:[]}
const candidate=require('./intel-candidate-2.30.json')
const reverse=require('./intel-reverse-2.30.json')
for(const [comparison,old,next] of [[intel,'2.28','2.29'],[candidate,'2.29','2.30'],[reverse,'2.29','2.30']]){
  const order=comparison===reverse?[next,old,old,next]:[old,next,next,old]
  assert.equal(comparison.trials.length,32)
  assert.equal(comparison.rows.length,4)
  assert.equal(comparison.pairs.length,4)
  for(const t of comparison.trials){
    assert.equal(t.version,order[t.pass])
    assert.equal(t.dense,t.ordinal%2===1)
    assert.deepEqual([t.status,t.attacks,t.referenceAttacks],['ok',6,6])
    const s=t.firstSignal
    assert.equal(s.sample,Math.round(t.firstAttackMs*t.rate/1000))
    assert.ok(Math.abs(t.actionToAudioMs-s.armMs-(s.frame-s.armFrame)*1000/t.rate)<.002)
  }
  for(const engine of ['desktop','chromium']){
    const batch=comparison.trials.filter(t=>t.engine===engine)
    assert.equal(new Set(batch.map(t=>t.engineVersion+' '+t.rate)).size,1)
    for(const version of [old,next]){
      const group=batch.filter(t=>t.version===version)
      assert.equal(group.length,8)
      const row=comparison.rows.find(t=>t.engine===engine&&t.version===version)
      for(const k of ['readyMs','contextMs','graphMs','clockMs','actionToAudioMs'])
        assert.equal(median(group.map(t=>t[k]??t.startup[k])),row[k])
      assert.deepEqual([sum(group,'lateVoices'),sum(group,'restarts')],[row.late,row.restarts])
      assert.equal(Math.max(...group.map(t=>t.maxResidualMs)),row.residual)
    }
    const delta=[]
    for(const [earlierPass,laterPass] of comparison===reverse?[[1,0],[2,3]]:[[0,1],[3,2]]){
      const pass=n=>batch.filter(t=>t.pass===n)
      const before=pass(earlierPass),after=pass(laterPass)
      for(const series of [before,after])assert.deepEqual(series.map(t=>t.ordinal),[0,1,2,3])
      const diff=after.map((t,i)=>+(t.actionToAudioMs-before[i].actionToAudioMs).toFixed(3))
      const saved=comparison.pairs.find(t=>t.engine===engine&&t.earlierPass===earlierPass)
      assert.deepEqual(saved,{engine,earlierPass,laterPass,deltaMs:diff,pairedMedianMs:median(diff),
        faster:diff.filter(n=>n<0).length})
      delta.push(...diff)
    }
    if(next==='2.30')combined[engine].push(...delta)
    console.log(next,engine,'paired change',median(delta),'ms, faster in',delta.filter(n=>n<0).length,'of 8')
  }
}

for(const [runtime,value] of [['desktop',10.75],['chromium',21.65]]){
  const a=combined[runtime]
  assert.deepEqual([a.length,a.filter(x=>x<0).length,median(a)],[16,7,value])
}
const fixture=(run,name)=>Object.values(run.jobs).flat().find(r=>r.fixture===name)
const held=fixture(locks,'held-metadata')
assert.deepEqual([held.exitCode,held.recheck.result,held.boundary.code],[7,'still-busy',32])
assert.ok(held.boundary.startedMs>=2000)
assert.equal(fixture(locks.prior,'held-metadata').recheck.samplesMs.at(-1),1968)
const long=fixture(locks,'long-reader')
assert.equal(long.gate[0].result,'still-busy')
assert.equal(long.followup[0].result,'available')
assert.equal(long.after[0].firstFreeMs,long.followup[0].samplesMs.at(-1))
assert.equal(long.after[0].comparison,'changed')
assert.equal(study.commit,receipts.release.commit)
assert.equal(study.run,receipts.release.run)
assert.equal(Object.keys(receipts.release.jobs).length,5)
const primary=Object.values(receipts.release.jobs)
const files=Object.assign({},...primary.map(j=>j.digests))
assert.equal(Object.keys(files).length,6)
for(const run of [receipts.release,receipts.independentRechecks,receipts.windowsDiagnostic]){
  if(run!==receipts.release)assert.equal(run.testedRevision,study.commit)
  for(const job of Object.values(run.jobs)){
    assert.deepEqual([job.commit,job.version,job.projectPreserved,job.removed],[run.commit,'2.30.0',true,true])
    for(const [name,digest] of Object.entries(job.digests)){
      assert.match(digest,/^[0-9a-f]{64}$/)
      assert.equal(digest,files[name])
    }
    if(job.exitReads?.length){
      assert.equal(job.exitReads.length,10)
      assert.ok(job.exitReads.every(r=>r.lastAvailableMs<=2000))
    }
  }
}
const attempts=receipts.interruptedAttempts.map(({stage,exitReads})=>{
  const event=phase=>exitReads.find(e=>e.stage===stage&&e.phase===phase&&e.fileRole==='executable')
  const gate=event('exit-read'),later=event('exit-followup')
  assert.equal(gate.state,'still-busy')
  assert.deepEqual(gate.codes,Array(21).fill(32))
  assert.equal(later.codes.at(-2),32)
  assert.equal(later.codes.at(-1),0)
  assert.deepEqual(event('exit-resources').categories,{console:1})
  assert.deepEqual(event('exit-resources-after').categories,{})
  assert.equal(event('exit-resources-after').firstFreeMs,later.samplesMs.at(-1))
  for(const check of ['launch-only','reopen-only','reopen-reader','reopen']){
    const rows=exitReads.filter(e=>e.stage===check&&e.phase==='exit-read')
    assert.equal(rows.length,3)
    assert.ok(rows.every(e=>e.state==='available'))
  }
  return [stage,gate.observerDelayMs,...later.samplesMs.slice(-2)]
})
assert.deepEqual(attempts,[['restart',9,4765,5015],['retry-restart',5,6015,6265]])
assert.deepEqual([receipts.release,receipts.windowsDiagnostic,receipts.independentRechecks].map(run=>{
  const checks=Object.values(run.jobs).find(j=>j.exitReads?.length).exitReads
  return Math.max(...checks.map(t=>t.lastAvailableMs))
}),[1618,61,23])
assert.equal(files['Volca-Revival-Studio-2.30.0-macos-x64.dmg'],
  '1e2cd9a0ca26d5de42646d2cd1077fa82fd9e0749f001dd0d4db26e28cf5ea24')
console.log('Verified Studio timing, Intel starts, scene playback, both clips, Windows controls and install receipts.')
