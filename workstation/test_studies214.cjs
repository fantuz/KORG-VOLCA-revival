'use strict'
// Check Studio 2.14 observations from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.14',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.14.json')
  const sessions={windows,intel,repeat}
  const editions=['2.13','2.14']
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
  const rows=require('./rehearsals-2.14.json')
  assert.equal(rows.length,18)
  assert.deepEqual(rows.slice(0,2).map(r=>r.report.mode),['live','balanced'])
  assert.equal(rows[0].host,rows[1].host)
  assert.equal(rows.filter(t=>t.report.workload==='reference').length,4)
  for(const {host,report} of rows){
    const r=StudioLongRehearsal.review(report)
    assert.equal(r.steps,448)
    assert.equal(r.probes,160)
    assert.equal(r.voices,r.workload==='reference'?160:5504)
    checkClocks(r)
    console.log(host,r.mode,r.status,r.attacks,r.lateVoices,r.restarts,r.maxResidualMs)
  }
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.14')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.13-vs-2.14')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    const orders=rows.map(r=>[r.browser,r.platform,r.arch,r.workload,r.first,r.live?'live':'stage'].join('/'))
    const inventory=v=>orders.filter((_,i)=>rows[i].edition==='Studio '+v).sort()
    assert.deepEqual(inventory('2.13'),inventory('2.14'))
    for(const edition of ['Studio 2.13','Studio 2.14']){
      const pairs=rows.filter(r=>r.edition===edition)
      assert.equal(pairs.length,n/2)
      const takes=pairs.flatMap(p=>[p.balanced,p.live??p.stage])
      for(const t of takes)if(t.status==='ok')assert.ok(t.startup)
    }
  }
})

