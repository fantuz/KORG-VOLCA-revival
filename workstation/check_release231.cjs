// Replay the published Studio 2.31 observations offline. No MIDI or audio required.
'use strict'
const assert=require('node:assert/strict')
for(const module of ['./project','../recovery/rig','./tribe_sync','./tribe_ranges','./latency','./benchmark','./long_rehearsal'])require(module)
const study=require('./timing-2.31.json')
const scene=require('./scenes-2.31.json')
const locks=require('./windows-2.31.json')
const sum=(a,k)=>a.reduce((s,v)=>s+v[k],0)
const median=values=>{
  assert.ok(values.length&&values.every(Number.isFinite))
  const v=values.slice().sort((a,b)=>a-b)
  return +((v[(v.length-1)>>1]+v[v.length>>1])/2).toFixed(3)
}
const clips=TribeRanges.parse(JSON.stringify(require('./ranges-2.31.json')))
assert.deepEqual(clips,TribeRanges.example())
const check=(unit,i)=>TribeRanges.review(clips,unit).comparisons[i-1]
assert.deepEqual(check('A',3).parts,[{name:'Hat',count:1}])
assert.deepEqual([check('A',3).minimum,check('A',2).common,check('B',3).minimum,check('B',3).parts],[1,4,1,[]])
clips.clips[0].end=28000
assert.equal(check('A',3).minimum,null)

assert.equal(study.commit,scene.commit)
assert.equal(study.commit,locks.commit)
for(const runs of [scene.liveTurns,scene.recordReplay]){
  assert.deepEqual(['turns','missedSamples','wrongPitch','echoes'].map(k=>sum(runs,k)),[128,0,0,0])
}
assert.equal(scene.receiver.length,7)
for(const t of scene.receiver){
  assert.deepEqual(t.attacks,t.releases)
  assert.deepEqual([t.pending,t.wrongPitch,t.missedFrames],[0,0,0])
  assert.equal(t.processedDuringPause,t.dueDuringPause)
  if(t.cancellable)assert.equal(t.queuedBeforePause,t.dueDuringPause)
}
const replay=scene.receiver.filter(t=>t.action==='replay')
assert.deepEqual(replay.map(t=>[t.attacks.length,t.start,t.stop,t.clock,t.audioEndMs,t.dueDuringPause]),
  [[8,1,1,366,0,118],[8,1,1,366,0,160],[8,1,1,366,0,86]])
assert.equal(scene.receiver.find(t=>t.action==='cancel').afterStop,0)
const loss=scene.receiver.filter(t=>t.action==='dropout')
assert.deepEqual(loss.map(t=>[t.cancellable,t.attacks.length,t.workerAfterPulseMs]),
  [[true,5,255.995],[false,5,21.495],[false,5,2008.21]])
assert.ok(loss.every(t=>Math.abs(t.audioAfterPulseMs-250)<4))
assert.deepEqual(scene.overdub.map(t=>[t.passed,sum(t.results,'turns'),sum(t.results,'missedSamples'),
  t.results[0].clockPulses,t.results[0].clockInterval.maxMs]),[[false,160,0,3069,52.054],[true,160,0,3075,.711]])

