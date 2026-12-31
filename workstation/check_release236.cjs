'use strict'
// Check the archived observations without running the instrument or opening a port.
// A late or uncertain observation stays in the totals and is never silently dropped.
const assert=require('node:assert/strict')
const main=require('./timing-2.36.json')
const mac=require('./paired-2.36.json')
const local=require('./local-2.36.json')
const clock=require('./clock-2.36.json')
const windows=require('./windows-2.36.json')
const installs=require('./installations-2.36.json')
const sum=(rows,k)=>rows.reduce((n,r)=>n+r[k],0)
const keys=['attacks','referenceAttacks','lateVoices','restarts']
function result(rows){
  return keys.map(k=>sum(rows,k))
}
function values(rows,k){
  const a=rows.map(r=>r[k]).sort((a,b)=>a-b)
  assert.ok(a.length&&a.every(Number.isFinite),k)
  return a
}
const round=x=>+x.toFixed(3)
function percentiles(rows,k){
  const v=values(rows,k)
  return [round((v[(v.length-1)>>1]+v[v.length>>1])/2),v[Math.ceil(.95*v.length)-1]]
}
assert.match(main.commit,/^[0-9a-f]{40}$/)
for(const d of [local,mac,windows,clock,installs.release])assert.equal(d.commit,main.commit)
assert.equal(main.run,installs.release.run)
assert.equal(mac.testedRevision,main.commit)
assert.equal(mac.packageRun,main.run)
for(const set of [main,main.otherHosts,main.secondBuild]){
  assert.equal(set.commit,main.commit)
  assert.equal(set.jobs.length,4)
  const trials=set.jobs.flatMap(j=>j.trials),mm=set.minutes.map(m=>m.report)
  assert.deepEqual([trials.length,mm.length,sum(trials,'referenceAttacks'),sum(mm,'referenceAttacks')],[192,8,1600,1280])
  for(const job of set.jobs){
    const minutes=set.minutes.filter(t=>t.job===job.job)
    assert.ok(minutes.every(t=>t.host===job.host))
    console.log(set.run,job.host,result(job.trials),result(minutes.map(t=>t.report)))
  }
}
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)
function checkMinute(r){
  StudioLongRehearsal.parse(JSON.stringify(r))
  assert.equal(r.referenceAttacks,160)
  assert.equal(r.steps,448)
  assert.equal(r.restarts,r.restartLog?.events.length??0)
  assert.ok(r.audioClockMs>0&&r.playbackMs>0)
}
for(const set of [main,main.otherHosts,main.secondBuild])for(const m of set.minutes)checkMinute(m.report)
// The Intel Live interruption happened before the scene-specific protection.
// Replay the last two margins on the same 75 ms guarded window. This uses the
// archived guard state, not a claim to simulate the operating system pause.
const intel=main.jobs.find(j=>j.host==='Intel Mac').trials.find(t=>t.restarts)
assert.deepEqual([intel.mode,intel.runtime,intel.workload,intel.run],['live','electron','sustained',4])
const {events:[event],wakes:[trace]}=intel.restartLog
assert.deepEqual(trace.map(w=>w.marginMs),[105.105,99.3,76.08,-69.044])
assert.ok(trace.every(w=>w.nextStep===3&&w.windowMs===75&&w.depth===0))
assert.deepEqual([event.step,event.gapMs,event.lateMs,event.shiftMs,event.recover],[3,147,69.044,81.044,false])
const timing=new StudioTiming()
timing.select('live')
timing.steps=timing.sinceRestart=2
timing.firstDue=0
timing.guard=1
const song=StudioBenchmark.denseFixture(true)
const step=Score.timeline(song).steps[2]
const due=event.dueMs/1000,now=due-trace.at(-1).marginMs/1000
assert.equal(timing.horizon,.075)
assert.equal(timing.canRead(due,due-trace.at(-2).marginMs/1000,song,step,null,false,false,true),false)
assert.equal(timing.canRead(due,now,song,step,null,false,false,true),true)
timing.wakeGapMs=event.gapMs
assert.ok(timing.observeStep(due,now))
assert.equal(round(timing.restartAt(due,now)*1000),event.queuedMs)
assert.deepEqual(timing.restartLog().events,[event])
assert.equal(intel.maxResidualMs,81.315)

