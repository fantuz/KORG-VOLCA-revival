'use strict'
// Verify the published 2.21 evidence locally. Keep censored measurements,
// partial clocks and injected stalls distinct from the completed trials.
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>require('./'+name+'-2.21.json')
const editions=['2.20','2.21']
const digest=/^[0-9a-f]{64}$/
const roles=['executable','editor','metadata']
const released=()=>study('installations').release
const versions=()=>study('continuity').releases
const label=v=>'Volca Revival Studio '+v
const jobId=id=>ok(Number.isSafeInteger(id)&&id>0)

test('17 editors retain project and sequence bytes, loopback and pairwise renders',()=>{
  const releases=versions()
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:15},(_,i)=>'2.'+(i+7)+'.0')]
  eq(Object.keys(releases),names)
  const prior=require('./continuity-2.20.json').releases
  // The two Intel workflows pin this exact editor. Keep these tests usable
  // when a later version replaces studio.html on the default branch.
  const hash=releases['2.21.0'].htmlSha256
  eq(hash,'ef629e9152e8816180ef1fa791804604acbeb5a7e9beedb681b63cc015282ad6')
  const html=fs.readFileSync(path.join(__dirname,'../studio.html'),'utf8').replaceAll('\r\n','\n')
  if(html.includes('<title>Volca Revival Studio 2.21</title>'))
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
const hosted=name=>fs.readFileSync(path.join(__dirname,'../docs/studio-2.21/'+name+'-2.20-vs-2.21.json'),'utf8')

