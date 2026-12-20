'use strict'
// Recompute the Studio 2.12 tables from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.12',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.12.json')
  const sessions={windows,intel,repeat}
  const editions=['2.11','2.12']
  for(const [host,rows] of Object.entries(sessions)){
    assert.equal(rows.length,40)
    const conditions=['Play cold sparse','Play cold dense','Play warm sparse','Play warm dense','Record cold dense']
    for(const [i,r] of rows.entries()){
      assert.equal(r.format,'studio-action/1')
      const v=editions[Number('01101001'[Math.floor(i/5)])]
      assert.equal(r.edition,'Volca Revival Studio '+v)
      assert.equal([r.button,r.context,r.chord].join(' '),conditions[i%5])
      assert.ok(r.initialSilence>=128&&r.audioMs>=r.armMs&&r.armMs>=0)
      assert.equal(r.leadMs,r.chord==='dense'?128:35)
      const sum=r.contextMs+r.resumeMs+r.mixerAndSetupMs+r.recordMs+r.remainingMs
      assert.ok(Math.abs(sum-r.armMs)<.01)
      assert.ok(r.clock&&['steady','warm','fallback'].includes(r.clock.policy))
      if(r.clock.policy==='steady')assert.ok(r.clock.clockAgeMs>=100&&r.clock.steady>=3)
    }
    conditions.forEach((name,k)=>{
      const samples=editions.map(v=>rows.filter((r,i)=>i%5===k&&r.edition.endsWith(v)))
      console.log(host,name,...samples.map(s=>median(s.map(r=>r.audioMs))))
    })
  }
})
test('continuous reports survive import, including incomplete timing and any late voices',()=>{
  const rows=require('./rehearsals-2.12.json')
  assert.equal(rows.length,18)
  assert.equal(rows.filter(t=>t.report.workload==='reference').length,4)
  for(const {host,report} of rows){
    const r=StudioLongRehearsal.review(report)
    assert.equal(r.steps,448)
    assert.equal(r.probes,160)
    assert.equal(r.voices,r.workload==='reference'?160:5504)
    assert.equal(r.clocks.length,8)
    console.log(host,r.mode,r.status,r.attacks,r.lateVoices,r.restarts,r.maxResidualMs)
  }
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.12')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.11-vs-2.12')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    for(const edition of ['Studio 2.11','Studio 2.12']){
      const pairs=rows.filter(r=>r.edition===edition)
      assert.equal(pairs.length,n/2)
      const takes=pairs.flatMap(p=>[p.balanced,p.live??p.stage])
      for(const t of takes)if(t.status==='ok')assert.ok(t.startup)
    }
  }
})
test('verified five-job rounds used the same public 2.11 packages and restored all snapshots',()=>{
  const current=require('./installations-2.12.json')
  const previous=require('./installations-2.11.json').release
  assert.ok(current.release&&current.repeat)
  for(const round of Object.values(current)){
    assert.equal(Object.keys(round.jobs).length,5)
    const windows=Object.values(round.jobs).filter(job=>job.runner==='Windows-X64')
    assert.deepEqual(windows.map(j=>j.edition).sort(),['portable','setup'])
    for(const job of windows){
      const files=Object.keys(job.upgrades)
      assert.equal(files.length,1)
      assert.ok(files[0].endsWith(job.edition==='setup'?'-setup.exe':'-windows-x64.zip'))
    }
    const names=new Set()
    for(const job of Object.values(round.jobs)){
      const prior=Object.values(previous.jobs).find(x=>x.runner===job.runner)
      assert.equal(job.version,'2.12.0')
      assert.ok(job.removed&&job.projectPreserved)
      for(const [file,u] of Object.entries(job.upgrades)){
        names.add(file)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.12.0','2.11.0')])
        assert.equal(u.toSha256,job.digests[file])
        assert.equal(u.interruptedAt,'after-first-close')
        assert.deepEqual(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
        assert.match(u.snapshotSha256,/^[0-9a-f]{64}$/)
        assert.equal(u.restoredSha256,u.snapshotSha256)
        assert.ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
    }
    assert.equal(names.size,6)
  }
})

test('separate Server 2022 check uses the original installer and the complete rollback path',()=>{
  const extra=require('./installer-2022-2.12.json')
  const primary=require('./installations-2.12.json')
  assert.ok(extra.release)
  for(const [name,{source,build,receipt}] of Object.entries(extra)){
    const round=primary[name]
    const setup=Object.values(round.jobs).find(job=>job.edition==='setup')
    const [file]=Object.keys(setup.digests),u=receipt.upgrades[file]
    assert.equal(source,setup.commit)
    assert.equal(build,round.run)
    assert.deepEqual(receipt.digests,setup.digests)
    assert.equal(u.toSha256,setup.digests[file])
    assert.equal(u.fromSha256,setup.upgrades[file].fromSha256)
    assert.deepEqual(u.verifiedExits,setup.upgrades[file].verifiedExits)
    assert.equal(u.snapshotSha256,u.restoredSha256)
    assert.ok(u.rolledBack&&u.retried&&receipt.removed&&receipt.projectPreserved)
  }
})

test('both Mac jobs compare the two released apps and retain speed and scheduling observations',()=>{
  const pairs=require('./mac-apps-2.12.json')
  const editions=['2.11.0','2.12.0']
  assert.equal(pairs.length,4)
  for(const cpu of ['arm64','x64']){
    const rows=pairs.filter(r=>r.cpu===cpu)
    assert.deepEqual(rows.map(r=>r.version),cpu==='arm64'?editions:editions.slice().reverse())
    assert.equal(new Set(rows.map(r=>r.job)).size,1)
    for(const {version,report,trials} of rows){
      const r=StudioLongRehearsal.review(report)
      assert.deepEqual([r.steps,r.probes,report.mode,report.workload],[448,160,'live','dense'])
      assert.equal(report.clocks.length,8)
      assert.equal(trials.length,cpu==='arm64'?9:12)
      assert.ok(trials.every(t=>t.format==='studio-timing/1'&&t.arch===cpu&&t.browser==='electron'))
      const takes=trials.flatMap(t=>[t.balanced,t.live??t.stage])
      const aligned=takes.filter(t=>t.status==='ok'&&t.traceCheck?.state==='aligned')
      console.log(cpu,version,'elapsed',report.playbackMs,'audio',report.audioClockMs,
        'late',report.lateVoices,'aligned',aligned.length,'of',takes.length)
    }
  }
})

test('release comparison preserves matched Live edit order, recorded onsets and repeats',()=>{
  const {sha256,minutes,removals}=require('./edit-latency-2.12.json')
  const editions=require('./continuity-2.12.json').releases
  for(const v of ['2.11','2.12'])assert.equal(sha256[v],editions[v+'.0'].htmlSha256)
  assert.deepEqual(minutes.map(s=>s.edition.split(' ').at(-1)),['2.12','2.11','2.11','2.12'])
  for(const s of minutes){
    assert.deepEqual([s.seconds,s.mode,s.controls,s.repeats,s.rate],[120,'live',31,70,48000])
    assert.equal(s.rows.length,140)
    assert.ok(s.rows.every(t=>t.clickMs>0))
    assert.equal(s.rows.filter(t=>!t.add&&t.onsetMs===null).length,70)
  }
  for(const [v,immediate,queued,inserted] of [['2.11',102,38,0],['2.12',138,40,38]]){
    const a=minutes.filter(s=>s.edition.endsWith(v)).flatMap(s=>s.rows.filter(t=>t.add))
    const read=a.filter(t=>t.readBeforeClick)
    const attacks=items=>items.filter(t=>Number.isFinite(t.onsetMs)).length
    assert.deepEqual([a.length,attacks(a),read.length,attacks(read)],[140,immediate,queued,inserted])
  }
  assert.equal(removals.length,9)
  assert.ok(removals.every(t=>t.nextPassSilent===7&&t.controls===3))
  assert.equal(removals.flatMap(t=>t.rows).filter(e=>e.clickMs>0&&e.onsetMs===null).length,63)
})