// Real-time device support is independent of rendering the exported WAV.
const web=main.web
assert.deepEqual([web.linux.length,web.win32.length],[1,6])
for(const r of [...web.linux,...web.win32]){
  for(const s of [r.live,r.balanced]){
    if(r.platform==='linux'||r.browser==='webkit'){
      assert.equal(s.status,'unavailable')
      assert.ok(s.reason)
    }else{
      assert.equal(s.status,'ok')
      assert.deepEqual(result([s]),[6,6,0,0])
    }
  }
}

// A separate host missed all nine backing deadlines at step 47. The longest
// callback on that host occurred later, so keep these observations separate.
const independent=main.otherHosts.jobs.find(j=>j.host==='Intel Mac').trials
const trial47=independent.find(t=>t.runtime==='electron'&&t.mode==='live'&&t.workload==='sustained'&&t.run===2)
assert.deepEqual([trial47.attacks,trial47.referenceAttacks,trial47.lateVoices,trial47.restarts],[20,20,9,0])
assert.deepEqual([trial47.maxGapMs,trial47.longestWake.nextStep],[421.7,55])
const [late47]=trial47.lateHistory
assert.deepEqual([late47.step,late47.voices,late47.minimumMs],[47,9,-39.01])
const w47=late47.wakes
assert.deepEqual(w47.map(x=>x.marginMs),[393.461,364.437,352.827,114.822])
assert.equal(w47.at(-1).gapMs,236.6)
assert.equal(round(w47.at(-1).marginMs-late47.minimumMs),153.832)
const grid=Score.timeline(song,1,song.chain.length)
const target=grid.steps[46]
assert.equal(target.position,4)
const count=song.mix.reduce((total,_,i)=>{
  const n=Score.timeAt(song,i,target.position)
  return total+(n===null?0:Score.playEvents(song,target.scene,i,n,n+1).length)
},0)
assert.equal(count,9)
const delayed=new StudioTiming()
delayed.select('live')
delayed.steps=delayed.sinceRestart=46
// Reproduce the observed 208 ms window. The log does not identify which
// combination of the 208 ms guards supplied it on the original runner.
delayed.dense=1
const due47=grid.secondsAt(46*24)
for(const w of w47){
  assert.equal(delayed.horizon*1000,w.windowMs)
  delayed.wakeGapMs=w.gapMs
  delayed.futureSteps=Array(w.depth).fill(due47-.001)
  assert.equal(delayed.canRead(due47,due47-w.marginMs/1000,song,target,null,false,false,true),
    w.marginMs<w.windowMs)
}

assert.equal(Object.keys(main.assets).length,8)
assert.equal(main.site.offlineEntries,209)
assert.equal(Object.keys(main.site.archives).length,4)
for(const [name,files] of Object.entries(main.site.archives)){
  assert.ok(Object.hasOwn(main.assets,name))
  assert.equal(files['studio.html'],main.site.pages['studio.html'])
  if(name.endsWith('-portable.zip')){
    assert.deepEqual(Object.values(main.site.offlineLinks),['calibration.md','studio.html'])
    assert.equal(files['monotribe.html'],'988fa8989bb2306ae5ee50f76697c8fefb2cca802613fc4a432ffff4ac32ae50')
  }else assert.deepEqual(files,main.site.pages)
}
assert.deepEqual(main.site.pages,{
  'studio.html':'b3d40f44af7bff846a5c13807a2ee7a4fe657e52148c3cf939ead4f2236e73ac',
  'monotribe.html':'1f8480a8ba156b7ce392df286a8ae3e0262dbe420fe7deecaff0ea035a4ceaa3'
})
const ids=new Set(main.otherHosts.jobs.map(j=>j.job))
for(const [alias,original] of Object.entries(main.otherHosts.reusedJobs)){
  assert.ok(ids.has(original)&&!ids.has(alias))
}
assert.ok(main.otherHosts.runnerAttempts.every(r=>r.conclusion==='cancelled'&&r.steps===0&&!ids.has(r.job)))

