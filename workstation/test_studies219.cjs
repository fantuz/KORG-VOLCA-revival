'use strict'
// Verify the published 2.19 evidence locally. Keep censored measurements,
// partial clocks and injected stalls distinct from the completed trials.
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>require('./'+name+'-2.19.json')
const editions=['2.18','2.19']
const digest=/^[0-9a-f]{64}$/
const roles=['executable','editor','metadata']
const released=()=>study('installations').release
const versions=()=>study('continuity').releases
const size=(rows,key)=>new Set(rows.map(row=>row[key])).size
const jobId=id=>assert.ok(Number.isSafeInteger(id)&&id>0)

test('15 editors preserve Project MIDI, sequence exports, loopback and render comparisons',()=>{
  const releases=versions()
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:13},(_,i)=>'2.'+(7+i)+'.0')]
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

test('420 attempted starts preserve launch order, preparation and rejected observations',()=>{
  const rows=study('starts')
  assert.equal(rows.length,420)
  assert.equal(size(rows,'host'),3)
  assert.equal(size(rows,'job'),3)
  for(const job of new Set(rows.map(r=>r.job))){
    jobId(job)
    const local=rows.filter(r=>r.job===job)
    assert.equal(size(local,'host'),1)
    for(const condition of ['cold','silent','preview']){
      const cold=condition==='cold',pattern=cold?'012210120021':'01101001'
      const series=local.filter(r=>r.condition===condition)
      assert.equal(series.length,pattern.length*5)
      const totals=cold?[0,0,0]:[0,0]
      for(const [i,{arm,edition,run,measurement:t}] of series.entries()){
        assert.equal(run,i+1)
        assert.equal(arm,Number(pattern[i%pattern.length]))
        assert.equal(edition,editions[Number(arm>0)])
        if(t.status==='unconfirmed-preview'){
          assert.equal(condition,'preview')
          assert.deepEqual(t,{status:'unconfirmed-preview'})
          continue
        }
        assert.deepEqual([t.format,t.edition,t.mode,t.button,t.chord,t.context],
          ['studio-action/1','Volca Revival Studio '+edition,'live','Play','dense',cold?'cold':'warm'])
        assert.ok([t.initialSilence,t.audioMs,t.armMs,t.noticeMs,t.firstMarginMs,t.opening.minimumMs].every(Number.isFinite))
        const witnessed=t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0
        assert.equal(t.status,witnessed?'observed':'unverified-onset')
        if(witnessed)totals[arm]++
        if(condition==='preview')assert.ok(t.previewPeak>=.002)
        else assert.equal(t.previewPeak,null)
        assert.equal(t.leadMs,cold?44:24)
        assert.equal(t.clock.targetMs+t.leadMs,84)
        assert.ok(cold?['fixed','warm'].includes(t.clock.policy):t.clock.policy==='warm'&&t.clock.clockAgeMs>=550)
        const skipped=cold&&t.clock.policy==='warm'
        assert.equal(t.prepared,!skipped&&arm!==2)
        // The disabled control still times its intentionally empty function.
        assert.equal(t.preparation?.phase,skipped?undefined:cold?'clock-wait':'before-play')
        if(!skipped)assert.ok(t.preparation.durationMs>=0&&t.preparation.afterMs>=t.preparation.beforeMs)
        assert.equal(t.opening.voices,12)
        assert.ok(Number.isInteger(t.opening.late)&&t.opening.late>=0&&t.opening.late<=12)
        assert.equal(t.opening.minimumMs<0,t.opening.late>0)
        assert.ok(t.opening.minimumMs<=t.firstMarginMs+.001)
      }
      assert.ok(totals.every(n=>n>=15))
    }
  }
})

