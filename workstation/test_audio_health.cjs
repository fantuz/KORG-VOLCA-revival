'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./audio_health')
require('./recorder')
function run(){
  const ctx=Object.assign(new EventTarget(),{state:'running',currentTime:0})
  const seen=[]
  const guard=new StudioAudioHealth(ctx,reason=>{seen.push(reason);guard.dispose()})
  guard.watch(0)
  return {ctx,guard,seen}
}
test('slow clock advances remain distinct from a stopped device and a long wake gap',()=>{
  const {guard,seen,ctx}=run(),epoch=guard.epoch
  for(let t=500;t<=20000;t+=500){
    ctx.currentTime+=.18
    assert.ok(guard.check(t,epoch+t))
  }
  assert.equal(guard.check(22999,epoch+22999),true)
  assert.equal(guard.check(23000,epoch+23000),false)
  assert.deepEqual(seen,['The audio clock stopped.'])
  const s=run()
  s.ctx.currentTime=1
  assert.equal(s.guard.check(100,s.guard.epoch+6000),false)
  assert.match(s.seen[0],/inactive/)
})
test('a device interruption invalidates a pending start and ignores later state changes',async()=>{
  for(const state of ['interrupted','suspended','closed']){
    const {guard,seen,ctx}=run()
    const pending=guard.wait(new Promise(()=>{}))
    ctx.state=state
    ctx.dispatchEvent(new Event('statechange'))
    await assert.rejects(pending,/interrupted/)
    ctx.dispatchEvent(new Event('statechange'))
    assert.equal(seen.length,1)
  }
  const {guard}=run()
  try{await assert.rejects(guard.wait(new Promise(()=>{}),5),/respond/)}
  finally{guard.dispose()}
})
test('a partially delivered recording is bounded to received PCM and a late flush is ignored',async()=>{
  const r=new TakeRecorder({sampleRate:44100})
  r.node={port:{onmessage:()=>assert.fail()}}
  r.active=true
  r.chunks=[new Int16Array([7,3,8,5])]
  const bytes=Buffer.from(await r.interrupt().arrayBuffer())
  assert.equal(bytes.length,52)
  assert.equal(bytes.readUInt32LE(40),8)
  assert.equal(bytes.readInt16LE(44),7)
  assert.equal(r.node.port.onmessage,null)
  assert.equal(r.interrupt(),null)
  assert.equal(r.active,false)
})