// A second Live run missed the callback before a different dense step.
// This time the callback was already late but below the restart threshold.
for(const [group,short] of [[main,[1600,1600,0,1]],[main.otherHosts,[1600,1600,9,0]],
  [main.secondBuild,[1600,1600,16,0]]]){
  assert.deepEqual(result(group.jobs.flatMap(j=>j.trials)),short)
  assert.deepEqual(result(group.minutes.map(m=>m.report)),[1280,1280,0,0])
}
const retryIntel=main.secondBuild.jobs.find(j=>j.host==='Intel Mac').trials
const trial53=retryIntel.find(t=>t.runtime==='electron'&&t.workload==='sustained'&&t.run===3&&t.mode==='live')
const [late53]=trial53.lateHistory
assert.deepEqual([late53.step,late53.voices,late53.minimumMs],[53,10,-72.916])
assert.deepEqual(late53.wakes.map(w=>w.marginMs),[310.213,298.603,269.578,-55.501])
assert.equal(late53.wakes.at(-1).gapMs,518.6)
assert.equal(round(late53.wakes.at(-2).marginMs-late53.wakes.at(-1).marginMs),325.079)
const wake53=new StudioTiming()
wake53.select('live')
wake53.steps=wake53.sinceRestart=52
assert.equal(wake53.observeStep(0,.055501),false)
assert.equal(wake53.late,1)
assert.equal(wake53.restarts,0)
const stage=retryIntel.find(t=>t.runtime==='chromium'&&t.workload==='dense'&&t.run===1&&t.mode==='stage')
assert.deepEqual([stage.leadMs,stage.lateHistory[0].step,stage.lateVoices,stage.minMarginMs],[100,1,6,-10.295])
assert.deepEqual([stage.startup.waitMs,stage.maxResidualMs,stage.actionToAudioMs],[916.5,12.812,1065.724])
assert.equal(round(stage.leadMs-stage.minMarginMs),110.295)