function clock(raw,partial=false){
  const r=partial?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
  assert.equal(r.cycles,8)
  if(partial){
    assert.ok(['timeout','stopped'].includes(r.reason))
    assert.ok(!('attacks' in r))
  }else{
    assert.deepEqual([r.steps,r.probes,r.voices,r.clocks.length],[448,160,r.workload==='reference'?160:5504,8])
    for(const key of ['audioClockMs','playbackMs']){
      const total=r.clocks.reduce((sum,row)=>sum+row[key],0)
      assert.ok(Math.abs(total-r[key])<.02)
    }
  }
  const windows=StudioLongRehearsal.clockWindows(r)
  for(const [i,w] of [windows.first,...windows.middle,windows.last].entries()){
    const [a,b]=r.clocks.slice(i*2,i*2+2)
    if(!b){assert.equal(w,null);continue}
    const elapsed=a.playbackMs+b.playbackMs,progress=a.audioClockMs+b.audioClockMs
    assert.deepEqual([w.playbackMs,w.audioClockMs,w.maxGapMs,w.speed],
      [elapsed,progress,Math.max(a.maxGapMs,b.maxGapMs),elapsed?100*progress/elapsed:null])
  }
  const speeds=r.clocks.map(c=>c.playbackMs?100*c.audioClockMs/c.playbackMs:Infinity)
  const slowest=Math.min(...speeds)
  if(Number.isFinite(slowest)){
    assert.equal(windows.slowest.firstBar,4*speeds.indexOf(slowest)+1)
    assert.equal(windows.slowest.speed,slowest)
  }else assert.equal(windows.slowest,null)
  return r
}
function restarted(row,workload){
  assert.equal(Boolean(row.report),!row.partial)
  const r=clock(row.report??row.partial,!!row.partial)
  assert.deepEqual([r.mode,r.workload],['live',workload])
}

test('18 continuous rehearsals keep all four clock windows and the actual capture status',()=>{
  const rows=study('rehearsals')
  assert.equal(rows.length,18)
  assert.equal(rows.filter(r=>r.report.workload==='reference').length,4)
  for(const row of rows)clock(row.report)
})

test('matched Mac restarts preserve both scores, paired editions and actual teardown order',()=>{
  const rows=study('clock-restarts')
  assert.equal(rows.length,8)
  assert.equal(size(rows,'job'),2)
  for(const order of ['forward','reverse']){
    const series=rows.filter(r=>r.order===order)
    assert.equal(size(series,'job'),1)
    const plan=['2.18 reference','2.19 reference','2.19 dense','2.18 dense']
    assert.deepEqual(series.map(r=>r.edition+' '+r.workload),order==='forward'?plan:plan.reverse())
    for(const row of series){
      jobId(row.job)
      assert.equal(row.arch,'arm64')
      assert.equal(row.sha256,versions()[row.edition+'.0'].htmlSha256)
      const {contexts,starts,cancel,midiRequests}=row.history
      assert.deepEqual([contexts.length,starts.length,midiRequests],[2,2,0])
      const [a,b]=contexts
      assert.ok(starts[0]<=a.at&&a.armed<=cancel&&cancel<=a.closing)
      assert.ok(cancel<=starts[1]&&starts[1]<=b.at)
      for(const c of contexts){
        assert.ok(c.at<=c.created&&c.created<=c.starting&&c.starting<=c.armed&&c.armed<=c.closing)
        if(c.progress!=null)assert.ok(c.progress>=c.created&&c.seconds>0)
      }
      if(row.edition==='2.19'){
        assert.ok(a.discardProbe>=cancel&&a.discardProbe<=a.closing)
        assert.ok(a.detached&&a.closed>=a.closing&&a.closed<=b.at)
      }else assert.ok(a.stop>=cancel&&a.stop<=a.closing)
      restarted(row,row.workload)
    }
  }
})

function pair(row){
  const [{pairs:[p],expected}]=StudioTimingCompare.review(row)
  for(const mode of ['balanced',row.live?'live':'stage']){
    const t=row[mode],saved=p[mode]
    assert.equal(saved.status,t.status)
    assert.deepEqual(saved.trace,StudioBenchmark.traceReport(t,expected))
    if(t.status==='unavailable'){assert.equal(saved.evidence,undefined);continue}
    assert.deepEqual(saved.trace,t.traceCheck)
    assert.equal(t.markerTrace.length,expected)
    if(mode==='live'){
      assert.equal(t.leadMs,row.workload==='reference'?24:44)
      assert.equal(t.leadMs+t.startup.targetMs,84)
    }
    if(t.openingRestart){
      const {action,startMs,stopMs}=t.openingRestart
      assert.ok(t.restarts>0&&Number.isFinite(startMs)&&Number.isFinite(stopMs))
      assert.ok(['kept','discarded','started'].includes(action))
      if(action==='kept')assert.equal(startMs,stopMs)
    }
    assert.equal(saved.evidence.probes.length,2)
    assert.equal(saved.evidence.jumps,t.continuity.jumps)
    for(const [i,probe] of saved.evidence.probes.entries()){
      const m=t.markerTrace[i]
      assert.equal(probe.missing,t.unmatchedMarkers.includes(i+1))
      assert.equal(probe.missing,m.attackMs===null)
      assert.equal(probe.wavPeak,m.windowComplete?m.peak:null)
      assert.deepEqual(probe.monitor,m.monitor)
    }
    if(t.status==='incomplete')assert.equal(saved.attribution,'incomplete')
    if(saved.attribution!=='aligned')assert.ok(saved.events.every(e=>e.deviation===null))
  }
}

