'use strict'
// Verify the published 2.20 evidence locally. Keep censored measurements,
// partial clocks and injected stalls distinct from the completed trials.
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+name)
const study=name=>require('./'+name+'-2.20.json')
const editions=['2.19','2.20']
const digest=/^[0-9a-f]{64}$/
const roles=['executable','editor','metadata']
const released=()=>study('installations').release
const versions=()=>study('continuity').releases
const hosts=['macos-15','macos-26','macos-15-intel']
const label=v=>'Volca Revival Studio '+v
// The matched timing studies finished on the first build. Only the display
// for an unmeasured take changed before the final independent build rounds.
const studyHash='a2d8686965611644c4cfa640639cafd20e458d5e58a266e38a86c565ab5b585f'
const releasedHash='20d4cc4587bc9b02ad86e5dc773b2203a1369e80dee8df644fdc2b3beb32fc9f'
test('the timing editor differs solely in the visibility of unmeasured onset labels',()=>{
  eq(versions()['2.20.0'].htmlSha256,releasedHash)
  const hash=data=>require('node:crypto').createHash('sha256').update(data).digest('hex')
  const html=fs.readFileSync(path.join(__dirname,'../studio.html'),'utf8').replaceAll('\r\n','\n')
  if(!html.includes('<title>Volca Revival Studio 2.20</title>'))return
  eq(hash(html),releasedHash)
  const original=html.replace(`  // Mid-playback and MIDI Follow recordings don't arm the onset detector.
  const hideOnset=partial||!recorder.anchor
  $('takeLatency').hidden=hideOnset
  $('takeLatency').textContent=hideOnset?'':' · '+label[onset.state]`,
    `  $('takeLatency').hidden=partial
  $('takeLatency').textContent=partial?'':' · '+label[onset.state]`)
  eq(hash(original),studyHash)
})
const jobId=id=>ok(Number.isSafeInteger(id)&&id>0)

test('16 editors retain project and sequence bytes, loopback and pairwise renders',()=>{
  const releases=versions()
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:14},(_,i)=>'2.'+(i+7)+'.0')]
  eq(Object.keys(releases),names)
  const prior=require('./continuity-2.19.json').releases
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

test('phase replay preserves the late step and separates the measured and modeled cases',()=>{
  const data=study('phase'),runs=require('./rehearsals-2.19.json')
  eq(data.length,4)
  for(const [i,r] of data.entries()){
    const intel=i%2===1,host=intel?'Intel Mac Electron':'Apple silicon'
    const {job,report}=runs.find(t=>t.host===host&&t.report.restarts)
    const probe=report.late.find(e=>e.source==='probe')
    const {step,lateMs,setupMs,placement}=r.plan
    eq([r.edition,r.plan.job,r.plan.rate,r.plan.wakeMs],
      [label(editions[Number(i>=2)]),job,report.rate,intel?report.maxGapMs:probe.wakeMs])
    eq([step,lateMs,setupMs,placement],intel?[281,+(report.maxResidualMs-12).toFixed(3),0,'modeled']:
      [probe.step,-probe.stepMs,probe.shiftMs,'recorded'])
    eq([r.steps,r.restarts,r.lateSteps,r.lateVoices,r.attacks,r.trace,r.untouched],
      [448,1,1,intel?0:1,160,'aligned',true])
    if(intel)eq(r.firstLate,null)
    else eq([r.firstLate.step,r.firstLate.shiftMs],[373,setupMs])
    eq(r.blockPeaksMs.length,8)
    ok(Math.abs(Math.max(...r.blockPeaksMs)-(lateMs+12+setupMs))<1)
    eq(r.endShiftMs,i>=2?0:lateMs+12)
    ok(Math.abs(r.finalResidualMs-r.endShiftMs)<1)
    if(i>=2)ok(r.settled>step&&r.settled<448)
    else eq(r.settled,null)
  }
})

