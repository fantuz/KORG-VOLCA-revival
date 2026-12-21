'use strict'
// Verify the published 2.22 evidence locally. Keep censored measurements,
// partial clocks and injected stalls distinct from the completed trials.
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>require('./'+name+'-2.22.json')
const editions=['2.21','2.22']
const digest=/^[0-9a-f]{64}$/
const released=()=>study('installations').release
const versions=()=>study('continuity').releases
const label=v=>'Volca Revival Studio '+v
const jobId=id=>ok(Number.isSafeInteger(id)&&id>0)

test('18 editors retain project and sequence bytes, loopback and pairwise renders',()=>{
  const releases=versions()
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:16},(_,i)=>'2.'+(i+7)+'.0')]
  eq(Object.keys(releases),names)
  const prior=require('./continuity-2.21.json').releases
  // The two Intel workflows pin this exact editor. Keep these tests usable
  // when a later version replaces studio.html on the default branch.
  const hash=releases['2.22.0'].htmlSha256
  eq(hash,'4c50b13c52b9af23386e85f9dedcb66dd76565ebddf616ad723adec29b1a4e66')
  const html=fs.readFileSync(path.join(__dirname,'../studio.html'),'utf8').replaceAll('\r\n','\n')
  if(html.includes('<title>Volca Revival Studio 2.22</title>'))
    eq(require('node:crypto').createHash('sha256').update(html).digest('hex'),hash)
  const first=releases[names[0]]
  match(first.projectMidiSha256,digest)
  eq(Object.keys(first.sequenceSha256).sort(),['0/480','0/96','0/960','1/480','1/96','1/960'])
  for(const hash of Object.values(first.sequenceSha256))match(hash,digest)
  for(const [i,name] of names.entries()){
    const r=releases[name]
    match(r.htmlSha256,digest)
    if(i<names.length-1)eq(r.htmlSha256,prior[name].htmlSha256)
    eq([r.priorProjects,r.attacks,r.loopback],[i,251,32])
    eq([r.stepTapAndBeatgrid,r.ccThinning,r.controller.dedicatedImport],[i>0,i>=2,i>=2])
    eq([r.projectMidiSha256,r.sequenceSha256],[first.projectMidiSha256,first.sequenceSha256])
    for(const mode of ['groups','parts']){
      const x=r[mode]
      eq([x.count,x.audible],mode==='groups'?[6,6]:[23,20])
      match(x.pcmSha256,digest)
      for(const key of ['sequenceSha256','markers','timing'])eq(x[key],first.groups[key])
      eq(Object.keys(x.versus),names.slice(0,i))
      for(const cmp of Object.values(x.versus)){
        eq(cmp.samples,x.frames*x.count*2)
        ok(cmp.different>=0&&cmp.different<=cmp.samples)
        eq(cmp.maxDelta,cmp.different?1:0)
      }
    }
  }
})

function clock(raw,partial=false){
  const r=partial?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
  eq(r.cycles,8)
  if(partial){
    ok(['timeout','stopped','cancelled','interrupted'].includes(r.reason))
    ok(!('attacks' in r))
  }else{
    eq([r.steps,r.probes,r.voices,r.clocks.length],[448,160,r.workload==='reference'?160:5504,8])
    for(const key of ['audioClockMs','playbackMs']){
      const total=r.clocks.reduce((sum,row)=>sum+row[key],0)
      ok(Math.abs(total-r[key])<.02)
    }
  }
  const windows=StudioLongRehearsal.clockWindows(r)
  for(const [i,w] of [windows.first,...windows.middle,windows.last].entries()){
    const [a,b]=r.clocks.slice(i*2,i*2+2)
    if(!b){eq(w,null);continue}
    const elapsed=a.playbackMs+b.playbackMs,progress=a.audioClockMs+b.audioClockMs
    eq([w.playbackMs,w.audioClockMs,w.maxGapMs,w.speed],
      [elapsed,progress,Math.max(a.maxGapMs,b.maxGapMs),elapsed?100*progress/elapsed:null])
  }
  const speeds=r.clocks.map(c=>c.playbackMs?100*c.audioClockMs/c.playbackMs:Infinity)
  const slowest=Math.min(...speeds)
  if(Number.isFinite(slowest)){
    eq(windows.slowest.firstBar,4*speeds.indexOf(slowest)+1)
    eq(windows.slowest.speed,slowest)
  }else eq(windows.slowest,null)
  return r
}