const totals=rows=>['attacks','referenceAttacks','lateVoices','restarts'].map(k=>sum(rows,k))
const short=study.jobs.flatMap(j=>j.trials)
assert.deepEqual([study.jobs.length,short.length,...totals(short)],[4,192,1600,1600,16,1])
for(const job of study.jobs){
  for(const s of job.summary){
    const a=job.trials.filter(t=>t.runtime===s.runtime)
    assert.deepEqual([a.length,...totals(a)],[s.n,s.attacks,s.ref,s.late,s.restarts])
    const times=a.filter(t=>t.mode==='live').map(t=>t.actionToAudioMs)
    assert.deepEqual([median(times),Math.max(...times),Math.max(...a.map(t=>t.maxResidualMs))],[s.first,s.max,s.residual])
  }
}
const minute=study.minutes.map(t=>t.report)
assert.deepEqual([minute.length,...totals(minute)],[8,1280,1280,5,1])
const validate=r=>StudioLongRehearsal.parse(JSON.stringify(r))
minute.forEach(validate)
const shifted=minute.find(r=>r.restarts)
const event=shifted.restartLog.events[0]
assert.deepEqual([event.step,event.gapMs,event.lateMs,shifted.maxResidualMs],[58,419.3,252.833,288.115])
const timing=new StudioTiming()
timing.firstDue=0
timing.steps=event.step
timing.wakeGapMs=event.gapMs
timing.restartAt(event.dueMs/1000,(event.dueMs+event.lateMs)/1000)
assert.deepEqual(timing.restartLog().events,[event])
const rolls=minute.find(r=>r.lateVoices)
const fill=rolls.setup.rows.find(t=>t.step===336)
assert.deepEqual([fill.entryMs,fill.voiceMs.length,fill.voiceMs.at(-1),rolls.maxResidualMs],[20.143,23,37.732,.295])
assert.ok(rolls.late.every(t=>t.step===336&&t.source==='roll'&&t.wakeMs===445.7))
assert.equal(+(fill.entryMs-fill.voiceMs[rolls.late[0].voice-1]).toFixed(3),rolls.late[0].marginMs)

const fixtures=Object.values(locks.jobs).flat()
const long=fixtures.find(f=>f.fixture==='long-reader')
assert.deepEqual(long.gate[0].codes,Array(21).fill(32))
assert.deepEqual(long.during[0].matches,{test:1,other:0,uncertain:0})
assert.deepEqual(long.after[0].matches,{test:0,other:0,uncertain:0})
assert.equal(long.after[0].firstFreeMs,3250)
const copies=fixtures.filter(f=>f.drives?.distinctVolumes&&f.restoredSha256)
assert.equal(copies.length,2)
for(const c of copies){
  assert.equal(c.refusedSha256,c.snapshot.sha256)
  assert.equal(c.restoredSha256,c.snapshot.sha256)
  assert.ok(c.drives.distinctVolumes&&c.workingPreserved&&c.snapshotPreserved)
}

const mac=require('./mac-2.31.json')
assert.equal(mac.build,study.commit)
assert.equal(mac.starts.length,32)
for(const start of mac.starts){
  assert.equal(start.warm,[false,true,true,false][start.pass])
  assert.equal(start.dense,start.ordinal%2===1)
  assert.equal(start.firstVoices,start.dense?12:1)
  assert.equal(start.leadMs,start.dense&&!start.warm?44:24)
  assert.ok(start.leadMs+start.clock.targetMs===84&&start.clock.clockAgeMs+.001>=start.clock.targetMs)
  assert.equal(start.status,start.silent>=128&&start.frame>=start.armFrame?'ok':'uncertain')
  assert.ok(Math.abs(start.actionToAudioMs-start.armMs-(start.frame-start.armFrame)*1000/start.rate)<.002)
}
for(const stats of mac.stats){
  const valid=mac.starts.filter(s=>s.status==='ok'&&s.engine===stats.engine)
  for(const warm of [true,false]){
    const group=valid.filter(s=>s.warm===warm),row=warm?stats.warm:stats.cold
    const times=group.map(s=>s.actionToAudioMs)
    assert.deepEqual([group.length,median(times),Math.max(...times),sum(group,'restarts'),sum(group,'firstLate')],
      [row.n,row.action,row.max,row.restarts,row.late])
    for(const [k,values] of Object.entries({
      prep:group.map(s=>s.prepMs),total:group.map(s=>s.prepMs+s.actionToAudioMs),clock:group.map(s=>s.clock.waitMs),
      first:group.map(s=>s.firstProgressMs).filter(Number.isFinite),context:group.map(s=>s.contextMs),graph:group.map(s=>s.graphMs)
    }))assert.equal(median(values),row[k])
  }
  const saved=[],total=[]
  for(const [before,after] of [[0,1],[3,2]]){
    const changes=[]
    for(const cold of valid.filter(t=>t.pass===before)){
      const warm=valid.find(t=>t.pass===after&&t.ordinal===cold.ordinal)
      if(!warm)continue
      changes.push(+(cold.actionToAudioMs-warm.actionToAudioMs).toFixed(3))
      total.push(+(warm.prepMs+warm.actionToAudioMs-cold.actionToAudioMs).toFixed(3))
    }
    assert.equal(median(changes),stats.orders[before/3])
    saved.push(...changes)
  }
  assert.deepEqual([saved.length,saved.filter(t=>t>0).length,median(saved),median(total)],
    [stats.pairs,stats.wins,stats.medianSaving,stats.medianWithPrepDelta])
  console.log(stats.engine,'paired Play saving',median(saved),'ms, change including preparation',median(total),'ms')
}
assert.deepEqual(mac.minutes.map(r=>r.condition),['reference','short','reserve','reserve','short','reference'])
for(const {condition,report:r} of mac.minutes){
  validate(r)
  assert.equal(r.workload,condition==='reference'?'reference':'dense')
  if(condition==='short')assert.deepEqual([r.setup.fillSteps,r.setup.tailSteps],[0,0])
  console.log(condition,'wall minus audio',+(r.playbackMs-r.audioClockMs).toFixed(1),'ms')
}

