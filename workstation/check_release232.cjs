'use strict'
// Verify the archived measurements offline. No MIDI, device access or audio.
const assert=require('node:assert/strict')
const build=require('./timing-2.32.json')
const paired=require('./paired-2.32.json')
const installs=require('./installations-2.32.json')
const clock=require('./clock-2.32.json')
const windows=require('./windows-2.32.json')
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0)
const values=(rows,key)=>rows.map(r=>r[key]).sort((a,b)=>a-b)
const median=(rows,key)=>{
  const v=values(rows,key)
  assert.ok(v.length&&v.every(Number.isFinite))
  return +((v[(v.length-1)>>1]+v[v.length>>1])/2).toFixed(3)
}
const summarize=rows=>['attacks','referenceAttacks','lateVoices','restarts'].map(k=>sum(rows,k))
const goodHash=h=>assert.match(h,/^[a-f0-9]{64}$/)
assert.match(build.commit,/^[a-f0-9]{40}$/)
for(const d of [paired,clock,windows,installs.release])assert.equal(d.commit,build.commit)
assert.equal(build.run,installs.release.run)
assert.equal(build.jobs.length,4)
const short=build.jobs.flatMap(j=>j.trials)
const minutes=build.minutes.map(m=>m.report)
assert.deepEqual([short.length,minutes.length],[192,8])
assert.deepEqual(summarize(short),[1600,1600,0,0])
assert.deepEqual(summarize(minutes),[1280,1280,0,0])
const repeat=build.otherHosts
assert.equal(repeat.commit,build.commit)
assert.deepEqual(summarize([...repeat.jobs.flatMap(j=>j.trials),...repeat.minutes.map(m=>m.report)]),
  [2128,2128,0,0])
assert.deepEqual([sum(short,'referenceAttacks'),sum(minutes,'referenceAttacks')],[1600,1280])
for(const job of build.jobs)console.log(job.host,'short',summarize(job.trials))
console.log('All short trials',summarize(short),'minutes',summarize(minutes))
for(const x of build.minutes){
  const r=x.report
  assert.equal(r.mode,'balanced')
  assert.equal(r.referenceAttacks,160)
  assert.equal(r.steps,448)
  assert.equal(r.restarts,r.restartLog?.events.length??0)
  console.log(x.host,x.source,r.workload,summarize([r]),'wall minus audio',+(r.playbackMs-r.audioClockMs).toFixed(3))
}
const local=require('./local-2.32.json')
assert.equal(local.platform,'win32')
assert.equal(local.commit,build.commit)
assert.equal(local.entries.length,20)
for(const v of ['2.31','2.32']){
  const group=local.entries.filter(r=>r.version===v)
  assert.deepEqual(summarize(group.filter(r=>r.report).map(r=>r.report)),[640,640,0,0])
  const dense=group.filter(r=>r.warm&&r.dense)
  assert.equal(dense.length,4)
  assert.ok(dense.every(r=>r.firstLate===0&&r.marginsMs.length===12&&r.status==='ok'))
  console.log('Windows local',v,'median preparation and Play',median(dense,'prepMs'),median(dense,'actionToAudioMs'),
    'lowest margin',Math.min(...dense.flatMap(r=>r.marginsMs)))
}
const pairs=Object.values(paired.jobs).flat()
const starts=pairs.filter(r=>r.format==='studio-play-start/2')
const comparisons=pairs.filter(r=>r.format==='studio-mac-232/1')
assert.deepEqual([starts.length,comparisons.length],[24,32])
for(const [version,late,restarts] of [['2.31',13,0],['2.32',0,1]]){
  const rows=comparisons.filter(r=>r.version===version).map(r=>r.report)
  assert.deepEqual(summarize(rows),[2560,2560,late,restarts])
}
// Recreate the measured step 319 rejoin, with the preceding steps on time.
// A 1.46-second gap exhausted the queue. Keep the shift separate from clock loss.
require('./latency')
const incident=comparisons.find(t=>t.arch==='x64'&&t.engine==='desktop'&&
  t.version==='2.32'&&t.pass===0&&t.workload==='dense').report