test('paired Intel evidence retains both orders, guarded clicks and the step 110 exception',()=>{
  const intel=study('intel-probes')
  jobId(intel.job)
  assert.equal(intel.trials.length,16)
  for(const [i,r] of intel.trials.entries()){
    assert.equal(r.edition,'Studio '+editions[Number(i>=4&&i<12)])
    assert.equal(r.job,intel.job)
    assert.deepEqual([r.browser,r.arch,r.workload],['chromium','x64',i%4<2?'dense':'sustained'])
    pair(r)
  }
  for(const [mode,count] of [['live',20],['balanced',40]]){
    assert.equal(intel[mode].length,count)
    for(const t of intel[mode]){
      assert.equal(t.mode??'balanced',mode)
      assert.ok(t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0)
    }
  }
  assert.equal(intel.delayed.length,8)
  for(const t of intel.delayed)assert.deepEqual([t.guard,t.attacks,t.lateVoices,t.actualShiftMs],[true,6,0,0])
  const stalls=study('intel-stalls')
  assert.equal(stalls.length,32)
  for(const v of editions){
    const rows=stalls.filter(r=>r.edition==='Volca Revival Studio '+v&&r.costMs&&r.gapMs)
    assert.deepEqual(rows.map(r=>[r.costMs,r.gapMs]),[[24,18.1],[24,684.5],[80,358.9],[24,90.3]])
    assert.deepEqual(rows.flatMap(r=>r.targets.map(t=>[t.step,t.late])),[[7,0],[14,0],[15,0],[107,0],[110,3]])
  }
})

test('the public rehearsal and partial clock downloads agree with their source trials',()=>{
  const copy=name=>require('../docs/studio-2.19/'+name+'.json')
  assert.deepEqual(copy('Rehearsal-2.19'),study('rehearsals').find(r=>!r.job&&r.report.mode==='live').report)
  for(const [i,r] of study('incomplete-rehearsals').entries()){
    assert.equal(r.trials.length,18)
    r.trials.forEach(pair)
    assert.deepEqual(copy('Partial-macOS-26-'+(i+1)),r.partial)
    clock(r.partial,true)
    clock(r.desktop)
  }
})

test('two hosted rounds retain the same short workload mix, including missing or offset attacks',()=>{
  for(const name of ['Hosted','Repeat']){
    const file='../docs/studio-2.19/'+name+'-2.18-vs-2.19.json'
    const raw=fs.readFileSync(path.join(__dirname,file),'utf8')
    const groups=StudioTimingCompare.parse(raw),rows=JSON.parse(raw)
    assert.equal(rows.length,192)
    assert.equal(StudioTimingCompare.startsCsv(groups).trimEnd().split(/\r?\n/).length,385)
    const [before,after]=editions.map(version=>rows.filter(r=>r.edition==='Studio '+version)
      .map(r=>[r.browser,r.platform,r.arch,r.workload,r.first,r.live?'live':'stage'].join('/')).sort())
    assert.equal(before.length,96)
    assert.deepEqual(before,after)
    rows.forEach(pair)
  }
})

test('Intel desktop and browser measurements link both disk images to the verified upgrade',()=>{
  const {desktop,browser}=study('intel-apps')
  const mac=Object.values(released().jobs).find(j=>j.runner==='macOS-X64')
  const [image]=Object.values(mac.upgrades)
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    assert.equal(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const v=Number(order[i])
      assert.deepEqual([r.version,r.cpu,r.job],[editions[v]+'.0','x64',desktop[0].job])
      if(engine==='electron')assert.equal(r.sha256,v?image.toSha256:image.fromSha256)
      assert.equal(r.trials.length,engine==='electron'?12:2)
      assert.equal(r.trials.filter(t=>t.live).length,engine==='electron'?10:2)
      for(const t of r.trials){
        assert.deepEqual([t.browser,t.arch],[engine,'x64'])
        pair(t)
      }
      restarted(r,'dense')
    }
  }
})

