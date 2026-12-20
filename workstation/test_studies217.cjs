'use strict'
// Check Studio 2.17 observations from the public files, without launching an
// instrument, browser or installer. Also usable as a Node regression test.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.17',name+'.json'),'utf8')
const median=a=>{
  const sorted=[...a].sort((x,y)=>x-y),i=sorted.length>>1
  return ((sorted[i]+sorted[(sorted.length-1)>>1])/2).toFixed(3)
}
test('cold and pre-opened controls preserve edition, release order and startup phases',()=>{
  const windows=JSON.parse(study('First-note-Windows'))
  const {intel,repeat}=require('./clicks-2.17.json')
  const sessions={windows,intel,repeat}
  const editions=['2.16','2.17']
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
      assert.ok(Number.isFinite(r.firstMarginMs))
    }
    conditions.forEach((name,k)=>{
      const samples=editions.map(v=>rows.filter((r,i)=>i%5===k&&r.edition.endsWith(v)))
      console.log(host,name,...samples.map(s=>median(s.map(r=>r.audioMs))))
    })
  }
})
test('continuous reports survive import, including incomplete timing and any late voices',()=>{
  const rows=require('./rehearsals-2.17.json')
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
  assert.deepEqual(StudioLongRehearsal.parse(study('Rehearsal-2.17')),rows[0].report)
})
test('six studies preserve the short pairs, timing CSV and preparation details',()=>{
  const T=StudioTimingCompare
  for(const [name,n] of Object.entries({Windows:8,'Edge-repeat':8,Intel:16,'Intel-repeat':16,Hosted:192,Repeat:192})){
    const data=study(name+'-2.16-vs-2.17')
    const rows=JSON.parse(data),groups=T.parse(data)
    assert.equal(rows.length,n)
    assert.equal(T.startsCsv(groups).trimEnd().split(/\r?\n/).length,n*2+1)
    for(const row of rows)checkProbePair(row,row.edition.split(' ').at(-1))
    const orders=rows.map(r=>[r.browser,r.platform,r.arch,r.workload,r.first,r.live?'live':'stage'].join('/'))
    for(const row of rows)if(row.live?.status==='ok'){
      const lead=row.workload!=='reference'?44:24
      assert.equal(row.live.leadMs,lead)
      assert.equal(row.live.startup.targetMs+lead,84)
    }
    const inventory=v=>orders.filter((_,i)=>rows[i].edition==='Studio '+v).sort()
    assert.deepEqual(inventory('2.16'),inventory('2.17'))
    for(const edition of ['Studio 2.16','Studio 2.17']){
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
test('both installation rounds use the 2.16 packages and restore every snapshot',()=>{
  const current=require('./installations-2.17.json')
  const previous=Object.values(require('./installations-2.16.json').release.jobs)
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
      assert.equal(job.version,'2.17.0')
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
          winerror:32,attempts:9,codes:Array(9).fill(32)})
        checkRecheck(busy.recheck)
        assert.equal(busy.projectReopened,true)
        checkExitReads(job.exitReads)
        for(const key of ['treeSha256','profileSha256','shortcutSha256'])assert.match(busy.before[key],digest)
        assert.equal(busy.before.profileSha256,upgrades[0][1].snapshotSha256)
      }
      for(const [file,u] of upgrades){
        names.add(file)
        assert.equal(u.fromVersion,'2.16.0')
        assert.match(u.fromSha256,digest)
        assert.match(u.toSha256,digest)
        assert.equal(u.fromSha256,prior.digests[file.replace('2.17.0','2.16.0')])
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
  const {minutes}=require('./edits-2.17.json')
  assert.deepEqual(minutes.map(r=>r.edition.split(' ').at(-1)),['2.17','2.16','2.16','2.17'])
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
  const raw=require('./mac-browser-2.17.json')
  const page=fs.readFileSync(path.join(__dirname,'../docs/studio-2.17/index.html'),'utf8')
  const chart=JSON.parse(page.match(/^const macRuns=(\[.*\])$/m)[1])
  const names={'macos-26':'macOS 26 · Apple silicon','macos-15':'macOS 15 · Apple silicon',
    'macos-15-intel':'macOS 15 · Intel'}
  assert.equal(raw.length,12)
  assert.equal(chart.length,12)
  assert.equal(new Set(raw.map(r=>r.job)).size,3)
  for(const [host,label] of Object.entries(names)){
    const rows=raw.filter(r=>r.host===host)
    assert.deepEqual(rows.map(r=>r.edition),['2.16','2.17','2.17','2.16'])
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
        if(r.edition==='2.17'&&r.progress.length)assert.ok(r.partial)
        if(r.partial){
          assert.ok(['2.16','2.17'].includes(r.edition))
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

test('thirteen editors preserve earlier projects, MIDI, loopback and all group and part comparisons',()=>{
  const {releases}=require('./continuity-2.17.json')
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:11},(_,i)=>'2.'+(7+i)+'.0')]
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
  const {live:series,injected}=require('./clicks-2.17.json')
  for(const host of ['windows','intel','repeat']){
    const rows=series[host],costs=injected[host]
    assert.equal(rows.length,20)
    const combos=['Play cold sparse','Play cold dense','Play warm sparse','Play warm dense','Record cold dense']
    for(const [i,r] of rows.entries()){
      const next=Math.floor(i/5)===1||Math.floor(i/5)===2
      assert.equal(r.edition,'Volca Revival Studio '+(next?'2.17':'2.16'))
      assert.equal(r.mode,'live')
      assert.equal([r.button,r.context,r.chord].join(' '),combos[i%5])
      const preopened=r.button==='Play'&&r.context==='warm'
      assert.equal(r.leadMs,r.chord==='dense'&&!preopened?44:24)
      if(r.context==='warm'){
        assert.equal(r.clock.policy,'warm')
        assert.ok(r.clock.clockAgeMs>=60)
      }
      assert.ok(Number.isFinite(r.firstMarginMs))
      assert.equal(r.clock.targetMs+r.leadMs,84)
      assert.ok(r.audioMs>=r.armMs&&r.initialSilence>=128)
    }
    assert.equal(costs.length,8)
    for(const [i,r] of costs.entries()){
      const next=[1,2].includes(Math.floor(i/2))
      assert.equal(r.attacks,6)
      if(i%2){
        assert.equal(r.edition,'Volca Revival Studio '+(next?'2.17':'2.16'))
        assert.equal(r.leadMs,44)
        assert.equal(r.guard,true)
        assert.ok(r.elapsedMs>=34.83)
        if(r.firstReadyMs>=0)assert.equal(r.actualShiftMs,0)
        else assert.ok(r.lateVoices>0)
      }else{
        assert.equal(r.leadMs,128)
        assert.ok(r.elapsedMs>=116.1)
      }
    }
  }
})

test('six packaged Intel launches and four browser counterparts retain their own measurements',()=>{
  const {desktop,browser}=require('./intel-apps-2.17.json')
  const hashes=version=>(version==='2.17'?['release','repeat']:['release']).map(round=>
    Object.values(require('./installations-'+version+'.json')[round].jobs)
      .find(j=>j.runner==='macOS-X64').digests['Volca-Revival-Studio-'+version+'.0-macos-x64.dmg'])
  for(const version of ['2.16','2.17']){
    const tested=new Set(desktop.filter(t=>t.version===version+'.0').map(t=>t.sha256))
    assert.equal(tested.size,1)
    const [hash]=tested
    assert.match(hash,digest)
    assert.ok(hashes(version).includes(hash))
  }
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    assert.equal(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const version=order[i]==='0'?'2.16':'2.17'
      assert.equal(r.version,version+'.0')
      assert.equal(r.cpu,'x64')
      assert.equal(r.job,desktop[0].job)
      assert.equal(r.trials.length,engine==='electron'?12:2)
      for(const row of r.trials)checkProbePair(row,version)
      const live=r.trials.filter(t=>t.live)
      assert.equal(live.length,engine==='electron'?10:2)
      for(const row of live){
        assert.equal(row.browser,engine)
        assert.equal(row.arch,'x64')
        if(row.live.status==='ok')
          assert.equal(row.live.leadMs,row.workload!=='reference'?44:24)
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

function checkProbePair(row,version){
  const [{pairs:[pair],expected}]=StudioTimingCompare.review(row)
  for(const mode of ['balanced',row.live?'live':'stage']){
    const take=row[mode],saved=pair[mode]
    assert.equal(saved.status,take.status)
    assert.deepEqual(saved.trace,StudioBenchmark.traceReport(take,expected))
    if(take.status==='unavailable'){
      assert.equal(saved.evidence,undefined)
      continue
    }
    assert.deepEqual(take.traceCheck,saved.trace)
    assert.equal(take.markerTrace.length,expected)
    const ev=saved.evidence
    assert.equal(ev.probes.length,2)
    assert.equal(ev.jumps,take.continuity.jumps)
    assert.equal(ev.frameDelta,take.continuity.wavFrames-take.continuity.frames)
    for(const [index,probe] of ev.probes.entries()){
      const marker=take.markerTrace[index]
      assert.equal(probe.missing,take.unmatchedMarkers.includes(index+1))
      assert.equal(probe.missing,marker.attackMs===null)
      if(version==='2.17'||version==='2.16'){
        assert.equal(typeof marker.windowComplete,'boolean')
        assert.equal(probe.wavPeak,marker.windowComplete?marker.peak:null)
        assert.equal(probe.quietMs,marker.wavQuietMs)
        if(probe.quietMs!==null){
          assert.ok(marker.windowComplete&&probe.quietMs>=0&&probe.quietMs<=100)
          assert.ok(probe.wavPeak>=.002)
        }
        // A delayed scheduling pass can leave the analyser's history empty.
        // Preserve an explicit unknown instead of recording a silent window.
        assert.deepEqual(probe.monitor,marker.monitor)
        if(probe.monitor!==null){
          assert.equal(typeof probe.monitor.attack,'boolean')
          assert.ok(Number.isFinite(probe.monitor.peak)&&probe.monitor.peak>=0)
        }
      }else{
        assert.equal(probe.monitor,null)
        assert.equal(probe.quietMs,null)
      }
    }
    if(take.status==='incomplete'){
      assert.equal(saved.attribution,'incomplete')
      assert.equal(saved.worst,undefined)
    }
    if(saved.attribution!=='aligned')assert.ok(saved.events.every(e=>e.deviation===null))
  }
}

function checkRecheck(t,role='executable'){
  assert.deepEqual(Object.keys(t).sort(),['codes','fileRole','result','samplesMs'])
  assert.equal(t.fileRole,role)
  assert.equal(t.result,'available')
  assert.equal(t.samplesMs.length,t.codes.length)
  assert.ok(t.codes.length>=1&&t.codes.length<=21)
  assert.equal(t.codes.at(-1),0)
  assert.ok(t.codes.slice(0,-1).every(c=>c===32||c===33))
  for(const [i,ms] of t.samplesMs.entries()){
    assert.ok(Number.isSafeInteger(ms)&&ms>=0)
    if(i)assert.ok(ms>t.samplesMs[i-1]&&t.samplesMs[i-1]<2000)
  }
}

test('Windows rechecks preserve the refusal and the executable read after release',()=>{
  const inventory=require('./windows-probes-2.17.json')
  assert.deepEqual(Object.keys(inventory).sort(),['release','repeat'])
  const roles=['executable','editor','metadata']
  const current='Volca-Revival-Studio-2.17.0-windows-x64-setup.exe'
  const previous=current.replace('2.17','2.16')
  const visit=(file,decision)=>roles.map(role=>[file,role,decision])
  const expected=[...visit(current,'absent'),...visit(previous,'absent'),
    [current,'executable','refused'],[current,'executable','available'],
    ...visit(current,'ready'),...visit(previous,'ready'),...visit(current,'ready')]
  for(const [name,{job,events}] of Object.entries(inventory)){
    const receipt=require('./installations-2.17.json')[name].jobs[job]
    assert.equal(receipt.edition,'setup')
    const reads=events.filter(e=>e.phase==='exit-read')
    const traces=receipt.exitReads.flatMap(({stage,version,observerDelayMs,files})=>
      files.map(file=>({stage,version,observerDelayMs,state:file.result,...file})))
    assert.equal(reads.length,21)
    assert.ok(reads.every(e=>Number.isFinite(Date.parse(e.at))))
    assert.deepEqual(reads.map(({at,phase,...rest})=>rest),traces)
    const checks=events.filter(e=>e.phase!=='exit-read')
    assert.deepEqual(checks.map(e=>[e.package,e.fileRole,e.state]),expected)
    for(const {at,phase,state,package:file,...data} of checks){
      assert.ok(Number.isFinite(Date.parse(at)))
      if(state==='available'){
        assert.equal(phase,'setup-recheck')
        assert.deepEqual(data,receipt.busyDestination.recheck)
        checkRecheck(data)
        continue
      }
      assert.equal(phase,'setup-probe')
      assert.equal(state,data.decision)
      assert.deepEqual(Object.keys(data).sort(),['attempts','codes','decision','fileRole','reason','winerror'])
      assert.equal(data.winerror,data.codes.at(-1))
      assert.equal(data.attempts,data.codes.length)
      assert.ok(data.attempts>=1&&data.attempts<=9)
      assert.ok(data.codes.slice(0,-1).every(c=>Number.isSafeInteger(c)&&c!==0))
      if(data.attempts>5)assert.ok(data.codes.slice(0,-1).every(c=>c===32))
      if(state==='refused')assert.deepEqual(data,receipt.busyDestination.probe)
      if(state==='ready')assert.deepEqual([data.reason,data.winerror],['available',0])
      if(state==='absent')assert.ok(data.reason==='missing'&&data.attempts===1&&[2,3].includes(data.winerror))
    }
  }
})

function checkExitReads(rows){
  const stages=['seed','reopen','open','restart','rollback','retry','retry-restart']
  const roles=['executable','editor','metadata']
  assert.deepEqual(rows.map(r=>r.stage),stages)
  for(const r of rows){
    assert.deepEqual(Object.keys(r).sort(),['files','lastAvailableMs','observerDelayMs','stage','version'])
    assert.equal(r.version,['seed','reopen','rollback'].includes(r.stage)?'2.16.0':'2.17.0')
    assert.ok(Number.isSafeInteger(r.observerDelayMs)&&r.observerDelayMs>=0)
    assert.deepEqual(r.files.map(f=>f.fileRole),roles)
    r.files.forEach((f,i)=>checkRecheck(f,roles[i]))
    assert.equal(r.lastAvailableMs,r.observerDelayMs+Math.max(...r.files.map(f=>f.samplesMs.at(-1))))
  }
}

// Keep a real mixture of aligned and incomplete measurements even on a
// release with no natural misses. No archived sample enters the new cohorts.
test('the archived Intel miss stays separate from its successful counterpart',()=>{
  const rows=require('../docs/studio-2.15/Hosted-2.14-vs-2.15.json')
  const intel=rows.filter(r=>r.edition==='Studio 2.15'&&r.arch==='x64'&&r.platform==='darwin'&&
    r.browser==='chromium'&&r.workload==='sustained'&&r.first==='live')
  const missing=intel.find(r=>r.live.traceCheck.state==='missing')
  const aligned=intel.find(r=>r.live.traceCheck.state==='aligned')
  assert.ok(missing&&aligned)
  for(const row of [aligned,missing])checkProbePair(row,'2.15')
  const [{pairs}]=StudioTimingCompare.review([missing,aligned])
  assert.deepEqual(pairs.map(p=>p.live.status),['incomplete','ok'])
  const [first,second]=pairs.map(p=>p.live)
  assert.equal(first.evidence.probes[1].missing,true)
  assert.ok(first.evidence.probes[1].wavPeak>=.002)
  assert.equal(first.evidence.probes[1].monitor,null)
  assert.equal(second.attribution,'aligned')
  assert.ok(second.events.some(e=>Number.isFinite(e.deviation)))
  assert.match(StudioTimingCompare.startsCsv(StudioTimingCompare.review([missing,aligned])),
    /probe2_meterPeak.*probe2_meterAttack/)
})

test('archived second probe with upstream signal stays distinct from unknown spacing',()=>{
  const rows=require('../docs/studio-2.16/Hosted-2.15-vs-2.16.json')
  const row=rows.find(r=>r.edition==='Studio 2.16'&&r.balanced.traceCheck?.state==='missing'&&
    r.balanced.unmatchedMarkers.includes(2)&&r.balanced.markerTrace[1].monitor?.peak>=.002)
  checkProbePair(row,'2.16')
  const {balanced:t}=row
  const evidence=StudioBenchmark.probeEvidence(t)
  const spacing=()=>StudioBenchmark.probeSpacing(evidence,t.markerTrace[0].shiftMs,t.traceCheck.state)
  assert.match(spacing(),/Probe 1 source shifted/)
  assert.match(spacing(),/preceding tail could mask probe 2/)
  evidence.probes[1].quietMs=null
  assert.match(spacing(),/spacing is inconclusive/)
})

test('the synthetic stall preserves the actual timer gaps and the setup floors with and without warnings',()=>{
  const {intelPlan}=require('./test_live_stall_ui.cjs')
  const captures=require('./stalls-2.17.json')
  assert.equal(captures.job,require('./intel-apps-2.17.json').browser[0].job)
  for(const host of ['intel','windows'])for(const scenario of ['','pair','none']){
    const rows=captures[scenario?host+'_'+scenario:host]
    const plan=intelPlan()
    if(scenario)Object.assign(plan,{scenario,delayMs:scenario==='pair'?100:0,
      delayAfterStep:scenario==='pair'?[48,51]:null})
    assert.deepEqual(rows.map(r=>r.edition),scenario?['2.16','2.17']:['2.16','2.17','2.17','2.16'])
    for(const r of rows){
      assert.equal(r.format,'studio-live-stall/1')
      assert.deepEqual(r.errors,[])
      assert.deepEqual(r.plan,plan)
      assert.equal(r.status,[r.live,r.balanced].every(t=>t.status==='ok')?'ok':'incomplete')
      if(plan.delayMs){
        assert.ok(r.injection.blockedMs>=plan.delayMs)
        assert.ok(r.injection.wake.gapMs>=plan.delayMs)
      }else{
        assert.equal(r.injection.blockedMs,null)
        assert.equal(r.injection.wake,null)
      }
      // An unplanned long wake is still possible with no deliberate delay.
      if(scenario){
        assert.ok(Array.isArray(r.injection.warnings))
        for(const w of r.injection.warnings){
          assert.ok(Number.isSafeInteger(w.step)&&w.step>=1&&w.step<=57)
          assert.ok(Number.isFinite(w.gapMs)&&w.gapMs>=96)
        }
      }
      for(const [i,cost] of plan.floors.entries()){
        assert.equal(r.injection.voices[i].voice,cost.voice)
        assert.ok(r.injection.voices[i].elapsedMs>=cost.elapsedMs)
      }
      for(const t of [r.live,r.balanced]){
        assert.ok(['ok','incomplete'].includes(t.status))
        assert.deepEqual([t.steps,t.voices,t.loadVoices,t.roll.step,t.roll.voices],[56,688,668,56,23])
        if(t.status==='ok')assert.deepEqual([t.attacks,t.referenceAttacks],[20,20])
        assert.ok(t.lateVoices>=t.roll.lateVoices)
        assert.equal(t.roll.minMarginMs<0,t.roll.lateVoices>0)
      }
    }
  }
})

for(const file of ['warm-2.17.json','warm-repeat-2.17.json'])
test(file+' preserves all twelve voices and each silent or sounding preview click',()=>{
  const runs=require('./'+file)
  if(file.includes('repeat')){
    const previous=require('./warm-2.17.json')
    assert.deepEqual(runs.map(r=>r.host),previous.map(r=>r.host))
    assert.equal(new Set([...previous,...runs].map(r=>r.job).filter(Boolean)).size,6)
    assert.notDeepEqual(runs[0].rows,previous[0].rows)
  }
  assert.equal(runs.length,4)
  assert.equal(new Set(runs.map(r=>r.host)).size,4)
  assert.equal(new Set(runs.map(r=>r.job)).size,4)
  for(const {host,job,rows,sounding} of runs){
    assert.equal(host==='Windows',job===null)
    for(const [preview,trials] of [[false,rows],[true,sounding]]){
      assert.equal(trials.length,40)
      for(const [i,t] of trials.entries()){
        const after='01101001'[i%8]==='1'
        assert.equal(t.edition,'Volca Revival Studio '+(after?'2.17':'2.16'))
        assert.deepEqual([t.button,t.context,t.mode,t.chord,t.clock.policy],['Play','warm','live','dense','warm'])
        assert.equal(t.prepared,after)
        if(preview)assert.ok(Number.isFinite(t.previewPeak)&&t.previewPeak>=.002)
        else assert.equal(t.previewPeak,null)
        assert.equal(t.leadMs,24)
        assert.equal(t.leadMs+t.clock.targetMs,84)
        assert.ok(t.audioMs>=t.armMs&&t.clock.clockAgeMs>=550)
        assert.equal(t.opening.voices,12)
        assert.ok(t.opening.late>=0&&t.opening.late<=12)
        assert.equal(t.opening.late>0,t.opening.minimumMs<0)
        assert.ok(t.opening.minimumMs<=t.firstMarginMs+.001)
      }
    }
  }
})

test('the two workload and cancellation controls have reversed order and keep partial results',()=>{
  const suite=require('./clock-controls-2.17.json')
  assert.equal(suite.length,8)
  assert.equal(new Set(suite.map(r=>r.job)).size,2)
  for(const order of ['forward','reverse']){
    const cases=[['reference',true],['dense',true],['dense',false],['reference',false]]
    const rows=suite.filter(r=>r.order===order)
    assert.deepEqual(rows.map(r=>[r.workload,r.cancel]),order==='forward'?cases:cases.reverse())
    assert.equal(new Set(rows.map(r=>r.job)).size,1)
    for(const r of rows){
      assert.equal(r.arch,'arm64')
      assert.notEqual(!!r.report,!!r.partial)
      const z=r.report?StudioLongRehearsal.review(r.report):StudioLongRehearsal.reviewPartial(r.partial)
      assert.deepEqual([z.mode,z.cycles,z.workload],['live',8,r.workload])
      if(r.report)checkClocks(z)
      else assert.ok(['timeout','stopped'].includes(z.reason))
    }
  }
})

test('the timed-out reference remains separate from completed Mac rehearsals',()=>{
  const source=require('./mac-interruption-2.17.json')
  const partial=StudioLongRehearsal.reviewPartial(JSON.parse(study('Partial-macOS-15')))
  assert.equal(source.job,156304827655)
  assert.equal(source.trials.length,18)
  assert.equal(StudioLongRehearsal.review(source.desktop).attacks,160)
  assert.deepEqual([partial.reason,partial.mode,partial.workload,partial.clocks.length],
    ['timeout','live','reference',6])
  assert.ok(partial.tail.audioClockMs<partial.tail.playbackMs)
  assert.ok(partial.clocks.every(c=>c.visible&&c.focused))
  assert.ok(!('attacks' in partial))
  const retry=require('./mac-interruption-2.17-retry.json')
  const second=StudioLongRehearsal.reviewPartial(JSON.parse(study('Partial-macOS-15-retry')))
  assert.equal(retry.trials.length,18)
  assert.equal(retry.job,156314098344)
  assert.equal(StudioLongRehearsal.review(retry.desktop).attacks,160)
  assert.deepEqual([second.reason,second.workload,second.clocks.length],['timeout','reference',4])
  assert.ok(!require('./rehearsals-2.17.json').some(r=>[source.job,retry.job].includes(r.job)))
})

test('a busy executable after an exit cannot count as a completed setup visit',()=>{
  const [stop]=require('./windows-stopped-2.17.json')
  assert.deepEqual([stop.run,stop.job,stop.attempt],[50655001330,156311147699,1])
  const rows=stop.observed.filter(row=>row.stage==='open')
  assert.deepEqual(rows.map(r=>[r.fileRole,r.state]),[
    ['executable','still-busy'],['editor','available'],['metadata','available']])
  assert.deepEqual(rows[0].codes,Array(21).fill(32))
  assert.equal(rows[0].samplesMs.length,21)
  assert.equal(rows[0].samplesMs.at(-1)+rows[0].observerDelayMs,2012)
  assert.ok(!require('./installations-2.17.json').release.jobs[stop.job])
})

if(fs.existsSync(path.join(__dirname,'mac-repeat-2.17.json'))){
  test('the additional Mac round preserves clock blocks and partial attempts separately',()=>{
    const first=require('./mac-browser-2.17.json')
    const repeat=require('./mac-repeat-2.17.json')
    const layout=rows=>rows.map(r=>[r.host,r.arch,r.edition,r.launch])
    assert.deepEqual(layout(repeat),layout(first))
    const jobs=new Set([...first,...repeat].map(row=>row.job))
    assert.equal(jobs.size,6)
    for(const r of repeat){
      if(r.report)checkClocks(StudioLongRehearsal.review(r.report))
      else{
        assert.ok(['timeout','stopped'].includes(r.state))
        if(r.partial||r.progress.length)assert.equal(StudioLongRehearsal.reviewPartial(r.partial).reason,r.state)
      }
    }
  })
}
