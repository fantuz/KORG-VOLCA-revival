// node workstation/check_release237.cjs
// Verify the retained software evidence. This is not a four-platform release receipt.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const d=require('./observations-2.37.json')
const prior=require('./installations-2.36.json').release.jobs
const hash=file=>createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',file))).digest('hex')
const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)
const ok=assert.ok
assert.equal(d.format,'studio-validation/1')
assert.equal(d.editor,hash('studio.html'))
assert.equal(d.editor,hash('docs/index.html'))
assert.equal(d.simulator,hash('docs/monotribe.html'))
assert.equal(d.contents.offlineEntries,210)
assert.deepEqual(d.contents.pages,{'studio.html':d.editor,'monotribe.html':d.simulator})
assert.equal(Object.keys(d.contents.archives).length,4)
for(const [name,h] of Object.entries(d.contents.archives)){
  assert.equal(h['studio.html'],d.editor)
  if(!name.endsWith('-portable.zip'))assert.equal(h['monotribe.html'],d.simulator)
}
assert.equal(d.hostedFirefox.length,2)
for(const row of d.hostedFirefox)for(const mode of ['balanced','live']){
  assert.equal(row[mode].status,'unavailable')
  assert.equal(row[mode].progress.probes,0)
}
for(const browser of ['chromium','firefox']){
  const rows=d.windowsBrowser.filter(t=>t.browser===browser)
  assert.deepEqual(rows.map(r=>r.first),['balanced','live'])
  for(const row of rows)for(const mode of ['balanced','live']){
    const x=row[mode]
    assert.deepEqual([x.status,x.attacks,x.lateVoices,x.restarts],['ok',6,0,0])
  }
}
assert.equal(d.local.length,2)
for(const [i,batch] of d.local.entries()){
  assert.equal(batch.commit,i?d.corrected:d.build)
  const {starts,minutes}=batch
  assert.equal(starts.length,16)
  for(const version of ['2.36','2.37'])for(const warm of [false,true])for(const drum of ['early','late']){
    const rows=starts.filter(x=>x.version===version&&x.warm===warm&&x.drum===drum)
    assert.deepEqual(rows.map(r=>r.ordinal).sort(),[0,1])
    for(const r of rows){
      assert.equal(r.leadMs,44)
      assert.equal(r.engine,'chromium')
      assert.equal(r.setup.voices.length,12)
      assert.equal(r.setup.voices.findIndex(x=>x.part===17),drum==='early'?0:10)
      assert.deepEqual([r.status,r.firstLate,r.restarts],['ok',0,0])
      assert.equal(r.firstMarginMs,Math.min(...r.marginsMs))
      ok(r.marginsMs.at(-1)>0&&r.actionToAudioMs>0)
    }
  }
  assert.deepEqual(minutes.map(r=>r.version),['2.36','2.37','2.37','2.36'])
  for(const {report:r,polls:p} of minutes){
    assert.deepEqual([r.mode,r.probes,r.attacks,r.lateSteps,r.lateVoices,r.restarts],['live',160,160,0,0,0])
    assert.equal(p.flatPeak.peak.advance,0)
    ok(p.movingPeak.peak.advance>0)
    for(const w of [p.flatPeak,p.movingPeak])ok(w.before.length<=2&&w.after.length<=2)
    assert.equal(p.liveEarly,0)
  }
}
for(const lead of [25,50]){
  const runs=d.sweep.filter(r=>r.lead===lead)
  assert.deepEqual(runs.map(r=>r.receiver.phase),[0,3,6,9,12])
  assert.equal(runs.filter(r=>r.transport.includes(251)).length,lead===25?5:2)
  for(const r of runs){
    ok(r.elapsedMs>=65&&r.pause===65&&r.editTicks.some(t=>t<160))
    const m=r.receiver
    assert.equal(m.offs,m.attacks)
    assert.deepEqual([m.held,m.pending,m.cancelledDue],[0,0,0])
  }
}
assert.equal(sum(d.sweep.map(r=>r.receiver),'offs'),487)
for(const run of [d.online,d.offline]){
  assert.deepEqual(run.errors,[])
  assert.deepEqual(run.results.map(r=>r.turns),[64,64,32])
  for(const r of run.results)assert.deepEqual([r.missedSamples,r.wrongTurns,r.clockEchoes],[0,0,0])
  assert.ok(run.partialBeforeLoss&&Math.abs(run.flux.gate-48)<=8)
  assert.deepEqual(run.controller.map(r=>[r.cc,r.value]),[[11,88],[11,112]])
}
for(const sample of [...d.receivers,...d.localReceiver]){
  assert.deepEqual(sample.attacks,sample.releases)
  assert.equal(sample.pending,0)
  if(sample.action==='dropout'&&sample.releaseAtPause==='MIDI release pending'){
    assert.equal(sample.cancellable,false)
    ok(sample.workerAfterPulseMs>=sample.blockedMs-10)
  }
}
assert.equal(d.preflight.length,62)
for(const key of ['reader','crossDrive'])assert.deepEqual(d[key].map(x=>x.edition).sort(),['portable','setup'])
for(const t of d.reader){
  ok(t.originalPreserved&&t.verified&&t.profilePreserved)
  assert.equal(t.refusal.decision,'refused')
  assert.deepEqual([...new Set(t.refusal.codes)],[32])
  for(const rows of [t.before,t.retry])assert.deepEqual(rows.map(x=>x.result),Array(3).fill('available'))
}
for(const r of d.crossDrive){
  ok(r.distinctVolumes&&r.workingPreserved&&r.snapshotPreserved&&r.partialPreserved)
  assert.equal(r.snapshotSha256,r.restoredSha256)
  assert.deepEqual(r.reopened,{...r.seed,samples:3})
}
for(const reads of [d.refusal.reads,d.retryRefusal.reads]){
  const refused=reads.find(r=>r.phase==='exit-read'&&r.fileRole==='executable')
  assert.equal(refused.result,'still-busy')
  assert.deepEqual(refused.codes,Array(21).fill(32))
  const later=reads.find(r=>r.phase==='exit-followup')
  assert.deepEqual(later.samplesMs.slice(-2),[6766,7016])
  assert.deepEqual(later.codes.slice(-2),[32,0])
  assert.deepEqual(reads.filter(r=>r.categories).map(r=>r.categories.console||0),[0,1,1,1,0])
  assert.equal(reads.find(r=>r.phase==='exit-resources-after').controlComparison,'returned to idle counts')
}
const priorDigests=Object.assign({},...Object.values(prior).map(r=>r.digests))
for(const [i,checks] of [d.earlyChecks,d.checks].entries()){
  assert.equal(checks.length,2)
  for(const group of checks){
    assert.equal(group.commit,i?d.corrected:d.build)
    if(i)assert.equal(group.archive,d.archive)
    assert.equal(group.tests.length,54)
    assert.equal(sum(group.tests,'expected'),408)
    for(const t of group.tests){
      assert.equal(t.expected,t.attacks)
      assert.deepEqual([t.status,t.unmatched,t.late,t.lateVoices,t.restarts],['ok',0,0,0,0])
    }
    assert.equal(group.chromium.probes,160)
    assert.equal(group.chromium.attacks,160)
    assert.deepEqual([group.chromium.lateVoices,group.chromium.lateSteps,group.chromium.restarts],[0,0,0])
  }
}
for(const [i,rows] of [d.earlyReceipts,d.receipts].entries()){
  const assets=new Set()
  for(const r of rows){
    assert.equal(r.commit,i?d.corrected:d.build)
    assert.equal(r.version,'2.37.0')
    ok(['Windows-X64','Linux-X64'].includes(r.runner)&&r.removed&&r.projectPreserved)
    if(r.edition==='setup'){
      assert.equal(r.exitReads.length,12)
      for(const exit of r.exitReads)for(const f of exit.files)assert.deepEqual(f.codes,[0])
    }
    for(const [name,sha] of Object.entries(r.digests)){
      ok(!assets.has(name))
      assets.add(name)
      const u=r.upgrades[name]
      assert.equal(u.fromVersion,'2.36.0')
      assert.equal(u.fromSha256,priorDigests[name.replace('2.37.0','2.36.0')])
      assert.equal(u.toSha256,sha)
      assert.equal(u.snapshotSha256,u.restoredSha256)
      assert.equal(u.interruptedAt,'after-first-close')
      assert.deepEqual(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
      ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed&&u.samples===3)
    }
  }
  assert.equal(assets.size,i?4:3)
}
console.log('Studio 2.37 · local pairs, synthetic MIDI, file lock refusal, recovery and partial package receipts verified')