function checkClocks(r){
  assert.equal(r.clocks.length,8)
  for(const key of ['audioClockMs','playbackMs']){
    const total=r.clocks.reduce((n,c)=>n+c[key],0)
    assert.ok(Math.abs(total-r[key])<.02)
  }
}
const digest=/^[0-9a-f]{64}$/
test('both installation rounds use the 2.13 packages and restore every snapshot',()=>{
  const current=require('./installations-2.14.json')
  const previous=Object.values(require('./installations-2.13.json').release.jobs)
  assert.ok(current.release&&current.repeat)
  for(const round of [current.release,current.repeat]){
    const jobs=Object.values(round.jobs)
    assert.equal(jobs.length,5)
    const windows=jobs.filter(job=>job.runner==='Windows-X64')
    assert.deepEqual(windows.map(j=>j.edition).sort(),['portable','setup'])
    const names=new Set()
    for(const job of jobs){
      const prior=previous.find(x=>x.runner===job.runner&&x.edition===job.edition)
      assert.ok(prior)
      assert.equal(job.version,'2.14.0')
      assert.ok(job.removed&&job.projectPreserved)
      const upgrades=Object.entries(job.upgrades)
      if(job.runner==='Windows-X64'){
        assert.equal(upgrades.length,1)
        assert.ok(upgrades[0][0].endsWith(job.edition==='setup'?'-setup.exe':'-windows-x64.zip'))
      }
      if(job.edition==='setup'){
        assert.deepEqual(job.setupSteps,
          ['prepare','clean','seed','busy','update','rollback','restore','retry','restart','remove'])
        const busy=job.busyDestination
        assert.equal(busy.exitCode,7)
        assert.equal(busy.guard,'Studio setup guard: busy destination')
        assert.deepEqual(busy.after,busy.before)
        for(const key of ['treeSha256','profileSha256','shortcutSha256'])assert.match(busy.before[key],digest)
        assert.equal(busy.before.profileSha256,upgrades[0][1].snapshotSha256)
      }
      for(const [file,u] of upgrades){
        names.add(file)
        assert.equal(u.fromVersion,'2.13.0')
        assert.match(u.fromSha256,digest)
        assert.match(u.toSha256,digest)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.14.0','2.13.0')])
        assert.equal(u.toSha256,job.digests[file])
        assert.equal(u.interruptedAt,'after-first-close')
        assert.deepEqual(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
        assert.match(u.snapshotSha256,digest)
        assert.equal(u.restoredSha256,u.snapshotSha256)
        assert.ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
    }
    assert.equal(names.size,6)
  }
})

test('two-minute Live sessions count same-pass edits separately from later repeats',()=>{
  const {minutes}=require('./edits-2.14.json')
  assert.deepEqual(minutes.map(r=>r.edition.split(' ').at(-1)),['2.14','2.13','2.13','2.14'])
  const leads=[460,330,120,84,60,40,22]
  for(const {mode,seconds,rows,edition,controls,repeats,rate,jumpFrames} of minutes){
    assert.deepEqual([mode,seconds,rows.length,controls,repeats],['live',120,140,31,70])
    for(const [j,r] of rows.entries()){
      const cycle=Math.floor(j/14),add=j%14<7
      assert.deepEqual([r.bar,r.step,r.add,r.targetMs],[cycle*3+(add?1:3),3+2*(j%7),add,leads[j%7]])
      assert.ok(Number.isFinite(r.clickMs)&&Number.isFinite(r.readMs))
      assert.equal(typeof r.readBeforeClick,'boolean')
      assert.equal(typeof r.committed,'boolean')
      if(r.onsetMs!==null)assert.ok(Number.isFinite(r.onsetMs))
      // The raw WAV onset can differ from the corrected frame mapping.
      // The capture test maps within 80 ms of this beat or its 4 s repeat.
      if(add||r.onsetMs!==null){
        assert.ok(Number.isFinite(r.clickToAttackMs))
        const mapped=r.clickToAttackMs-r.clickMs
        assert.ok(Math.abs(mapped-(r.onsetMs===null?4000:0))<=80.101)
        if(r.onsetMs!==null)assert.ok(Math.abs(mapped-r.onsetMs)<=1000*jumpFrames/rate+.2)
      }else assert.equal(r.clickToAttackMs,null)
    }
    const adds=rows.filter(r=>r.add&&r.onsetMs!==null).length
    const removals=rows.filter(r=>!r.add&&r.onsetMs===null).length
    console.log(edition,'same-pass additions',adds,'silent removals',removals,'confirmed repeats',repeats)
  }
})

test('Mac launch order and chart reproduce complete clock blocks without filling a timeout',()=>{
  const raw=require('./mac-browser-2.14.json')
  const page=fs.readFileSync(path.join(__dirname,'../docs/studio-2.14/index.html'),'utf8')
  const chart=JSON.parse(page.match(/^const macRuns=(\[.*\])$/m)[1])
  const names={'macos-26':'macOS 26 · Apple silicon','macos-15':'macOS 15 · Apple silicon',
    'macos-15-intel':'macOS 15 · Intel'}
  assert.equal(raw.length,12)
  assert.equal(chart.length,12)
  assert.equal(new Set(raw.map(r=>r.job)).size,3)
  for(const [host,label] of Object.entries(names)){
    const rows=raw.filter(r=>r.host===host)
    assert.deepEqual(rows.map(r=>r.edition),['2.13','2.14','2.14','2.13'])
    const launches=['window','window','shell','shell']
    assert.deepEqual(rows.map(r=>r.launch),host==='macos-15'?launches.reverse():launches)
    assert.equal(new Set(rows.map(r=>r.job)).size,1)
    for(const r of rows){
      assert.ok(Number.isSafeInteger(r.job)&&r.job>0)
      assert.equal(r.arch,host==='macos-15-intel'?'x64':'arm64')
      assert.match(r.browser,/^\d+\./)
      assert.ok(r.progress.length<=8)
      assert.deepEqual(r.progress.map(c=>c.bar),Array.from({length:r.progress.length},(_,i)=>4*i+1))
      let last=0
      for(const c of [...r.progress,r.end]){
        assert.ok(Number.isInteger(c.time)&&c.time>=last)
        assert.equal(typeof c.visible,'boolean')
        assert.equal(typeof c.focused,'boolean')
        last=c.time
      }
      if(r.report){
        assert.equal(r.state,undefined)
        assert.ok(!r.partial)
        assert.equal(r.progress.length,8)
        checkClocks(StudioLongRehearsal.review(r.report))
      }else{
        assert.ok(['timeout','stopped'].includes(r.state))
        if(r.edition==='2.14'&&r.progress.length)assert.ok(r.partial)
        if(r.partial){
          assert.equal(r.edition,'2.14')
          assert.equal(StudioLongRehearsal.reviewPartial(r.partial).reason,r.state)
        }
      }
      const take=r.report??r.partial
      if(take)assert.deepEqual([take.mode,take.workload,take.cycles],['live','dense',8])
      const mode=r.launch==='shell'?'headless':'window'
      const matching=chart.filter(c=>c.host===label&&c.version===r.edition&&c.mode===mode)
      assert.equal(matching.length,1)
      assert.equal(matching[0].reason??null,r.state??null)
      const expected=(take?.clocks??[]).map(({playbackMs,audioClockMs})=>({playbackMs,audioClockMs}))
      assert.deepEqual(matching[0].clocks,expected)
    }
  }
})

test('ten editors preserve earlier projects, MIDI, loopback and all group and part comparisons',()=>{
  const {releases}=require('./continuity-2.14.json')
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:8},(_,i)=>'2.'+(7+i)+'.0')]
  assert.deepEqual(Object.keys(releases),names)
  const first=releases[names[0]]
  assert.match(first.projectMidiSha256,digest)
  assert.deepEqual(Object.keys(first.sequenceSha256).sort(),['0/480','0/96','0/960','1/480','1/96','1/960'])
  for(const hash of Object.values(first.sequenceSha256))assert.match(hash,digest)
  for(const [i,name] of names.entries()){
    const r=releases[name]
    assert.match(r.htmlSha256,digest)
    assert.equal(r.priorProjects,i)
    assert.equal(r.projectMidiSha256,first.projectMidiSha256)
    assert.deepEqual(r.sequenceSha256,first.sequenceSha256)
    assert.deepEqual([r.attacks,r.loopback],[251,32])
    assert.deepEqual([r.stepTapAndBeatgrid,r.ccThinning,r.controller.dedicatedImport],[i>0,i>=2,i>=2])
    for(const mode of ['groups','parts']){
      const x=r[mode]
      assert.deepEqual([x.count,x.audible],mode==='groups'?[6,6]:[23,20])
      assert.match(x.pcmSha256,digest)
      assert.equal(x.sequenceSha256,first.groups.sequenceSha256)
      assert.deepEqual(x.markers,first.groups.markers)
      assert.deepEqual(x.timing,first.groups.timing)
      assert.deepEqual(Object.keys(x.versus),names.slice(0,i))
      for(const cmp of Object.values(x.versus)){
        assert.equal(cmp.samples,x.frames*x.count*2)
        assert.ok(cmp.different>=0&&cmp.different<=cmp.samples)
        assert.equal(cmp.maxDelta,cmp.different?1:0)
      }
    }
  }
})