test('the synthetic roll separates single, paired and absent advance warnings on both hosts',()=>{
  const data=study('stalls')
  assert.equal(data.job,study('intel-apps').desktop[0].job)
  for(const host of ['intel','windows'])for(const suffix of ['','_pair','_none']){
    const rows=data[host+suffix]
    assert.deepEqual(rows.map(r=>r.edition),suffix?editions:[...editions,'2.19','2.18'])
    for(const {format,errors,plan,injection,live,balanced,status} of rows){
      assert.equal(format,'studio-live-stall/1')
      assert.deepEqual(errors,[])
      assert.deepEqual([plan.intelStep,plan.rollStep,plan.floors.length],[175,56,2])
      assert.deepEqual(plan.floors,data.intel[0].plan.floors)
      assert.equal(plan.delayMs,suffix==='_none'?0:suffix?100:210)
      if(plan.delayMs)assert.ok(injection.blockedMs>=plan.delayMs&&injection.wake.gapMs>=plan.delayMs)
      else assert.deepEqual([injection.wake,injection.blockedMs],[null,null])
      for(const [i,floor] of plan.floors.entries()){
        assert.equal(injection.voices[i].voice,floor.voice)
        assert.ok(injection.voices[i].elapsedMs>=floor.elapsedMs)
      }
      assert.equal(status,[live,balanced].every(t=>t.status==='ok')?'ok':'incomplete')
      for(const t of [live,balanced]){
        assert.ok(['ok','incomplete'].includes(t.status))
        assert.deepEqual([t.steps,t.voices,t.loadVoices,t.roll.step,t.roll.voices],[56,688,668,56,23])
        if(t.status==='ok')assert.deepEqual([t.attacks,t.referenceAttacks],[20,20])
        assert.ok(t.lateVoices>=t.roll.lateVoices)
        assert.equal(t.roll.minMarginMs<0,t.roll.lateVoices>0)
      }
    }
  }
})

function read(row,role,result='available',followup=false){
  assert.equal(row.fileRole,role)
  assert.equal(row.result,result)
  const {samplesMs:times,codes}=row
  assert.equal(times.length,codes.length)
  assert.ok(times.length>0&&times.length<=(followup?32:21))
  assert.equal(codes.at(-1)===0,result==='available')
  for(const [i,ms] of times.entries()){
    assert.ok(Number.isSafeInteger(ms)&&ms>=0)
    if(i)assert.ok(ms>times[i-1]&&times[i-1]<(followup?10000:2000))
    if(i<times.length-1||result!=='available')assert.ok([32,33].includes(codes[i]))
  }
  if(result==='still-busy')assert.ok(times.at(-1)>=2000||times.length===21)
}
function decision(d){
  assert.equal(d.attempts,d.codes.length)
  assert.ok(d.attempts>=1&&d.attempts<=9)
  assert.equal(d.winerror,d.codes.at(-1))
  assert.ok(d.codes.slice(0,-1).every(c=>Number.isSafeInteger(c)&&c!==0))
  if(d.attempts>5)assert.ok(d.codes.slice(0,-1).every(c=>c===32))
  if(d.decision==='refused'){
    if(d.reason==='sharing')assert.deepEqual(d.codes,Array(9).fill(32))
    else assert.deepEqual([d.reason,d.codes],['access-denied',Array(5).fill(5)])
  }else if(d.decision==='ready')assert.deepEqual([d.reason,d.winerror],['available',0])
  else assert.ok(d.decision==='absent'&&d.reason==='missing'&&[2,3].includes(d.winerror))
}

