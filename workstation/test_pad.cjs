'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./sound.js')
require('./project.js')
require('./pad.js')
const {position,start,scales}=StudioPad

test('snap gives every scale degree its own lane and repeats the tonic at the far edge',()=>{
  for(const [mode,degrees] of Object.entries(scales)){
    const n=degrees.length
    for(const [i,offset] of degrees.entries()){
      const x=(i+.5)/n
      assert.deepEqual(position(mode,47,x,.25),{pitch:47+offset,lane:i,x,level:.75})
    }
    assert.equal(position(mode,47,-3,1).pitch,47)
    assert.equal(position(mode,47,3,1).pitch,59)
    assert.equal(position(mode,47,1,1).lane,n-1)
  }
  assert.equal(position('Minor',60,2.8/8,0).pitch,63)
  assert.equal(position('Major',60,2.8/8,0).pitch,64)
})

test('Glide retains fractional pitch and captured drags clamp to the playing surface',()=>{
  assert.equal(position('Glide',60,7.75/13,0).pitch,67.25)
  assert.equal(position('Chromatic',60,7.75/13,0).pitch,67)
  assert.deepEqual(position('Glide',36,5,-1),{pitch:48,lane:12,x:1,level:1})
  assert.deepEqual(position('Glide',36,-1,4),{pitch:36,lane:0,x:0,level:0})
})

test('all oscillator layers bend in place and release once on the chosen route',()=>{
  class Param{
    setValueAtTime(value){this.value=value}
    setTargetAtTime(value){this.value=value}
    cancelScheduledValues(){}
    linearRampToValueAtTime(){}
    exponentialRampToValueAtTime(){}
  }
  const node=()=>({connect(target){this.target=target},disconnect(){this.target=null}})
  const ctx={
    currentTime:1,sampleRate:44100,
    createGain:()=>Object.assign(node(),{gain:new Param()}),
    createBiquadFilter:()=>Object.assign(node(),{frequency:new Param(),Q:new Param()})
  }
  const project=Score.make()
  for(const [i,count] of [[0,2],[3,3],[4,2],[8,2]]){
    const oscillators=[],out=node()
    ctx.createOscillator=()=>{
      const osc={...node(),frequency:new Param(),detune:new Param(),start(){},stop(t){this.end=t}}
      oscillators.push(osc)
      return osc
    }
    const hold=start(ctx,{},out,Score.tracks[i].type,project.mix[i],{pitch:60,level:.4},.5)
    const gain=oscillators[0].target.target.target.target
    assert.equal(gain.target,out)
    assert.equal(gain.gain.value,.2)
    hold.move({pitch:65.25,level:.8})
    assert.equal(gain.gain.value,.4)
    assert.equal(oscillators.length,count)
    for(const osc of oscillators)assert.equal(osc.detune.value,525)
    ctx.currentTime++
    hold.stop()
    hold.move({pitch:61,level:1})
    hold.stop()
    for(const osc of oscillators){
      assert.equal(osc.end,ctx.currentTime+.004)
      assert.equal(osc.detune.value,525)
      osc.onended()
    }
  }
})
