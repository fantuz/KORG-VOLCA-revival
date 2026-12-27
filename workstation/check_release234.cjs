'use strict'
// Check the archived observations without running the instrument or opening a port.
// A late or uncertain observation stays in the totals and is never silently dropped.
const assert=require('node:assert/strict')
const main=require('./timing-2.34.json')
const mac=require('./paired-2.34.json')
const local=require('./local-2.34.json')
const clock=require('./clock-2.34.json')
const windows=require('./windows-2.34.json')
const installs=require('./installations-2.34.json')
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
assert.equal(mac.testedRevision,main.secondBuild.commit)
assert.equal(mac.packageRun,main.secondBuild.run)
assert.equal(main.jobs.length,4)
const short=main.jobs.flatMap(j=>j.trials),minutes=main.minutes.map(t=>t.report)
assert.deepEqual([short.length,minutes.length,sum(short,'referenceAttacks'),sum(minutes,'referenceAttacks')],
  [192,8,1600,1280])
assert.deepEqual(result(short),[1600,1600,0,0])
assert.deepEqual(result(minutes),[1280,1280,0,0])
assert.deepEqual(result(main.secondBuild.minutes.map(t=>t.report)),[1280,1280,7,1])
assert.deepEqual(result(main.otherHosts.minutes.map(t=>t.report)),[1280,1280,7,0])
console.log('Attacks, expected, late voices and restarts')
const earlier='0e5521b090a57c7876b15277ef8286924c82e13e'
for(const set of [main,main.otherHosts,main.secondBuild].filter(Boolean)){
  assert.equal(set.commit,set===main?main.commit:earlier)
  for(const job of set.jobs){
    const mm=set.minutes.filter(t=>t.job===job.job)
    assert.ok(mm.every(t=>t.host===job.host))
    console.log(set.run,job.host,result(job.trials),result(mm.map(t=>t.report)))
  }
}
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)
function checkMinute(r){
  StudioLongRehearsal.parse(JSON.stringify(r))
  assert.equal(r.referenceAttacks,160)
  assert.equal(r.steps,448)
  assert.equal(r.restarts,r.restartLog?.events.length??0)
  assert.ok(r.audioClockMs>0&&r.playbackMs>0)
}
for(const set of [main,main.otherHosts,main.secondBuild])for(const m of set.minutes)checkMinute(m.report)
// Both outliers landed on the third backing step. Replay just the known
// lookahead decision with a fresh local transport. This is a counterfactual,
// not evidence that a different mode would have delivered the notes.
for(const [set,step,mode,margin] of [[main.otherHosts,171,'live',284.924],[main.secondBuild,269,'balanced',609.752]]){
  const {report}=set.minutes.find(x=>x.host==='Intel Mac'&&x.source==='Electron')
  assert.equal(report.mode,mode)
  const wakes=report.lateWakes.find(r=>r.step===step).wakes
  assert.ok(wakes.some(w=>w.nextStep===step&&w.marginMs===margin))
  assert.ok(wakes.at(-1).marginMs<0)
  const session=StudioLongRehearsal.session(mode,8,undefined,'dense')
  const backing=session.repeat(StudioBenchmark.denseFixture(true)),band=Score.timeline(backing).steps
  const marker=session.repeat(StudioBenchmark.fixture(true)),reference=Score.timeline(marker).steps
  assert.equal(band[step-1].position,2)
  for(const policy of ['live','balanced']){
    const timing=new StudioTiming()
    timing.select(policy)
    timing.steps=timing.sinceRestart=step-1
    timing.dense=3
    for(let i=step-4;i<step;i++)timing.previewNext(backing,band[i])
    const read=StudioBenchmark.canSchedule(timing,margin/1000,0,marker,reference,backing,band,step-1)
    // Live gained its third-step reserve in 2.35. The historical decision
    // still runs on a checkout of 2.34. This fixture has no depth warning.
    assert.equal(read,step===171&&(policy==='balanced'||'liveSceneReads' in timing))
  }
}
const sessions=Object.values(mac.jobs),all=sessions.flat()
const starts=rows=>rows.filter(r=>r.format==='studio-play-start/4')
const trials=all.filter(r=>r.format==='studio-mac-234/1')
assert.deepEqual(sessions.map(s=>starts(s).length).sort((a,b)=>a-b),[0,48,48])
assert.deepEqual([trials.length,all.length,local.entries.length],[32,128,32])
assert.equal(local.platform,'win32')
assert.ok(starts(all).every(r=>r.status==='ok'&&!r.firstLate))
const prepared=(version,control)=>starts(all).filter(t=>t.engine==='desktop'&&t.version===version&&t.warm&&t.dense&&t.control===control)
assert.deepEqual(percentiles(prepared('2.33',true),'actionToAudioMs'),[75.514,119.7])
assert.deepEqual(percentiles(prepared('2.34',true),'actionToAudioMs'),[53.945,56.347])
for(const version of ['2.33','2.34']){
  assert.ok(prepared(version,true).every(r=>r.frame%128===0))
  assert.equal(prepared(version,false).length,8)
  assert.deepEqual(result(trials.filter(t=>t.version===version).map(t=>t.report)),
    [2560,2560,version==='2.34'?2:0,0])
}
const versions=['2.33','2.34']
const skipped=[]
function checkStarts(rows,engine){
  const active=starts(rows).filter(r=>r.engine===engine)
  assert.equal(active.length,24)
  for(let pass=0;pass<12;pass++){
    const a=active.filter(r=>r.pass===pass)
    assert.deepEqual(a.map(x=>x.ordinal),[0,1])
    assert.deepEqual(a.map(x=>x.version).sort(),versions)
    if(pass%2)assert.notEqual(a[0].version,active.find(x=>x.pass===pass-1).version)
    for(const r of a){
      assert.deepEqual([r.warm,r.dense],[pass<6||pass>=10,pass<4||pass>=6])
      assert.equal(r.leadMs,r.quickChord?36:r.dense?44:24)
      if(r.quickChord)assert.ok(r.warm&&r.dense)
      assert.equal(r.firstVoices,r.dense?12:1)
      assert.equal(r.marginsMs.length,r.firstVoices)
      assert.equal(Math.min(...r.marginsMs),r.firstMarginMs)
      assert.ok(['ok','uncertain'].includes(r.status))
      assert.equal(r.control,pass>=10)
      if(r.status!=='ok')continue
      if(!r.control){
        const {output,master,compressor,meter}=r.paths
        assert.equal(master.frame,r.dryFrame)
        assert.equal(output.frame,r.frame)
        // currentFrame can advance between callbacks. An absent input
        // can only be observed in a callback which actually ran.
        const unobserved=[]
        for(const path of [output,master,compressor,meter]){
          for(const key of ['quiet','missing','afterDryMissing','afterDryQuiet'])
            assert.ok(Number.isInteger(path[key])&&path[key]>=0)
          assert.ok(path.quiet>=path.afterDryQuiet&&path.missing>=path.afterDryMissing)
          assert.equal(path.missing,0)
          assert.ok(Number.isInteger(path.frame))
          unobserved.push(Math.floor((path.frame-r.origin)/128)-path.quiet-path.missing)
        }
        assert.equal(meter.frame,output.frame)
        assert.equal(compressor.frame,output.frame)
        assert.ok(unobserved.every(n=>n>=0&&n===unobserved[0]))
        if(unobserved[0])skipped.push([engine,r.version,unobserved[0]])
      }else assert.ok(!r.paths)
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
assert.deepEqual([skipped.length,Math.max(...skipped.map(r=>r[2]))],[19,42])
for(const [name,rows] of [['Intel desktop',starts(all).filter(r=>r.engine==='desktop')],
  ['Intel browser',starts(all).filter(r=>r.engine==='chromium')],['Windows browser',starts(local.entries)]]){
  for(const v of versions)for(const kind of ['prepared dense','prepared sparse','cold','two-input control']){
    const group=rows.filter(r=>r.version===v&&(r.control?'two-input control':r.warm?r.dense?'prepared dense':'prepared sparse':'cold')===kind)
    const ok=group.filter(r=>r.status==='ok')
    console.log(name,v,kind,'usable',ok.length,'of',group.length,'late',sum(group,'firstLate'),
      'median and p95',ok.length?percentiles(ok,'actionToAudioMs'):null,
      'minimum margin',Math.min(...group.flatMap(r=>r.marginsMs)))
  }
}
for(const arch of ['x64','arm64'])for(const engine of ['desktop','chromium']){
  const mm=trials.filter(x=>x.arch===arch&&x.engine===engine)
  for(const kind of ['reference','dense']){
    const order=mm.filter(x=>x.workload===kind).map(x=>x.version)
    assert.deepEqual(order,kind==='dense'?['2.34','2.33','2.33','2.34']:['2.33','2.34','2.34','2.33'])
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
  assert.equal(s.results[0].transport[0],250)
  assert.equal(s.results[0].transport.at(-1),252)
}
assert.deepEqual([clock.receiver.length,clock.pending.length,clock.gaps.length],[7,4,12])
for(const r of [...clock.receiver,...clock.pending]){
  assert.ok(!r.wrongPitch&&!r.pending&&!r.missedFrames)
  assert.deepEqual(r.attacks,r.releases)
}
assert.equal(clock.hostedReceiver.commit,main.commit)
assert.equal(clock.hostedReceiver.rows.length,19)
for(const r of clock.hostedReceiver.rows){
  assert.deepEqual([r.pending,r.wrongPitch,r.missedFrames],[0,0,0])
  assert.deepEqual(r.attacks,r.releases)
  if(['replay','drain'].includes(r.action))
    assert.deepEqual([r.attacks.length,r.start,r.stop,r.clock],[8,1,1,366])
}
assert.equal(clock.slowReceiver.length,3)
const before=clock.beforeFix.row
assert.notEqual(clock.beforeFix.commit,clock.commit)
assert.deepEqual([before.clock,before.attacks.length,before.releases.length,before.stop],[366,8,7,0])
for(const r of clock.slowReceiver){
  assert.deepEqual([r.clock,r.attacks.length,r.start,r.stop,r.pending,r.wrongPitch,r.missedFrames,r.cancelledDue],
    [366,8,1,1,0,0,0,0])
  assert.deepEqual(r.attacks,r.releases)
  assert.ok(r.workerDelayMaxMs>=59)
}
const localReplay=clock.localReplay
assert.deepEqual([localReplay.action,localReplay.attacks,localReplay.releases,localReplay.clock,
  localReplay.wrongPitch,localReplay.missedFrames],['local',[],[],0,0,0])
assert.ok(Math.abs(localReplay.audioAfterPulseMs-250)<50)
assert.equal(clock.transitions.length,10)
for(const version of versions){
  const scenarios=clock.transitions.filter(r=>r.edition.endsWith(version))
  assert.deepEqual(scenarios.map(r=>r.scenario),['continuous','once','twice','short','between paints'])
  for(const r of scenarios){
    assert.equal(r.notes.length,4)
    assert.equal(r.attacks.length,4)
    assert.equal(new Set(r.notes.map(e=>e[1])).size,4)
    const delay=r.attacks.map((t,i)=>t-r.notes[i][1])
    assert.ok(delay.every(n=>Math.abs(n-delay[0])<1))
    assert.ok(r.ticks.every((n,i,a)=>!i||n>a[i-1]))
  }
}
for(const r of clock.pending){
  assert.ok(r.observerAfterPulseMs>=245&&r.observerAfterPulseMs<r.blockedMs)
  assert.equal(r.releaseAtPause,'MIDI release pending')
  assert.ok(!r.cancellable&&r.workerAfterPulseMs>=r.blockedMs-10)
}
for(const series of [clock.gaps,clock.repeatGaps])for(const pause of [45,52,85])for(const lead of [25,50]){
  const rows=series.filter(r=>r.lead===lead&&r.pause===pause)
  assert.equal(rows.length,2)
  for(const r of rows){
    assert.equal(r.missedSamples,0)
    assert.equal(r.transport[0],250)
    assert.equal(r.transport.at(-1),252)
    assert.equal(r.transport.includes(242),r.history.includes('#1'))
    assert.ok(r.elapsedMs>=pause&&r.history.startsWith(lead+' ms queue target'))
    const restarts=Number(r.history.match(/(\d+) resynchronizations/)[1])
    assert.deepEqual(r.transport,[250,252,...Array(restarts).fill([242,251,252]).flat()])
  }
}
const c=windows.reader
assert.equal(c.gate[0].result,'still-busy')
assert.equal(c.gate[0].codes.length,21)
assert.ok(c.gate[0].codes.every(code=>code===32))
assert.equal(c.after[0].controlComparison,'returned to idle counts')
assert.ok(c.samples.some(r=>r.bracketed&&r.matches.test===1))
assert.ok(c.after[0].firstFreeMs>2000)
assert.deepEqual(c.after[0].recheck.codes,[0,0,0])
assert.equal(c.after[0].recheck.result,'three clear reads')
assert.deepEqual(c.reacquired.codes,[32])
assert.equal(c.reacquired.result,'busy again')
const hashes={}
assert.equal(Object.keys(installs.release.jobs).length,5)
for(const r of Object.values(installs.release.jobs))Object.assign(hashes,r.digests)
assert.equal(Object.keys(hashes).length,6)
for(const round of [installs.release,installs.windowsDiagnostic,installs.windowsAfterConflict,installs.independentRechecks].filter(Boolean)){
  assert.equal(round.testedRevision,main.commit)
  for(const r of Object.values(round.jobs)){
    assert.ok(r.projectPreserved&&r.removed)
    assert.equal(r.version,'2.34.0')
    assert.equal(r.commit,main.commit)
    for(const [name,step] of Object.entries(r.upgrades)){
      assert.equal(step.fromVersion,'2.33.0')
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
assert.equal(Object.keys(installs.independentRechecks.jobs).length,2)
assert.equal(Object.keys(installs.windowsDiagnostic.jobs).length,1)
assert.equal(installs.interruptedAttempts.length,2)
for(const attempt of installs.interruptedAttempts){
  assert.ok([main.commit,earlier].includes(attempt.commit))
  const track=attempt.exitReads.filter(t=>t.stage===attempt.stage)
  if(attempt.rollback){
    const last=attempt.exitReads.find(r=>r.stage==='restart'&&r.fileRole==='executable'&&r.phase==='exit-read')
    assert.equal(last.result,'available')
    assert.equal(last.codes.at(-1),0)
    const [start,refusal,available,failure]=attempt.rollback
    assert.deepEqual([start.action,refusal.winerror,refusal.attempts,available.codes.at(-1),failure.exitCode],
      ['rollback',32,9,0,7])
    assert.ok(refusal.codes.every(code=>code===32))
    continue
  }
  const gate=track.find(t=>t.phase==='exit-read'&&t.result==='still-busy')
  assert.ok(gate&&gate.codes.every(c=>c===32||c===33))
  for(const r of track.filter(t=>t.phase==='exit-resources-after')){
    const probe=r.recheck
    assert.ok(probe.samplesMs.length===probe.codes.length&&probe.samplesMs[0]>=r.firstFreeMs)
    assert.equal(probe.result,probe.codes.every(c=>c===0)?'three clear reads':
      [32,33].includes(probe.codes.at(-1))?'busy again':'unknown')
  }
}
// Independent builds have their own package digests.
assert.equal(Object.keys(installs.secondBuild.jobs).length,5)
assert.equal(Object.keys(installs.independentBuild.jobs).length,5)
for(const round of [installs.independentBuild,installs.secondBuild,installs.secondBuildDiagnostic,installs.secondBuildAfterRefusal])
for(const r of Object.values(round.jobs)){
  assert.equal(round.testedRevision,earlier)
  assert.equal(r.commit,round===installs.secondBuildAfterRefusal?main.commit:earlier)
  if(round===installs.secondBuildAfterRefusal)assert.deepEqual(r.digests,Object.values(installs.secondBuildDiagnostic.jobs)[0].digests)
  assert.ok(r.projectPreserved&&r.removed)
  for(const [name,digest] of Object.entries(r.digests))assert.equal(r.upgrades[name].toSha256,digest)
}
assert.equal(Object.keys(main.assets).length,8)
for(const [name,r] of Object.entries(main.assets)){
  assert.match(r.sha256,/^[a-f0-9]{64}$/)
  assert.ok(r.bytes>0&&!/[\\/]/.test(name))
}
console.log('Checked timing, receiver, reader, installer and download evidence.')
