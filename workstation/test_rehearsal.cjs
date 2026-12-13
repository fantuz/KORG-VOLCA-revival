'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./rehearsal.js')
const {range,beat,pulse,clickSound}=StudioRehearsal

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

test('previous and next follow metronome boundaries through the entire mixed-meter chain',()=>{
  const p=song(),before=Score.clone(p)
  const marks=[[1,1],[1,5],[1,9],[2,1],[2,3],[2,5],[2,7],[2,9],[2,11],[2,13],[3,1],[3,5],[3,9],[3,13]]
  for(const [i,[bar,step]] of marks.entries()){
    const [b,s]=marks[(i+1)%marks.length]
    assert.deepEqual(beat(p,bar,step,1),{bar:b,step:s})
    assert.deepEqual(beat(p,b,s,-1),{bar,step})
  }
  assert.deepEqual(beat(p,1,12,-1),{bar:1,step:9})
  assert.deepEqual(beat(p,1,12,1),{bar:2,step:1})
  assert.deepEqual(beat(p,2,14,1),{bar:3,step:1})
  assert.deepEqual(p,before)
})

test('beat movement respects half notes, sixteenths and a single looping scene',()=>{
  const p=song()
  p.timing=[{bar:1,tick:0,meter:'3/2'},{bar:2,tick:0,meter:'1/16'}]
  assert.deepEqual(beat(p,2,1,-1),{bar:1,step:17})
  assert.deepEqual(beat(p,2,1,1),{bar:3,step:1})
  p.chaining=false
  assert.deepEqual(beat(p,1,1,-1),{bar:1,step:17})
  assert.deepEqual(beat(p,1,17,1),{bar:1,step:1})
  p.timing.shift()
  p.timing[0].bar=1
  for(const d of [-1,1])assert.deepEqual(beat(p,1,1,d),{bar:1,step:1})
  for(const args of [[1,1,0],[1,1,2],[1,1.5,1],[2,1,-1],[1,2,1]])
    assert.throws(()=>beat(p,...args),/Choose/)
})

test('rehearsal speed stretches each tempo segment, gates and clicks without editing a song',()=>{
  const p=song(),initial=Score.clone(p)
  const original=range(p,1,12,64)
  for(let speed=50;speed<=100;speed+=5){
    const plan=range(p,1,12,64,speed),ratio=100/speed
    const scaled=(a,b)=>assert.ok(Math.abs(a-b*ratio)<1e-8)
    scaled(plan.seconds,original.seconds)
    for(const tick of [0,1,11,12,13,24,25,93,1131,1536,1584])scaled(plan.time(tick),original.time(tick))
    for(const [i,s] of plan.steps.entries()){
      const {at,us,...rest}=original.steps[i]
      scaled(s.at,at);scaled(s.us,us)
      assert.deepEqual(s,{...rest,at:s.at,us:s.us})
    }
    assert.deepEqual(plan.changes,original.changes.map(e=>({...e,us:e.us*ratio})))
  }
  const half=range(p,1,12,16,50)
  assert.ok(Math.abs(half.seconds-3.3)<1e-9)
  assert.ok(Math.abs(half.steps[1].at-.25)<1e-9)
  assert.deepEqual(p,initial)
})

test('minimum project tempo stays valid at half speed and invalid preview speeds are rejected',()=>{
  const p=Score.make()
  p.bpm=40
  const half=range(p,1,1,64,50)
  assert.equal(half.seconds,48)
  assert.equal(half.changes[0].us*3/4000000,2.25)
  assert.equal(p.bpm,40)
  for(const speed of [0,49,101,50.5,NaN,Infinity,'75',null])
    assert.throws(()=>range(p,1,1,4,speed),/speed/)
})
