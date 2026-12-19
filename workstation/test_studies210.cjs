'use strict'
// Recompute the Studio 2.10 tables from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.10',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.10.json')
  const sessions={windows,intel,repeat}
  const editions=['2.9','2.10']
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
      if(v==='2.10'){
        assert.ok(['steady','warm','fallback'].includes(r.clock.policy))
        if(r.clock.policy==='steady')assert.ok(r.clock.clockAgeMs>=100&&r.clock.steady>=3)
      }else assert.equal(r.clock,null)
    }
    conditions.forEach((name,k)=>{
      const samples=editions.map(v=>rows.filter((r,i)=>i%5===k&&r.edition.endsWith(v)))
      console.log(host,name,...samples.map(s=>median(s.map(r=>r.audioMs))))
    })
  }
})
test('scheduled notes agree with observed edits, with controls on both passes',()=>{
  const trials=require('./edit-latency-2.10.json')
  assert.equal(trials.length,9)
  for(const [mode,total] of Object.entries({live:16,balanced:12,stage:3})){
    const runs=trials.filter(t=>t.mode===mode)
    assert.equal(runs.length,3)
    const rows=runs.flatMap(t=>t.rows)
    assert.ok(runs.every(t=>t.nextPassSilent===7&&t.controls===3))
    assert.equal(rows.length,21)
    assert.ok(rows.every(t=>t.committed===Number.isFinite(t.onsetMs)&&t.clickMs>0))
    assert.equal(rows.filter(t=>!t.committed).length,total)
  }
})
test('continuous reports survive import, including incomplete timing and any late voices',()=>{
  const rows=require('./rehearsals-2.10.json')
  assert.equal(rows.length,10)
  for(const {host,report} of rows){
    const r=StudioLongRehearsal.review(report)
    assert.equal(r.steps,448)
    assert.equal(r.probes,160)
    assert.equal(r.voices,5504)
    console.log(host,r.mode,r.status,r.attacks,r.lateVoices,r.restarts,r.maxResidualMs)
  }
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.10')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.9-vs-2.10')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    for(const edition of ['Studio 2.9','Studio 2.10']){
      const pairs=rows.filter(r=>r.edition===edition)
      assert.equal(pairs.length,n/2)
      const takes=pairs.flatMap(p=>[p.balanced,p.live??p.stage])
      for(const t of takes)if(t.status==='ok')assert.equal(!!t.startup,edition==='Studio 2.10')
    }
  }
})
test('both four-platform rounds used the same public 2.9 packages and restored all snapshots',()=>{
  const current=require('./installations-2.10.json')
  const previous=require('./installations-2.9.json').release
  for(const round of [current.release,current.repeat]){
    assert.equal(Object.keys(round.jobs).length,4)
    const names=new Set()
    for(const job of Object.values(round.jobs)){
      const prior=Object.values(previous.jobs).find(x=>x.runner===job.runner)
      assert.equal(job.version,'2.10.0')
      assert.ok(job.removed&&job.projectPreserved)
      for(const [file,u] of Object.entries(job.upgrades)){
        names.add(file)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.10.0','2.9.0')])
        assert.equal(u.toSha256,job.digests[file])
        assert.equal(u.interruptedAt,'after-first-close')
        assert.match(u.snapshotSha256,/^[0-9a-f]{64}$/)
        assert.equal(u.restoredSha256,u.snapshotSha256)
        assert.ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
    }
    assert.equal(names.size,6)
  }
})
