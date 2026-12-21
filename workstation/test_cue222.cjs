'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./recorder.js')
require('./latency.js')

function rig(){
  const bus={},log=[]
  const ctx={state:'running',currentTime:.012,sampleRate:44100,
    createBufferSource(){return {
      connect(dest){assert.equal(dest,bus);log.push('connected')},
      start(at){log.push(at)},disconnect(){log.push('disconnected')}
    }},
    createBuffer(channels,length,rate){
      assert.deepEqual([channels,length,rate],[1,1,44100])
      return new Float32Array(length)
    }}
  return {ctx,log,take:new TakeRecorder(ctx,bus,()=>{})}
}

test('cold Record cue schedules one silent sample without starting a take',()=>{
  const {ctx,take,log}=rig()
  for(const at of [0,.012,Infinity,NaN])assert.equal(take.openingCue(at),null)
  assert.deepEqual(log,[])
  const cue=take.openingCue(.04)
  assert.deepEqual([...cue.buffer],[0])
  assert.deepEqual(log,['connected',.04])
  assert.equal(take.node,undefined)
  ctx.createBuffer=()=>{throw Error('allocation')}
  assert.equal(take.openingCue(.04),null)
  assert.equal(log.at(-1),'disconnected')
})

test('the event only wakes a poll, and cannot certify a stopped audio clock',async()=>{
  const {ctx,take}=rig()
  const t=new StudioTiming()
  t.select('live')
  const cue=take.openingCue(.04)
  t.opening=()=>true
  const gate=t.startupGate(ctx)
  const pending=t.startupPoll(null,cue)
  cue.onended()
  await pending
  assert.equal(cue.onended,null)
  assert.equal(gate(),null)
  ctx.currentTime=.04
  assert.equal(gate().targetMs,40)
})

test('a missing event still finishes the poll and detaches the callback',async()=>{
  const t=new StudioTiming()
  t.select('live')
  const cue=rig().take.openingCue(.04)
  let prepared=0
  await t.startupPoll({prepareOpening(){prepared++}},cue)
  assert.equal(prepared,1)
  assert.equal(cue.onended,null)
})
