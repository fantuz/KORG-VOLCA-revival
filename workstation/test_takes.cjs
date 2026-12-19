'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
const A=CCAutomation
function fixture(){
  const p=Score.make()
  A.put(p,4,71,0,51)
  for(const [t,v] of [[0,23],[96000,65],[192000,89],[500000,18]])A.put(p,1,74,t,v)
  return p
}
test('compare scratch takes without changing the song, siblings, other lanes or hidden points',()=>{
  const p=fixture(),baseline=JSON.stringify(p),pair=new A.TakePair(p,1,74)
  assert.equal(pair.plan(p),null)
  assert.deepEqual(pair.compare(),{onlyA:0,onlyB:0,changed:0,first:null})
  A.put(pair.current,1,74,96000,40)
  A.put(pair.current,1,74,123456,55)
  A.remove(pair.current,1,74,192000)
  assert.deepEqual(pair.compare(),{onlyA:1,onlyB:1,changed:1,first:96})
  const next=pair.plan(p)
  assert.deepEqual(next[0],p.automation[0])
  assert.deepEqual(next[1].points,[[0,23],[96000,40],[123456,55],[500000,18]])
  next[1].points[0][1]=87
  assert.equal(pair.lane().points[0][1],23)
  pair.side='A'
  assert.equal(pair.plan(p),null)
  assert.equal(JSON.stringify(p),baseline)
  A.remove(pair.current,1,74,null)
  assert.throws(()=>pair.plan(p),/Add a point/)
  pair.side='B'
  assert.throws(()=>pair.plan(Score.clone(p)),/destination changed/)
  A.put(p,1,74,0,22)
  assert.throws(()=>pair.plan(p),/destination changed/)
})

test('input-only take starts at first event, respects tempo, replaces only the selected interval and stops before its end',()=>{
  const p=fixture()
  p.timing=[{bar:1,tick:120,us:1000000}]
  const pair=new A.TakePair(p,1,74),map=Score.timeline(p),pass=new A.TakeCapture(pair,map,96,192,500)
  assert.equal(pass.duration,875)
  for(const t of [1,499,Infinity,NaN])assert.equal(pass.receive(t,20),undefined)
  assert.equal(pair.plan(p),null)
  assert.equal(pass.receive(700,1),96000)
  assert.equal(pass.receive(825,45),120000)
  assert.equal(pass.receive(1075,24),144000)
  assert.equal(pass.receive(1075,97),144000)
  assert.equal(pass.receive(699,44),undefined)
  assert.equal(pass.receive(1575,7),undefined)
  assert.deepEqual(pair.lane().points,[[0,23],[96000,1],[120000,45],[144000,97],[192000,89],[500000,18]])
  assert.deepEqual(pair.lane('A').points,p.automation[1].points)
})

test('check the lane and point budgets before returning a change',()=>{
  const p=Score.make()
  assert.throws(()=>new A.TakePair(p,1,65))
  const pair=new A.TakePair(p,1,74)
  A.put(pair.current,1,74,0,46)
  assert.deepEqual(pair.plan(p),[{channel:1,cc:74,points:[[0,46]]}])
  assert.equal(p.automation,undefined)
  for(let n=0;n<32;n++)A.put(p,2,7+n+(n>=25?1:0)+(n>=30?1:0),0,32)
  assert.throws(()=>pair.plan(p),/32 lanes/)
  p.automation=[{channel:2,cc:10,points:Array.from({length:8192},(_,t)=>[t,70])}]
  assert.throws(()=>pair.plan(p),/8,192/)
  assert.equal(A.count(p),8192)
})