assert.deepEqual(mac.minutes.map(t=>totals([t.report])),[1,0,0,0,0,1].map(n=>[160,160,n,0]))
assert.deepEqual(mac.minutes.map(t=>+(t.report.playbackMs-t.report.audioClockMs).toFixed(1)),[28.3,2.1,67.9,1216.1,61.3,45.2])
for(const [versions,editions] of [
  [require('./comparison-2.31.json'),['2.30','2.31','2.31','2.30']],
  [require('./reversed-2.31.json'),['2.31','2.30','2.30','2.31']]
]){
  console.log('Release order',editions)
  assert.equal(versions.testedRevision,study.commit)
  const expected=editions[0]==='2.30'?['arm64','x64']:['x64']
  assert.equal(Object.keys(versions.jobs).length,expected.length)
  const arches=new Set()
  for(const rows of Object.values(versions.jobs)){
    assert.equal(rows.length,40)
    arches.add(rows[0].arch)
    for(const engine of ['desktop','chromium']){
      const series=rows.filter(t=>t.engine===engine)
      assert.equal(new Set(series.map(t=>t.engineVersion)).size,1)
      for(const [pass,v] of editions.entries()){
        const batch=series.filter(t=>t.pass===pass)
        assert.ok(batch.every(r=>r.version===v&&r.arch===rows[0].arch))
        assert.deepEqual(batch.map(r=>r.workload),['reference','reference','sustained','sustained','minute'])
        assert.deepEqual(batch.slice(0,4).map(r=>r.mode),['live','balanced','live','balanced'])
        const r=batch[4].report
        validate(r)
        assert.deepEqual(batch.slice(0,4).map(t=>t.first),Array(4).fill(pass<2?'balanced':'live'))
        assert.equal(r.workload,'dense')
        if(rows[0].arch==='x64'&&engine==='desktop'&&pass===0&&v==='2.31'){
          const pause=r.restartLog.events[0]
          assert.deepEqual([pause.step,pause.gapMs,pause.lateMs,pause.shiftMs],[258,1495.2,243.457,278.457])
          const t=new StudioTiming()
          t.firstDue=0
          t.steps=pause.step
          t.wakeGapMs=pause.gapMs
          t.restartAt(pause.dueMs/1000,(pause.dueMs+pause.lateMs)/1000)
          assert.deepEqual(t.restartLog().events,[pause])
        }
      }
      for(const v of ['2.30','2.31']){
        const group=series.filter(t=>t.version===v).map(t=>t.report||t)
        if(rows[0].arch==='x64'){
          const oldFirst=editions[0]==='2.30',desktop=engine==='desktop'
          const late=oldFirst&&!desktop&&v==='2.31'?4:0
          const restarts=desktop?v==='2.31':oldFirst&&v==='2.30'
          assert.deepEqual(totals(group),[424,424,late,Number(restarts)])
        }
        const lag=group.filter(t=>t.cycles).map(r=>+(r.playbackMs-r.audioClockMs).toFixed(1))
        console.log(rows[0].arch,engine,v,totals(group),'peak',Math.max(...group.map(r=>r.maxResidualMs)),'lag',lag,
          'Live median',median(group.filter(r=>r.mode==='live').map(r=>r.actionToAudioMs)))
      }
    }
  }
  assert.deepEqual([...arches].sort(),expected)
}

