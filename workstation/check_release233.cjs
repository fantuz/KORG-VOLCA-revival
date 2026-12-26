'use strict'
// Check the archived observations without running the instrument or opening a port.
// A late or uncertain observation stays in the totals and is never silently dropped.
const assert=require('node:assert/strict')
const main=require('./timing-2.33.json')
const mac=require('./paired-2.33.json')
const local=require('./local-2.33.json')
const clock=require('./clock-2.33.json')
const windows=require('./windows-2.33.json')
const installs=require('./installations-2.33.json')
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0)
const keys=['attacks','referenceAttacks','lateVoices','restarts']
function result(rows){
  return keys.map(k=>sum(rows,k))
}
function values(rows,k){
  const a=rows.map(r=>r[k]).sort((a,b)=>a-b)
  assert.ok(a.length&&a.every(Number.isFinite),k)
  return a
}
const round=x=>+x.toFixed(3)
function percentiles(rows,k){
  const v=values(rows,k)
  return [round((v[(v.length-1)>>1]+v[v.length>>1])/2),v[Math.ceil(.95*v.length)-1]]
}
assert.match(main.commit,/^[0-9a-f]{40}$/)
for(const d of [local,mac,windows,clock,installs.release])assert.equal(d.commit,main.commit)
assert.equal(main.run,installs.release.run)
assert.equal(mac.testedRevision,main.commit)
assert.equal(main.jobs.length,4)
const short=main.jobs.flatMap(j=>j.trials),minutes=main.minutes.map(t=>t.report)
assert.deepEqual([short.length,minutes.length,sum(short,'referenceAttacks'),sum(minutes,'referenceAttacks')],
  [192,8,1600,1280])
console.log('Attacks, expected, late voices and restarts')
for(const set of [main,main.otherHosts].filter(Boolean)){
  assert.equal(set.commit,main.commit)
  for(const job of set.jobs){
    const mm=set.minutes.filter(t=>t.job===job.job)
    assert.ok(mm.every(t=>t.host===job.host))
    console.log(set.run,job.host,result(job.trials),result(mm.map(t=>t.report)))
  }
}
function checkMinute(r){
  assert.equal(r.referenceAttacks,160)
  assert.equal(r.steps,448)
  assert.equal(r.restarts,r.restartLog?.events.length??0)
  assert.ok(r.audioClockMs>0&&r.playbackMs>0)
}
for(const m of main.minutes)checkMinute(m.report)
const sessions=Object.values(mac.jobs),all=sessions.flat()
const starts=rows=>rows.filter(r=>r.format==='studio-play-start/3')
const trials=all.filter(r=>r.format==='studio-mac-233/1')
assert.deepEqual(sessions.map(s=>starts(s).length).sort((a,b)=>a-b),[0,32,32])
assert.deepEqual([trials.length,all.length,local.entries.length],[32,96,24])
assert.equal(local.platform,'win32')
const versions=['2.32','2.33']
function checkStarts(rows,engine){
  const active=starts(rows).filter(r=>r.engine===engine)
  assert.equal(active.length,16)
  for(let pass=0;pass<8;pass++){
    const a=active.filter(r=>r.pass===pass)
    assert.deepEqual(a.map(x=>x.ordinal),[0,1])
    assert.deepEqual(a.map(x=>x.version).sort(),versions)
    if(pass%2)assert.notEqual(a[0].version,active.find(x=>x.pass===pass-1).version)
    for(const r of a){
      assert.deepEqual([r.warm,r.dense],[pass<6,pass<4||pass>=6])
      assert.equal(r.leadMs,r.quickChord?36:r.dense?44:24)
      if(r.quickChord)assert.ok(r.warm&&r.dense&&r.version==='2.33')
      assert.equal(r.firstVoices,r.dense?12:1)
      assert.equal(r.marginsMs.length,r.firstVoices)
      assert.equal(Math.min(...r.marginsMs),r.firstMarginMs)
      assert.ok(['ok','uncertain'].includes(r.status))
      if(r.status!=='ok')continue
      assert.ok(r.armFrame<=r.dryFrame&&r.dryFrame<=r.frame&&r.silent>=128)
      assert.ok(Math.abs(r.actionToAudioMs-r.armMs-1000*(r.frame-r.armFrame)/r.rate)<.002)
      assert.ok(Math.abs(r.deliveryMs-r.receiptMinusEstimateMs-r.actionToAudioMs)<.002)
      assert.ok(Math.abs(r.limiterMs-1000*(r.frame-r.dryFrame)/r.rate)<.001)
      assert.ok(Math.abs(r.dryLeadResidualMs-r.scheduleSlipMs-r.dryMinusDueMs)<.002)
      if(r.postArmAdvanceMs!==null)assert.ok(r.postArmFrame>r.armFrame)
    }
  }
}
checkStarts(local.entries,'chromium')
for(const s of sessions.filter(x=>starts(x).length))
  for(const e of ['desktop','chromium'])checkStarts(s,e)
