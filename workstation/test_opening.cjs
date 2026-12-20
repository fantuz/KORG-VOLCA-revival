'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
for(const f of ['project','latency','mix','benchmark'])require('./'+f)
const band=StudioBenchmark.denseFixture()
const first=Score.timeline(band).steps[0]
const idle={mode:'internal',input:null,output:null,buses:[]}

test('a dense Balanced opening spends existing pre-roll on preparing the first step only',()=>{
  const timing=new StudioTiming(),ctx={}
  const before=JSON.stringify(band)
  assert.equal(timing.warmup(ctx,band,first,idle),.307)
  const lead=timing.begin(ctx,band,first,idle)
  assert.equal(lead,.128)
  assert.equal(Math.round(1000*(lead+.307)),Math.round(1000*(timing.settings.warmup+timing.settings.coldLead)))
  assert.ok(timing.horizon>lead,'queue at the first wake')
  timing.observeStep(lead,0)
  assert.equal(timing.horizon,.075)
  assert.equal(timing.begin(ctx,band,first,idle),.035)
  assert.equal(timing.begin({},band,first,idle),.128)
  assert.equal(JSON.stringify(band),before)
})

test('sparse, muted, recording and routed starts retain ordinary deadlines',()=>{
  const t=new StudioTiming()
  const muted=Score.clone(band)
  for(const m of muted.mix)m.mute=true
  const solo=Score.clone(band)
  solo.mix[0].solo=true
  const quiet=Score.clone(band)
  quiet.master=0
  for(const p of [muted,solo,quiet,StudioBenchmark.fixture()]){
    assert.equal(t.warmup({},p,first,idle),.4)
    assert.equal(t.begin({},p,first,idle),.035)
  }
  for(const flags of [{mode:'send'},{mode:'follow'},{input:{}},{output:{}},{buses:[{}]}]){
    assert.equal(t.begin({},band,first,{...idle,...flags}),.035)
    assert.equal(t.horizon,.075)
  }
  assert.equal(t.begin({},band,first,idle,true),.035)
  t.select('live')
  const ctx={}
  assert.equal(t.warmup(ctx,band,first,idle),.040)
  assert.equal(t.begin(ctx,band,first,idle),.044)
  assert.equal(t.begin(ctx,band,first,idle),.012)
  t.select('stage')
  assert.equal(t.begin({},band,first,idle),.1)
})

test('replay the measured Intel Mac setup cost and count over-budget starts separately',()=>{
  const take=require('../docs/studio-2.7/Hosted-2.6-vs-2.7.json')
    .find(row=>row.job===155889573549&&row.browser==='chromium'&&row.workload==='dense'&&row.run===2&&row.first==='stage').balanced
  const old=take.markerTrace[0]
  assert.equal(old.stepMs,35)
  assert.equal(old.readyMs,-81.1)
  const setup=old.stepMs-old.readyMs
  for(const [cost,margin,late] of [[setup,11.9,0],[128,0,0],[140,-12,1]]){
    const t=new StudioTiming(),due=t.begin({},band,first,idle)
    assert.equal(t.observeStep(due,0),false)
    t.observeVoice(due,cost/1000)
    assert.equal(t.lateVoices,late)
    assert.equal(+t.firstMarginMs.toFixed(3),margin)
  }
})

