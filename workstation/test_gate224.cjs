'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const env={performance:{now:()=>0}}
require('node:vm').runInNewContext(readFileSync(require.resolve('./latency.js'),'utf8'),env)
test('Record retains the full clock threshold when a slow clock and a slow timer overlap',()=>{
  const clock={state:'running',currentTime:0},t=new env.StudioTiming()
  t.select('live')
  t.opening=()=>true
  const g=t.startupGate(clock)
  assert.equal(g(12),null)
  clock.currentTime=.030
  assert.equal(g(28),null)
  assert.equal(g(36),null)
  assert.equal(g(195),null)
  assert.equal(t.gateTrace,null)
  clock.currentTime=.040
  assert.equal(g(207).targetMs,40)
  assert.deepEqual({...t.gateTrace},{firstMs:28,afterFirstMs:179,maxPollMs:159,flatMs:167})
  assert.equal(t.startupGate(clock)().policy,'warm')
  assert.equal(t.gateTrace.afterFirstMs,0)
})
test('only a running Live clock near 40 ms can use the bounded shorter poll',()=>{
  const t=new env.StudioTiming()
  const ctx={currentTime:.030,state:'running'}
  assert.equal(t.recordPoll(ctx,3),20)
  t.select('live')
  for(const [age,n,delay] of [[.027,3,8],[.028,3,4],[.039,1,4],[.039,0,8],[.04,2,8]]){
    ctx.currentTime=age
    assert.equal(t.recordPoll(ctx,n),delay)
  }
  assert.equal(t.recordPoll({state:'suspended',currentTime:.03},1),8)
})