function capture(row){
  eq(Boolean(row.report),!row.partial)
  return clock(row.report??row.partial,!!row.partial)
}

const hosts={'Ubuntu x64':'linux/x64','Windows x64':'win32/x64','Apple silicon':'darwin/arm64','Intel Mac':'darwin/x64'}
const rounds={Hosted:'balanced',Repeat:'live'}
const hosted=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.22/'+name+'-2.21-vs-2.22.json'),'utf8')

test('18 rehearsals keep their clock windows, host identities and actual capture status',()=>{
  const rows=study('rehearsals')
  eq(rows.length,18)
  const local=rows.filter(r=>r.job===null)
  eq(local.map(row=>[row.host,capture(row).mode,(row.report??row.partial).workload]).sort(),
    ['balanced','live'].map(mode=>['Local Windows x64',mode,'dense']))
  eq(require('../docs/studio-2.22/Rehearsal-2.22.json'),local.find(r=>r.report?.mode==='live').report)
  for(const [name,mode] of Object.entries(rounds)){
    const short=JSON.parse(hosted(name)).filter(r=>r.edition==='Studio 2.22')
    for(const [host,platform] of Object.entries(hosts)){
      const ids=new Set(short.filter(r=>r.platform+'/'+r.arch===platform).map(r=>r.job))
      eq(ids.size,1)
      const [job]=ids
      jobId(job)
      const observed=rows.filter(r=>r.job===job).map(row=>{
        const r=capture(row)
        return [row.host,r.mode,r.workload]
      })
      const expected=[[host,mode,'dense']]
      if(platform.startsWith('darwin/'))
        expected.push([host+' Electron',mode,'dense'],[host+' probes only',mode,'reference'])
      eq(observed.sort(),expected.sort())
    }
  }
})

function pair(row){
  const [{pairs:[p],expected}]=StudioTimingCompare.review(row)
  for(const mode of ['balanced',row.live?'live':'stage']){
    const t=row[mode],saved=p[mode]
    eq(saved.status,t.status)
    eq(saved.trace,StudioBenchmark.traceReport(t,expected))
    if(t.status==='unavailable'){eq(saved.evidence,undefined);continue}
    eq(saved.trace,t.traceCheck)
    eq(t.markerTrace.length,expected)
    if(mode==='live'){
      eq(t.leadMs,row.workload==='reference'?24:44)
      eq(t.leadMs+t.startup.targetMs,84)
    }
    if(t.openingRestart){
      const {action,startMs,stopMs}=t.openingRestart
      ok(t.restarts>0&&Number.isFinite(startMs)&&Number.isFinite(stopMs))
      ok(['kept','discarded','started'].includes(action))
      if(action==='kept')eq(startMs,stopMs)
    }
    eq(saved.evidence.probes.length,2)
    eq(saved.evidence.jumps,t.continuity.jumps)
    for(const [i,probe] of saved.evidence.probes.entries()){
      const m=t.markerTrace[i]
      eq(probe.missing,t.unmatchedMarkers.includes(i+1))
      eq(probe.missing,m.attackMs===null)
      eq(probe.wavPeak,m.windowComplete?m.peak:null)
      eq(probe.monitor,m.monitor)
    }
    if(t.status==='incomplete')eq(saved.attribution,'incomplete')
    if(saved.attribution!=='aligned')ok(saved.events.every(e=>e.deviation===null))
  }
}

