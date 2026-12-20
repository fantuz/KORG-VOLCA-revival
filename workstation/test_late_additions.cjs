// Run the real queue and score expansion with a deterministic audio clock.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./mix.js')

function rig(){
  const p=Score.make(),parts=p.scenes[0],hits=[]
  const mixer=Object.create(StudioMix.prototype)
  mixer.ctx={currentTime:1,state:'running'}
  mixer.parts=parts.map((_,input)=>({input}))
  mixer.voices={hit:(i,at,duration,note,velocity,type,mix)=>hits.push({i,at,duration,note,velocity,type,mix})}
  const frame=(position,when=1.1,scene=0)=>({position,when,scene,
    edit:StudioMix.editWindow(p,p.scenes[scene],ticks=>ticks/240,Infinity)})
  const insert=(frames,i=0,n=0,add=true)=>mixer.editQueued(p,frames,0,i,n,add,'0:'+i+':'+n)
  return {p,parts,hits,mixer,frame,insert}
}

test('one edit fills all eligible Bass repetitions once and keeps their time',()=>{
  const {parts,frame,insert,hits}=rig()
  parts[0].length=2
  const queue=[frame(0,.8),frame(2,1.005),frame(3,1.1),frame(4,1.2),frame(6,1.4)]
  parts[0].steps[0].note=36
  insert(queue)
  insert(queue)
  assert.deepEqual(hits.map(h=>[h.i,h.at,h.mix.origin]),[[0,1.2,'0:0:0'],[0,1.4,'0:0:0']])
  insert(queue,0,0,false)
  insert(queue)
  assert.equal(hits.length,4)
})

test('insertion keeps note offsets, chord, locks and the queued tempo change',()=>{
  const {parts,frame,insert,hits}=rig()
  const f=frame(0)
  f.edit.elapsed=t=>Math.min(t,12)/240+Math.max(t-12,0)/120
  f.edit.remaining=1
  Object.assign(parts[3].steps[0],{note:60,chord:'Minor',offset:6,gate:72})
  parts[3].locks[0]={cutoff:99}
  insert([f],3)
  assert.deepEqual(hits.map(h=>h.note),[60,63,67])
  for(const h of hits){
    assert.equal(h.at,1.125)
    assert.equal(h.mix.cutoff,99)
    assert.ok(Math.abs(h.duration-.125)<1e-9)
  }
})

test('linked phases, conditional repeats and stutters use the original lane pass',()=>{
  const {p,parts,frame,insert,hits}=rig()
  p.linked=true
  parts[12].length=1
  Object.assign(parts[12].steps[0],{velocity:100,stutter:48,condition:'even'})
  const q=[frame(0),frame(1,1.2)]
  insert(q,12)
  assert.deepEqual(hits.map(h=>h.at),[1.2,1.2+8/240,1.2+16/240])
  parts[8].steps[0].note=60
  insert([frame(0),frame(8,1.3)],8)
  assert.equal(hits.length,4)
  assert.equal(hits[3].at,1.3)
})

test('defer ambiguous ties and slides, queued cuts, changed loops, stale clocks and occupied slots',()=>{
  const {p,parts,mixer,frame,insert,hits}=rig()
  parts[0].steps[0].note=36
  parts[4].steps[0].note=60
  for(const n of [0,1]){
    parts[4].steps[n].tie=true
    parts[0].steps[n].slide=true
    insert([frame(0)],4)
    insert([frame(0)])
    parts[4].steps[n].tie=false
    parts[0].steps[n].slide=false
  }
  insert([frame(0),frame(0,1.2,1)])
  const occupied=frame(0)
  occupied.edit.occupied.add(0)
  insert([occupied,{...frame(0),edit:null}])
  const prior=frame(0)
  parts[0].length=3
  insert([prior])
  const stale=frame(0)
  p.linked=true
  insert([stale])
  mixer.ctx.state='suspended'
  insert([frame(0)])
  assert.deepEqual(hits,[])
})
