'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
const A=CCAutomation
function example(){
  const song=Score.make()
  A.put(song,4,71,0,51)
  for(const [t,v] of [[0,23],[96000,65],[192000,89],[500000,18]])A.put(song,1,74,t,v)
  const pair=new A.TakePair(song,1,74)
  A.put(pair.takes.A,1,74,0,33)
  A.put(pair.takes.A,1,74,110000,41)
  A.put(pair.takes.A,1,74,500000,35)
  A.put(pair.takes.B,1,74,96000,0)
  A.put(pair.takes.B,1,74,120123,106)
  A.put(pair.takes.B,1,74,192000,56)
  return {song,map:Score.timeline(song),pair}
}
test('merge is a non-destructive splice with exact edges, conflicts, hidden points and a choice of outside lane',()=>{
  const {song,map,pair}=example(),initial=JSON.stringify(pair)
  const result=pair.merge(song,map,96,192)
  assert.deepEqual(result.lane.points,[[0,33],[96000,0],[120123,106],[192000,89],[500000,35]])
  assert.deepEqual(result.automation[1],result.lane)
  assert.deepEqual(result.automation[0],song.automation[0])
  assert.deepEqual([result.changed,result.removed,result.added,result.carry,result.restore],[1,1,1,null,null])
  Score.validate({...song,automation:result.automation})
  result.lane.points[0][1]=1
  result.outside[0][1]=2
  result.automation[1].points[1][1]=3
  assert.equal(JSON.stringify(pair),initial)
  const fromOriginal=pair.merge(song,map,96,192,'original')
  assert.deepEqual(fromOriginal.lane.points,[[0,23],[96000,0],[120123,106],[192000,89],[500000,18]])
  pair.side='A'
  assert.deepEqual(pair.merge(song,map,96,192).lane.points,[[0,23],[96000,65],[110000,41],[192000,56],[500000,18]])
})

test('held values use millitick resolution, include zero and restore the base exactly at the end',()=>{
  const {song,map,pair}=example()
  const m=pair.merge(song,map,100.001,122.002)
  assert.deepEqual([m.carry,m.restore],[0,41])
  assert.deepEqual(m.lane.points,[[0,33],[96000,65],[100001,0],[120123,106],[122002,41],[192000,89],[500000,35]])
  const hold=pair.merge(song,map,109.999,110.001)
  assert.deepEqual(hold.lane.points,[[0,33],[96000,65],[109999,0],[110001,41],[192000,89],[500000,35]])
  const end=pair.merge(song,map,192,map.ticks)
  assert.equal(end.restore,null)
  assert.deepEqual(end.lane.points.slice(-2),[[192000,56],[500000,35]])
  assert.equal(pair.merge(song,map,10,20,'original').automation,null)
})

test('empty intervals and invalid ticks do not invent CC values or bypass the project budget',()=>{
  const song=Score.make(),pair=new A.TakePair(song,1,74),map=Score.timeline(song)
  A.put(pair.current,1,74,50000,66)
  for(const [f,t] of [[NaN,120],[3.0001,90],[100,100],[100,99],[-1,0],[0,map.ticks+.001]])
    assert.throws(()=>pair.merge(song,map,f,t),/increasing ticks/)
  assert.throws(()=>pair.merge(song,map,0,50),/no value/)
  assert.throws(()=>pair.merge(song,map,0,51,'invalid'),/Choose a lane/)
  const m=pair.merge(song,map,24,96)
  assert.deepEqual([m.firstValue,m.noReturn,m.lane.points],[50,true,[[50000,66]]])
  assert.equal(pair.merge(song,map,0,384).noReturn,false)
  song.automation=[{channel:2,cc:1,points:Array.from({length:8192},(_,t)=>[t,0])}]
  assert.throws(()=>pair.merge(song,map,0,96),/8,192/)
  song.automation=[]
  for(let c=0;c<32;c++)A.put(song,2,40+c+(c>=24?6:0),0,9)
  assert.throws(()=>pair.merge(song,map,0,96),/32 lanes/)
  song.automation=[]
  A.put(song,1,74,0,10)
  assert.throws(()=>pair.merge(song,map,0,96),/destination changed/)
})

test('range holds match the selected curve inside, the other curve outside, and the original bar tempo',()=>{
  const {song,pair}=example()
  song.timing=[{bar:1,tick:120,us:1000000}]
  const map=Score.timeline(song)
  const value=(lane,t)=>lane.points[A.lower(lane.points,t+1)-1][1]
  for(const left of [0,96000,96001,108000,109999,110000,120123]){
    for(const right of [120124,191999,192000,192001,384000]){
      const {lane}=pair.merge(song,map,left/1000,right/1000)
      for(const t of [left-1,left,left+1,120123,right-1,right,right+1,383999]){
        if(t<0||t>=384000)continue
        assert.equal(value(lane,t),value(pair.lane(t>=left&&t<right?'B':'A'),t))
      }
      assert.ok(lane.points.every(([at],i)=>!i||at>lane.points[i-1][0]))
    }
  }
  const {lane}=pair.merge(song,map,96,192)
  assert.equal(A.range(lane,map,96,192).duration,875)
})