const sessions=Object.values(mac.jobs),all=sessions.flat()
const starts=rows=>rows.filter(r=>r.format==='studio-play-start/6')
const trials=all.filter(r=>r.format==='studio-mac-236/1')
assert.deepEqual(sessions.map(s=>starts(s).length).sort((a,b)=>a-b),[0,64,64])
assert.deepEqual([trials.length,all.length,local.entries.length],[32,160,40])
assert.equal(local.platform,'win32')
const {trials:plan}=require('../desktop/order236.cjs')
for(const t of [...trials,...local.entries.filter(r=>r.report)]){
  checkMinute(t.report)
  const p=t.polls
  assert.equal(p.first.length,4)
  assert.equal(p.last.length,4)
  assert.ok(p.count>=p.flat&&p.count>=p.late&&p.loss.difference<=0&&p.gain.difference>=0)
  assert.ok(p.first[0].ms===0&&p.last.at(-1).ms>0&&p.last.at(-1).audioMs>0)
  assert.ok(p.scenes>=p.deep)
  assert.ok(p.early.length===3&&p.early.every(n=>Number.isInteger(n)&&n>=0))
  if(t.version==='2.35')assert.deepEqual(p.early,[0,0,0])
  const {costs}=p
  assert.ok(costs.count>0&&costs.totalMs>=0)
  for(const row of [costs.slowest,costs.mostAudio,...Object.values(costs.targets).flat(),...costs.late]){
    assert.ok(row.step>0&&row.voice>0&&row.wallMs>=0&&Number.isFinite(row.audioMs))
    assert.ok(row.wallMs<=costs.slowest.wallMs&&row.audioMs<=costs.mostAudio.audioMs)
  }
  if(t.workload==='dense')for(const step of [4,228,322])
    assert.ok(costs.targets[step].length&&costs.targets[step].every(r=>r.step===step))
}
const versions=['2.35','2.36']
const skipped=[]
function checkStarts(rows,engine){
  const active=starts(rows).filter(r=>r.engine===engine)
  assert.equal(active.length,32)
  for(let pass=0;pass<16;pass++){
    const a=active.filter(r=>r.pass===pass)
    assert.deepEqual(a.map(x=>x.ordinal),[0,1])
    assert.deepEqual(a.map(x=>x.version).sort(),versions)
    if(pass%2)assert.notEqual(a[0].version,active.find(x=>x.pass===pass-1).version)
    for(const r of a){
      assert.deepEqual({warm:r.warm,dense:r.dense,control:r.control},plan[pass])
      assert.equal(r.leadMs,r.quickChord?36:r.dense?44:24)
      if(r.quickChord)assert.ok(r.warm&&r.dense)
      assert.equal(r.firstVoices,r.dense?12:1)
      assert.equal(r.marginsMs.length,r.firstVoices)
      assert.equal(Math.min(...r.marginsMs),r.firstMarginMs)
      assert.ok(['ok','uncertain'].includes(r.status))
      const {deltas,paths,setup}=r
      assert.equal(setup.firstBlockFrame,r.origin)
      assert.equal(setup.firstBlockAudioMs,round(r.origin*1000/r.rate))
      assert.ok(setup.firstBlockReceivedMs>=setup.tapAtMs)
      assert.equal(setup.voices.length,r.firstVoices)
      assert.ok(setup.voices.every(x=>x.wallMs>=0&&Number.isFinite(x.audioMs)))
      assert.equal(Object.keys(paths).length,r.control?2:4)
      assert.equal(deltas.first.length,Math.min(deltas.count,8))
      assert.ok(deltas.count>=deltas.afterDry&&deltas.blocks>0)
      for(const item of deltas.first)assert.ok(Math.abs(item.frames)<=deltas.max&&item.frames!==0)
      if(deltas.count)skipped.push([engine,r.version,deltas.count,deltas.max])
      if(r.clock.policy==='prepared')assert.ok(r.clock.clockAgeMs>=24&&r.clock.clockAgeMs<40&&r.clock.steady>=2)
      if(r.status!=='ok')continue
      assert.equal(paths.master.frame,r.dryFrame)
      assert.equal(paths.output.frame,r.frame)
      for(const path of Object.values(paths)){
        for(const key of ['quiet','missing','afterDryMissing','afterDryQuiet'])
          assert.ok(Number.isInteger(path[key])&&path[key]>=0)
        assert.ok(path.quiet>=path.afterDryQuiet&&path.missing>=path.afterDryMissing)
      }
      assert.ok(r.armFrame<=r.dryFrame&&r.dryFrame<=r.frame&&r.silent>=128)
      assert.ok(Math.abs(r.actionToAudioMs-r.armMs-1000*(r.frame-r.armFrame)/r.rate)<.002)
      assert.ok(Math.abs(r.deliveryMs-r.receiptMinusEstimateMs-r.actionToAudioMs)<.002)
      assert.ok(Math.abs(r.limiterMs-1000*(r.frame-r.dryFrame)/r.rate)<.001)
      assert.ok(Math.abs(r.dryLeadResidualMs-r.scheduleSlipMs-r.dryMinusDueMs)<.002)
      if(r.postArmAdvanceMs!==null)assert.ok(r.postArmFrame>r.armFrame)
    }
  }
}
checkStarts(local.entries,'chromium')
for(const s of sessions.filter(x=>starts(x).length))
  for(const e of ['desktop','chromium'])checkStarts(s,e)
// Count every voice even when an observer missed the silent baseline.
for(const v of versions){
  const runs=starts(all).filter(r=>r.version===v)
  assert.deepEqual([runs.filter(r=>r.status==='ok').length,sum(runs,'firstVoices'),sum(runs,'firstLate')],
    v==='2.36'?[64,680,4]:[63,680,8])
  assert.deepEqual(result(trials.filter(r=>r.version===v).map(r=>r.report)),[2560,2560,0,0])
}
const failed=starts(all).filter(r=>r.version==='2.36'&&r.firstLate)
assert.equal(failed.length,2)
const cold=failed.find(r=>!r.warm),prepared=failed.find(r=>r.warm)
assert.deepEqual([cold.engine,cold.leadMs,cold.firstLate,cold.deltas.afterDry],['desktop',44,2,4])
assert.deepEqual(cold.marginsMs.slice(-3),[26.585,-77.905,-83.71])
assert.deepEqual(cold.setup.voices[10],{part:17,wallMs:164.9,audioMs:104.49})
assert.deepEqual([prepared.engine,prepared.leadMs,prepared.firstLate,prepared.firstMarginMs],
  ['chromium',44,2,-8.245])
