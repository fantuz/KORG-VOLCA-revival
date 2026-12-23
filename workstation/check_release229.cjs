// node workstation/check_release229.cjs
// Verify the archived Studio 2.29 observations offline with Node. No ports or runner required.
'use strict'
const assert=require('node:assert/strict')
require('./project')
require('../recovery/rig')
require('./tribe_sync')
const study=require('./timing-2.29.json')
const comparison=require('./intel-2.29.json')
const worksheet=require('./monotribe-lights-2.29.json')
const sum=(a,k)=>a.reduce((s,v)=>s+v[k],0)
const median=values=>{
  assert.ok(values.length>0&&values.every(Number.isFinite))
  const v=values.slice().sort((a,b)=>a-b)
  return +((v[(v.length-1)>>1]+v[v.length>>1])/2).toFixed(2)
}

const plan=[['reference',4,'live'],['dense',2,'live'],['dense',2,'stage'],['sustained',4,'live']]
const expected=plan.flatMap(([workload,count,other])=>Array.from({length:count},(_,i)=>
  (i%2?[other,'balanced']:['balanced',other]).map(mode=>[workload,i+1,mode])).flat())
assert.deepEqual(comparison.results.map(p=>p.id),['228a','229a','229b','228b'])
const changes=[]
const first=comparison.results[0].trials[0]
for(const {id,trials,minute} of comparison.results){
  assert.deepEqual(trials.map(t=>[t.workload,t.run,t.mode]),expected)
  assert.ok(trials.every(t=>t.status==='ok'&&t.rate===first.rate&&t.version===first.version))
  assert.deepEqual([minute.workload,minute.mode,minute.referenceAttacks,minute.status],['dense','balanced',160,'ok'])
  const live=trials.filter(t=>t.mode==='live')
  console.log(id,{medianMs:median(live.map(t=>t.actionToAudioMs)),attacks:sum(trials,'attacks'),
    late:sum(trials,'lateVoices'),restarts:sum(trials,'restarts'),minuteAttacks:minute.attacks,
    minuteLate:minute.lateVoices,minuteRestarts:minute.restarts})
}
for(const [prev,next] of [[0,1],[3,2]]){
  const live=i=>comparison.results[i].trials.filter(t=>t.mode==='live')
  const delta=live(next).map((t,i)=>t.actionToAudioMs-live(prev)[i].actionToAudioMs)
  changes.push(...delta)
  console.log(comparison.results[next].id,'paired Live median change (ms)',median(delta),
    'faster',delta.filter(d=>d<0).length,'of',delta.length)
}

assert.equal(median(changes),8)
const rows=study.jobs.flatMap(j=>j.short)
assert.deepEqual([study.jobs.length,sum(rows,'n'),sum(rows,'ref')],[4,192,1600])
assert.equal(study.minutes.length,8)
assert.equal(sum(study.minutes.map(m=>m.report),'referenceAttacks'),1280)
for(const job of study.jobs.filter(j=>j.matched)){
  const live=job.matched.filter(r=>r.mode==='live')
  for(const [i,runtime] of ['electron','chromium'].entries()){
    const summary=job.short.find(s=>s.runtime===runtime&&s.mode==='live')
    assert.equal(live.length,summary.n)
    assert.equal(median(live.map(t=>t.actionToAudioMs[i])),summary.first)
    assert.equal(live.reduce((n,t)=>n+t.earlyRests[i],0),summary.restCoverSteps)
    console.log(summary.host,runtime,summary.first,'ms')
  }
}
const {passes,stalls,offlineStalls,simulatedReceiver}=study.monotribePages
assert.deepEqual([sum(passes,'turns'),sum(passes,'loadBursts'),sum(passes,'missedSamples'),
  sum(passes,'wrongPitch'),sum(passes,'echoes')],[128,232,0,0,0])