// A matched block alternates the first transport while keeping the score fixed.
function block(workload,mode,n=2){
  return Array.from({length:n},(_,i)=>[workload,mode,i+1,i%2?mode:'balanced'])
}
const workload=t=>[t.workload,t.live?'live':'stage',t.run,t.first]

test('paired Intel probes retain both orders and distinguish ordinary clicks from injected delays',()=>{
  const intel=study('intel-probes')
  jobId(intel.job)
  const order='0110'
  const trials=[...block('dense','stage'),...block('sustained','live')]
  eq(intel.trials.length,order.length*trials.length)
  for(const [i,r] of intel.trials.entries()){
    eq(r.edition,'Studio '+editions[order[Math.floor(i/trials.length)]])
    eq(r.job,intel.job)
    eq([r.browser,r.platform,r.arch],['chromium','darwin','x64'])
    eq(workload(r),trials[i%trials.length])
    pair(r)
  }
  const clicks=[['Play','cold','sparse'],['Play','cold','dense'],['Play','warm','sparse'],
    ['Play','warm','dense'],['Record','cold','dense']]
  for(const [mode,sequence] of [['live',order],['balanced',order+'1001']]){
    eq(intel[mode].length,sequence.length*clicks.length)
    for(const [i,t] of intel[mode].entries()){
      eq(t.format,'studio-action/1')
      eq(t.edition,label(editions[sequence[Math.floor(i/clicks.length)]]))
      eq([t.button,t.context,t.chord],clicks[i%clicks.length])
      eq(t.mode??'balanced',mode)
      ok(Number.isInteger(t.initialSilence)&&t.initialSilence>=0)
      ok(Number.isFinite(t.audioMs)&&Number.isFinite(t.armMs)&&t.armMs>=0)
      if(mode==='live')eq(t.leadMs+t.clock.targetMs,84)
      if(t.chord==='dense'){
        eq(t.opening.voices,12)
        eq(t.opening.minimumMs<0,t.opening.late>0)
        ok(t.opening.minimumMs<=t.firstMarginMs+.001)
      }
    }
  }
  eq(intel.delayed.length,order.length*2)
  for(const [i,t] of intel.delayed.entries()){
    const live=i%2===1
    eq(t.fault,live?'34.83 ms minimum Live first setup':'116.1 ms minimum cold first setup')
    if(live)eq(t.edition,label(editions[order[Math.floor(i/2)]]))
    eq([t.guard,t.attacks,t.leadMs],[true,6,live?44:128])
    ok(t.elapsedMs>=(live?34.83:116.1))
    ok(Number.isFinite(t.actualShiftMs)&&Number.isFinite(t.firstReadyMs))
    if(t.firstReadyMs>=0)eq(t.actualShiftMs,0)
    else ok(t.lateVoices>0)
  }
})

test('both hosted rounds reuse the original 2.21 rows and match the score, engine and order',()=>{
  const jobs=[]
  for(const name of Object.keys(rounds)){
    const raw=hosted(name),rows=JSON.parse(raw),groups=StudioTimingCompare.parse(raw)
    eq(rows.length,192)
    eq(StudioTimingCompare.startsCsv(groups).trimEnd().split(/\r?\n/).length,385)
    const [before,after]=editions.map(version=>rows.filter(r=>r.edition==='Studio '+version))
    const prior=require('../docs/studio-2.21/'+name+'-2.20-vs-2.21.json').filter(r=>r.edition==='Studio 2.21')
    eq([before.length,after.length,prior.length],[96,96,96])
    before.forEach((r,i)=>eq(r,prior[i]))
    const mix=list=>list.map(r=>[r.browser,r.platform,r.arch,...workload(r)].join('/')).sort()
    eq(mix(before),mix(after))
    const ids=new Set(after.map(r=>r.job))
    eq(ids.size,4)
    ids.forEach(jobId)
    jobs.push(...ids)
    rows.forEach(pair)
  }
  eq(new Set(jobs).size,8)
})

