'use strict'
// Validate published observations, including offsets and interrupted attempts.
// A missing attack or slow clock belongs in the evidence, never in a skip list.
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
for(const module of ['project','benchmark','timing_compare','long_rehearsal'])require('./'+module)

const study=name=>require('./'+name+'-2.24.json')
const read=file=>readFileSync(join(__dirname,'..',file),'utf8').replaceAll('\r\n','\n')
const digest=/^[0-9a-f]{64}$/
const jobId=id=>ok(Number.isSafeInteger(id)&&id>0)
const editions=['2.23','2.24']
const builds=['2.23.0','2.24.0']
const hosts={'Ubuntu x64':'linux/x64','Windows x64':'win32/x64','Apple silicon':'darwin/arm64','Intel Mac':'darwin/x64'}
const rounds={Hosted:'balanced',Repeat:'live'}
const hosted=name=>read('docs/studio-2.24/'+name+'-2.23-vs-2.24.json')
const platform=r=>r.platform+'/'+r.arch
const workload=r=>[r.workload,r.live?'live':'stage',r.run,r.first]
const jobs=round=>Object.values(round.jobs)
const previous=()=>require('./installations-2.23.json').release

test('20 editors preserve Project MIDI, six sequences, loopback and every pair of stem renders',()=>{
  const names=['1.0.0-rc.1','1.0.0-rc.2',...Array.from({length:18},(_,i)=>'2.'+(i+7)+'.0')]
  const {releases}=study('continuity'),prior=require('./continuity-2.23.json').releases
  eq(Object.keys(releases),names)
  const current=releases[builds[1]].htmlSha256
  eq(current,'1352def649e180d57949fa90dc1ca09d4c3b957f16bcf56ff7996bacdc137067')
  const html=read('studio.html')
  if(html.includes('<title>Volca Revival Studio 2.24</title>')){
    eq(createHash('sha256').update(html).digest('hex'),current)
    eq(read('docs/index.html'),html)
  }
  const reference=prior[names[0]]
  for(const [i,name] of names.entries()){
    const r=releases[name]
    if(i<names.length-1)eq(r.htmlSha256,prior[name].htmlSha256)
    eq([r.priorProjects,r.attacks,r.loopback],[i,251,32])
    eq([r.stepTapAndBeatgrid,r.ccThinning,r.controller.dedicatedImport],[i>0,i>=2,i>=2])
    eq(r.projectMidiSha256,reference.projectMidiSha256)
    eq(r.sequenceSha256,reference.sequenceSha256)
    for(const kind of ['groups','parts']){
      const x=r[kind]
      match(x.pcmSha256,digest)
      for(const key of ['frames','count','audible','sequenceSha256','markers','timing'])eq(x[key],reference[kind][key])
      eq(Object.keys(x.versus),names.slice(0,i))
      for(const v of Object.values(x.versus)){
        eq(v.samples,x.frames*x.count*2)
        ok(Number.isInteger(v.different)&&v.different>=0&&v.different<=v.samples)
        eq(v.maxDelta,v.different?1:0)
      }
    }
  }
})

function pair(row){
  const [{pairs:[p],expected,other}]=StudioTimingCompare.review(row)
  for(const mode of ['balanced',other]){
    const r=row[mode],t=p[mode]
    eq(t.status,r.status)
    if(t.status==='unavailable'){ok(r.reason);continue}
    eq(t.trace,r.traceCheck)
    eq(r.markerTrace.length,expected)
    if(mode==='live')eq(r.leadMs+r.startup.targetMs,84)
    if(t.attribution!=='aligned')ok(t.events.every(e=>e.deviation===null))
    const opening=t.evidence.opening
    if(opening?.state==='consistent'){
      const o=opening
      eq(o.onsetFrame-o.firstFrame-o.wavSample,o.priorDriftFrames)
      eq(o.wavSample,Math.round(r.attackMs[0]*r.rate/1000))
      ok(o.equalDrift>0&&o.equalDrift<=expected)
      eq(o.count,expected)
    }
    eq(Object.hasOwn(r,'restartLog'),r.restarts>0)
    if(!r.restarts)continue
    const {events,endOffsetMs}=r.restartLog
    eq(events.length,r.restarts)
    ok(Number.isFinite(endOffsetMs)&&endOffsetMs>=0)
    const bar=[0,137.5,287.5,437.5,587.5,737.5,875,1000,1125,1250,1375,1500,1625,1750]
    let step=0
    for(const e of events){
      ok(Number.isInteger(e.step)&&e.step>step&&e.step<=r.steps)
      const i=e.step-1
      eq(e.originalMs,1875*Math.floor(i/14)+bar[i%14])
      ok(e.dueMs>=e.originalMs&&e.lateMs>=60&&e.lateMs<=r.worstMs)
      ok(Math.abs(e.shiftMs-e.lateMs-({live:12,balanced:35,stage:100})[mode])<.002)
      ok(Math.abs(e.queuedMs-e.dueMs-e.shiftMs)<.002)
      if(e.recover)ok(mode==='live'&&e.step-step>16&&e.shiftMs<=208)
      step=e.step
    }
  }
}

