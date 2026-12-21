'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./long_rehearsal')
const {restartGate,restartText,slowClock,liveClockText}=StudioLongRehearsal

test('a positive but frozen context cannot qualify as a reopened clock',()=>{
  const ctx={state:'running',currentTime:1},gate=restartGate(ctx,20)
  assert.equal(gate(21).ready,false)
  ctx.currentTime+=.045
  assert.equal(gate(36).ready,false)
  assert.equal(gate(10019).ready,false)
  assert.throws(()=>gate(10020),/Audio clock stopped during restart/)
})

test('a clock that stalls below the normal warmup still hits the restart deadline',()=>{
  const ctx={state:'running',currentTime:0},gate=restartGate(ctx,0)
  ctx.currentTime=.008
  assert.equal(gate(8,false).ready,false)
  ctx.currentTime=.016
  assert.equal(gate(16,false).ready,false)
  assert.throws(()=>gate(10000,false),/Audio clock stopped during restart/)
})

test('reopening needs two advances and twelve audio milliseconds since resume',()=>{
  const ctx={state:'running',currentTime:1},gate=restartGate(ctx,0)
  ctx.currentTime+=.004
  assert.equal(gate(8).ready,false)
  ctx.currentTime+=.004
  assert.equal(gate(16).ready,false)
  ctx.currentTime+=.004
  const observed=gate(24)
  assert.deepEqual(observed,{ready:true,advances:3,audioClockMs:12,playbackMs:24})
  assert.match(restartText(observed),/12.0 ms in 24.0 ms/)
  for(const interrupted of [true,false]){
    ctx.state=interrupted?'suspended':'running'
    if(!interrupted)ctx.currentTime=0
    assert.equal(gate(32).ready,false)
    ctx.state='running'
    ctx.currentTime+=.030
    assert.equal(gate(40).ready,false)
    ctx.currentTime+=.008
    assert.equal(gate(48).ready,true)
  }
})

test('a slow current block warns only after a full elapsed second and clears on recovery',()=>{
  for(const [playbackMs,audioClockMs,warn] of [[999,20,false],[1000,875,false],[1000,874,true],[2000,1980,false]]){
    const trace={tail:{playbackMs,audioClockMs,maxGapMs:70},clocks:[],cycles:8}
    assert.equal(slowClock(trace),warn)
    assert.equal(liveClockText(trace).includes('Current block'),warn)
  }
  assert.equal(slowClock({tail:null}),false)
})