test('Intel desktop and browser measurements link both disk images to the verified upgrade',()=>{
  const {desktop,browser}=study('intel-apps')
  jobId(desktop[0].job)
  const desktopRuns=[...block('reference','live',4),...block('dense','live'),
    ...block('dense','stage'),...block('sustained','live',4)]
  const mac=Object.values(released().jobs).find(j=>j.runner==='macOS-X64')
  const [image]=Object.values(mac.upgrades)
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    eq(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const v=Number(order[i])
      eq([r.version,r.cpu,r.job],[editions[v]+'.0','x64',desktop[0].job])
      if(engine==='electron')eq(r.sha256,v?image.toSha256:image.fromSha256)
      eq(r.trials.map(workload),engine==='electron'?desktopRuns:block('sustained','live'))
      for(const t of r.trials){
        eq([t.browser,t.platform,t.arch],[engine,'darwin','x64'])
        pair(t)
      }
      const report=capture(r)
      eq([report.mode,report.workload],['live','dense'])
    }
  }
})

test('the synthetic roll keeps the original Intel setup floors separate from the warning controls',()=>{
  const data=study('stalls')
  eq(data.job,study('intel-apps').desktop[0].job)
  const {intelPlan}=require('./test_live_stall_ui.cjs')
  const schedules={'':intelPlan(),_pair:{...intelPlan(),scenario:'pair',delayAfterStep:[48,51],delayMs:100},
    _none:{...intelPlan(),scenario:'none',delayAfterStep:null,delayMs:0}}
  for(const host of ['intel','windows'])for(const [suffix,expected] of Object.entries(schedules)){
    const rows=data[host+suffix]
    eq(rows.map(r=>r.edition),suffix?editions:[...editions,...editions.slice().reverse()])
    for(const [index,row] of rows.entries()){
      const {format,errors,plan,injection,live,balanced,status}=row
      eq([row.platform,row.arch,row.trial],[host==='intel'?'darwin':'win32','x64',index+1])
      eq(format,'studio-live-stall/1')
      eq(errors,[])
      eq(plan,expected)
      if(plan.delayMs)ok(injection.blockedMs>=plan.delayMs&&injection.wake.gapMs>=plan.delayMs)
      else eq([injection.wake,injection.blockedMs],[null,null])
      // A run without a programmed warning may still contain a long wake.
      if(suffix)for(const w of injection.warnings){
        ok(w.gapMs>=96&&Number.isSafeInteger(w.step)&&w.step>=1&&w.step<=live.steps+1)
      }
      eq(injection.roll.entryMs,live.roll.stepMs)
      // A two-step preview can use 288 ms without an earlier warning.
      // Only the sustained guard is identified by the extended flag.
      if(injection.roll.extended)eq(injection.roll.windowMs,400)
      eq(injection.voices.length,plan.floors.length)
      for(const [i,floor] of plan.floors.entries()){
        const voice=injection.voices[i]
        eq([voice.voice,voice.track],[floor.voice,floor.track])
        ok(voice.elapsedMs>=floor.elapsedMs)
        if(!live.roll.restarted)ok(Math.abs(voice.marginMs+voice.elapsedMs-injection.roll.entryMs)<.002)
      }
      eq(status,[live,balanced].every(t=>t.status==='ok')?'ok':'incomplete')
      for(const t of [live,balanced]){
        ok(['ok','incomplete'].includes(t.status))
        eq([t.steps,t.voices,t.loadVoices,t.roll.step,t.roll.voices],[56,688,668,56,23])
        if(t.status==='ok')eq([t.attacks,t.referenceAttacks],[20,20])
        ok(t.lateVoices>=t.roll.lateVoices)
        eq(t.roll.minMarginMs<0,t.roll.lateVoices>0)
      }
    }
  }
})