const source=require('./repeat-2.31.json')
assert.equal(Object.keys(source.jobs).length,3)
for(const test of Object.values(source.jobs)){
  const count={'repeat (windows-2025)':39,'repeat (ubuntu-24.04)':36,compare:22}[test.name]
  assert.deepEqual([test.chromium,test.sampleRate,Object.keys(test.tracks).length],['151.0.7922.34',44100,23])
  assert.deepEqual([test.mix.firstNonzero,test.mix.changedInOverlap,test.mix.peakInOverlap],[[2,2],count,1])
  const stems=Object.values(test.tracks)
  assert.equal(stems.filter(t=>t.firstNonzero[0]===null).length,3)
  assert.equal(sum(stems,'changedInOverlap'),count)
  for(const t of [...stems,test.mix]){
    assert.deepEqual(t.frames,[251370,251370])
    assert.equal(t.firstNonzero[0],t.firstNonzero[1])
    assert.ok(t.peakInOverlap<=1&&t.unpairedFrames===0)
  }
}
const receipts=require('./installations-2.31.json')
assert.equal(study.commit,receipts.release.commit)
assert.equal(study.run,receipts.release.run)
assert.equal(Object.keys(receipts.release.jobs).length,5)
const primary=Object.values(receipts.release.jobs)
const files=Object.assign({},...primary.map(j=>j.digests))
assert.equal(Object.keys(files).length,6)
assert.equal(files['Volca-Revival-Studio-2.31.0-windows-x64-setup.exe'],
  '25d24bb2a2d81279a2da007dd75c7d78b46191560b913e86a11c64c620985610')
for(const run of [receipts.release,receipts.windowsDiagnostic,receipts.independentRechecks]){
  assert.equal(run.testedRevision,study.commit)
  for(const [id,job] of Object.entries(run.jobs)){
    assert.deepEqual([job.commit,job.version,job.projectPreserved,job.removed],[run.commit,'2.31.0',true,true])
    for(const [name,digest] of Object.entries(job.digests)){
      assert.match(digest,/^[0-9a-f]{64}$/)
      assert.equal(digest,files[name])
    }
    const visits=job.exitReads
    if(!visits?.length)continue
    assert.equal(visits.length,12)
    for(const v of visits){
      const last=Math.max(...v.files.map(f=>f.samplesMs.at(-1)))
      assert.equal(last+v.observerDelayMs,v.lastAvailableMs)
      assert.ok(v.lastAvailableMs<=2000&&v.files.every(f=>f.codes.at(-1)===0))
    }
    const p=run.observations[id]
    assert.deepEqual(p.counts,[3])
    const ms=name=>visits.find(t=>t.stage===name).lastAvailableMs
    assert.equal(p.paired[0].importAfterLaunchMs,ms('reopen-only')-ms('launch-only'))
    assert.equal(p.paired[0].importBeforeLaunchMs,ms('reopen-repeat')-ms('launch-repeat'))
    console.log(id,'maximum exit check',Math.max(...visits.map(t=>t.lastAvailableMs)),'ms')
  }
}
const refused=receipts.interruptedAttempts.find(t=>t.job===159323073926)
assert.equal(refused.stage,'reopen-only')
const eventFor=phase=>refused.exitReads.find(t=>t.stage===refused.stage&&t.fileRole==='executable'&&t.phase===phase)
assert.deepEqual(eventFor('exit-read').codes,Array(21).fill(32))
assert.deepEqual(eventFor('exit-resources').matches,{test:0,other:1,uncertain:0})
assert.deepEqual(eventFor('exit-resources-after').matches,{test:0,other:0,uncertain:0})
assert.deepEqual(eventFor('exit-followup').samplesMs.slice(-2),[4500,4750])
assert.deepEqual(eventFor('exit-followup').codes.slice(-2),[32,0])
console.log('Verified release measurements, MONOTRIBE timelines and scenes, Windows locks and installation receipts.')
