'use strict'
// Check Studio 2.15 observations from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.15',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.15.json')
  const sessions={windows,intel,repeat}
  const editions=['2.14','2.15']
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
  const rows=require('./rehearsals-2.15.json')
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
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.15')),rows[0].report)
})
test('five studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.14-vs-2.15')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    const orders=rows.map(r=>[r.browser,r.platform,r.arch,r.workload,r.first,r.live?'live':'stage'].join('/'))
    for(const row of rows)if(row.live?.status==='ok'){
      const lead=row.edition==='Studio 2.15'&&row.workload!=='reference'?44:24
      assert.equal(row.live.leadMs,lead)
      assert.equal(row.live.startup.targetMs+lead,84)
    }
    const inventory=v=>orders.filter((_,i)=>rows[i].edition==='Studio '+v).sort()
    assert.deepEqual(inventory('2.14'),inventory('2.15'))
    for(const edition of ['Studio 2.14','Studio 2.15']){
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
test('both installation rounds use the 2.14 packages and restore every snapshot',()=>{
  const current=require('./installations-2.15.json')
  const previous=Object.values(require('./installations-2.14.json').release.jobs)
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
      assert.equal(job.version,'2.15.0')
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
        assert.deepEqual(busy.probe,{fileRole:'executable',decision:'refused',reason:'sharing',
          winerror:32,attempts:5,codes:[32,32,32,32,32]})
        for(const key of ['treeSha256','profileSha256','shortcutSha256'])assert.match(busy.before[key],digest)
        assert.equal(busy.before.profileSha256,upgrades[0][1].snapshotSha256)
      }
      for(const [file,u] of upgrades){
        names.add(file)
        assert.equal(u.fromVersion,'2.14.0')
        assert.match(u.fromSha256,digest)
        assert.match(u.toSha256,digest)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.15.0','2.14.0')])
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
  const {minutes}=require('./edits-2.15.json')
  assert.deepEqual(minutes.map(r=>r.edition.split(' ').at(-1)),['2.15','2.14','2.14','2.15'])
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
  const raw=require('./mac-browser-2.15.json')
  const page=fs.readFileSync(path.join(__dirname,'../docs/studio-2.15/index.html'),'utf8')
  const chart=JSON.parse(page.match(/^const macRuns=(\[.*\])$/m)[1])
  const names={'macos-26':'macOS 26 · Apple silicon','macos-15':'macOS 15 · Apple silicon',
    'macos-15-intel':'macOS 15 · Intel'}
  assert.equal(raw.length,12)
  assert.equal(chart.length,12)
  assert.equal(new Set(raw.map(r=>r.job)).size,3)
  for(const [host,label] of Object.entries(names)){
    const rows=raw.filter(r=>r.host===host)
    assert.deepEqual(rows.map(r=>r.edition),['2.14','2.15','2.15','2.14'])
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
        if(r.edition==='2.15'&&r.progress.length)assert.ok(r.partial)
        if(r.partial){
          assert.ok(['2.14','2.15'].includes(r.edition))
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

test('eleven editors preserve earlier projects, MIDI, loopback and all group and part comparisons',()=>{
  const {releases}=require('./continuity-2.15.json')
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:9},(_,i)=>'2.'+(7+i)+'.0')]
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

test('Live first chords retain the cold deadline and separate injected delays',()=>{
  const {live:series,injected}=require('./clicks-2.15.json')
  for(const host of ['windows','intel','repeat']){
    const rows=series[host],costs=injected[host]
    assert.equal(rows.length,20)
    const combos=['Play cold sparse','Play cold dense','Play warm sparse','Play warm dense','Record cold dense']
    for(const [i,r] of rows.entries()){
      const next=Math.floor(i/5)===1||Math.floor(i/5)===2
      assert.equal(r.edition,'Volca Revival Studio '+(next?'2.15':'2.14'))
      assert.equal(r.mode,'live')
      assert.equal([r.button,r.context,r.chord].join(' '),combos[i%5])
      assert.equal(r.leadMs,next&&r.chord==='dense'?44:24)
      assert.equal(r.clock.targetMs+r.leadMs,84)
      assert.ok(r.audioMs>=r.armMs&&r.initialSilence>=128)
    }
    assert.equal(costs.length,8)
    for(const [i,r] of costs.entries()){
      const next=[1,2].includes(Math.floor(i/2))
      assert.equal(r.attacks,6)
      if(i%2){
        assert.equal(r.leadMs,next?44:24)
        assert.equal(r.guard,next)
        assert.ok(r.elapsedMs>=34.83)
        if(!next)assert.ok(r.actualShiftMs>=10.82)
        if(r.firstReadyMs>=0)assert.equal(r.actualShiftMs,0)
        else assert.ok(r.lateVoices>0)
      }else{
        assert.equal(r.leadMs,128)
        assert.ok(r.elapsedMs>=116.1)
      }
    }
  }
})

test('repeat observations stand apart from the Intel restart in round one',()=>{
  const values=require('./mac-repeat-2.15.json')
  assert.equal(values.length,12)
  const earlier=require('./mac-browser-2.15.json')
  const stalled=earlier.find(x=>x.host==='macos-15-intel'&&x.launch==='window'&&x.edition==='2.15')
  assert.equal(stalled.report.restarts,1)
  assert.equal(stalled.report.maxGapMs,587.8)
  assert.equal(stalled.report.attacks,160)
  for(const r of values){
    const matched=earlier.filter(t=>t.host===r.host&&t.launch===r.launch&&t.edition===r.edition)
    assert.equal(matched.length,1)
    assert.notEqual(r.job,matched[0].job)
    if(r.report)checkClocks(StudioLongRehearsal.review(r.report))
    else assert.equal(StudioLongRehearsal.reviewPartial(r.partial).reason,r.state)
  }
})

test('six packaged Intel launches and four browser counterparts retain their own measurements',()=>{
  const {desktop,browser}=require('./intel-apps-2.15.json')
  const hash=version=>Object.values(require('./installations-'+version+'.json')[version==='2.15'?'repeat':'release'].jobs)
    .find(j=>j.runner==='macOS-X64').digests['Volca-Revival-Studio-'+version+'.0-macos-x64.dmg']
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    assert.equal(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const version=order[i]==='0'?'2.14':'2.15'
      assert.equal(r.version,version+'.0')
      assert.equal(r.cpu,'x64')
      assert.equal(r.job,desktop[0].job)
      assert.equal(r.trials.length,engine==='electron'?12:2)
      if(engine==='electron')assert.equal(r.sha256,hash(version))
      const live=r.trials.filter(t=>t.live)
      assert.equal(live.length,engine==='electron'?10:2)
      for(const row of live){
        assert.equal(row.browser,engine)
        assert.equal(row.arch,'x64')
        if(row.live.status==='ok')
          assert.equal(row.live.leadMs,version==='2.15'&&row.workload!=='reference'?44:24)
      }
      if(r.report){
        const m=StudioLongRehearsal.review(r.report)
        assert.equal(m.mode,'live')
        assert.equal(m.workload,'dense')
        checkClocks(m)
      }else StudioLongRehearsal.reviewPartial(r.partial)
    }
  }
})

test('Setup emits file roles and numeric sharing errors without account or path data',()=>{
  const inventory=require('./windows-probes-2.15.json')
  assert.deepEqual(Object.keys(inventory).sort(),['release','repeat'])
  for(const [name,probes] of Object.entries(inventory)){
    const receipt=require('./installations-2.15.json')[name].jobs[probes.job]
    assert.equal(receipt.edition,'setup')
    const refused=probes.events.filter(x=>x.decision==='refused')
    assert.equal(refused.length,1)
    for(const [k,v] of Object.entries(receipt.busyDestination.probe))assert.deepEqual(refused[0][k],v)
    for(const p of probes.events){
      assert.ok(['executable','editor','metadata'].includes(p.fileRole))
      assert.equal(p.codes.length,p.attempts)
      assert.equal(p.winerror,p.codes.at(-1))
      assert.equal(p.phase,'setup-probe')
    }
    assert.equal(probes.events.filter(p=>p.decision==='ready').length,6)
  }
})

test('a missing Intel marker stays incomplete even when the aligned cohort improves',()=>{
  const take=JSON.parse(study('Hosted-2.14-vs-2.15')).find(r=>
    r.edition==='Studio 2.15'&&r.browser==='chromium'&&r.arch==='x64'&&
    r.platform==='darwin'&&r.workload==='sustained'&&r.first==='live'&&r.run===4)
  assert.equal(take.live.status,'incomplete')
  assert.equal(take.live.traceCheck.state,'missing')
  assert.equal(take.live.attacks,19)
  assert.equal(take.live.referenceAttacks,20)
  assert.deepEqual(take.live.unmatchedMarkers,[2])
  assert.equal(take.live.markerTrace[1].attackMs,null)
  assert.equal(take.live.markerTrace[0].shiftMs,153.37)
  assert.equal(take.live.lateVoices,16)
  assert.equal(take.live.continuity.jumps,57)
})

test('the Windows retry refusal is separate from the deliberate lock control',()=>{
  const {job,events}=require('./windows-retry-2.15.json')
  assert.equal(job,156263672188)
  const completed=events.filter(e=>e.phase==='setup-step'&&e.state==='complete')
  assert.deepEqual(completed.map(e=>e.action),['prepare','clean','seed','busy','update','rollback','restore'])
  const control=events.findIndex(e=>e.phase==='busy-destination'&&e.originalIntact)
  const retry=events.findIndex(e=>e.action==='retry'&&e.state==='start')
  const refusals=events.filter(e=>e.phase==='setup-probe'&&e.state==='refused')
  assert.equal(refusals.length,2)
  assert.ok(events.indexOf(refusals[0])<control&&control<retry&&retry<events.indexOf(refusals[1]))
  for(const r of refusals){
    assert.equal(r.fileRole,'executable')
    assert.equal(r.reason,'sharing')
    assert.deepEqual(r.codes,[32,32,32,32,32])
  }
  assert.equal(events.at(-2).action,'retry')
  assert.equal(events.at(-2).exitCode,7)
  assert.equal(events.at(-1).state,'failed')
})