// Use the recorded schedules rather than re-running today's scheduler on
// historical data. These are the six modeled traces from test_intel222.cjs.
test('Intel replays retain distinct wall gaps, earlier polls and voice setup costs',()=>{
  const {cases}=require('./test_intel222.cjs')
  const rows=study('intel-replay')
  eq(rows.length,20)
  eq(cases.map(r=>r.step),[2,2,30,89,187,277])
  const round=n=>+n.toFixed(3)
  for(const [version,edition] of editions.entries()){
    for(const [i,c] of cases.entries()){
      const r=rows[version*10+i]
      eq([r.edition,r.case,r.step,r.mode,r.wakeMs,r.restarts],
        [label(edition),'deadline',c.step,c.mode,c.wakeMs,0])
      eq(r.voices,[3,3,3,9,9,10][i])
      const opening=c.step===2
      const block=128000/c.rate
      const lead=c.mode==='live'?44:128
      const due=c.late.length?lead+c.late[0].dueMs:null
      const prior=opening?round(due-50*block):round(c.stepMs+c.wakeMs)
      eq(r.priorMs,prior)
      eq(r.returnMs,opening?round(due-64*block):c.stepMs)
      eq(r.returnMs,c.stepMs)
      eq(r.windowMs,(version?[75,75,288,208,208,208]:[75,75,288,112,112,400])[i])
      eq(r.before,Boolean(version)&&c.step!==30)
      if(!r.before)eq(r.entryMs,r.returnMs)
      else{
        // Step 187 cannot enter until its preceding step (150 ms earlier)
        // has reached the ordinary 36 ms Live window.
        const limit=c.step===187?150+36:r.windowMs
        const poll=opening?2*block:c.mode==='live'?8:20
        const firstPoll=Math.floor((due-limit)/poll)+1
        eq(r.entryMs,round(due-firstPoll*poll))
        ok(r.entryMs>=prior)
      }
      const margins=c.late.map(e=>round(r.entryMs-e.stepMs+e.marginMs))
      eq(r.marginMs,Math.min(r.entryMs,...margins))
      eq(r.misses,margins.filter(ms=>ms<0).length)
      eq(r.misses,version?0:c.late.length)
    }
  }
})

test('both editors render the two near-deadline edits and keep separate simulated MIDI timestamps',()=>{
  const rows=study('intel-replay')
  for(const [version,edition] of editions.entries()){
    for(const [i,mode] of ['local','midi','overdub','scene'].entries()){
      const r=rows[version*10+6+i]
      const local=mode==='local',midi=mode==='midi',scene=mode==='scene'
      const due=125+(local||scene?44:24)
      eq([r.edition,r.case,r.mode,r.due,r.last],[label(edition),'edit',mode,due,scene?1:0])
      eq(r.windows,[version&&(local||scene)?75:36,local?288:208,version&&local?208:36])
      eq(r.decision,local?'Queued':null)
      eq(r.chordDecision,r.decision)
      ok(r.signalMs>=due&&r.signalMs<due+1)
      if(local){
        ok(r.chordMs>=due+1250&&r.chordMs<due+1251)
        ok(Math.abs(r.chordMs-r.signalMs-1250)<1)
      }else eq(r.chordMs,null)
      eq(r.notes,midi?[due]:[])
      eq(r.clocks,midi?Array.from({length:6},(_,n)=>+(due+n*125/6).toFixed(3)):[])
    }
  }
})