test('the real macOS 15 timeout stays partial, separately from earlier comparison attempts',()=>{
  const attempts=require('./timeout-2.14.json')
  const first=attempts[0]
  const saved=JSON.parse(study('Partial-macOS-15'))
  assert.deepEqual(saved,first.partial)
  StudioLongRehearsal.reviewPartial(saved)
  assert.throws(()=>StudioLongRehearsal.review(saved))
  assert.equal(saved.clocks.length,4)
  assert.equal(saved.reason,'timeout')
  const samples=[...saved.clocks,saved.tail]
  assert.ok(samples.every(r=>r.visible&&r.focused))
  const sum=k=>samples.reduce((a,r)=>a+r[k],0)
  assert.equal(sum('playbackMs').toFixed(1),'149841.9')
  assert.equal(sum('audioClockMs').toFixed(1),'30720.0')
  const earlier=require('./mac-first-2.14.json')
  assert.equal(earlier.length,10)
  for(const r of earlier)StudioLongRehearsal.review(r.report)
  assert.equal(earlier.filter(r=>r.report.status==='incomplete').length,1)
  assert.equal(earlier.reduce((n,r)=>n+r.report.lateVoices,0),29)
})

test('reverse-order Edge and Chromium comparisons include the original Windows stall',()=>{
  const releases=['Studio 2.13','Studio 2.14']
  for(const name of ['Windows','Edge-repeat','Chromium']){
    const data=study(name+'-2.13-vs-2.14')
    const rows=JSON.parse(data)
    assert.equal(rows.length,8)
    StudioTimingCompare.parse(data)
    for(const [i,row] of rows.entries()){
      assert.equal(row.browser,name==='Chromium'?'chromium':'msedge')
      const order=name==='Windows'?'00111100':'11000011'
      assert.equal(row.edition,releases[Number(order[i])])
      assert.equal(row.workload,'sustained')
    }
    const takes=rows.flatMap(r=>[r.balanced,r.live])
    assert.equal(takes.reduce((n,r)=>n+r.restarts,0),name==='Windows'?1:0)
    assert.equal(takes.filter(r=>r.traceCheck.state==='aligned').length,name==='Chromium'?16:15)
  }
})

