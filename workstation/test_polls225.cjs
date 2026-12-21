'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {orders}=require('./polls225.cjs')
const env={performance:{now:()=>0}}
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./latency.js'),'utf8'),env)
test('random order is reproducible with balanced leading and trailing conditions',()=>{
  for(const seed of [1,11,15248,0xffffffff]){
    const plan=orders(seed)
    assert.deepEqual(plan,orders(seed))
    assert.equal(plan.filter((k,i)=>i%2===0&&k==='bounded').length,10)
    for(let i=0;i<40;i+=2)assert.notEqual(plan[i],plan[i+1])
  }
  assert.notDeepEqual(orders(11),orders(15248))
  assert.throws(()=>orders(0))
  assert.throws(()=>orders(1,3))
})
test('a scheduling gap splits the run of unchanged positive samples, never the clock gate',()=>{
  const clock={currentTime:0,state:'running'},timing=new env.StudioTiming()
  timing.select('live');timing.opening=()=>true
  const poll=timing.startupGate(clock)
  for(const [wall,audio] of [[10,0],[15,.01],[31,.01],[211,.01],[219,.01],[227,.01],[235,.01],[240,.039]]){
    clock.currentTime=audio
    assert.equal(poll(wall),null)
  }
  assert.equal(timing.gateSamples,null)
  clock.currentTime=.040
  assert.equal(poll(260).targetMs,40)
  assert.deepEqual({...timing.gateSamples},{sampledFlatMs:24,longIntervals:2,longMs:200})
  assert.equal(timing.gateTrace.flatMs,220)
  assert.equal(timing.startupGate(clock)().policy,'warm')
  assert.deepEqual({...timing.gateSamples},{sampledFlatMs:0,longIntervals:0,longMs:0})
})