assert.equal(StudioBenchmark.denseFixture().mix[17].voice,'drum')
for(const e of ['desktop','chromium']){
  const cold=starts(all).filter(r=>r.engine===e&&!r.warm)
  for(const version of versions){
    const a=cold.filter(r=>r.version===version)
    const v=a.map(r=>({wait:r.clock.waitMs,graph:r.graphMs,receipt:r.setup.firstBlockReceivedMs,
      call11:r.setup.voices[10].wallMs,call12:r.setup.voices[11].wallMs}))
    console.log(e,version,'all cold attempts',a.length,'medians',
      ...Object.keys(v[0]).map(k=>[k,percentiles(v,k)[0]]))
  }
}

// Preserve uncertain starts in the denominator. Pair only adjacent usable observations.
for(const version of versions){
  const rr=starts(all).filter(r=>r.version===version)
  const jumps=rr.map(r=>r.deltas)
  assert.equal(rr.length,64)
  console.log(version,'usable, attempts, late voices',rr.filter(r=>r.status==='ok').length,rr.length,sum(rr,'firstLate'),
    'jumps, affected starts, after dry, largest',sum(jumps,'count'),jumps.filter(x=>x.count).length,
    sum(jumps,'afterDry'),Math.max(...jumps.map(x=>x.max)))
  console.log(version,'minutes',result(trials.filter(r=>r.version===version).map(r=>r.report)))
}
for(const engine of ['chromium','desktop']){
  const pairs=[]
  for(const session of sessions){
    for(const [pass,settings] of plan.entries()){
      if(settings.warm)continue
      const pair=starts(session).filter(r=>r.engine===engine&&r.pass===pass&&r.status==='ok')
        .sort((a,b)=>a.version.localeCompare(b.version))
      if(pair.length===2)pairs.push({diff:pair[1].actionToAudioMs-pair[0].actionToAudioMs})
    }
  }
  assert.deepEqual([pairs.length,pairs.filter(x=>x.diff<0).length,percentiles(pairs,'diff')[0]],
    engine==='chromium'?[11,5,19.7]:[12,9,-24.1])
  console.log(engine,'cold pairs, faster, median and p95 difference',pairs.length,
    pairs.filter(x=>x.diff<0).length,pairs.length?percentiles(pairs,'diff'):null)
}
for(const [name,rows] of [['Intel desktop',starts(all).filter(r=>r.engine==='desktop')],
  ['Intel browser',starts(all).filter(r=>r.engine==='chromium')],['Windows browser',starts(local.entries)]]){
  for(const v of versions){
    const groups=Map.groupBy(rows.filter(r=>r.version===v),r=>[r.warm?'warm':'cold',r.dense?'dense':'sparse',r.control?2:4,r.leadMs].join('/'))
    for(const [group,rr] of groups){
      const ok=rr.filter(r=>r.status==='ok')
      console.log(name,v,group,'usable',ok.length,'of',rr.length,'late',sum(rr,'firstLate'),
        'median and p95',ok.length?percentiles(ok,'actionToAudioMs'):null,
        'minimum margin',Math.min(...rr.flatMap(r=>r.marginsMs)))
    }
  }
}
for(const arch of ['x64','arm64'])for(const engine of ['desktop','chromium']){
  const mm=trials.filter(x=>x.arch===arch&&x.engine===engine)
  for(const kind of ['reference','dense']){
    const order=mm.filter(x=>x.workload===kind).map(x=>x.version)
    assert.deepEqual(order,kind==='dense'?['2.36','2.35','2.35','2.36']:['2.35','2.36','2.36','2.35'])
  }
  for(const v of versions){
    const items=mm.filter(r=>r.version===v).map(r=>r.report)
    items.forEach(checkMinute)
    console.log(arch,engine,v,result(items),'wall minus audio',items.map(x=>round(x.playbackMs-x.audioClockMs)))
  }
}
for(const v of versions){
  const mm=local.entries.filter(r=>r.report&&r.version===v)
  assert.equal(mm.length,4)
  for(const r of mm)checkMinute(r.report)
}
// Two different delays on the same Mac. A long callback interval with no
// observed audio progress does not imply a voice missed its deadline.
const arm=trials.find(t=>t.arch==='arm64'&&t.engine==='chromium'&&
  t.workload==='dense'&&t.version==='2.36'&&t.pass===0)