test('18 rehearsals keep their clock windows, host identities and actual capture status',()=>{
  const rows=study('rehearsals')
  eq(rows.length,18)
  const local=rows.filter(r=>r.job===null)
  eq(local.map(row=>[row.host,capture(row).mode,(row.report??row.partial).workload]).sort(),
    ['balanced','live'].map(mode=>['Local Windows x64',mode,'dense']))
  eq(require('../docs/studio-2.21/Rehearsal-2.21.json'),local.find(r=>r.report?.mode==='live').report)
  for(const [name,mode] of Object.entries(rounds)){
    const short=JSON.parse(hosted(name)).filter(r=>r.edition==='Studio 2.21')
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

test('both hosted rounds reuse the original 2.20 rows and match the score, engine and order',()=>{
  const jobs=[]
  for(const name of Object.keys(rounds)){
    const raw=hosted(name),rows=JSON.parse(raw),groups=StudioTimingCompare.parse(raw)
    eq(rows.length,192)
    eq(StudioTimingCompare.startsCsv(groups).trimEnd().split(/\r?\n/).length,385)
    const [before,after]=editions.map(version=>rows.filter(r=>r.edition==='Studio '+version))
    const prior=require('../docs/studio-2.20/'+name+'-2.19-vs-2.20.json').filter(r=>r.edition==='Studio 2.20')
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

test('the step 415 replay derives every margin and miss from the archived Intel voices',()=>{
  const {events}=require('./test_intel221.cjs')
  const rows=study('intel-replay')
  eq(rows.length,20)
  const {wakeMs,stepMs}=events[0]
  const costs=events.map(e=>+(e.readyMs-e.dueMs+e.stepMs).toFixed(3))
  for(const version of editions){
    const group=rows.filter(r=>r.edition===label(version)&&r.case==='step415')
    eq(group.map(r=>r.phase),[0,1,2,3,4,5,6,7])
    for(const r of group){
      eq([r.attacks,r.steps,r.total,r.voices,r.restarts,r.maxGapMs],[160,448,5504,costs.length,0,wakeMs])
      eq(r.windowMs,version==='2.20'?208:288)
      eq(r.protectedBeforeGap,r.entryMs>=wakeMs+stepMs)
      // The modeled wake skips the entire interval. A poll either committed
      // this step before it or ran at the preserved entry time on return.
      if(r.windowMs-8>=wakeMs+stepMs)ok(r.protectedBeforeGap)
      if(r.protectedBeforeGap){
        ok(r.entryMs<=r.windowMs&&r.entryMs>r.windowMs-8)
        // A 44 ms lead and the archived score time fix the poll grid.
        eq((44+events[0].dueMs-r.phase-r.entryMs)%8,0)
      }else eq(r.entryMs,stepMs)
      eq(r.marginMs,+(r.entryMs-costs.at(-1)).toFixed(3))
      eq(r.misses,costs.filter(ms=>ms>r.entryMs).length)
      eq(r.lateVoices,r.misses)
    }
  }
})

test('two synthetic stalls preserve the scene change, meter and rendered note intervals',()=>{
  const rows=study('intel-replay')
  for(const version of editions){
    const group=rows.filter(r=>r.edition===label(version)&&r.case==='secondStall')
    eq(group.map(r=>r.routed),[false,true])
    for(const r of group){
      eq(r.stalls.map(s=>s.step),[17,20])
      eq([r.restarts,r.stalls[1].remainingMs],[2,0])
      match(r.requested,/^Scene G · Bar 03 · Queued/)
      match(r.reached,/^Scene G · Bar 03 · Reached/)
      const start=r.times[0][1],interval=r.times[1][1]-start
      // The 80 ms injected stall and 12 ms restart lead reset step 20.
      // Only local sound may repay some of the previous slip at step 17.
      eq(start,24+16*125+80+12)
      if(r.routed)eq([interval,r.stalls[0].remainingMs],[150,0])
      else{
        ok(interval>0&&interval<150)
        eq(r.stalls[0].remainingMs,92-(150-interval))
      }
      const next=start+3*interval+92
      const times=[start,start+interval,start+2*interval,next,next+125,next+250,next+375]
      eq(r.bars,[['B','3/8',start],['G','4/4',times.at(-1)]])
      eq(r.times,times.map((time,i)=>[i===6?60:43+i,time]))
      eq(r.notes,r.routed?r.times:[])
      eq(r.ticks,r.routed?Array.from({length:6},(_,i)=>+(next+i*125/6).toFixed(4)):[])
      eq(r.attacks.length,times.length)
      const delay=r.attacks[0]-start
      ok(delay>=0&&r.attacks.every((time,i)=>Math.abs(time-times[i]-delay)<1))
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

test('disposable reader controls retain failures, late clearance and all nine file/stage combinations',()=>{
  const {job,run,tests}=study('lock-controls')
  jobId(job);jobId(run)
  eq(tests.length,40)
  const fixture=name=>tests.find(t=>t.fixture===name)
  for(const t of tests.filter(t=>t.decisions)){
    t.decisions.forEach(decision)
    eq(t.decisions.map(d=>d.fileRole),roles.slice(0,t.decisions.length))
    const refused=t.decisions.at(-1).decision==='refused'
    eq(t.exitCode,refused?7:0)
    ok(t.decisions.slice(0,refused?-1:3).every(r=>r.decision==='ready'))
    if(!refused)eq(t.decisions.length,3)
  }
  for(const role of roles){
    const t=fixture('held-'+role)
    eq(t.exitCode,7)
    eq(t.decisions.at(-1).fileRole,role)
    read(t.recheck,role,role==='metadata'?'still-busy':'available')
  }
  eq(fixture('denied-metadata').decisions.at(-1).winerror,5)
  eq(fixture('editor-opened-during-setup').exitCode,7)
  for(const name of ['reader-80','reader-300','reader-900','unlocked'])eq(fixture(name).exitCode,0)
  const staggered=fixture('staggered-releases').observations
  eq(staggered.length,3)
  staggered.forEach((r,i)=>read(r,roles[i]))
  const {gate,followup}=fixture('long-reader')
  read(gate[0],'executable','still-busy')
  read(followup[0],'executable','available',true)
  ok(followup[0].samplesMs[0]>gate[0].samplesMs.at(-1))
  const reserved=fixture('reserved-during-metadata')
  eq([reserved.exitCode,reserved.originalIntact],[7,true])
  eq(reserved.during,{executable:32,editor:32})
  eq(reserved.after,{executable:0,editor:0,metadata:0})
  eq(reserved.decisions.at(-1).fileRole,'metadata')
  const swap=fixture('portable-handoff')
  eq(swap.gate.length,3)
  swap.gate.forEach((r,i)=>read(r,roles[i],i===0?'still-busy':'available'))
  eq(swap.followup.length,1)
  read(swap.followup[0],'executable','available',true)
  eq(swap.releaseTargetMs,4250)
  ok(swap.followup[0].samplesMs[0]>swap.gate[0].samplesMs.at(-1))
  eq(swap.secondReaderCodes,Array(41).fill(32))
  eq(swap.refusal,'refused')
  ok(swap.originalIntact&&swap.workingProfilePreserved&&swap.retryAfterRefusal)
  match(swap.snapshotSha256,digest)
  eq(swap.snapshotSha256,swap.restoredSha256)
  const series=tests.filter(t=>t.fixture==='transition')
  eq(series.length,9)
  for(const seq of [0,1,2]){
    const group=series.filter(t=>t.sequence===seq)
    eq(group.map(t=>t.stage),['upgrade','rollback','retry'])
    for(const [i,t] of group.entries()){
      eq(t.fileRole,roles[(seq+i)%3])
      eq(t.targetMs,[120,null,780][(i+2*seq)%3])
      const held=t.targetMs===null
      eq(t.exitCode,held?7:0)
      eq(t.retryAfterRefusal,held)
      ok(t.projectPreserved)
      if(held)eq(t.decisions.at(-1).fileRole,t.fileRole)
      else ok(t.readerMs>0)
      eq([t.before,t.after],i===1?['next','prior']:['prior','next'])
    }
  }
})

test('a late reader refuses all nine file and stage pairs for both Setup and portable installs',()=>{
  const rows=study('lock-controls').tests.filter(t=>t.fixture==='late-reader')
  eq(rows.length,18)
  for(const type of ['setup','portable'])for(const sequence of [0,1,2]){
    const series=rows.filter(t=>t.package===type&&t.sequence===sequence)
    eq(series.map(t=>t.stage),['upgrade','rollback','retry'])
    match(series[0].snapshotSha256,digest)
    for(const [i,t] of series.entries()){
      const role=roles[(sequence+i)%3]
      eq(t.fileRole,role)
      eq(t.snapshotSha256,series[0].snapshotSha256)
      eq([t.originalIntact,t.projectPreserved,t.workingProfilePreserved,t.retryAfterRefusal],
        [true,true,true,true])
      if(type==='setup'){
        eq(t.exitCode,3)
        t.initial.forEach(decision)
        t.final.forEach(decision)
        eq(t.initial.map(d=>[d.fileRole,d.decision]),roles.map(r=>[r,'ready']))
        eq(t.final.slice(0,-1),t.initial.slice(0,roles.indexOf(role)))
        const last=t.final.at(-1)
        eq([last.fileRole,last.decision,last.reason],[role,'refused','sharing'])
      }else{
        const retired=i!==sequence
        eq(t.blocked,{action:retired?'promote':'retire',fileRole:role,winerror:32})
        eq(t.restoredAfterRetire,retired)
      }
    }
  }
})

test('both package rounds upgrade from the same prior artifacts and restore every project snapshot',()=>{
  const {release,repeat}=study('installations')
  const previous=Object.assign({},...Object.values(require('./installations-2.20.json').release.jobs).map(r=>r.digests))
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
      eq([r.version,r.commit],['2.21.0',commit])
      eq(Object.keys(r.upgrades).sort(),Object.keys(r.digests).sort())
      ok(r.projectPreserved&&r.removed)
      eq(Object.keys(r.upgrades).length,r.runner==='Linux-X64'?2:1)
      for(const [file,u] of Object.entries(r.upgrades)){
        ok(file.includes('2.21.0'))
        eq(u.fromVersion,'2.20.0')
        match(u.fromSha256,digest)
        prior[file.replace('2.21.0','2.20.0')]=u.fromSha256
        match(u.toSha256,digest)
        eq(u.toSha256,r.digests[file])
        eq(u.interruptedAt,'after-first-close')
        eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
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

test('Setup events match the initial and final checks, busy refusal, recheck and all 42 exit reads',()=>{
  const saved=study('windows-probes'),installations=study('installations')
  eq(Object.keys(saved).sort(),['release','repeat'])
  for(const [name,{job,events}] of Object.entries(saved)){
    jobId(job)
    const receipt=installations[name].jobs[job]
    eq(receipt.edition,'setup')
    const [next]=Object.keys(receipt.upgrades),old=next.replace('2.21.0','2.20.0')
    // Only 2.21 has a second check, and a busy initial probe must stop
    // this installer before it reaches that check.
    const visit=(file,state)=>(file===next?['setup-probe','setup-final']:['setup-probe'])
      .flatMap(phase=>roles.map(role=>[phase,file,role,state]))
    const exit=stage=>roles.map(role=>['exit-read',stage,role,'available'])
    eq(events.map(e=>[e.phase,e.package??e.stage,e.fileRole,e.state]),[
      ...visit(next,'absent'),...visit(old,'absent'),...exit('seed'),
      ['setup-probe',next,'executable','refused'],...exit('reopen'),
      ['setup-recheck',next,'executable','available'],
      ...visit(next,'ready'),...exit('open'),...exit('restart'),
      ...visit(old,'ready'),...exit('rollback'),
      ...visit(next,'ready'),...exit('retry'),...exit('retry-restart')])
    const setup=events.filter(e=>e.phase!=='exit-read')
    ok(events.every(e=>Number.isFinite(Date.parse(e.at))))
    for(const {at,phase,package:file,state,...probe} of setup){
      if(state==='available'){
        eq(phase,'setup-recheck')
        eq(probe,receipt.busyDestination.recheck)
      }else{
        eq(probe.decision,state)
        decision(probe)
        if(state==='refused')eq(probe,receipt.busyDestination.probe)
      }
    }
    const exits=receipt.exitReads
    eq(exits.map(r=>r.stage),['seed','reopen','open','restart','rollback','retry','retry-restart'])
    const expected=exits.flatMap(({stage,version,appClosedMs,driverDoneMs,observerDelayMs,files,lastAvailableMs})=>{
      eq(version,['seed','reopen','rollback'].includes(stage)?'2.20.0':'2.21.0')
      ok(observerDelayMs>=0&&driverDoneMs>=0&&appClosedMs<=driverDoneMs)
      eq(files.length,3)
      files.forEach((f,i)=>read(f,roles[i]))
      eq(lastAvailableMs,observerDelayMs+Math.max(...files.map(f=>f.samplesMs.at(-1))))
      return files.map(f=>({stage,version,appClosedMs,driverDoneMs,observerDelayMs,state:f.result,...f}))
    })
    eq(events.filter(e=>e.phase==='exit-read').map(({phase,at,...r})=>r),expected)
  }
})