test('each hosted comparison keeps all archived pairs and matches the workload order per host',()=>{
  const ids=new Set()
  for(const name of Object.keys(rounds)){
    const raw=hosted(name),rows=JSON.parse(raw)
    const prior=require('../docs/studio-2.23/'+name+'-2.22-vs-2.23.json').filter(r=>r.edition==='Studio 2.23')
    const [old,next]=editions.map(v=>rows.filter(r=>r.edition==='Studio '+v))
    eq([rows.length,old.length,next.length],[2*prior.length,prior.length,prior.length])
    const csv=StudioTimingCompare.startsCsv(StudioTimingCompare.parse(raw))
    eq(csv.trimEnd().split(/\r?\n/).length,1+2*rows.length)
    const sequence=rows=>rows.map(r=>[r.browser,...workload(r)])
    for(const system of Object.values(hosts)){
      const byHost=rows=>rows.filter(r=>platform(r)===system)
      eq(byHost(old),byHost(prior))
      const current=byHost(next)
      eq(sequence(current),sequence(byHost(prior)))
      const [job]=current.map(r=>r.job)
      jobId(job)
      ok(current.every(r=>r.job===job)&&!ids.has(job))
      ids.add(job)
    }
    rows.forEach(pair)
  }
})

function capture(row,current=true){
  const L=StudioLongRehearsal
  eq(Boolean(row.report),!row.partial)
  const r=row.partial?L.reviewPartial(row.partial):L.review(row.report)
  eq(r.cycles,8)
  eq(Object.hasOwn(r,'before20'),current)
  eq(Object.hasOwn(r,'after20'),r.clocks.length>=5)
  if(row.partial)ok(!('attacks' in r)&&!('restartLog' in r))
  else{
    eq([r.steps,r.probes,r.voices,r.clocks.length],[448,160,r.workload==='reference'?160:5504,8])
    for(const key of ['playbackMs','audioClockMs'])
      ok(Math.abs(r.clocks.reduce((sum,c)=>sum+c[key],0)-r[key])<.02)
    eq(Object.hasOwn(r,'restartLog'),r.restarts>0)
    eq(L.csv(r).split(/\r?\n/).filter(line=>line.startsWith('"restart",')).length,r.restarts)
  }
  const w=L.clockWindows(r)
  for(const [i,window] of [w.first,...w.middle,w.last].entries()){
    const [a,b]=r.clocks.slice(2*i,2*i+2)
    if(!b){eq(window,null);continue}
    const elapsed=a.playbackMs+b.playbackMs,progress=a.audioClockMs+b.audioClockMs
    eq([window.playbackMs,window.audioClockMs,window.speed],[elapsed,progress,elapsed?100*progress/elapsed:null])
  }
  return r
}

test('18 rehearsals retain separate local, browser, desktop and reference clock evidence',()=>{
  const rows=study('rehearsals')
  eq(rows.length,18)
  const local=rows.filter(r=>r.job===null)
  const identity=row=>{const r=capture(row);return [row.host,r.mode,r.workload]}
  eq(local.map(identity).sort(),['balanced','live'].map(mode=>['Local Windows x64',mode,'dense']))
  const live=local.find(row=>(row.report??row.partial).mode==='live')
  eq(require('../docs/studio-2.24/Rehearsal-2.24.json'),live.report??live.partial)
  for(const [name,mode] of Object.entries(rounds)){
    const trials=JSON.parse(hosted(name)).filter(r=>r.edition==='Studio 2.24')
    for(const [host,system] of Object.entries(hosts)){
      const {job}=trials.find(r=>platform(r)===system)
      const expected=[[host,mode,'dense']]
      if(system.startsWith('darwin/'))expected.push([host+' Electron',mode,'dense'],[host+' probes only',mode,'reference'])
      eq(rows.filter(r=>r.job===job).map(identity).sort(),expected.sort())
    }
  }
})