test('disposable reader controls retain failures, late clearance and all nine file/stage combinations',()=>{
  const {job,run,tests}=study('lock-controls')
  jobId(job);jobId(run)
  assert.equal(tests.length,20)
  const fixture=name=>tests.find(t=>t.fixture===name)
  for(const t of tests.filter(t=>t.decisions)){
    t.decisions.forEach(decision)
    assert.deepEqual(t.decisions.map(d=>d.fileRole),roles.slice(0,t.decisions.length))
    const refused=t.decisions.at(-1).decision==='refused'
    assert.equal(t.exitCode,refused?7:0)
    assert.ok(t.decisions.slice(0,refused?-1:3).every(r=>r.decision==='ready'))
    if(!refused)assert.equal(t.decisions.length,3)
  }
  for(const role of roles){
    const t=fixture('held-'+role)
    assert.equal(t.exitCode,7)
    assert.equal(t.decisions.at(-1).fileRole,role)
    read(t.recheck,role,role==='metadata'?'still-busy':'available')
  }
  assert.equal(fixture('denied-metadata').decisions.at(-1).winerror,5)
  assert.equal(fixture('editor-opened-during-setup').exitCode,7)
  for(const name of ['reader-80','reader-300','reader-900','unlocked'])assert.equal(fixture(name).exitCode,0)
  const staggered=fixture('staggered-releases').observations
  assert.equal(staggered.length,3)
  staggered.forEach((r,i)=>read(r,roles[i]))
  const {gate,followup}=fixture('long-reader')
  read(gate[0],'executable','still-busy')
  read(followup[0],'executable','available',true)
  assert.ok(followup[0].samplesMs[0]>gate[0].samplesMs.at(-1))
  const series=tests.filter(t=>t.fixture==='transition')
  for(const seq of [0,1,2]){
    const group=series.filter(t=>t.sequence===seq)
    assert.deepEqual(group.map(t=>t.stage),['upgrade','rollback','retry'])
    for(const [i,t] of group.entries()){
      assert.equal(t.fileRole,roles[(seq+i)%3])
      assert.equal(t.targetMs,[120,null,780][(i+2*seq)%3])
      const held=t.targetMs===null
      assert.equal(t.exitCode,held?7:0)
      assert.equal(t.retryAfterRefusal,held)
      assert.ok(t.projectPreserved)
      if(held)assert.equal(t.decisions.at(-1).fileRole,t.fileRole)
      else assert.ok(t.readerMs>0)
      assert.deepEqual([t.before,t.after],i===1?['next','prior']:['prior','next'])
    }
  }
})

test('the Windows rollback timeout stays failed even though a later sample succeeded',()=>{
  const {events,job,attempt}=study('windows-rollback')
  assert.deepEqual([job,attempt],[156390198219,3])
  const steps=events.filter(e=>e.phase==='setup-step'&&e.state==='complete')
  assert.deepEqual(steps.map(e=>e.action),['prepare','clean','seed','busy','update','rollback'])
  const reads=events.filter(e=>e.stage==='rollback'&&e.phase==='exit-read')
  assert.deepEqual(reads.map(r=>r.fileRole),roles)
  assert.ok(reads.every(r=>r.version==='2.18.0'&&r.observerDelayMs===3))
  const [exe,...rest]=reads
  assert.equal(exe.state,'still-busy')
  assert.deepEqual(exe.codes,Array(21).fill(32))
  assert.deepEqual([exe.samplesMs[0],exe.samplesMs.at(-1)],[15,2000])
  for(const r of rest)assert.deepEqual([r.state,r.codes,r.samplesMs],['available',[0],[15]])
  const extra=events.filter(e=>e.phase==='exit-followup')
  assert.equal(extra.length,1)
  const [next]=extra
  assert.deepEqual([next.stage,next.fileRole,next.state],['rollback','executable','available'])
  assert.deepEqual(next.codes,[...Array(8).fill(32),0])
  assert.deepEqual(next.samplesMs,Array.from({length:9},(_,k)=>2250+250*k))
  assert.deepEqual(events.slice(-3).map(e=>[e.phase,e.state]),[['driver','failed'],['setup-step','failed'],['job','failed']])
})

