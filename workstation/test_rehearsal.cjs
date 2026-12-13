'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./rehearsal.js')
const {range,pulse,clickSound}=StudioRehearsal

function song(){
  const p=Score.make(true)
  p.chaining=true;p.chain='AAB'
  p.timing=[{bar:1,tick:0,meter:'3/4',us:600000},{bar:1,tick:276,us:400000},
            {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
  return p
}

test('loop integrates the half-step tempo change and carries phase across unequal bars',()=>{
  const p=song(),before=Score.clone(p)
  const plan=range(p,1,12,16)
  const rows=plan.steps.map(x=>[x.bar,x.step,x.scene,x.position,x.pulse])
  assert.deepEqual(rows.slice(0,4),[[1,12,0,11,0],[2,1,0,12,2],[2,2,0,13,0],[2,3,0,14,1]])
  assert.deepEqual(rows.at(-1),[3,1,1,0,2])
  assert.ok(Math.abs(plan.seconds-1.65)<1e-9)
  assert.ok(Math.abs(plan.steps[1].at-.125)<1e-9)
  assert.deepEqual(plan.changes.map(e=>[e.t,e.us]),[[0,600000],[12,400000],[24,400000],[360,500000]])
  assert.deepEqual(p,before)
})

test('presets wrap at the song end and restore the original tempo',()=>{
  const plan=range(song(),3,16,64)
  assert.deepEqual(plan.steps.slice(0,2).map(s=>[s.scene,s.position,s.us]),[[1,15,500000],[0,0,600000]])
  assert.equal(plan.steps.length,64)
  const p=song()
  p.chain='A';p.linked=true
  const loop=range(p,1,8,32)
  assert.deepEqual(loop.steps.slice(0,6).map(s=>s.position),[7,8,9,10,11,12])
  assert.deepEqual([4,8].map(i=>Score.timeAt(p,i,loop.steps[1].position)),[null,0])
  const row=p.scenes[0][12]
  row.length=4;row.steps[0]={...row.steps[0],velocity:88,condition:'fourth'}
  const counts=loop.steps.map(s=>Score.events(row,12,s.position).length)
  assert.equal(counts[1],0)
  assert.equal(counts[5],1)
})

test('meter pulses, downbeat waveform, soft release and silence between clicks',()=>{
  for(const [meter,steps] of [['3/2',8],['3/4',4],['7/8',2],['5/16',1]]){
    const n=Score.meterSteps(meter)
    assert.equal(pulse(0,meter),2)
    for(let i=1;i<n;i++)assert.equal(pulse(i,meter),i%steps?0:1)
  }
  const samples=new Float32Array(4800)
  clickSound(samples,10,true,48000);clickSound(samples,2400,false,48000)
  assert.ok(Math.max(...samples.slice(10,1000))>Math.max(...samples.slice(2400)))
  assert.ok(!samples.slice(1740,2401).some(Boolean))
  assert.ok(!samples.slice(4200).some(Boolean))
})

test('invalid bar, start step, and duration are rejected',()=>{
  for(const pos of [[0,1,4],[4,1,4],[2,15,4],[3,0,4],[2,1,0],[1,1,65],[1,1,1.1]])
    assert.throws(()=>range(song(),...pos),/Choose/)
})