test('tempo, meter and repeated pauses retain the committed bar, audio and MIDI',()=>{
  const data=study('scenes')
  const scenes=['continuous','once','twice','short','between paints']
  eq(data.map(r=>r.scenario),[...scenes,...scenes])
  for(const [i,r] of data.entries()){
    const n=i%5,short=n===3
    eq(r.edition,label(editions[Number(i>=5)]))
    eq(r.clears,[0,1,2,2,1][n])
    eq(r.attacks.length,r.notes.length)
    const delay=r.attacks[0]-r.notes[0][1]
    ok(delay>=0&&delay<10)
    r.notes.forEach(([,t],j)=>ok(Math.abs(r.attacks[j]-t-delay)<1))
    if(i<5){
      // Preserve the prior dropped notes and the repeated downbeat between paints.
      eq(r.notes.map(([note])=>note),
        [[44,45,46,64],[44,45,64],[44,45,64],[44,48,64],[44,44,45,64]][n])
      continue
    }
    const t=[350,405,425,300,350][n],bar=short?'04':'03'
    const times=short?[300,400,525,650]:[t,t+150,t+275,t+375]
    eq(r.bars,short?[['B','1/16',300],['C','1/8',400],['G','1/16',650]]:
      [['B','3/16',t],['G','2/16',times[3]]])
    for(const cue of [r.requested,r.resumed,r.final]){
      ok(cue.startsWith('Scene G · Bar '+bar+' · '))
      ok(cue.endsWith(short?'C already scheduled for bar 03':'B already scheduled for bar 02'))
    }
    match(r.final,/Reached/)
    eq(r.notes,times.map((ms,j)=>[(short?[44,48,49,64]:[44,45,46,64])[j],ms]))
    const at=r.ticks.indexOf(times[1])
    ok(at>=0)
    const offsets=short?[0,20.833,41.667,62.5,83.333,104.167]:[0,25,50,75,91.667,108.333]
    eq(r.ticks.slice(at,at+6),offsets.map(x=>+(times[1]+x).toFixed(3)))
  }
})

const size=(rows,key)=>new Set(rows.map(row=>row[key])).size
test('420 attempted starts preserve launch order, preparation and rejected observations',()=>{
  const rows=study('starts')
  eq(rows.length,420)
  eq(size(rows,'host'),3)
  eq(size(rows,'job'),3)
  for(const job of new Set(rows.map(r=>r.job))){
    jobId(job)
    const local=rows.filter(r=>r.job===job)
    eq(size(local,'host'),1)
    for(const condition of ['cold','silent','preview']){
      const cold=condition==='cold',pattern=cold?'012210120021':'01101001'
      const series=local.filter(r=>r.condition===condition)
      eq(series.length,pattern.length*5)
      const totals=cold?[0,0,0]:[0,0]
      for(const [i,{arm,edition,run,measurement:t}] of series.entries()){
        eq(run,i+1)
        eq(arm,Number(pattern[i%pattern.length]))
        eq(edition,editions[Number(arm>0)])
        if(t.status==='unconfirmed-preview'){
          eq(condition,'preview')
          eq(t,{status:'unconfirmed-preview'})
          continue
        }
        eq([t.format,t.edition,t.mode,t.button,t.chord,t.context],
          ['studio-action/1',label(edition),'live','Play','dense',cold?'cold':'warm'])
        ok([t.initialSilence,t.audioMs,t.armMs,t.noticeMs,t.firstMarginMs,t.opening.minimumMs].every(Number.isFinite))
        const witnessed=t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0
        eq(t.status,witnessed?'observed':'unverified-onset')
        if(witnessed)totals[arm]++
        if(condition==='preview')ok(t.previewPeak>=.002)
        else eq(t.previewPeak,null)
        eq(t.leadMs,cold?44:24)
        eq(t.clock.targetMs+t.leadMs,84)
        ok(cold?['fixed','warm'].includes(t.clock.policy):t.clock.policy==='warm'&&t.clock.clockAgeMs>=550)
        const skipped=cold&&t.clock.policy==='warm'
        eq(t.prepared,!skipped&&arm!==2)
        // The disabled control still times its intentionally empty function.
        eq(t.preparation?.phase,skipped?undefined:cold?'clock-wait':'before-play')
        if(!skipped)ok(t.preparation.durationMs>=0&&t.preparation.afterMs>=t.preparation.beforeMs)
        eq(t.opening.voices,12)
        ok(Number.isInteger(t.opening.late)&&t.opening.late>=0&&t.opening.late<=12)
        eq(t.opening.minimumMs<0,t.opening.late>0)
        ok(t.opening.minimumMs<=t.firstMarginMs+.001)
        if(edition==='2.20'){
          eq(t.margins.firstMs,+t.firstMarginMs.toFixed(3))
          ok(Number.isFinite(t.margins.lastMs)&&t.margins.lastMs>=t.opening.minimumMs)
        }else eq(t.margins,undefined)
      }
      ok(totals.every(n=>n>=15))
    }
  }
})

