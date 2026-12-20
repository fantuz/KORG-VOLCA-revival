'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./output_clock.js')
const order=['interactive','balanced','playback','playback','balanced','interactive']
const sample=(hint,ratio=1)=>({hint,elapsedMs:2000,audioMs:2000*ratio})
test('speed is relative to elapsed time and one bad pass excludes that request',()=>{
  const rows=order.map((h,i)=>sample(h,i===5?.66:1))
  const result=StudioOutput.summarize(rows)
  assert.deepEqual(result.groups[0].speeds,[100,66])
  assert.equal(result.suggestion,'balanced')
  assert.equal(StudioOutput.summarize(order.map(h=>sample(h,.7))).suggestion,null)
  assert.equal(StudioOutput.summarize(order.map(h=>sample(h,1.07))).suggestion,null)
  assert.throws(()=>StudioOutput.summarize(rows.slice(0,4)))
  assert.throws(()=>StudioOutput.summarize(rows.map(r=>({...r,elapsedMs:0}))))
})
test('a silent comparison never changes the choice, even on error or cancellation',async()=>{
  const controller=new AbortController(),seen=[]
  StudioOutput.apply('playback')
  assert.throws(()=>StudioOutput.apply('bad'))
  const result=await StudioOutput.compare(controller.signal,h=>seen.push(h),h=>sample(h))
  assert.deepEqual(seen,order)
  assert.equal(result.suggestion,'interactive')
  await assert.rejects(StudioOutput.compare(controller.signal,()=>{},()=>{throw Error('Lost')}),/Lost/)
  await assert.rejects(StudioOutput.compare(controller.signal,()=>{},h=>{
    controller.abort()
    return sample(h)
  }),/cancelled/)
  assert.equal(StudioOutput.current,'playback')
  StudioOutput.apply('interactive')
})