test('the Intel comparison alternates the two verified disk images and matching browser versions',()=>{
  const {desktop,browser}=study('intel-apps')
  const {job}=desktop[0]
  jobId(job)
  const images=[previous(),study('installations').repeat].map((round,i)=>
    jobs(round).find(r=>r.runner==='macOS-X64').digests['Volca-Revival-Studio-'+builds[i]+'-macos-x64.dmg'])
  const block=(work,mode,n=2)=>Array.from({length:n},(_,i)=>[work,mode,i+1,i%2?mode:'balanced'])
  const desktopRuns=[...block('reference','live',4),...block('dense','live'),
    ...block('dense','stage'),...block('sustained','live',4)]
  for(const [engine,rows,order] of [['electron',desktop,'011001'],['chromium',browser,'1001']]){
    eq(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      const edition=Number(order[i])
      eq([r.version,r.cpu,r.job],[builds[edition],'x64',job])
      if(engine==='electron')eq(r.sha256,images[edition])
      eq(r.trials.map(workload),engine==='electron'?desktopRuns:block('sustained','live'))
      for(const t of r.trials){
        eq([t.browser,platform(t)],[engine,'darwin/x64'])
        pair(t)
      }
      const report=capture(r,!!edition)
      eq([report.mode,report.workload],['live','dense'])
    }
  }
})

test('each released package upgrades and restores the 2.23 snapshot, with five additional candidate checks',()=>{
  const {release,repeat}=study('installations')
  const old=jobs(previous()),ids=new Set()
  const key=r=>[r.runner,r.edition].join('/')
  eq([release.run,repeat.run],[50803045320,50803039137])
  eq(release.unassigned,undefined)
  eq(repeat.unassigned,{runner:'macOS-ARM64',job:156924479027,
    image:'Volca-Revival-Studio-2.24.0-macos-arm64.dmg',
    sha256:'787f4088cc20ab4758f5832f2a930e432db4c3fd2fdd63da08aa05ab518750dc'})
  for(const round of [release,repeat]){
    jobId(round.run)
    const expected=round===release?old:old.filter(j=>j.runner!=='macOS-ARM64')
    eq(jobs(round).map(key).sort(),expected.map(key).sort())
    for(const [id,r] of Object.entries(round.jobs)){
      jobId(Number(id))
      ok(!ids.has(id))
      ids.add(id)
      eq([r.format,r.version,r.commit],['studio-install/1',builds[1],'1a509be870387a498df696bf9df1ea7bd09ca92c'])
      ok(r.projectPreserved&&r.removed)
      const prior=old.find(j=>key(j)===key(r))
      const names=Object.keys(prior.digests).map(f=>f.replace(builds[0],builds[1])).sort()
      for(const files of [r.digests,r.launches,r.upgrades])eq(Object.keys(files).sort(),names)
      for(const file of names){
        const from=file.replace(builds[1],builds[0]),u=r.upgrades[file],launch=r.launches[file]
        match(r.digests[file],digest)
        eq([u.fromVersion,u.fromSha256,u.toSha256],[builds[0],prior.digests[from],r.digests[file]])
        eq([launch.platform,launch.arch],[prior.launches[from].platform,prior.launches[from].arch])
        ok(launch.interruptionVerified&&launch.webMidi)
        eq(u.interruptedAt,'after-first-close')
        eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
        eq(u.samples,3)
        for(const field of ['project','draft','checkpoint','snapshotSha256'])match(u[field],digest)
        eq(u.restoredSha256,u.snapshotSha256)
        ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed)
      }
      if(r.edition==='setup'){
        const b=r.busyDestination
        eq([b.exitCode,b.probe.decision,b.probe.reason,b.projectReopened],[7,'refused','sharing',true])
        eq(b.before,b.after)
        eq(b.before.profileSha256,Object.values(r.upgrades)[0].snapshotSha256)
      }
    }
  }
})

test('the Apple silicon timeout stays visible alongside three fresh launches of that exact image',()=>{
  const rows=study('arm-recheck')
  const {release,repeat}=study('installations')
  const {image,sha256:hash}=repeat.unassigned
  const published=jobs(release).find(j=>j.runner==='macOS-ARM64').digests[image]
  eq(published,'034e802e0729c4e8aa19bcdba45839fc03a9b85ff769e27a2d7668de874b1ad3')
  notEqual(hash,published)
  match(hash,digest)
  const baseline=JSON.parse(hosted('Hosted')).filter(r=>r.edition==='Studio 2.24'&&r.browser==='electron'&&platform(r)==='darwin/arm64')
  eq(baseline.length,9)
  ok(baseline.some(t=>t.workload==='sustained'&&t.run===1&&t.balanced.status==='unavailable'&&t.balanced.reason.includes('timed out')))
  eq(rows.map(r=>r.launch),[1,2,3])
  const [job]=rows.map(r=>r.job)
  jobId(job)
  notEqual(job,baseline[0].job)
  for(const r of rows){
    eq([r.job,r.sha256],[job,hash])
    eq(r.trials.map(workload),baseline.map(workload))
    for(const t of r.trials){
      eq([platform(t),t.browser],['darwin/arm64','electron'])
      pair(t)
    }
    eq(capture(r).mode,'balanced')
  }
})