function clock(raw,partial=false){
  const r=partial?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
  eq(r.cycles,8)
  if(partial){
    ok(['timeout','stopped'].includes(r.reason))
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
function restarted(row,workload){
  eq(Boolean(row.report),!row.partial)
  const r=clock(row.report??row.partial,!!row.partial)
  eq([r.mode,r.workload],['live',workload])
  return r
}

test('18 continuous rehearsals keep all four clock windows and the actual capture status',()=>{
  const rows=study('rehearsals')
  eq(rows.length,18)
  eq(rows.filter(r=>r.report.workload==='reference').length,4)
  for(const row of rows)clock(row.report)
  const live=rows.find(r=>!r.job&&r.report.mode==='live')
  eq(require('../docs/studio-2.20/Rehearsal-2.20.json'),live.report)
})

test('step 172 marker timing uses the first attack as a fixed reference across the stall',()=>{
  const rows=study('step172')
  const {job,report}=study('rehearsals').find(r=>r.host==='Intel Mac Electron'&&r.report.mode==='live')
  eq(rows.length,2)
  const e=report.late[0]
  for(const [i,r] of rows.entries()){
    eq(r.edition,label(editions[i]))
    eq(r.plan,{job,step:e.step,lateMs:-e.stepMs,setupMs:0,wakeMs:e.wakeMs,rate:report.rate,placement:'recorded'})
    eq([r.steps,r.restarts,r.lateVoices,r.attacks,r.trace,r.untouched],[448,1,0,160,'aligned',true])
    eq(r.settled,i?224:null)
    eq(r.endShiftMs,i?0:90.817)
    eq(r.changeFromOpeningMs,i?0.135:90.952)
    ok(Math.abs(r.endShiftMs-r.changeFromOpeningMs)<1)
  }
})

test('the Intel Live recovery, early deadline and Balanced restart remain separate observations',()=>{
  const rows=study('rehearsals')
  const read=(host,mode)=>rows.find(r=>r.host===host&&r.report.mode===mode).report
  const app=read('Intel Mac Electron','live'),web=read('Intel Mac','live')
  const ref=read('Apple silicon probes only','balanced')
  eq([app.attacks,app.restarts,app.lateVoices,app.maxGapMs],[160,1,6,315.7])
  ok(app.late.every(t=>t.step===172&&t.source==='ordinary'&&t.wakeMs===315.7))
  eq([app.blocks[3].restarts,app.blocks[3].peakMs],[1,86.621])
  ok(app.blocks.slice(4).every(b=>b.peakMs!=null&&b.peakMs<=.295))
  eq([web.attacks,web.restarts,web.lateVoices],[160,0,3])
  ok(web.late.every(t=>t.step===2&&t.marginMs===-4.26))
  eq([ref.attacks,ref.restarts,ref.blocks[3].restarts,ref.blocks[7].peakMs],[160,1,1,93.137])
})

function macSeries(rows,host,n){
  const local=rows.filter(r=>r.host===host)
  eq(local.length,n)
  eq(size(local,'job'),1)
  for(const {job,arch,browser} of local){
    jobId(job)
    eq(arch,host==='macos-15-intel'?'x64':'arm64')
    match(browser,/^\d+\./)
  }
  return local
}

test('24 matched Mac trials preserve lifecycle, ordering and cumulative clock lag',()=>{
  const rows=study('clock-restarts')
  eq([rows.length,size(rows,'job')],[24,3])
  for(const host of hosts){
    const local=macSeries(rows,host,8),reverse=host==='macos-26'
    const plan=['2.19 reference','2.20 reference','2.20 dense','2.19 dense']
      .flatMap((s,i)=>[[s,!!(i%2)],[s,!(i%2)]])
    eq(local.map(r=>[r.edition+' '+r.workload,r.cancel]),reverse?plan.reverse():plan)
    for(const r of local){
      eq(r.order,reverse?'reverse':'forward')
      eq(r.sha256,r.edition==='2.20'?studyHash:versions()['2.19.0'].htmlSha256)
      const {contexts,starts,cancel,midiRequests}=r.history
      eq([contexts.length,starts.length,midiRequests],r.cancel?[2,2,0]:[1,1,0])
      for(const [i,c] of contexts.entries()){
        ok(starts[i]<=c.at&&c.at<=c.created&&c.created<=c.starting&&c.starting<=c.armed)
        if(c.progress!=null)ok(c.progress>=c.created&&c.seconds>0)
      }
      if(r.cancel){
        const [a,b]=contexts
        ok(a.detached&&a.armed<=cancel&&cancel<=a.discardProbe&&a.discardProbe<=a.closing)
        ok(cancel<=starts[1]&&a.closing<=a.closed&&a.closed<=b.at)
      }else eq(cancel,undefined)
      const take=restarted(r,r.workload)
      eq(r.recovery,StudioLongRehearsal.clockRecovery(take))
    }
  }
})

test('the eight pause controls change only the requested delay after cancel',()=>{
  const rows=study('clock-pauses')
  eq([rows.length,size(rows,'job')],[8,2])
  for(const host of hosts.slice(0,2)){
    const local=macSeries(rows,host,4),reverse=host==='macos-26'
    eq(local.map(r=>r.pauseMs),reverse?[1500,0,0,1500]:[0,1500,1500,0])
    for(const r of local){
      eq([r.order,r.edition,r.sha256,r.cancel],
        [reverse?'reverse':'forward','2.20',studyHash,true])
      const {contexts,starts,cancel,midiRequests}=r.history
      eq([contexts.length,starts.length,midiRequests],[2,2,0])
      const [a,b]=contexts
      ok(a.detached&&a.armed<=cancel&&cancel<=a.discardProbe&&a.discardProbe<=a.closing)
      ok(a.closing<=a.closed&&a.closed<=b.at&&starts[1]<=b.at)
      ok(starts[1]-cancel>=r.pauseMs-1)
      eq(r.recovery,StudioLongRehearsal.clockRecovery(restarted(r,'dense')))
    }
  }
})

test('unsuccessful packaging rehearsals keep partial clocks separate from finished scores',()=>{
  const rows=study('incomplete-rehearsals')
  ok(rows.length>=1)
  eq(size(rows,'job'),rows.length)
  for(const r of rows){
    jobId(r.job)
    jobId(r.run)
    const partial=clock(r.partial,true)
    eq(partial.reason,'timeout')
    for(const t of [r.quiet,r.desktop,r.minute].filter(Boolean))clock(t)
  }
  const first=rows[0]
  eq(first.job,156407399665)
  eq(first.partial,require('../docs/studio-2.20/Partial-macOS-26-1.json'))
  eq(first.quiet,require('../docs/studio-2.20/Reference-macOS-26-1.json'))
})

test('Mac shell and window runs pair both editions with their actual completion state',()=>{
  const rows=study('mac-browser')
  eq([rows.length,size(rows,'job')],[12,3])
  for(const host of hosts){
    const local=macSeries(rows,host,4),order=['window','window','shell','shell']
    eq(local.map(r=>r.launch),host==='macos-15'?order.reverse():order)
    eq(local.map(r=>r.edition),[...editions,...editions.slice().reverse()])
    for(const r of local){
      ok(r.progress.length<=8)
      eq(r.progress.map(c=>c.bar),r.progress.map((_,i)=>4*i+1))
      if(r.report)eq([r.state,r.progress.length],[undefined,8])
      else{
        ok(['timeout','stopped'].includes(r.state))
        if(!r.progress.length&&!r.partial)continue
        eq(r.state,r.partial.reason)
      }
      restarted(r,'dense')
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

test('paired Intel evidence retains both orders, guarded clicks and the step 110 exception',()=>{
  const intel=study('intel-probes')
  jobId(intel.job)
  eq(intel.trials.length,16)
  for(const [i,r] of intel.trials.entries()){
    eq(r.edition,'Studio '+editions[Number(i>=4&&i<12)])
    eq(r.job,intel.job)
    eq([r.browser,r.arch,r.workload],['chromium','x64',i%4<2?'dense':'sustained'])
    pair(r)
  }
  for(const [mode,count] of [['live',20],['balanced',40]]){
    eq(intel[mode].length,count)
    for(const t of intel[mode]){
      eq(t.mode??'balanced',mode)
      ok(t.initialSilence>=128&&t.audioMs>=t.armMs&&t.armMs>=0)
    }
  }
  eq(intel.delayed.length,8)
  for(const t of intel.delayed)eq([t.guard,t.attacks,t.lateVoices,t.actualShiftMs],[true,6,0,0])
  const stalls=study('intel-stalls')
  eq(stalls.length,32)
  for(const v of editions){
    const rows=stalls.filter(r=>r.edition===label(v)&&r.costMs&&r.gapMs)
    eq(rows.map(r=>[r.costMs,r.gapMs]),[[24,18.1],[24,684.5],[80,358.9],[24,90.3]])
    eq(rows.flatMap(r=>r.targets.map(t=>[t.step,t.late])),[[7,0],[14,0],[15,0],[107,0],[110,3]])
  }
})

test('two hosted rounds retain the same short workload mix, including missing or offset attacks',()=>{
  for(const name of ['Hosted','Repeat']){
    const file='../docs/studio-2.20/'+name+'-2.19-vs-2.20.json'
    const raw=fs.readFileSync(path.join(__dirname,file),'utf8')
    const groups=StudioTimingCompare.parse(raw),rows=JSON.parse(raw)
    eq(rows.length,192)
    eq(StudioTimingCompare.startsCsv(groups).trimEnd().split(/\r?\n/).length,385)
    const [before,after]=editions.map(version=>rows.filter(r=>r.edition==='Studio '+version)
      .map(r=>[r.browser,r.platform,r.arch,r.workload,r.first,r.live?'live':'stage'].join('/')).sort())
    eq(before.length,96)
    eq(before,after)
    rows.forEach(pair)
  }
})

test('the earlier Intel comparison remains separate from the released binaries',()=>{
  const {desktop,browser}=study('intel-checkpoint')
  eq([desktop.length,browser.length],[6,4])
  for(const r of desktop.concat(browser)){
    eq(r.job,156410455313)
    for(const t of r.trials)pair(t)
    const minute=restarted(r,'dense')
    eq([minute.status,minute.attacks,minute.lateVoices,minute.restarts],['ok',160,0,0])
  }
  for(const row of desktop.filter(t=>t.version==='2.20.0')){
    eq(row.sha256,'75392633914cfbe42a0864e856bc376bf0c4d289356d688c313284feb6fe0212')
  }
})

test('Intel desktop and browser measurements link both disk images to the verified upgrade',()=>{
  const {desktop,browser}=study('intel-apps')
  const mac=Object.values(released().jobs).find(j=>j.runner==='macOS-X64')
  const [image]=Object.values(mac.upgrades)
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    eq(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const v=Number(order[i])
      eq([r.version,r.cpu,r.job],[editions[v]+'.0','x64',desktop[0].job])
      if(engine==='electron')eq(r.sha256,v?image.toSha256:image.fromSha256)
      eq(r.trials.length,engine==='electron'?12:2)
      eq(r.trials.filter(t=>t.live).length,engine==='electron'?10:2)
      for(const t of r.trials){
        eq([t.browser,t.arch],[engine,'x64'])
        pair(t)
      }
      restarted(r,'dense')
    }
  }
})

test('the synthetic roll separates single, paired and absent advance warnings on both hosts',()=>{
  const data=study('stalls')
  eq(data.job,study('intel-apps').desktop[0].job)
  for(const host of ['intel','windows'])for(const suffix of ['','_pair','_none']){
    const rows=data[host+suffix]
    eq(rows.map(r=>r.edition),suffix?editions:[...editions,'2.20','2.19'])
    for(const {format,errors,plan,injection,live,balanced,status} of rows){
      eq(format,'studio-live-stall/1')
      eq(errors,[])
      eq([plan.intelStep,plan.rollStep,plan.floors.length],[175,56,2])
      eq(plan.floors,data.intel[0].plan.floors)
      eq(plan.delayMs,suffix==='_none'?0:suffix?100:210)
      if(plan.delayMs)ok(injection.blockedMs>=plan.delayMs&&injection.wake.gapMs>=plan.delayMs)
      else eq([injection.wake,injection.blockedMs],[null,null])
      for(const [i,floor] of plan.floors.entries()){
        eq(injection.voices[i].voice,floor.voice)
        ok(injection.voices[i].elapsedMs>=floor.elapsedMs)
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
  else ok(d.decision==='absent'&&d.reason==='missing'&&[2,3].includes(d.winerror))
}

test('disposable reader controls retain failures, late clearance and all nine file/stage combinations',()=>{
  const {job,run,tests}=study('lock-controls')
  jobId(job);jobId(run)
  eq(tests.length,22)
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
  ok(swap.followup[0].samplesMs.at(-1)>=swap.releaseTargetMs)
  eq(swap.secondReaderCodes,Array(41).fill(32))
  eq(swap.refusal,'refused')
  ok(swap.originalIntact&&swap.workingProfilePreserved&&swap.retryAfterRefusal)
  match(swap.snapshotSha256,digest)
  eq(swap.snapshotSha256,swap.restoredSha256)
  const series=tests.filter(t=>t.fixture==='transition')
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

test('both package rounds upgrade from the same prior artifacts and restore every project snapshot',()=>{
  const {release,repeat}=study('installations')
  const previous=Object.assign({},...Object.values(require('./installations-2.19.json').release.jobs).map(r=>r.digests))
  notEqual(release.run,repeat.run)
  for(const round of [release,repeat]){
    jobId(round.run)
    const jobs=Object.values(round.jobs)
    eq(jobs.map(r=>r.runner).sort(),['Linux-X64','Windows-X64','Windows-X64','macOS-ARM64','macOS-X64'])
    eq(jobs.filter(j=>j.runner==='Windows-X64').map(j=>j.edition).sort(),['portable','setup'])
    const prior={}
    for(const r of jobs){
      eq(r.version,'2.20.0')
      ok(r.projectPreserved&&r.removed)
      eq(Object.keys(r.upgrades).length,r.runner==='Linux-X64'?2:1)
      for(const [file,u] of Object.entries(r.upgrades)){
        ok(file.includes('2.20.0'))
        eq(u.fromVersion,'2.19.0')
        match(u.fromSha256,digest)
        prior[file.replace('2.20.0','2.19.0')]=u.fromSha256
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

test('Setup log events reproduce refused access, release and 42 exit reads in both rounds',()=>{
  const saved=study('windows-probes'),installations=study('installations')
  eq(Object.keys(saved).sort(),['release','repeat'])
  for(const [name,{job,events}] of Object.entries(saved)){
    const receipt=installations[name].jobs[job]
    eq(receipt.edition,'setup')
    const [next]=Object.keys(receipt.upgrades),old=next.replace('2.20.0','2.19.0')
    const visit=(f,d)=>roles.map(role=>[f,role,d])
    const setup=events.filter(e=>e.phase!=='exit-read')
    eq(setup.map(e=>[e.package,e.fileRole,e.state]),[
      ...visit(next,'absent'),...visit(old,'absent'),[next,'executable','refused'],
      [next,'executable','available'],...visit(next,'ready'),...visit(old,'ready'),...visit(next,'ready')])
    ok(events.every(e=>Number.isFinite(Date.parse(e.at))))
    for(const {at,phase,package:file,state,...probe} of setup){
      if(state==='available'){
        eq(phase,'setup-recheck')
        eq(probe,receipt.busyDestination.recheck)
      }else{
        eq(phase,'setup-probe')
        eq(probe.decision,state)
        decision(probe)
        if(state==='refused')eq(probe,receipt.busyDestination.probe)
      }
    }
    const exits=receipt.exitReads
    eq(exits.map(r=>r.stage),['seed','reopen','open','restart','rollback','retry','retry-restart'])
    const expected=exits.flatMap(({stage,version,appClosedMs,driverDoneMs,observerDelayMs,files,lastAvailableMs})=>{
      eq(version,['seed','reopen','rollback'].includes(stage)?'2.19.0':'2.20.0')
      ok(observerDelayMs>=0&&driverDoneMs>=0&&appClosedMs<=driverDoneMs)
      eq(files.length,3)
      files.forEach((f,i)=>read(f,roles[i]))
      eq(lastAvailableMs,observerDelayMs+Math.max(...files.map(f=>f.samplesMs.at(-1))))
      return files.map(f=>({stage,version,appClosedMs,driverDoneMs,observerDelayMs,state:f.result,...f}))
    })
    eq(events.filter(e=>e.phase==='exit-read').map(({phase,at,...r})=>r),expected)
  }
})