const event=incident.restartLog.events[0]
const wake=incident.restartLog.wakes[0]
assert.deepEqual(wake.map(r=>r.depth),[3,2,4,0])
assert.deepEqual(wake.map(r=>r.gapMs),[14.3,245.8,16.3,1459.3])
assert.deepEqual([event.step,event.originalMs,event.shiftMs],[319,42625,761.365])
const timing=new StudioTiming()
timing.firstDue=0
timing.steps=timing.sinceRestart=318
timing.wakeGapMs=wake.at(-1).gapMs
const deadline=event.originalMs/1000
const actual=deadline-wake.at(-1).marginMs/1000
assert.ok(timing.observeStep(deadline,actual))
assert.ok(timing.restartAt(deadline,actual)>actual)
assert.deepEqual(timing.restartLog(),{events:[event],endOffsetMs:761.365})
assert.equal(incident.attacks,160)
assert.equal(Math.round(incident.playbackMs-incident.audioClockMs),3406)
for(const engine of ['desktop','chromium']){
  const rows=starts.filter(r=>r.engine===engine)
  for(let pass=0;pass<6;pass++){
    const p=rows.filter(r=>r.pass===pass)
    assert.deepEqual(p.map(r=>r.version),pass%2?['2.32','2.31']:['2.31','2.32'])
    for(const r of p){
      assert.equal(r.arch,'x64')
      assert.equal(r.leadMs,r.dense&&(!r.warm||r.version==='2.32')?44:24)
      assert.equal(r.marginsMs.length,r.dense?12:1)
      assert.equal(r.firstMarginMs,Math.min(...r.marginsMs))
      assert.equal(r.firstLate,r.marginsMs.filter(m=>m<0).length)
      assert.ok(!r.warm||r.prepMs>0)
    }
  }
  for(const v of ['2.31','2.32']){
    const dense=rows.filter(r=>r.warm&&r.dense&&r.version===v)
    const valid=dense.filter(r=>r.status==='ok')
    console.log(engine,v,valid.length,'usable dense starts. Median preparation, Play and minimum setup margin',
      median(dense,'prepMs'),median(valid,'actionToAudioMs'),Math.min(...dense.flatMap(r=>r.marginsMs)),
      'late voices',sum(dense,'firstLate'))
  }
  for(const arch of ['x64','arm64']){
    const group=comparisons.filter(r=>r.arch===arch&&r.engine===engine)
    for(const workload of ['reference','dense']){
      const sequence=group.filter(r=>r.workload===workload).map(r=>r.version)
      const order=['2.31','2.32','2.32','2.31']
      assert.deepEqual(sequence,workload==='reference'?order:order.map(x=>x==='2.32'?'2.31':'2.32'))
    }
    for(const v of ['2.31','2.32']){
      const a=group.filter(r=>r.version===v).map(r=>r.report)
      assert.equal(sum(a,'referenceAttacks'),640)
      console.log(arch,engine,v,summarize(a),'wall minus audio',a.map(r=>Math.round(r.playbackMs-r.audioClockMs)))
    }
  }
}
for(const s of [clock.local,clock.pages]){
  assert.equal(s.syntheticMidi,true)
  assert.deepEqual(['turns','wrongTurns','missedSamples','clockEchoes'].map(k=>sum(s.results,k)),[160,0,0,0])
  assert.deepEqual(s.results[0].transport,[250,252])
  assert.match(s.clockHistory,/50 ms queue target .* 0 resynchronizations$/)
}
assert.equal(clock.receiver.length,7)
assert.ok(clock.receiver.every(r=>!r.wrongPitch&&!r.pending&&!r.missedFrames))
assert.equal(clock.gaps.length,12)
for(const [pause,expected] of [[45,[1,0]],[52,[2,0]],[85,[2,2]]]){
  const rows=clock.gaps.filter(r=>r.pause===pause)
  assert.equal(rows.length,4)
  assert.deepEqual([25,50].map(lead=>rows.filter(r=>r.lead===lead&&r.transport.includes(242)).length),expected)
  for(const r of rows){
    assert.equal(r.missedSamples,0)
    assert.ok(r.elapsedMs>=pause)
    assert.deepEqual(r.transport,r.history.includes('0 resynchronizations')?[250,252]:[250,252,242,251,252])
  }
}
const control=windows.reader
assert.equal(control.gate[0].result,'still-busy')
assert.deepEqual([control.idle,...control.during,...control.samples,...control.after].map(r=>r.matches.test),[0,1,1,0])
assert.ok(control.samples[0].bracketed)
assert.equal(control.after[0].firstFreeMs,3250)
const receipts=Object.values(installs.release.jobs)
assert.equal(receipts.length,5)
const digests=Object.assign({},...receipts.map(r=>r.digests))
assert.equal(Object.keys(digests).length,6)
for(const r of receipts){
  assert.equal(r.commit,build.commit)
  assert.equal(r.version,'2.32.0')
  assert.ok(r.projectPreserved&&r.removed)
}
for(const round of [installs.windowsDiagnostic,installs.independentRechecks]){
  for(const r of Object.values(round.jobs)){
    assert.ok(r.projectPreserved&&r.removed)
    for(const [file,digest] of Object.entries(r.digests))assert.equal(digest,digests[file])
  }
}
for(const round of [installs.release,installs.windowsDiagnostic,installs.independentRechecks]){
  const [[id,controls]]=Object.entries(round.observations)
  assert.equal(controls.idle.length,12)
  assert.ok(controls.idle.every(r=>r.state==='observed'&&!Object.keys(r.categories).length))
  assert.equal(round.jobs[id].exitReads.length,12)
  assert.ok(round.jobs[id].exitReads.every(r=>r.files.every(f=>f.codes.length===1&&f.codes[0]===0)))
}
for(const [name,hash] of Object.entries(digests)){
  goodHash(hash)
  assert.equal(build.assets[name].sha256,hash)
}
assert.equal(Object.keys(build.assets).length,8)
for(const [name,data] of Object.entries(build.assets)){
  goodHash(data.sha256)
  assert.ok(data.bytes>0&&!/[\\/]/.test(name))
}
console.log('Verified MONOTRIBE rehearsals, hosted timing, Windows lock control and package evidence.')
