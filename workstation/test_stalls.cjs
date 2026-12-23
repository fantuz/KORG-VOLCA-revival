'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
for(const f of ['project','latency','mix','benchmark'])require('./'+f)
const song=StudioBenchmark.denseFixture(true),markers=StudioBenchmark.fixture(true)
const {steps}=Score.timeline(song),map=Score.timeline(markers)
const slow=()=>{const t=new StudioTiming();t.begin({});t.wake(0);t.wake(60);t.wake(120);return t}
const reports=require('../docs/studio-2.8/Repeat-2.7-vs-2.8.json')
const take=run=>reports.find(r=>r.job===155901187606&&r.browser==='electron'&&
  r.workload==='sustained'&&r.run===run).balanced
const roll=take(2).rollTrace.at(-1)
const setupMs=roll.stepMs-roll.minMarginMs

test('the late Intel roll began on time and the two longest gaps had different contexts',()=>{
  assert.deepEqual([roll.step,roll.voices,roll.lateVoices,roll.restarted],[56,23,5,false])
  assert.equal(+setupMs.toFixed(3),319.274)
  assert.equal(take(2).maxGapMs,351.2)
  assert.deepEqual(take(2).longestWake,{windowMs:208,nextStep:null,marginMs:null})
  assert.equal(take(4).maxGapMs,236.3)
  assert.deepEqual(take(4).longestWake,{windowMs:208,nextStep:48,marginMs:209.502})
  assert.equal(take(4).lateVoices,1)
  for(const event of [...take(4).rollTrace,...take(4).markerTrace])
    assert.ok((event.minMarginMs??event.readyMs)>=0)
})

test('two nearby slow wakes arm local protection for busy steps only, for one second',()=>{
  const t=slow(),snapshot=JSON.stringify(song)
  t.previewNext(song,steps[5])
  assert.equal(t.horizon,.112,'first step keeps its own policy')
  t.observeStep(1,.96)
  t.previewNext(song,steps[1])
  assert.equal(t.horizon,.112,'three voices')
  t.previewNext(song,steps[2])
  assert.equal(t.horizon,.112,'seven voices')
  t.previewNext(song,steps[4])
  assert.equal(t.horizon,.4)
  t.observeStep(1.1,.97)
  assert.equal(t.sustainedGuards,1)
  assert.match(t.report(),/up to 400 ms/)
  assert.equal(t.horizon,.112)
  for(let now=140;now<1120;now+=20)t.wake(now)
  t.previewNext(song,steps[4])
  assert.equal(t.horizon,.4)
  t.wake(1120)
  assert.equal(t.horizon,.112,'protection expires even between steps')
  t.previewNext(song,steps[5])
  assert.equal(t.horizon,.208)
  assert.equal(t.startLead,.035)
  assert.equal(JSON.stringify(song),snapshot)
  for(const gap of [49,50]){
    const u=new StudioTiming()
    u.wake(0);u.wake(60);u.wake(60+gap)
    u.observeStep(1,.96);u.previewNext(song,steps[5])
    assert.equal(u.horizon,gap===49?.208:.4)
  }
  const v=new StudioTiming()
  v.wake(0);v.wake(60);v.wake(561)
  v.observeStep(1,.96);v.previewNext(song,steps[5])
  assert.equal(v.horizon,.208,'second gap outside the half second')
})

test('mode, connected devices, muted parts, queued scenes and note entry keep prior behavior',()=>{
  for(const [mode,expected] of [['stage',.4],['live',.208]]){
    const t=new StudioTiming()
    t.select(mode);t.begin({})
    t.wake(0);t.wake(60);t.wake(120)
    t.observeStep(1,.96);t.previewNext(song,steps[5])
    assert.equal(t.horizon,expected)
    assert.equal(t.sustained,false)
  }
  for(const config of [{mode:'send'},{mode:'follow'},{input:{}},{output:{}},{buses:[{}]},null]){
    const t=slow(),ports={mode:'internal',buses:[],...config},writing=!config
    t.observeStep(1,.96)
    t.previewNext(song,steps[5],ports,writing)
    assert.equal(t.horizon,.112)
    t.previewNext(song,steps[4])
    assert.equal(t.horizon,.4)
    t.wake(140,null,null,ports,writing)
    assert.equal(t.horizon,.112,'route changed between polls')
  }
  const t=slow()
  t.observeStep(1,.96)
  t.previewNext(song,{...steps[5],step:0,queued:1})
  assert.equal(t.horizon,.112)
  for(const kind of ['master','solo','mute','level']){
    const muted=Score.clone(song)
    if(kind==='master')muted.master=0
    else if(kind==='solo')muted.mix[0].solo=true
    else for(const mix of muted.mix)mix[kind]=kind==='mute'?true:0
    t.previewNext(muted,steps[5])
    assert.ok(t.horizon<=.208)
  }
  t.previewNext(song,steps[4])
  t.reset()
  assert.equal(t.horizon,.4,'clearing stats retains active scheduling')
  t.begin({})
  assert.equal(t.horizon,.075)
  assert.equal(t.sustainedGuards,0)
  t.observeStep(1,.95)
  t.previewNext(song,steps[4])
  assert.equal(t.horizon,.075,'fresh transport discards old pressure')
})

