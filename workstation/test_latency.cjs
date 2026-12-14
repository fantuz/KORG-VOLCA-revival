'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./latency.js')
require('./project.js')
require('./mix.js')

test('slow timer callbacks widen Live scheduling before a missed note without changing lead',()=>{
  const t=new StudioTiming()
  t.select('live')
  for(const now of [100,108,116,140])t.wake(now)
  assert.equal(t.late,0)
  assert.equal(t.horizon,.075)
  assert.equal(t.wakeGuards,1)
  assert.equal(t.p95GapMs,24)
  assert.equal(t.settings.lead,.012)
  for(let n=0;n<8;n++)t.observeStep(1,.98)
  assert.equal(t.horizon,.036)
  t.wake(175)
  assert.equal(t.wakeGuards,2)
  for(let n=1;n<=130;n++)t.wake(175+n*8)
  assert.equal(t.p95GapMs,8)
  assert.equal(t.maxGapMs,35)
  t.begin()
  assert.equal(t.p95GapMs,null)
  t.select('balanced')
  t.wake(0);t.wake(31)
  assert.equal(t.wakeGuards,0)
})
test('live shortens first lead and edit lookahead while retaining positive scheduling margin',()=>{
  const t=new StudioTiming()
  assert.equal(t.mode,'balanced')
  const safe=t.settings
  assert.equal(safe.warmup,.4)
  assert.equal(safe.lead,.035)
  assert.equal(t.horizon,.075)
  t.select('live')
  const live=t.settings
  assert.ok(live.warmup<safe.warmup&&live.lead<safe.lead&&live.ahead<safe.ahead)
  assert.ok(live.ahead>live.lead&&live.ahead>live.poll*3/1000)
  assert.throws(()=>t.select('unknown'))
  assert.equal(t.mode,'live')
})

test('late work widens the live window for 32 steps, stalls re-anchor without catch-up bursts',()=>{
  const t=new StudioTiming()
  t.select('live')
  assert.equal(t.observeStep(1,1.001),false)
  assert.equal(t.horizon,.075)
  for(let i=0;i<31;i++)t.observeStep(2,1.99)
  assert.equal(t.horizon,.075)
  assert.match(t.report(),/temporary/)
  t.observeStep(2,1.99)
  assert.equal(t.horizon,.036)
  t.stamp(1,1,1200)
  assert.equal(t.observeStep(1,1.0625),true)
  assert.equal(t.origin,null)
  assert.match(t.report(),/2\/34 late steps · worst 62.5 ms/)
  assert.equal(t.restarts,1)
  t.begin()
  assert.equal(t.horizon,.036)
})

test('MIDI timestamps reject past deadlines, smooth clock quantization and rebase after suspension',()=>{
  const t=new StudioTiming()
  assert.equal(t.stamp(1.035,1,1500),1535)
  assert.equal(t.stamp(1.16,1.125,1628),1660.25)
  assert.equal(t.stamp(1.285,1.25,1747),1785)
  assert.equal(t.stamp(1.1,1.375,1875),1875)
  assert.equal(t.stamp(2.035,2,5000),5035)
  t.reset()
  assert.equal(t.origin,3000,'resetting diagnostics keeps active clock alignment')
  t.begin()
  assert.equal(t.origin,null)
})

test('MIDI event delivery samples are bounded, exclude incompatible clock origins and label absent estimates',()=>{
  const t=new StudioTiming()
  for(const value of [NaN,Infinity,undefined,-1,20000,10])t.observeInput(value,15000)
  assert.equal(t.delivery.length,0)
  for(let i=0;i<130;i++)t.observeInput(15000-i,15000)
  assert.equal(t.delivery.length,128)
  assert.match(t.report({sampleRate:48000,baseLatency:.003}),/48000 Hz · Browser base 3.0 ms · Output estimate n\/a/)
  assert.match(t.report(),/handler p95 123.0 ms \(128\)/)
  t.reset()
  assert.doesNotMatch(t.report(),/p95/)
})

test('a gain edit updates its own bus without rescheduling all 23 channel strips',()=>{
  const score=Score.make(true),writes=[]
  const param=()=>({setTargetAtTime(value){writes.push([this,value])}})
  const gain=()=>({gain:param()})
  const graph=Object.assign(Object.create(StudioMix.prototype),{
    ctx:{currentTime:1},targets:new Map(),master:gain(),clean:gain(),drive:gain(),
    feedback:gain(),wet:gain(),delay:{delayTime:param()},
    parts:score.mix.map(()=>({input:gain(),send:gain(),pan:{pan:param()}}))
  })
  graph.update(score,true)
  score.mix[1].level=42
  graph.update(score)
  const delay=[graph.delay.delayTime,Score.duration(score)*3]
  assert.deepEqual(writes,[delay,[graph.parts[1].input.gain,.42]])
  writes.length=0
  score.mix[1].mute=true
  graph.update(score)
  assert.deepEqual(writes,[delay,[graph.parts[1].input.gain,0]])
  writes.length=0
  graph.update(score)
  assert.deepEqual(writes,[delay])
})
