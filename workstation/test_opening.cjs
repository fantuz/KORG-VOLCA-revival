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
  assert.equal(t.warmup(ctx,band,first,idle),.060)
  assert.equal(t.begin(ctx,band,first,idle),.024)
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