// Real 7.5 second timing map and event offsets. Precompute the events once
// for identical costs and order in both variants of each synthetic trial.
const offsets=steps.map(({scene,position},i)=>{
  const beats=song.scenes[scene].flatMap((part,k)=>
    Score.events(part,k,Score.timeAt(song,k,position),7,{linked:song.linked}))
  const marker=map.steps[i]
  return beats.concat(Score.events(markers.scenes[marker.scene][0],0,marker.position,14))
    .map(hit=>map.secondsAt(i*24+hit.offset)-map.secondsAt(i*24))
})
function replay(mode,enabled,phase,cost=setupMs,pauses=true,current=false){
  const t=new StudioTiming()
  t.select(mode)
  let due=t.begin({},song,steps[0]),wake=0,j=0,long=0
  while(j<steps.length){
    let now=wake
    t.wake(now*1000,due,now)
    if(!current)t.tailUntil=null
    if(!enabled)t.sustainedUntil=null // keep all other 2.8 guards
    for(let budget=4;budget--&&j<steps.length&&due<now+t.horizon;){
      if(due-now>.208)long++
      if(t.observeStep(due,now))due=now+t.settings.lead
      const entered=now
      now+=.002
      for(const [n,offset] of offsets[j].entries()){
        if(j===55&&n===18)now=entered+cost/1000
        t.observeVoice(due+offset,now)
      }
      const at=map.secondsAt(j*24)
      due+=map.secondsAt(++j*24)-at
      t.previewNext(song,steps[j])
      // Isolate the original sustained-wake intervention from 2.30's
      // proactive reserve. Exercise the combined policy below too.
      if(!current)t.fillPreview=t.afterPair=false
      if(pauses&&(j===49||j===50))now+=.060
    }
    wake=Math.max(now,wake+(t.settings.poll+(wake?0:phase))/1000)
  }
  assert.equal(t.steps,56)
  assert.equal(t.voices,688)
  return [t.late,t.restarts,t.lateVoices,long,t.sustainedGuards]
}
test('replay final-roll setup at all 20 millisecond timer phases',()=>{
  const sweep=(mode,enabled,cost,pauses,current)=>Array.from({length:20},(_,i)=>replay(mode,enabled,i,cost,pauses,current))
    .reduce((total,row)=>row.map((x,i)=>x+total[i]),[0,0,0,0,0])
  for(const mode of ['live','stage'])
    assert.deepEqual(sweep(mode,true),sweep(mode,false))
  assert.deepEqual(sweep('balanced',true,2,false),sweep('balanced',false,2,false))
  assert.deepEqual(sweep('balanced',false),[0,0,100,0,0])
  assert.deepEqual(sweep('balanced',true),[0,0,0,80,80])
  assert.ok(sweep('balanced',true,500)[2]>0,'overruns beyond the window remain visible')
  assert.deepEqual(sweep('balanced',true,setupMs,true,true).slice(0,3),[0,0,0])
  assert.deepEqual(sweep('balanced',false,setupMs,true,true).slice(0,3),[0,0,0])
  assert.ok(sweep('balanced',true,500,true,true)[2]>0)
})