for(const series of [stalls,offlineStalls]){
  assert.equal(series.length,5)
  for(const t of series){
    const dropout=t.mode==='follower'&&t.triggerPulse===228
    assert.equal(t.attacks,dropout?5:8)
    assert.deepEqual([t.releases,t.wrongPitch,t.missedFrames,t.clockEchoes],[t.attacks,0,0,0])
    if(dropout){
      assert.deepEqual([t.audioLaunchMs,t.midiLaunchMs],[null,null])
      assert.ok(t.audioAfterPulseMs<t.releaseAfterPulseMs)
    }
  }
}
assert.equal(simulatedReceiver.length,2)
for(const t of simulatedReceiver){
  assert.deepEqual([t.start,t.stop,t.clock,t.pending,t.missedFrames],[1,1,366,0,0])
  assert.deepEqual(t.attacks,[57,69,76,81,57,76,81,76])
  assert.deepEqual(t.releases,t.attacks)
  assert.ok(t.dueDuringPause>0)
  assert.equal(t.dueDuringPause,t.queuedBeforePause)
  assert.equal(t.dueDuringPause,t.processedDuringPause)
}
assert.deepEqual(TribeSync.parse(JSON.stringify(worksheet)),TribeSync.withLights(TribeSync.example(),{}))
for(const [unit,index,count] of [['A',2,1],['A',1,7],['B',0,14]]){
  const {lights,lanes}=worksheet.panel[unit]
  assert.equal(TribeSync.possibilities(lanes.map(l=>l[index]),lights[index]).count,count)
}
console.log('Checked four Intel passes, release totals, scene observations and both light examples.')

// Reconstruct the voice order from the two archived-score fixtures.
for(const file of ['latency','benchmark','long_rehearsal'])require('./'+file)
for(const {report} of study.minutes)StudioLongRehearsal.parse(JSON.stringify(report))
const arm=study.minutes.find(m=>m.host==='Apple silicon'&&m.source==='Chromium'&&m.report.workload==='dense').report
const [miss]=arm.late
assert.deepEqual([arm.lateVoices,miss.step,miss.source,miss.offsetTicks],[1,146,'probe',0])
function voices(song,load){
  const sequence=StudioLongRehearsal.session('balanced',8).repeat(song)
  const grid=Score.timeline(sequence),index=miss.step-1
  const {scene,position}=grid.steps[index]
  const remaining=load?7-position:grid.steps.length-index-1
  assert.equal(1000*grid.secondsAt(index*24),miss.dueMs)
  return sequence.scenes[scene].flatMap((lane,i)=>{
    const n=Score.timeAt(sequence,i,position)
    return n===null?[]:Array.from(Score.events(lane,i,n,n+remaining,{linked:sequence.linked}))
  })
}
const backing=voices(StudioBenchmark.denseFixture(true),true)
const probe=voices(StudioBenchmark.fixture(true),false)
assert.deepEqual([backing.length,probe.length,probe[0].note],[20,1,miss.note])
assert.equal(miss.voice,backing.length+1)
assert.equal(+(miss.stepMs-miss.marginMs).toFixed(3),152)
console.log('Apple silicon Chromium • step 146 • 20 backing events before marker • 152 ms from step to ready on the audio clock')

// The two pauses were in one callback. Use the measured late readings
// directly. The first two attack times in step 94 were never captured.
const intel=comparison.results[1].minute
for(const pass of comparison.results)StudioLongRehearsal.parse(JSON.stringify(pass.minute))
const band=StudioLongRehearsal.session('balanced',8).repeat(StudioBenchmark.denseFixture(true))
const grid=Score.timeline(band)
const due=step=>grid.secondsAt((step-1)*24)
const round=seconds=>+(seconds*1000).toFixed(3)
assert.deepEqual([93,94,95].map(step=>round(due(step))),[12375,12500,12625])
assert.deepEqual(intel.late.map(e=>[e.step,e.voice]),[3,4,5,6,7].map(n=>[94,n]))
const {scene,position}=grid.steps[93],tracks=[]
for(const [i,lane] of band.scenes[scene].entries()){
  const n=Score.timeAt(band,i,position)
  if(n===null)continue
  for(const hit of Score.events(lane,i,n,n+7-position,{linked:band.linked}))
    tracks.push([i+1,hit.note,hit.offset])
}
assert.deepEqual(tracks.slice(2),intel.late.map(e=>[e.track,e.note,e.offsetTicks]))
assert.equal(+(intel.stall.entryMs-intel.stall.marginMs).toFixed(3),557.279)
const timing=new StudioTiming()
timing.select('balanced')
const now=due(94)-intel.stall.entryMs/1000
for(let n=1;n<94;n++)timing.observeStep(due(n),Math.min(now,due(n)))
assert.equal(!!timing.observeStep(due(94),now),false)
for(const event of intel.late)timing.observeVoice(due(94),event.readyMs/1000)
assert.equal(timing.lateVoices,5)
const next=due(95)-intel.stall.next.entryMs/1000
assert.ok(timing.observeStep(due(95),next))
const shifted=timing.restartAt(due(95),next)
assert.equal(round(shifted-due(95)),intel.restartLog.events[0].shiftMs)
assert.equal(round(shifted),intel.restartLog.events[0].queuedMs)
console.log('Intel Chromium • five late voices at step 94 • step 95 moved by',round(shifted-due(95)),'ms')
