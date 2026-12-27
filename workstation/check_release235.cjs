'use strict'
// Check the archived observations without running the instrument or opening a port.
// A late or uncertain observation stays in the totals and is never silently dropped.
const assert=require('node:assert/strict')
const main=require('./timing-2.35.json')
const mac=require('./paired-2.35.json')
const local=require('./local-2.35.json')
const clock=require('./clock-2.35.json')
const windows=require('./windows-2.35.json')
const installs=require('./installations-2.35.json')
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
assert.equal(mac.packageRun,main.run)
for(const set of [main,main.otherHosts]){
  assert.equal(set.commit,main.commit)
  assert.equal(set.jobs.length,4)
  const trials=set.jobs.flatMap(j=>j.trials),mm=set.minutes.map(m=>m.report)
  assert.deepEqual([trials.length,mm.length,sum(trials,'referenceAttacks'),sum(mm,'referenceAttacks')],[192,8,1600,1280])
  for(const job of set.jobs){
    const minutes=set.minutes.filter(t=>t.job===job.job)
    assert.ok(minutes.every(t=>t.host===job.host))
    console.log(set.run,job.host,result(job.trials),result(minutes.map(t=>t.report)))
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
for(const set of [main,main.otherHosts])for(const m of set.minutes)checkMinute(m.report)
// A long callback can miss a previously sound deadline. Also check
// setup time after the last ordinary read, independent of the largest gap.
const intel=main.otherHosts.minutes.find(m=>m.host==='Intel Mac'&&m.source==='Chromium'&&m.report.workload==='dense').report
const [late]=intel.lateWakes.filter(x=>x.step===228)
assert.deepEqual(late.wakes.map(w=>w.marginMs),[98.189,98.189,80.774,63.359])
const backing=StudioLongRehearsal.session('balanced',8,undefined,'dense').repeat(StudioBenchmark.denseFixture(true))
const band=Score.timeline(backing).steps
assert.equal(band[227].position,3)
const timing=new StudioTiming()
timing.steps=timing.sinceRestart=227
for(let i=223;i<=227;i++)timing.previewNext(backing,band[i])
assert.equal(timing.sceneEntry,null)
for(const w of late.wakes){
  timing.wakeGapMs=w.gapMs
  assert.equal(timing.canRead(w.marginMs/1000,0,backing,band[227]),w.marginMs<75)
}
const final=late.wakes.at(-1)
const cost=round(final.marginMs-Math.min(...intel.late.filter(r=>r.step===228).map(r=>r.marginMs)))
assert.equal(cost,121.904)
assert.ok(late.wakes.every(w=>w.marginMs<cost))
const arm=main.minutes.find(m=>m.host==='Apple silicon'&&m.report.workload==='reference').report
const event=arm.restartLog.events.find(e=>e.step===4)
assert.deepEqual([event.gapMs,event.lateMs,event.shiftMs],[299,114.167,149.167])
assert.ok(arm.restartLog.wakes[0].some(w=>w.nextStep===4&&w.marginMs===184.5&&w.depth===1))
const sessions=Object.values(mac.jobs),all=sessions.flat()
const starts=rows=>rows.filter(r=>r.format==='studio-play-start/5')
const trials=all.filter(r=>r.format==='studio-mac-235/1')
assert.deepEqual(sessions.map(s=>starts(s).length).sort((a,b)=>a-b),[0,64,64])
assert.deepEqual([trials.length,all.length,local.entries.length],[32,160,40])
assert.equal(local.platform,'win32')
const {trials:plan}=require('../desktop/order235.cjs')
for(const t of [...trials,...local.entries.filter(r=>r.report)]){
  checkMinute(t.report)
  const p=t.polls
  assert.equal(p.first.length,4)
  assert.equal(p.last.length,4)
  assert.ok(p.count>=p.flat&&p.count>=p.late&&p.loss.difference<=0&&p.gain.difference>=0)
  assert.ok(p.first[0].ms===0&&p.last.at(-1).ms>0&&p.last.at(-1).audioMs>0)
  assert.ok(p.scenes>=p.deep)
}
const versions=['2.34','2.35']
const skipped=[]
function checkStarts(rows,engine){
  const active=starts(rows).filter(r=>r.engine===engine)
  assert.equal(active.length,32)
  for(let pass=0;pass<16;pass++){
    const a=active.filter(r=>r.pass===pass)
    assert.deepEqual(a.map(x=>x.ordinal),[0,1])
    assert.deepEqual(a.map(x=>x.version).sort(),versions)
    if(pass%2)assert.notEqual(a[0].version,active.find(x=>x.pass===pass-1).version)
    for(const r of a){
      assert.deepEqual({warm:r.warm,dense:r.dense,control:r.control},plan[pass])
      assert.equal(r.leadMs,r.quickChord?36:r.dense?44:24)
      if(r.quickChord)assert.ok(r.warm&&r.dense)
      assert.equal(r.firstVoices,r.dense?12:1)
      assert.equal(r.marginsMs.length,r.firstVoices)
      assert.equal(Math.min(...r.marginsMs),r.firstMarginMs)
      assert.ok(['ok','uncertain'].includes(r.status))
      const {deltas,paths}=r
      assert.equal(Object.keys(paths).length,r.control?2:4)
      assert.equal(deltas.first.length,Math.min(deltas.count,8))
      assert.ok(deltas.count>=deltas.afterDry&&deltas.blocks>0)
      for(const item of deltas.first)assert.ok(Math.abs(item.frames)<=deltas.max&&item.frames!==0)
      if(deltas.count)skipped.push([engine,r.version,deltas.count,deltas.max])
      if(r.clock.policy==='prepared')assert.ok(r.clock.clockAgeMs>=24&&r.clock.clockAgeMs<40&&r.clock.steady>=2)
      if(r.status!=='ok')continue
      assert.equal(paths.master.frame,r.dryFrame)
      assert.equal(paths.output.frame,r.frame)
      for(const path of Object.values(paths)){
        for(const key of ['quiet','missing','afterDryMissing','afterDryQuiet'])
          assert.ok(Number.isInteger(path[key])&&path[key]>=0)
        assert.ok(path.quiet>=path.afterDryQuiet&&path.missing>=path.afterDryMissing)
      }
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
// Do not reward a missed onset with a faster median. Compare only
// complete adjacent version pairs and retain the full attempt counts.
for(const version of versions){
  const rr=starts(all).filter(r=>r.version===version)
  assert.deepEqual([rr.length,rr.filter(r=>r.status==='ok').length,sum(rr,'firstLate')],
    version==='2.35'?[64,64,0]:[64,62,22])
  const jumps=rr.flatMap(r=>r.deltas.first)
  assert.equal(jumps.length,sum(rr.map(r=>r.deltas),'count'))
  assert.deepEqual([jumps.length,jumps.filter(x=>x.afterDry).length,Math.max(...jumps.map(x=>Math.abs(x.frames)))],
    version==='2.35'?[21,0,6144]:[46,2,2048])
  assert.deepEqual(result(trials.filter(r=>r.version===version).map(r=>r.report)),[2560,2560,0,Number(version==='2.35')])
}
for(const engine of ['chromium','desktop']){
  const pairs=[]
  for(const session of sessions){
    for(const [pass,settings] of plan.entries()){
      if(settings.warm)continue
      const pair=starts(session).filter(r=>r.engine===engine&&r.pass===pass&&r.status==='ok')
        .sort((a,b)=>a.version.localeCompare(b.version))
      if(pair.length===2)pairs.push({diff:pair[1].actionToAudioMs-pair[0].actionToAudioMs})
    }
  }
  assert.deepEqual([pairs.length,percentiles(pairs,'diff')[0]],engine==='chromium'?[10,8.8]:[12,2.8])
}
const stall=trials.find(r=>r.report.restarts)
assert.deepEqual([stall.arch,stall.engine,stall.version,stall.polls.slowest.step,stall.polls.slowest.gap,
  stall.polls.slowest.advance],['x64','desktop','2.35',322,498.5,499.229])
assert.equal(stall.report.restartLog.events[0].shiftMs,130.946)
console.log('Frame discontinuities',skipped.length,'starts',skipped.reduce((s,r)=>s+r[2],0),'jumps')
for(const [name,rows] of [['Intel desktop',starts(all).filter(r=>r.engine==='desktop')],
  ['Intel browser',starts(all).filter(r=>r.engine==='chromium')],['Windows browser',starts(local.entries)]]){
  for(const v of versions){
    const groups=Map.groupBy(rows.filter(r=>r.version===v),r=>[r.warm?'warm':'cold',r.dense?'dense':'sparse',r.control?2:4,r.leadMs].join('/'))
    for(const [group,rr] of groups){
      const ok=rr.filter(r=>r.status==='ok')
      console.log(name,v,group,'usable',ok.length,'of',rr.length,'late',sum(rr,'firstLate'),
        'median and p95',ok.length?percentiles(ok,'actionToAudioMs'):null,
        'minimum margin',Math.min(...rr.flatMap(r=>r.marginsMs)))
    }
  }
}
for(const arch of ['x64','arm64'])for(const engine of ['desktop','chromium']){
  const mm=trials.filter(x=>x.arch===arch&&x.engine===engine)
  for(const kind of ['reference','dense']){
    const order=mm.filter(x=>x.workload===kind).map(x=>x.version)
    assert.deepEqual(order,kind==='dense'?['2.35','2.34','2.34','2.35']:['2.34','2.35','2.35','2.34'])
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
  assert.match(s.clockHistory,/50 ms queue target .* [0-9]+ resynchronizations/)
  assert.equal(s.results[0].transport[0],250)
  assert.equal(s.results[0].transport.at(-1),252)
}
assert.deepEqual([clock.receiver.length,clock.pending.length,clock.gaps.length],[7,4,12])
for(const r of [...clock.receiver,...clock.pending]){
  assert.ok(!r.wrongPitch&&!r.pending&&!r.missedFrames)
  assert.deepEqual(r.attacks,r.releases)
}
assert.equal(clock.hostedReceiver.commit,main.commit)
assert.equal(clock.hostedReceiver.rows.length,18)
for(const r of clock.hostedReceiver.rows){
  assert.deepEqual([r.pending,r.wrongPitch,r.missedFrames],[0,0,0])
  assert.deepEqual(r.attacks,r.releases)
  if(['replay','drain'].includes(r.action))
    assert.deepEqual([r.attacks.length,r.start,r.stop,r.clock],[8,1,1,366])
}
assert.equal(clock.slowReceiver.length,3)
for(const set of [clock.reconnect,clock.hostedReceiver.reconnect]){
  assert.equal(set.length,4)
  assert.equal(new Set(set.map(r=>r.follower+'-'+r.cancellable)).size,4)
  for(const r of set){
    assert.ok(r.before&&r.after)
    if(r.follower)assert.deepEqual([r.clocks,r.transport],[0,[]])
    else assert.ok(r.clocks>0&&r.transport.at(-1)===252)
  }
}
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
    assert.ok(r.nextClockMs>=r.pause&&r.intervalMs>0&&Number.isFinite(r.queuedMs))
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
for(const [key,round] of Object.entries(installs)){
  if(key==='interruptedAttempts')continue
  assert.equal(round.testedRevision,main.commit)
  for(const r of Object.values(round.jobs)){
    assert.ok(r.projectPreserved&&r.removed)
    assert.equal(r.version,'2.35.0')
    assert.equal(r.commit,main.commit)
    for(const [name,step] of Object.entries(r.upgrades)){
      assert.equal(step.fromVersion,'2.34.0')
      assert.equal(step.toSha256,r.digests[name])
      assert.equal(step.snapshotSha256,step.restoredSha256)
      assert.deepEqual(step.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
      assert.ok(step.rolledBack&&step.retried&&step.restarted&&step.reopened)
    }
    for(const [name,digest] of Object.entries(r.digests)){
      if(key==='independentBuild')continue
      assert.equal(digest,hashes[name])
      assert.equal(digest,main.assets[name].sha256)
    }
  }
  for(const [id,obs] of Object.entries(round.observations)){
    assert.equal(obs.idle.length,12)
    const reads=round.jobs[id].exitReads
    assert.equal(reads.length,12)
    assert.deepEqual(obs.transitions.map(t=>[t.previous,t.step]),[['restart','rollback'],['rollback','retry']])
    for(const t of obs.transitions){
      const file=reads.find(r=>r.stage===t.previous).files.find(f=>f.fileRole==='executable')
      assert.equal(t.lastClearMs,file.samplesMs.at(-1))
      assert.equal(file.codes.at(-1),0)
      assert.ok(t.gapMs===null||t.gapMs>=0)
      assert.equal(t.codes.at(-1),0)
      assert.equal(t.exitCode,0)
    }
  }
}
assert.equal(Object.keys(installs.independentRechecks.jobs).length,2)
assert.equal(Object.keys(installs.independentBuild.jobs).length,5)
assert.equal(Object.keys(installs.windowsAfterConflict.jobs).length,1)
assert.equal(installs.interruptedAttempts.length,3)
for(const [set,short,long] of [[main,[1600,1600,0,0],[1280,1280,0,1]],[main.otherHosts,[1600,1600,3,0],[1280,1280,2,0]]]){
  assert.deepEqual(result(set.jobs.flatMap(x=>x.trials)),short)
  assert.deepEqual(result(set.minutes.map(m=>m.report)),long)
}
for(const failed of installs.interruptedAttempts){
  assert.equal(failed.commit,main.commit)
  assert.ok(!Object.hasOwn(installs.release.jobs,failed.job))
  const after=failed.observations.filter(x=>x.stage===failed.stage)
  const exit=after.find(x=>x.phase==='exit-read'&&x.result==='still-busy')
  if(exit){
    assert.equal(exit.codes.length,21)
    assert.ok(exit.codes.every(c=>[32,33].includes(c)))
    const later=after.find(x=>x.phase==='exit-followup'&&x.fileRole===exit.fileRole)
    assert.ok(later)
    const snapshots=after.filter(x=>x.phase==='exit-resources-during')
    assert.ok(snapshots.length===2&&snapshots.every(x=>x.bracketed&&x.categories.console===1&&x.matches.other===1))
    if(failed.stage==='retry-restart'){
      assert.equal(later.samplesMs.at(-1),10000)
      assert.equal(later.result,'still-busy')
    }else{
      const release=after.find(x=>x.phase==='exit-resources-after')
      assert.deepEqual(release.recheck.codes,[0,0,0])
      assert.ok([5265,8782].includes(release.firstFreeMs))
    }
  }else assert.ok(failed.observations.some(x=>x.state==='refused'||x.state==='unknown'))
}
assert.equal(Object.keys(main.assets).length,8)
for(const [name,r] of Object.entries(main.assets)){
  assert.match(r.sha256,/^[a-f0-9]{64}$/)
  assert.ok(r.bytes>0&&!/[\\/]/.test(name))
}
console.log('Checked timing, receiver, reader, installer and download evidence.')