test('both package rounds upgrade from the same prior artifacts and restore every project snapshot',()=>{
  const {release,repeat}=study('installations')
  const previous=[]
  assert.notEqual(release.run,repeat.run)
  for(const round of [release,repeat]){
    jobId(round.run)
    const jobs=Object.values(round.jobs)
    assert.deepEqual(jobs.map(r=>r.runner).sort(),['Linux-X64','Windows-X64','Windows-X64','macOS-ARM64','macOS-X64'])
    assert.deepEqual(jobs.filter(j=>j.runner==='Windows-X64').map(j=>j.edition).sort(),['portable','setup'])
    const prior={}
    for(const r of jobs){
      assert.equal(r.version,'2.19.0')
      assert.ok(r.projectPreserved&&r.removed)
      assert.equal(Object.keys(r.upgrades).length,r.runner==='Linux-X64'?2:1)
      for(const [file,u] of Object.entries(r.upgrades)){
        assert.ok(file.includes('2.19.0'))
        assert.equal(u.fromVersion,'2.18.0')
        assert.match(u.fromSha256,digest)
        prior[file]=u.fromSha256
        assert.match(u.toSha256,digest)
        assert.equal(u.toSha256,r.digests[file])
        assert.equal(u.interruptedAt,'after-first-close')
        assert.deepEqual(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
        assert.match(u.snapshotSha256,digest)
        assert.equal(u.restoredSha256,u.snapshotSha256)
        assert.ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
      if(r.edition!=='setup')continue
      assert.deepEqual(r.setupSteps,['prepare','clean','seed','busy','update','rollback','restore','retry','restart','remove'])
      const b=r.busyDestination
      assert.equal(b.exitCode,7)
      assert.equal(b.guard,'Studio setup guard: busy destination')
      assert.deepEqual(b.before,b.after)
      assert.deepEqual([b.probe.fileRole,b.probe.decision,b.probe.reason],['executable','refused','sharing'])
      decision(b.probe)
      read(b.recheck,'executable')
      assert.ok(b.projectReopened)
      for(const key of ['treeSha256','profileSha256','shortcutSha256'])assert.match(b.before[key],digest)
      assert.equal(b.before.profileSha256,Object.values(r.upgrades)[0].snapshotSha256)
    }
    assert.equal(Object.keys(prior).length,6)
    previous.push(prior)
  }
  assert.deepEqual(previous[0],previous[1])
})

test('Setup log events reproduce refused access, release and 42 exit reads in both rounds',()=>{
  const saved=study('windows-probes'),installations=study('installations')
  assert.deepEqual(Object.keys(saved).sort(),['release','repeat'])
  for(const [name,{job,events}] of Object.entries(saved)){
    const receipt=installations[name].jobs[job]
    assert.equal(receipt.edition,'setup')
    const [next]=Object.keys(receipt.upgrades),old=next.replace('2.19.0','2.18.0')
    const visit=(f,d)=>roles.map(role=>[f,role,d])
    const setup=events.filter(e=>e.phase!=='exit-read')
    assert.deepEqual(setup.map(e=>[e.package,e.fileRole,e.state]),[
      ...visit(next,'absent'),...visit(old,'absent'),[next,'executable','refused'],
      [next,'executable','available'],...visit(next,'ready'),...visit(old,'ready'),...visit(next,'ready')])
    assert.ok(events.every(e=>Number.isFinite(Date.parse(e.at))))
    for(const {at,phase,package:file,state,...probe} of setup){
      if(state==='available'){
        assert.equal(phase,'setup-recheck')
        assert.deepEqual(probe,receipt.busyDestination.recheck)
      }else{
        assert.equal(phase,'setup-probe')
        assert.equal(probe.decision,state)
        decision(probe)
        if(state==='refused')assert.deepEqual(probe,receipt.busyDestination.probe)
      }
    }
    const exits=receipt.exitReads
    assert.deepEqual(exits.map(r=>r.stage),['seed','reopen','open','restart','rollback','retry','retry-restart'])
    const expected=exits.flatMap(({stage,version,appClosedMs,driverDoneMs,observerDelayMs,files,lastAvailableMs})=>{
      assert.equal(version,['seed','reopen','rollback'].includes(stage)?'2.18.0':'2.19.0')
      assert.ok(observerDelayMs>=0&&driverDoneMs>=0&&appClosedMs<=driverDoneMs)
      assert.equal(files.length,3)
      files.forEach((f,i)=>read(f,roles[i]))
      assert.equal(lastAvailableMs,observerDelayMs+Math.max(...files.map(f=>f.samplesMs.at(-1))))
      return files.map(f=>({stage,version,appClosedMs,driverDoneMs,observerDelayMs,state:f.result,...f}))
    })
    assert.deepEqual(events.filter(e=>e.phase==='exit-read').map(({phase,at,...r})=>r),expected)
  }
})