test('Live protects the next busy local step after a severe wake and then expires',()=>{
  function delayed(gap=208,ports=null,write=false,part=song,step=steps[5]){
    const t=new StudioTiming()
    t.select('live');t.begin({});t.wake(0)
    t.observeStep(0,0);t.previewNext(part,step)
    t.wake(gap,.55,gap/1000,ports,write)
    return t
  }
  assert.equal(delayed(207.999).horizon,.208)
  const t=delayed()
  assert.equal(t.horizon,.4)
  assert.equal(t.longestWake.windowMs,208)
  t.observeStep(.55,.208)
  // Use the elapsed setup from Intel step 175 with a hypothetical earlier
  // warning. No inference that this much time remained in the original run.
  t.observeVoice(.55,.208+.214784)
  assert.equal(t.lateVoices,0)
  assert.equal(t.sustainedGuards,1)
  t.previewNext(song,steps[4])
  assert.equal(t.horizon,.4)
  for(let now=228;now<=1208;now+=20)t.wake(now)
  assert.ok(t.horizon<=.208)
  assert.equal(delayed(210,null,false,song,steps[2]).sustained,false)
  assert.equal(delayed(210,null,false,{...song,master:0}).sustained,false)
  assert.equal(delayed(210,null,false,song,{...steps[5],step:0,queued:1}).sustained,false)
  for(const flags of [{input:{}},{output:{}},{mode:'follow'},{mode:'send'},{buses:[{}]},null]){
    const ports={mode:'internal',buses:[],...flags}
    const routed=delayed(317,ports,!flags)
    assert.equal(routed.sustainedUntil,null)
    assert.ok(routed.horizon<=.208)
    const switched=delayed()
    switched.wake(217,.55,.217,ports,!flags)
    assert.ok(switched.horizon<=.208)
  }
  const late=delayed(588)
  assert.equal(late.observeStep(.45,.588),true)
  assert.equal(late.restarts,1)
  late.begin({})
  assert.equal(late.sustainedUntil,null)
  assert.equal(late.busyLive,false)
})

test('two local 96 ms gaps can warn of a busy Live step before a severe stall',()=>{
  const run=(gap,prior=null,step=steps[5])=>{
    const t=new StudioTiming()
    t.select('live');t.begin({});t.wake(0);t.observeStep(0,0)
    t.previewNext(song,step)
    t.wake(96,.4,.096,prior)
    t.wake(96+gap,.4,(96+gap)/1000)
    return t
  }
  assert.equal(run(96).horizon,.4)
  assert.ok(run(95.9).horizon<=.208)
  assert.ok(run(96,{mode:'send'}).horizon<=.208)
  assert.ok(run(96,null,steps[1]).horizon<=.208)
  const t=run(96)
  t.observeStep(.4,.192)
  assert.equal(t.sustainedGuards,1)
  t.begin({})
  assert.equal(t.lastSlowWake,null)
})

test('slow setup can prepare one eligible local step before another wake',()=>{
  const delayed=(mode,ms=24,voices=8,score=song,step=steps[4],io=null,record=false)=>{
    const t=new StudioTiming()
    t.select(mode);t.begin({});t.wake(0);t.observeStep(.2,0)
    for(let i=1;i<=voices;i++)t.observeVoice(.2,ms/1000*i/voices)
    t.previewNext(score,step,io,record)
    return t
  }
  const silent=Score.clone(song)
  for(const m of silent.mix)m.level=0
  assert.equal(delayed('stage').setupPreview,false)
  for(const mode of ['live','balanced']){
    const t=delayed(mode)
    assert.equal(t.horizon,.4)
    assert.equal(t.setupGuards,0)
    assert.equal(t.observeStep(.325,.024),false)
    assert.equal(t.setupGuards,1)
    t.previewNext(song,steps[4])
    assert.equal(t.horizon,t.settings.ahead)
    assert.equal(delayed(mode,23.999).setupPreview,false)
    assert.equal(delayed(mode,75,7).setupPreview,false)
    assert.equal(delayed(mode,74.999,8,song,steps[1]).setupPreview,false)
    assert.equal(delayed(mode,75,8,song,steps[1]).setupPreview,true)
    assert.equal(delayed(mode,75,8,silent).setupPreview,false)
    assert.equal(delayed(mode,75,8,{...song,master:0}).setupPreview,false)
    assert.equal(delayed(mode,75,8,song,{...steps[4],queued:1,step:0}).setupPreview,false)
    for(const io of [null,{mode:'send'},{mode:'follow'},{mode:'internal',buses:[{}]},
      {mode:'internal',buses:[],input:{}},{mode:'internal',buses:[],output:{}}]){
      assert.equal(delayed(mode,75,8,song,steps[4],io,!io).setupPreview,false)
      const switched=delayed(mode)
      switched.wake(28,.325,.028,io,!io)
      assert.equal(switched.setupPreview,false)
    }
  }
})
