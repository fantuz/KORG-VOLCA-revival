'use strict'
// Recompute the Studio 2.11 tables from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.11',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.11.json')
  const sessions={windows,intel,repeat}
  const editions=['2.10','2.11']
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
  const rows=require('./rehearsals-2.11.json')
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
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.11')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.10-vs-2.11')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    for(const edition of ['Studio 2.10','Studio 2.11']){
      const pairs=rows.filter(r=>r.edition===edition)
      assert.equal(pairs.length,n/2)
      const takes=pairs.flatMap(p=>[p.balanced,p.live??p.stage])
      for(const t of takes)if(t.status==='ok')assert.ok(t.startup)
    }
  }
})
test('verified four-platform rounds used the same public 2.10 packages and restored all snapshots',()=>{
  const current=require('./installations-2.11.json')
  const previous=require('./installations-2.10.json').release
  assert.ok(current.release&&current.repeat)
  for(const round of Object.values(current)){
    assert.equal(Object.keys(round.jobs).length,4)
    const names=new Set()
    for(const job of Object.values(round.jobs)){
      const prior=Object.values(previous.jobs).find(x=>x.runner===job.runner)
      assert.equal(job.version,'2.11.0')
      assert.ok(job.removed&&job.projectPreserved)
      for(const [file,u] of Object.entries(job.upgrades)){
        names.add(file)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.11.0','2.10.0')])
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

test('the extra Intel run is distinct from the original comparison',()=>{
  const retry=require('./intel-retry-2.11.json')
  assert.equal(retry.job,155996321866)
  const original=JSON.parse(study('Repeat-2.10-vs-2.11'))
  assert.ok(original.some(t=>t.job===155989585748))
  assert.ok(original.every(t=>t.job!==retry.job))
  assert.equal(retry.short.length,24)
  const takes=retry.short.flatMap(t=>[t.balanced,t.live??t.stage])
  assert.ok(takes.every(t=>t.status==='ok'&&t.traceCheck.state==='aligned'&&!t.lateVoices&&!t.restarts))
  assert.equal(takes.reduce((n,t)=>n+t.attacks,0),512)
  assert.equal(retry.rehearsals.length,3)
  for(const {report} of retry.rehearsals){
    const r=StudioLongRehearsal.review(report)
    assert.equal(r.mode,'live')
    assert.equal(r.attacks,160)
    assert.equal(r.clocks.length,8)
  }
})
