'use strict'
// Recompute the Studio 2.13 tables from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.13',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.13.json')
  const sessions={windows,intel,repeat}
  const editions=['2.12','2.13']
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
  const rows=require('./rehearsals-2.13.json')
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
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.13')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.12-vs-2.13')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    for(const edition of ['Studio 2.12','Studio 2.13']){
      const pairs=rows.filter(r=>r.edition===edition)
      assert.equal(pairs.length,n/2)
      const takes=pairs.flatMap(p=>[p.balanced,p.live??p.stage])
      for(const t of takes)if(t.status==='ok')assert.ok(t.startup)
    }
  }
})
test('verified five-job rounds used the same public 2.12 packages and restored all snapshots',()=>{
  const current=require('./installations-2.13.json')
  const previous=require('./installations-2.12.json').release
  assert.ok(current.release&&current.repeat)
  for(const round of Object.values(current)){
    assert.equal(Object.keys(round.jobs).length,5)
    const windows=Object.values(round.jobs).filter(job=>job.runner==='Windows-X64')
    assert.deepEqual(windows.map(j=>j.edition).sort(),['portable','setup'])
    for(const job of windows){
      const files=Object.keys(job.upgrades)
      assert.equal(files.length,1)
      if(job.edition==='setup')assert.deepEqual(job.setupSteps,['prepare','clean','seed','update','rollback','retry'])
      assert.ok(files[0].endsWith(job.edition==='setup'?'-setup.exe':'-windows-x64.zip'))
    }
    const names=new Set()
    for(const job of Object.values(round.jobs)){
      const prior=Object.values(previous.jobs).find(x=>x.runner===job.runner&&x.edition===job.edition)
      assert.equal(job.version,'2.13.0')
      assert.ok(job.removed&&job.projectPreserved)
      for(const [file,u] of Object.entries(job.upgrades)){
        names.add(file)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.13.0','2.12.0')])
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


test('the released DMGs ran twice each with reversed program and buffer order',()=>{
  const pairs=require('./mac-apps-2.13.json')
  assert.equal(pairs.length,8)
  const hashes={}
  for(const name of ['2.12','2.13']){
    const receipts=require('./installations-'+name+'.json')
    Object.assign(hashes,...Object.values(receipts.release.jobs).map(job=>job.digests))
  }
  for(const cpu of ['arm64','x64']){
    const rows=pairs.filter(r=>r.cpu===cpu)
    assert.deepEqual(rows.map(t=>t.pass),[1,1,2,2])
    assert.deepEqual(rows.map(t=>t.version==='2.13.0'),cpu==='x64'?[true,false,false,true]:[false,true,true,false])
    assert.equal(new Set(rows.map(r=>r.job)).size,1)
    for(const {version,pass,sha256,report,control,controlOrder,trials} of rows){
      assert.equal(sha256,hashes['Volca-Revival-Studio-'+version+'-macos-'+cpu+'.dmg'])
      assert.equal(trials.length,cpu==='arm64'?9:12)
      assert.ok(trials.every(t=>t.format==='studio-timing/1'&&t.arch===cpu&&t.browser==='electron'))
      assert.equal(Boolean(control),version==='2.13.0')
      if(control)assert.equal(controlOrder,pass===1?'after':'before')
      for(const take of [report,control].filter(Boolean)){
        const r=StudioLongRehearsal.review(take)
        assert.deepEqual([r.steps,r.probes,r.mode,r.workload],[448,160,'live','dense'])
        assert.equal(r.clocks.length,8)
        const total=field=>r.clocks.reduce((a,c)=>a+c[field],0)
        for(const field of ['playbackMs','audioClockMs'])assert.ok(Math.abs(total(field)-r[field])<.02)
      }
    }
  }
})

test('short buffer studies compare identical loads in both orders and preserve the silent control',()=>{
  const rows=require('./output-study-2.13.json')
  assert.equal(rows.length,4)
  for(const {trials} of rows){
    const order=['interactive','balanced','playback','silent']
    assert.deepEqual(trials.map(r=>r.request),[...order,...order.reverse()])
    for(const t of trials){
      assert.equal(t.format,'studio-output-study/1')
      assert.equal(t.silent,t.request==='silent')
      const r=StudioLongRehearsal.review(t.report)
      assert.equal(r.rate,t.rate)
      assert.deepEqual([r.mode,r.cycles,r.probes,r.voices],['live',1,20,688])
      assert.ok(r.playbackMs>0&&r.audioClockMs>0)
    }
  }
})
test('queued chord, roll and stutter edits preserve six blocked transitions',()=>{
  const {baseline,current,output}=require('./edits-2.13.json')
  assert.equal(baseline.baseline,true)
  assert.equal(current.baseline,false)
  assert.equal(baseline.local.count,16)
  assert.equal(current.local.count,12)
  assert.deepEqual(current.local.keys,[62,69,62,69])
  assert.equal(current.unchanged.length,6)
  assert.deepEqual(baseline.unchanged,current.unchanged)
  require('./output_clock')
  assert.equal(StudioOutput.summarize(output.rows).groups.length,3)
})

test('two-minute Live sessions keep repeats and removals separate from same-pass additions',()=>{
  const {minutes}=require('./edits-2.13.json')
  assert.deepEqual(minutes.map(r=>r.edition.split(' ').at(-1)),['2.13','2.12','2.12','2.13'])
  const totals={'2.13':0,'2.12':0}
  for(const {mode,seconds,rows,edition,controls,repeats} of minutes){
    assert.deepEqual([mode,seconds,rows.length,controls,repeats],['live',120,140,31,70])
    const added=rows.filter(r=>r.add),removed=rows.filter(r=>!r.add)
    assert.equal(added.length,70)
    assert.ok(rows.every(r=>r.clickMs>0))
    assert.ok(removed.every(r=>r.onsetMs===null))
    const missed=added.filter(r=>r.onsetMs===null)
    assert.ok(missed.every(r=>r.readBeforeClick&&r.clickMs<=15&&r.clickToAttackMs>3900))
    totals[edition.split(' ').at(-1)]+=added.length-missed.length
  }
  assert.deepEqual(totals,{'2.13':137,'2.12':137})
})

test('the interactive guide reproduces all 96 measured blocks in the packaged Mac runs',()=>{
  const page=fs.readFileSync(path.join(__dirname,'../docs/studio-2.13/index.html'),'utf8')
  const chart=JSON.parse(page.match(/^const macRuns=(\[.*\])$/m)[1])
  assert.equal(chart.length,12)
  for(const {cpu,version,pass,report,control} of require('./mac-apps-2.13.json')){
    for(const [hint,take] of Object.entries({interactive:report,playback:control})){
      if(!take)continue
      const rows=chart.filter(c=>c.cpu===cpu&&c.pass===pass&&c.version+'.0'===version&&c.hint===hint)
      assert.equal(rows.length,1)
      assert.deepEqual(rows[0].clocks,take.clocks.map(({audioClockMs,playbackMs})=>({audioClockMs,playbackMs})))
    }
  }
})

test('the published aggregate includes late, interrupted and unaligned short tests',()=>{
  const summary=fs.readFileSync(path.join(__dirname,'results-2.13.md'),'utf8')
  const pairs=['Hosted','Repeat'].flatMap(name=>JSON.parse(study(name+'-2.12-vs-2.13')))
  for(const version of ['2.12','2.13']){
    const all=pairs.filter(r=>r.edition==='Studio '+version).flatMap(r=>
      ['balanced','live','stage'].filter(k=>r[k]).map(k=>({...r[k],engine:r.browser,workload:r.workload,mode:k})))
    assert.equal(all.length,384)
    const groups={all,desktop:all.filter(t=>t.engine==='electron'),browser:all.filter(t=>t.engine==='chromium')}
    for(const mode of ['Balanced','Live','Stage'])groups[mode]=all.filter(t=>t.mode===mode.toLowerCase())
    for(const [group,rows] of Object.entries(groups)){
      const ok=rows.filter(r=>r.status==='ok'),aligned=ok.filter(t=>t.traceCheck?.state==='aligned')
      const sum=k=>rows.reduce((s,t)=>s+(t[k]??0),0)
      const expected=rows.reduce((s,t)=>s+(t.workload==='sustained'?20:6),0)
      const fields=[version,group,ok.length+'/'+rows.length,aligned.length,sum('attacks')+'/'+expected,
        sum('lateVoices')+'/'+sum('voices'),sum('restarts'),Math.max(...aligned.map(t=>t.maxResidualMs??0)),
        Math.max(...rows.map(t=>t.maxGapMs??0))]
      const line='| '+fields.join(' | ')+' |'
      assert.ok(summary.includes(line),line)
    }
  }
})

test('interrupted Mac jobs keep partial progress without inventing recordings',()=>{
  const partial=require('./timeout-2.13.json')
  assert.equal(partial.length,2)
  for(const {job,pairs,desktop,browser,reference} of partial){
    assert.equal(pairs.length,18)
    for(const r of pairs)for(const t of [r.balanced,r.live??r.stage])assert.equal(t.traceCheck.state,'aligned')
    assert.equal(StudioLongRehearsal.review(desktop).attacks,160)
    assert.deepEqual(browser.progress.filter(p=>[30,60,150].includes(p.elapsedSeconds)).map(p=>p.bar),reference?[7,16,27]:[16,23,32])
    if(reference)assert.equal(StudioLongRehearsal.review(reference).attacks,160)
    assert.match(browser.error,/timed out/)
    assert.equal(browser.report,undefined)
    for(const file of ['Hosted','Repeat']){
      assert.ok(JSON.parse(study(file+'-2.12-vs-2.13')).every(r=>r.job!==job))
    }
  }
})

test('disposable Windows logs keep the two interrupted runs separate from the two completed rounds',()=>{
  const rounds=require('./installations-2.13.json')
  const jobs={...rounds.release.jobs,...rounds.repeat.jobs}
  const observations=require('./windows-2.13.json')
  assert.equal(observations.length,6)
  assert.equal(new Set(observations.map(r=>r.job)).size,6)
  assert.equal(observations.filter(r=>r.completed).length,4)
  for(const {job,commit,edition,steps,exits,completed} of observations){
    const expected=['prepare','clean','seed','update','rollback','retry']
    assert.deepEqual(steps.map(s=>s.action),edition==='portable'?[]:expected.slice(0,completed?6:job===156064586918?5:4))
    assert.ok(steps.every(s=>Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0))
    assert.deepEqual(exits.map(e=>e.stage),['seed','open','restart','rollback','retry','retry-restart'].slice(0,completed?6:job===156064586918?4:3))
    for(const e of exits)assert.equal(e.version,['seed','rollback'].includes(e.stage)?'2.12.0':'2.13.0')
    if(completed){
      assert.equal(jobs[job].edition,edition)
      assert.equal(jobs[job].commit,commit)
    }else assert.equal(jobs[job],undefined)
  }
})