function read(row,role,result='available',followup=false){
  eq(row.fileRole,role)
  eq(row.result,result)
  const {samplesMs:times,codes}=row
  eq(times.length,codes.length)
  ok(times.length>0&&times.length<=(followup?32:21))
  eq(codes.at(-1)===0,result==='available')
  for(const [i,ms] of times.entries()){
    ok(Number.isSafeInteger(ms)&&ms>=0)
    if(i)ok(ms>times[i-1]&&times[i-1]<(followup?10000:2000))
    if(i<times.length-1||result!=='available')ok([32,33].includes(codes[i]))
  }
  if(result==='still-busy')ok(times.at(-1)>=2000||times.length===21)
}
function decision(d){
  eq(d.attempts,d.codes.length)
  ok(d.attempts>=1&&d.attempts<=9)
  eq(d.winerror,d.codes.at(-1))
  ok(d.codes.slice(0,-1).every(c=>Number.isSafeInteger(c)&&c!==0))
  if(d.attempts>5)ok(d.codes.slice(0,-1).every(c=>c===32))
  if(d.decision==='refused'){
    if(d.reason==='sharing')eq(d.codes,Array(9).fill(32))
    else eq([d.reason,d.codes],['access-denied',Array(5).fill(5)])
  }else if(d.decision==='ready')eq([d.reason,d.winerror],['available',0])
  else ok(d.decision==='absent'&&d.attempts===1&&d.reason==='missing'&&[2,3].includes(d.winerror))
}

test('both package rounds upgrade from the same prior artifacts and restore every project snapshot',()=>{
  const {release,repeat}=study('installations')
  const oldJobs=Object.values(require('./installations-2.21.json').release.jobs)
  const previous=Object.assign({},...oldJobs.map(r=>r.digests))
  notEqual(release.run,repeat.run)
  const ids=[...Object.keys(release.jobs),...Object.keys(repeat.jobs)]
  eq(new Set(ids).size,10)
  ids.forEach(key=>jobId(Number(key)))
  const commit=Object.values(release.jobs)[0].commit
  match(commit,/^[0-9a-f]{40}$/)
  for(const round of [release,repeat]){
    jobId(round.run)
    const jobs=Object.values(round.jobs)
    eq(jobs.map(r=>r.runner).sort(),['Linux-X64','Windows-X64','Windows-X64','macOS-ARM64','macOS-X64'])
    eq(jobs.filter(j=>j.runner==='Windows-X64').map(j=>j.edition).sort(),['portable','setup'])
    const prior={}
    for(const r of jobs){
      eq([r.format,r.version,r.commit],['studio-install/1','2.22.0',commit])
      const old=oldJobs.find(j=>j.runner===r.runner&&j.edition===r.edition)
      eq(Object.keys(r.digests).sort(),Object.keys(old.digests).map(f=>f.replace('2.21.0','2.22.0')).sort())
      eq(Object.keys(r.upgrades).sort(),Object.keys(r.digests).sort())
      ok(r.projectPreserved&&r.removed)
      eq(Object.keys(r.upgrades).length,r.runner==='Linux-X64'?2:1)
      for(const [file,u] of Object.entries(r.upgrades)){
        ok(file.includes('2.22.0'))
        eq(u.fromVersion,'2.21.0')
        match(u.fromSha256,digest)
        prior[file.replace('2.22.0','2.21.0')]=u.fromSha256
        match(u.toSha256,digest)
        eq(u.toSha256,r.digests[file])
        eq(u.interruptedAt,'after-first-close')
        eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
        eq(u.samples,3)
        for(const key of ['project','draft','checkpoint'])match(u[key],digest)
        match(u.snapshotSha256,digest)
        eq(u.restoredSha256,u.snapshotSha256)
        ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
      if(r.edition!=='setup')continue
      eq(r.setupSteps,['prepare','clean','seed','busy','update','rollback','restore','retry','restart','remove'])
      const b=r.busyDestination
      eq(b.exitCode,7)
      eq(b.guard,'Studio setup guard: busy destination')
      eq(b.before,b.after)
      eq([b.probe.fileRole,b.probe.decision,b.probe.reason],['executable','refused','sharing'])
      decision(b.probe)
      read(b.recheck,'executable')
      ok(b.projectReopened)
      for(const key of ['treeSha256','profileSha256','shortcutSha256'])match(b.before[key],digest)
      eq(b.before.profileSha256,Object.values(r.upgrades)[0].snapshotSha256)
    }
    eq(Object.keys(prior).length,6)
    eq(prior,previous)
  }
})
