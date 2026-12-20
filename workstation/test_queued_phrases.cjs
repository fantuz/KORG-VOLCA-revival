// Controlled Web Audio times. Each hit gets the same identity and start as in Studio.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./mix.js')

function rig(i){
  const p=Score.make(),lane=p.scenes[0][i],origin='0:'+i+':0'
  const mixer=Object.create(StudioMix.prototype)
  mixer.ctx={state:'running',currentTime:1}
  mixer.parts=p.mix.map((_,input)=>({input}))
  const live=new Set()
  mixer.voices={
    live,
    hit(input,t,gate,note,velocity,type,mix){
      live.add({input,t,gate,note,velocity,origin:mix.origin,cutoff:mix.cutoff})
    },
    discard(hit,now){
      assert.ok(hit.t>now)
      assert.ok(live.delete(hit))
    }
  }
  lane.length=1
  const frame=(position,when,scene=0)=>({position,when,scene,
    edit:StudioMix.editWindow(p,p.scenes[scene],ticks=>ticks/240,Infinity)})
  const patch=(queue,replace=true,id=origin)=>mixer.editQueued(p,queue,0,i,0,true,id,{replace})
  const batch=()=>[...live].filter(v=>v.origin===origin)
  return {mixer,p,lane,cell:lane.steps[0],live,frame,patch,batch}
}

test('Keys chord replacement retains offsets, locked cutoff, gate and unrelated sources',()=>{
  const {lane,cell,live,frame,patch,batch}=rig(3)
  Object.assign(cell,{note:60,chord:'Minor',offset:6,gate:72})
  lane.locks[0]={cutoff:98}
  const f=frame(0,1.1),q=[f]
  f.edit.remaining=1
  f.edit.elapsed=t=>Math.min(t,12)/240+Math.max(t-12,0)/120
  patch(q,false)
  const before=batch()
  assert.deepEqual(before.map(h=>h.note),[60,63,67])
  const other=[undefined,'0:0:0','1:3:0','0:3:1'].map(origin=>({origin,t:1.125}))
  for(const hit of other)live.add(hit)
  Object.assign(cell,{note:62,chord:'Fifth'})
  patch(q)
  patch(q)
  assert.deepEqual(batch().map(h=>h.note),[62,69])
  assert.ok(batch().every(h=>h.t===1.125&&h.cutoff===98&&Math.abs(h.gate-.125)<1e-9))
  assert.ok(before.every(h=>!live.has(h)))
  assert.ok(other.every(h=>live.has(h)))
})

test('a live roll and a step exactly 6 ms away remain intact while later repetitions change',()=>{
  const {mixer,cell,frame,patch,batch}=rig(22)
  Object.assign(cell,{note:36,roll:'3/1'})
  const q=[frame(0,1.1),frame(1,1.2),frame(2,1.3)]
  patch(q,false)
  const original=batch()
  assert.equal(original.length,9)
  mixer.ctx.currentTime=1.12
  cell.roll='2/1'
  patch(q)
  assert.deepEqual(batch().slice(0,3),original.slice(0,3))
  assert.deepEqual(batch().slice(3).map(h=>h.t),[1.2,1.25,1.3,1.35])
  mixer.ctx.currentTime=1.2-.006
  Object.assign(cell,{accent:true,note:38,roll:'3/1',condition:'even'})
  patch(q)
  assert.deepEqual(batch().map(h=>h.note),[36,36,36,36,36,38])
  assert.equal(batch().at(-1).velocity,120)
  assert.equal(batch().at(-1).t,1.3)
})

test('changing a Beats pass can empty and refill just the eligible batch',()=>{
  const {cell,frame,patch,batch}=rig(12)
  Object.assign(cell,{velocity:112,stutter:48,condition:'odd'})
  const q=[frame(0,1.1),frame(1,1.2)]
  patch(q,false)
  assert.equal(batch().length,3)
  Object.assign(cell,{stutter:96,depth:64,condition:'even'})
  patch(q)
  assert.deepEqual(batch().map(h=>[h.t,h.velocity]),[[1.2,112],[1.25,56]])
  assert.deepEqual(q.map(f=>f.edit.occupied.has(12)),[false,true])
  cell.condition='fourth'
  patch(q)
  assert.deepEqual(batch(),[])
  Object.assign(cell,{condition:'always',depth:0})
  patch(q)
  assert.deepEqual(batch().map(h=>h.t),[1.1,1.2])
})

test('stale frames, cut scenes, suspended audio and missing identities retain their queued voices',()=>{
  const {mixer,lane,cell,frame,patch,batch}=rig(3)
  Object.assign(cell,{note:60,chord:'Single'})
  const f=frame(0,1.1)
  patch([f],false)
  const [old]=batch()
  cell.chord='Major'
  patch([f],true,null)
  patch([f,frame(1,1.2,1)])
  patch([{...f,edit:null}])
  patch([{...f,edit:{...f.edit,score:Score.make()}}])
  lane.length=2
  patch([f])
  lane.length=1
  mixer.ctx.state='suspended'
  patch([f])
  assert.equal(batch().length,1)
  assert.equal(batch()[0],old)
})