test('Live preserves the first deadline and covers the measured 2.14 Intel chord',()=>{
  const row=require('../docs/studio-2.14/Hosted-2.13-vs-2.14.json')
    .find(r=>r.job===156218887588&&r.live?.lateVoices===10)
  const cost=row.live.leadMs-row.live.firstMarginMs
  assert.equal(cost,34.83)
  const t=new StudioTiming(),ctx={state:'running',currentTime:0}
  t.select('live')
  const gate=t.startupGate(ctx,band,first,idle)
  ctx.currentTime=.039
  assert.equal(gate(),null)
  ctx.currentTime=.04
  assert.equal(gate().targetMs,40)
  const lead=t.begin(ctx,band,first,idle)
  assert.equal(Math.round((.04+lead)*1000),84)
  assert.ok(t.horizon>lead)
  t.observeStep(lead,0)
  t.observeVoice(lead,cost/1000)
  assert.equal(+t.firstMarginMs.toFixed(2),9.17)
  assert.equal(t.lateVoices,0)
  assert.equal(t.horizon,.036)
  t.observeVoice(lead,.046)
  assert.equal(t.lateVoices,1)
  assert.equal(t.begin(ctx,band,first,idle),.012)
})

test('Live keeps its ordinary budget for MIDI, sparse starts, mute and armed Overdub',()=>{
  const t=new StudioTiming()
  t.select('live')
  const muted=Score.clone(band)
  muted.master=0
  const alone=Score.clone(band)
  alone.mix[0].solo=true
  for(const flags of [{mode:'send'},{mode:'follow'},{input:{}},{output:{}},{buses:[{}]}]){
    assert.equal(t.begin({},band,first,{...idle,...flags}),.024)
    assert.equal(t.horizon,.036)
  }
  for(const song of [StudioBenchmark.fixture(),muted,alone])
    assert.equal(t.begin({},song,first,idle),.024)
  const ctx={currentTime:0,state:'running'}
  const gate=t.startupGate(ctx,band,first,idle)
  ctx.currentTime=.043
  assert.equal(gate(performance.now(),true),null)
  ctx.currentTime=.060
  assert.equal(gate(performance.now(),true).targetMs,60)
  assert.equal(t.begin(ctx,band,first,idle,true),.024)
})

test('only Play on the same running Live preview clock can omit the extra lead',()=>{
  for(const [age,state,expected] of [[.060,'running',24],[.059,'running',44],[.8,'suspended',44],[.6,'running',24]]){
    const t=new StudioTiming(),ctx={state,currentTime:age}
    t.select('live')
    const preview=t.preopened(ctx)
    ctx.state='running'
    ctx.currentTime=.85 // arming can take longer than the entire cold gate
    const gate=t.startupGate(ctx,band,first,idle,false,preview)
    assert.equal(gate().targetMs,84-expected)
    assert.equal(t.begin(ctx,band,first,idle,false,preview),expected/1000)
    t.observeStep(.9,.85)
    assert.equal(t.begin(ctx,band,first,idle,false,t.preopened(ctx)),.012)
  }
  const t=new StudioTiming(),ctx={state:'running',currentTime:.75}
  t.select('live')
  const preview=t.preopened(ctx),other={...ctx}
  assert.equal(t.startupGate(other,band,first,idle,false,preview)().targetMs,40)
  assert.equal(t.begin(other,band,first,idle,false,preview),.044,'replacement')
  assert.equal(t.begin(ctx,band,first,idle),.044,'Record or test without Play snapshot')
  t.select('balanced')
  assert.equal(t.preopened(other),null)
  assert.equal(t.begin({...ctx},band,first,idle,false,preview),.128)
})

test('opening report retains the whole first scheduled step and follows a restart',()=>{
  const t=new StudioTiming(),ctx={}
  t.select('live')
  t.begin(ctx)
  t.observeStep(.024,0)
  t.observeVoice(.024,.01)
  t.observeVoice(.024,.026)
  t.observeStep(.2,.18)
  t.observeVoice(.2,.211)
  assert.match(t.report(),/Opening step · 1.2 late · minimum -2.0 ms/)
  t.begin(ctx)
  assert.doesNotMatch(t.report(),/Opening step/)
  t.observeStep(.3,.28)
  t.observeVoice(.3,.29)
  assert.match(t.report(),/Opening step · 0.1 late · minimum 10.0 ms/)
  t.reset()
  assert.doesNotMatch(t.report(),/Opening step/)
})