const poll=arm.polls.slowest,hit=arm.polls.costs.slowest
assert.deepEqual([poll.step,poll.gap,poll.advance,poll.depth],[222,150.7,0,4])
assert.deepEqual([hit.step,hit.wallMs,hit.audioMs,hit.marginMs],[433,94.9,96,237.667])
assert.deepEqual(result([arm.report]),[160,160,0,0])
for(const [arch,engine] of [['x64','desktop'],['x64','chromium'],['arm64','desktop'],['arm64','chromium']]){
  for(const version of versions){
    const rows=trials.filter(t=>t.arch===arch&&t.engine===engine&&t.version===version)
    const delays=rows.map(({report:r})=>({ms:r.playbackMs-r.audioClockMs}))
    const reads=[0,1,2].map(i=>rows.reduce((n,r)=>n+r.polls.early[i],0))
    console.log(arch,engine,version,'wall minus audio median and max',percentiles(delays,'ms').map(round),
      'flat intervals',sum(rows.map(t=>t.polls),'flat'),'early reads',reads)
  }
}

for(const s of [clock.local,clock.pages]){
  assert.ok(s.syntheticMidi)
  assert.deepEqual(['turns','wrongTurns','missedSamples','clockEchoes'].map(k=>sum(s.results,k)),[160,0,0,0])
  assert.match(s.clockHistory,/50 ms queue target .* [0-9]+ resynchronizations/)
  assert.equal(s.results[0].transport[0],250)
  assert.equal(s.results[0].transport.at(-1),252)
}
assert.equal(clock.hostedReceiver.commit,main.commit)
assert.deepEqual([clock.hostedReceiver.rows.length,clock.hostedPages.length],[19,15])
for(const set of [clock.hostedReceiver.rows,clock.hostedPages])for(const r of set){
  assert.deepEqual([r.pending,r.wrongPitch,r.missedFrames],[0,0,0])
  assert.deepEqual(r.attacks,r.releases)
  if(['replay','drain'].includes(r.action))
    assert.deepEqual([r.attacks.length,r.start,r.stop,r.clock],[8,1,1,366])
  if(r.action==='local')assert.deepEqual([r.attacks,r.releases,r.clock],[[],[],0])
}
for(const set of [clock.reconnect,clock.hostedReceiver.reconnect]){
  assert.equal(set.length,4)
  assert.equal(new Set(set.map(r=>r.follower+'-'+r.cancellable)).size,4)
  for(const r of set){
    assert.ok(r.before&&r.after)
    if(r.follower)assert.deepEqual([r.clocks,r.transport],[0,[]])
    else assert.ok(r.clocks>0&&r.transport.at(-1)===252)
  }
}
assert.equal(clock.transitions.length,10)
for(const version of versions){
  const scenarios=clock.transitions.filter(r=>r.edition.endsWith(version))
  assert.deepEqual(scenarios.map(r=>r.scenario),['continuous','once','twice','short','between paints'])
  for(const r of scenarios){
    assert.equal(r.notes.length,4)
    assert.equal(r.attacks.length,4)
    assert.equal(new Set(r.notes.map(e=>e[1])).size,4)
    const delay=r.attacks.map((t,i)=>t-r.notes[i][1])
    assert.ok(delay.every(n=>Math.abs(n-delay[0])<1))
    assert.ok(r.ticks.every((n,i,a)=>!i||n>a[i-1]))
  }
}
for(const pause of [55,65,75,85])for(const lead of [25,50]){
  const rows=clock.gaps.filter(r=>r.lead===lead&&r.pause===pause)
  assert.equal(rows.length,2)
  for(const r of rows){
    assert.ok(r.nextClockMs>=r.pause&&r.intervalMs>0&&Number.isFinite(r.queuedMs))
    assert.equal(r.missedSamples,0)
    assert.ok(r.edits&&r.editTicks.length===2&&r.editTicks[0]>0&&r.editTicks[0]<160&&r.editTicks[1]===180)
    assert.equal(r.transport[0],250)
    assert.equal(r.transport.at(-1),252)
    assert.equal(r.transport.includes(242),r.history.includes('#1'))
    assert.ok(r.elapsedMs>=pause&&r.history.startsWith(lead+' ms queue target'))
    const restarts=Number(r.history.match(/(\d+) resynchronizations/)[1])
    assert.deepEqual(r.transport,[250,252,...Array(restarts).fill([242,251,252]).flat()])
  }
}
assert.equal(clock.gaps.length,16)
assert.deepEqual([25,50].map(lead=>clock.gaps.filter(r=>r.lead===lead&&r.transport.includes(242)).length),[8,5])
assert.deepEqual([clock.hostedReceiver.rows,clock.hostedPages].map(set=>set.reduce((n,r)=>n+r.attacks.length,0)),[108,85])
for(const lead of [25,50]){
  const rr=clock.gaps.filter(r=>r.lead===lead)
  console.log('queue target',lead,'ms, resynced trials',rr.filter(r=>r.transport.includes(242)).length,'of',rr.length)
}
const {exits,recovery}=windows
assert.equal(exits.version,'2.35.0')
assert.deepEqual(exits.visits.map(x=>x.stage),['launch-only','reopen-only'])
for(const {refused} of exits.visits){
  assert.equal(refused.fileRole,'executable')
  assert.equal(refused.result,'still-busy')
  assert.ok(refused.codes.length===21&&refused.codes.every(c=>c===32))
}
assert.equal(exits.later.stage,'reader-closed')
assert.ok(exits.later.files.length&&exits.later.files.every(f=>f.result==='available'))
assert.deepEqual(recovery.map(r=>r.edition),['portable','setup'])
for(const r of recovery){
  assert.ok(r.drives.distinctVolumes)
  assert.equal(r.snapshot.sha256,r.restoredSha256)
  for(const k of ['project','draft','checkpoint','sampleDigest']){
    assert.equal(r.seed[k],r.reopened[k])
    assert.equal(r.seed[k],exits.preserved[k])
  }
  assert.ok(r.projectValidated&&r.partialPreserved&&r.reuseRefused&&r.workingPreserved&&r.snapshotPreserved)
  assert.ok(r.profileInterruption.verificationRefused&&r.profileInterruption.reuseRefused)
}
const c=windows.reader
assert.equal(c.gate[0].result,'still-busy')
assert.equal(c.gate[0].codes.length,21)
assert.ok(c.gate[0].codes.every(code=>code===32))
assert.equal(c.after[0].controlComparison,'returned to idle counts')
assert.ok(c.samples.some(r=>r.bracketed&&r.matches.test===1))
assert.ok(c.after[0].firstFreeMs>2000)
assert.deepEqual(c.after[0].recheck.codes,[0,0,0])
assert.equal(c.after[0].recheck.result,'three clear reads')
assert.deepEqual(c.reacquired.codes,[32])
assert.equal(c.reacquired.result,'busy again')
const hashes={}
assert.equal(Object.keys(installs.release.jobs).length,5)
for(const r of Object.values(installs.release.jobs))Object.assign(hashes,r.digests)
assert.equal(Object.keys(hashes).length,6)
for(const [key,round] of Object.entries(installs)){
  if(key==='interruptedAttempts')continue
  assert.equal(round.testedRevision,main.commit)
  for(const r of Object.values(round.jobs)){
    assert.ok(r.projectPreserved&&r.removed)
    assert.equal(r.version,'2.36.0')
    assert.equal(r.commit,main.commit)
    for(const [name,step] of Object.entries(r.upgrades)){
      assert.equal(step.fromVersion,'2.35.0')
      assert.equal(step.toSha256,r.digests[name])
      assert.equal(step.snapshotSha256,step.restoredSha256)
      for(const k of ['project','sampleDigest','checkpoint','draft']){
        assert.match(step[k],/^[0-9a-f]{64}$/)
        assert.equal(step[k],exits.preserved[k])
      }
      assert.deepEqual(step.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
      assert.ok(step.rolledBack&&step.retried&&step.restarted&&step.reopened)
    }
    for(const [name,digest] of Object.entries(r.digests)){
      if(key==='independentBuild'||key==='secondBuild')continue
      assert.equal(digest,hashes[name])
      assert.equal(digest,main.assets[name].sha256)
    }
  }
  for(const [id,obs] of Object.entries(round.observations)){
    assert.equal(obs.idle.length,12)
    const reads=round.jobs[id].exitReads
    assert.equal(reads.length,12)
    assert.deepEqual(obs.transitions.map(t=>[t.previous,t.step]),[['restart','rollback'],['rollback','retry']])
    for(const t of obs.transitions){
      const file=reads.find(r=>r.stage===t.previous).files.find(f=>f.fileRole==='executable')
      assert.equal(t.lastClearMs,file.samplesMs.at(-1))
      assert.equal(file.codes.at(-1),0)
      assert.ok(t.gapMs===null||t.gapMs>=0)
      assert.equal(t.codes.at(-1),0)
      assert.equal(t.exitCode,0)
    }
  }
}
assert.equal(Object.keys(installs.independentRechecks.jobs).length,2)
assert.equal(Object.keys(installs.independentBuild.jobs).length,5)
assert.equal(Object.keys(installs.secondBuild.jobs).length,5)
assert.equal(main.otherHosts.run,installs.independentBuild.run)
assert.equal(main.secondBuild.run,installs.secondBuild.run)
// Same Setup bytes on three new hosts. Count the observed reads, not
// the time between a clean read and the next installation step.
assert.equal(Object.keys(installs.windowsDiagnostic.jobs).length,1)
const setup=[installs.release,installs.independentRechecks,installs.windowsDiagnostic].map(group=>{
  const [[id,obs]]=Object.entries(group.observations)
  assert.equal(obs.paired.length,1)
  assert.equal(obs.paired[0].state,'verified')
  assert.ok(obs.transitions.every(t=>t.beforeCode===0&&t.exitCode===0))
  const exits=group.jobs[id].exitReads
  assert.deepEqual(exits.map(r=>r.stage),obs.idle.map(r=>r.stage))
  for(const exit of exits)assert.deepEqual(exit.files.map(f=>f.fileRole),['executable','editor','metadata'])
  const files=exits.flatMap(exit=>exit.files)
  for(const file of files)assert.deepEqual(file.codes,[0])
  return {reads:files.length,gaps:obs.transitions.map(t=>t.gapMs)}
})
assert.equal(sum(setup,'reads'),108)
assert.deepEqual(setup.map(s=>s.gaps),[[2750,2828],[2391,2437],[2578,2578]])
assert.equal(c.after[0].firstFreeMs,3016)
assert.equal(c.reacquired.samplesMs[0],3266)
assert.equal(windows.resources.during.matches.test,1)
assert.equal(windows.resources.after.matches.test,0)
const groups=Object.values(installs).filter(g=>g.jobs)
const checked=groups.flatMap(g=>Object.values(g.jobs))
assert.equal(checked.reduce((n,r)=>n+Object.keys(r.upgrades).length,0),21)
const reads=checked.flatMap(r=>(r.exitReads||[]).flatMap(e=>e.files))
assert.equal(reads.length,180)
assert.ok(reads.every(f=>f.codes.length===1&&f.codes[0]===0))
assert.deepEqual(installs.interruptedAttempts,[])
for(const r of installs.independentRechecks.runnerAttempts){
  assert.equal(r.conclusion,'cancelled')
  assert.equal(r.steps,0)
}
for(const [alias,id] of Object.entries(installs.independentRechecks.reusedJobs)){
  assert.ok(!installs.independentRechecks.jobs[alias]&&installs.independentRechecks.jobs[id])
}
const previous=require('./installations-2.35.json')
const previousHashes=Object.assign({},...Object.values(previous.release.jobs).map(j=>j.digests))
for(const group of Object.values(installs)){
  if(!group.jobs)continue
  for(const r of Object.values(group.jobs))for(const [file,step] of Object.entries(r.upgrades)){
    assert.equal(step.samples,3)
    assert.equal(step.fromSha256,previousHashes[file.replace('2.36.0','2.35.0')])
  }
}

console.log('Recorded upgrade refusals',installs.interruptedAttempts.length)
console.log('Studio 2.36 observations checked')