for(const [name,rows] of [['Intel desktop',starts(all).filter(r=>r.engine==='desktop')],
  ['Intel browser',starts(all).filter(r=>r.engine==='chromium')],['Windows browser',starts(local.entries)]]){
  for(const v of versions)for(const kind of ['prepared dense','prepared sparse','cold']){
    const group=rows.filter(r=>r.version===v&&(r.warm?r.dense?'prepared dense':'prepared sparse':'cold')===kind)
    const ok=group.filter(r=>r.status==='ok')
    console.log(name,v,kind,'usable',ok.length,'of',group.length,'late',sum(group,'firstLate'),
      'median and p95',ok.length?percentiles(ok,'actionToAudioMs'):null,
      'minimum margin',Math.min(...group.flatMap(r=>r.marginsMs)))
  }
}
// Step 213 lost one callback near the beginning of a scene. Replay the
// measured late arrivals only. The preceding queue depth was not captured.
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)
const trace=trials.find(t=>t.arch==='arm64'&&t.engine==='desktop'&&t.version==='2.33'&&
  t.workload==='dense'&&t.pass===0).report
assert.deepEqual([trace.attacks,trace.lateSteps,trace.lateVoices,trace.maxGapMs],[160,1,7,226.9])
const timing=new StudioTiming()
timing.firstDue=0
timing.steps=timing.sinceRestart=212
const song=StudioLongRehearsal.session('balanced',8,undefined,'dense').repeat(StudioBenchmark.fixture(true))
const grid=Score.timeline(song)
assert.deepEqual(grid.steps[212],{scene:1,position:2})
const planned=grid.secondsAt(212*24)
assert.equal(round(planned*1000),28412.5)
assert.equal(timing.observeStep(planned,trace.late[0].readyMs/1000),false)
for(const row of trace.late){
  assert.equal(row.step,213)
  assert.equal(row.dueMs,28412.5)
  assert.equal(row.wakeMs,226.9)
  timing.observeVoice(planned,row.readyMs/1000)
}
assert.deepEqual([timing.lateVoices,round(timing.minMarginMs),timing.restarts],[7,-19.5,0])
assert.equal(timing.observeStep(grid.secondsAt(213*24),28.432),false)
assert.equal(timing.gridOffset,0)
for(const arch of ['x64','arm64'])for(const engine of ['desktop','chromium']){
  const mm=trials.filter(x=>x.arch===arch&&x.engine===engine)
  for(const kind of ['reference','dense']){
    const order=mm.filter(x=>x.workload===kind).map(x=>x.version)
    assert.deepEqual(order,kind==='dense'?['2.33','2.32','2.32','2.33']:['2.32','2.33','2.33','2.32'])
  }
  for(const v of versions){
    const items=mm.filter(r=>r.version===v).map(r=>r.report)
    items.forEach(checkMinute)
    console.log(arch,engine,v,result(items),'wall minus audio',items.map(x=>round(x.playbackMs-x.audioClockMs)))
  }
}
for(const v of versions){
  const mm=local.entries.filter(r=>r.report&&r.version===v)
  assert.equal(mm.length,4)
  for(const r of mm)checkMinute(r.report)
}
for(const s of [clock.local,clock.pages]){
  assert.ok(s.syntheticMidi)
  assert.deepEqual(['turns','wrongTurns','missedSamples','clockEchoes'].map(k=>sum(s.results,k)),[160,0,0,0])
  assert.match(s.clockHistory,/50 ms queue target .* 0 resynchronizations/)
  assert.deepEqual(s.results[0].transport,[250,252])
}
assert.deepEqual([clock.receiver.length,clock.pending.length,clock.gaps.length],[7,4,12])
for(const r of [...clock.receiver,...clock.pending]){
  assert.ok(!r.wrongPitch&&!r.pending&&!r.missedFrames)
  assert.deepEqual(r.attacks,r.releases)
}
for(const r of clock.pending){
  assert.equal(r.releaseAtPause,'MIDI release pending')
  assert.ok(!r.cancellable&&r.workerAfterPulseMs>=r.blockedMs-10)
}
for(const pause of [45,52,85])for(const lead of [25,50]){
  const rows=clock.gaps.filter(r=>r.lead===lead&&r.pause===pause)
  assert.equal(rows.length,2)
  for(const r of rows){
    assert.equal(r.missedSamples,0)
    assert.equal(r.transport.includes(242),pause===85||lead===25)
  }
}
const c=windows.reader
assert.equal(c.gate[0].result,'still-busy')
assert.equal(c.gate[0].codes.length,21)
assert.ok(c.gate[0].codes.every(code=>code===32))
assert.equal(c.after[0].controlComparison,'returned to idle counts')
assert.ok(c.samples.some(r=>r.bracketed&&r.matches.test===1))
assert.equal(c.after[0].firstFreeMs,3000)
const hashes={}
assert.equal(Object.keys(installs.release.jobs).length,5)
for(const r of Object.values(installs.release.jobs))Object.assign(hashes,r.digests)
assert.equal(Object.keys(hashes).length,6)
for(const round of [installs.release,installs.windowsDiagnostic,installs.windowsAfterConflict,installs.independentRechecks]){
  assert.equal(round.testedRevision,main.commit)
  for(const r of Object.values(round.jobs)){
    assert.ok(r.projectPreserved&&r.removed)
    assert.equal(r.version,'2.33.0')
    assert.equal(r.commit,main.commit)
    for(const [name,step] of Object.entries(r.upgrades)){
      assert.equal(step.fromVersion,'2.32.0')
      assert.equal(step.toSha256,r.digests[name])
      assert.equal(step.snapshotSha256,step.restoredSha256)
      assert.deepEqual(step.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
      assert.ok(step.rolledBack&&step.retried&&step.restarted&&step.reopened)
    }
    for(const [name,digest] of Object.entries(r.digests)){
      assert.equal(digest,hashes[name])
      assert.equal(digest,main.assets[name].sha256)
    }
  }
  const [[id,obs]]=Object.entries(round.observations)
  assert.equal(obs.idle.length,12)
  assert.equal(round.jobs[id].exitReads.length,12)
}
for(const [id,last,free] of [['160479023363',6266,6516],['160480901816',7516,7766]]){
  const caseData=installs.interruptedAttempts.find(t=>t.job===id)
  assert.equal(caseData.commit,main.commit)
  const track=caseData.exitReads.filter(t=>t.stage===caseData.stage)
  const gate=track.find(t=>t.phase==='exit-read'&&t.fileRole==='executable')
  assert.equal(gate.result,'still-busy')
  assert.deepEqual(gate.codes,Array(21).fill(32))
  const follow=track.find(t=>t.phase==='exit-followup')
  assert.deepEqual(follow.samplesMs.slice(-2),[last,free])
  assert.equal(track.find(t=>t.phase==='exit-resources-after').controlComparison,'returned to idle counts')
}
// Independent builds have their own package digests.
for(const r of Object.values(installs.independentBuild.jobs)){
  assert.equal(r.commit,main.commit)
  assert.ok(r.projectPreserved&&r.removed)
  for(const [name,digest] of Object.entries(r.digests))assert.equal(r.upgrades[name].toSha256,digest)
}
assert.equal(Object.keys(main.assets).length,8)
for(const [name,r] of Object.entries(main.assets)){
  assert.match(r.sha256,/^[a-f0-9]{64}$/)
  assert.ok(r.bytes>0&&!/[\\/]/.test(name))
}
console.log('Checked timing, receiver, reader, installer and download evidence.')