test('a separate Windows retry stopped after rollback and restoration',()=>{
  const {job,events}=require('./windows-retry-2.14.json')
  assert.equal(job,156228026807)
  assert.equal(events[0].commit,'a4802124e2dd405ac7bb7d9fa5b0c802061e8671')
  const busy=events.find(r=>r.phase==='busy-destination'&&r.state==='refused')
  assert.equal(busy.exitCode,7)
  assert.ok(busy.originalIntact)
  const steps=events.filter(r=>r.phase==='setup-step'&&r.state!=='start')
  assert.deepEqual(steps.filter(r=>r.state==='complete').map(r=>r.action),
    ['prepare','clean','seed','busy','update','rollback','restore'])
  assert.equal(steps.at(-1).action,'retry')
  assert.equal(steps.at(-1).state,'failed')
  assert.equal(steps.at(-1).exitCode,7)
  assert.equal(events.at(-1).state,'failed')
})

test('Intel comparisons preserve verified images, alternating controls and four Live minutes',()=>{
  const pairs=require('./intel-apps-2.14.json')
  assert.equal(pairs.length,4)
  const old='69750f8de005fadc197a8204e84288f11a2abc517234ffdb29c396a84e1ccc3d'
  const current='df47405d8bb0080ef72734be97c540d2684072fd3fcb6cd162d0cd2c63b9a9c5'
  for(const [i,row] of pairs.entries()){
    const recent=i===1||i===2
    assert.equal(row.version,recent?'2.14.0':'2.13.0')
    assert.equal(row.sha256,recent?current:old)
    assert.equal(row.cpu,'x64')
    assert.equal(row.job,pairs[0].job)
    assert.equal(row.trials.length,12)
    assert.ok(row.trials.every(r=>r.format==='studio-timing/1'))
    const live=row.trials.map(t=>t.live).filter(Boolean)
    assert.equal(live.length,10)
    assert.ok(live.every(t=>t.traceCheck.state==='aligned'))
    assert.equal(Math.max(...live.map(t=>t.maxResidualMs)),.295)
    assert.equal(live.reduce((n,t)=>n+t.lateVoices,0),i===1?3:0)
    assert.equal(row.report.lateVoices,0)
    assert.equal(row.report.restarts,0)
    assert.equal(row.report.maxResidualMs,.295)
    StudioLongRehearsal.review(row.report)
    assert.equal(row.report.mode,'live')
    assert.equal(row.report.attacks,160)
    assert.equal(row.report.clocks.length,8)
  }
})
