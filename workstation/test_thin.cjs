'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
require('./midi.js')
const A=CCAutomation
function example(){
  const song=Score.make()
  A.put(song,4,71,1000,88)
  for(const [t,v] of [[0,62],[24000,0],[48000,0],[72000,1],[96000,2],[120000,1],
    [144000,0],[168123,100],[192000,100],[384000,100],[500000,99]])A.put(song,1,74,t,v)
  song.timing=[{bar:1,tick:120,us:1000000}]
  return {song,map:Score.timeline(song),pair:new A.TakePair(song,1,74)}
}

test('thinning preserves both endpoints, hidden events, other lanes and the original takes',()=>{
  const {song,map,pair}=example()
  A.put(pair.current,1,74,144000,60)
  const before=JSON.stringify(pair)
  const plan=pair.thin(song,map,24,192,1)
  assert.deepEqual([plan.before,plan.after,plan.removed,plan.peak],[7,3,4,1])
  assert.deepEqual(plan.worst,{tick:96,value:2,held:1})
  assert.deepEqual(plan.lane.points,[[0,62],[24000,0],[72000,1],[168123,100],[192000,100],[384000,100],[500000,99]])
  assert.deepEqual(plan.automation[0],song.automation[0])
  assert.deepEqual(plan.automation[1],plan.lane)
  const clip=A.range(plan.lane,map,25,192)
  assert.ok(clip.chase)
  assert.deepEqual(clip.events.map(e=>[e.tick,e.value]),[[25,0],[72,1],[168.123,100]])
  const next={...song,automation:plan.automation}
  Score.validate(next)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(next)).project,Score.snapshot(next))
  plan.automation[0].points[0][1]=0
  plan.automation[1].points[0][1]=0
  plan.lane.points.pop()
  assert.equal(JSON.stringify(pair),before)
})

test('zero error preserves every held value, including the last repeated message',()=>{
  const {song,map,pair}=example(),source=pair.lane().points
  const exact=pair.thin(song,map,0,map.ticks,0)
  assert.equal(exact.peak,0)
  assert.equal(exact.worst,null)
  assert.deepEqual(exact.lane.points,source.filter(([t])=>t!==48000))
  const edited={...song,automation:exact.automation}
  assert.equal(new A.TakePair(edited,1,74).thin(edited,map,0,384,0).automation,null)
})

// Independent enumeration of every interior subset, with unequal tick spacing.
function measure(source,points){
  let cost=0,peak=0
  for(let i=0;i<source.length-1;i++){
    const [t,v]=source[i]
    const held=points.findLast(([at])=>at<=t)[1]
    const delta=Math.abs(held-v)
    cost+=delta*(source[i+1][0]-t)
    peak=Math.max(peak,delta)
  }
  return {peak,cost}
}
test('minimum point count and minimum tick-weighted error at equal count agree with exhaustive searches',()=>{
  for(let code=0;code<3**6;code++){
    const source=[0,15,21,106,504,799].map((t,i)=>[t,Math.floor(code/(3**i))%3])
    const song={automation:[{channel:1,cc:74,points:source}]}
    const pair=new A.TakePair(song,1,74)
    const candidates=Array.from({length:16},(_,mask)=>{
      const points=source.filter((_,i)=>!i||i===5||(mask&(1<<(i-1))))
      return {count:points.length,...measure(source,points)}
    }).sort((a,b)=>a.count-b.count||a.cost-b.cost)
    for(const limit of [0,1,2]){
      const plan=pair.thin(song,{ticks:1},0,1,limit)
      const points=plan.lane.points
      assert.deepEqual([points[0],points.at(-1)],[source[0],source.at(-1)])
      assert.ok(points.every(([t,v])=>source.some(([s,w])=>t===s&&v===w)))
      const {peak,cost}=measure(source,points)
      const best=candidates.find(c=>c.peak<=limit)
      assert.equal(plan.peak,peak)
      assert.ok(peak<=limit)
      assert.equal(points.length,best.count)
      assert.equal(cost,best.cost)
    }
  }
})

test('short views, invalid options and stale destinations are safe',()=>{
  const {song,map,pair}=example()
  for(const [start,end] of [[1,2],[24,25],[24,72],[168.123,192],[193,384]])
    assert.equal(pair.thin(song,map,start,end,127).automation,null)
  for(const limit of [NaN,Infinity,-1,128,.5,'1',null])
    assert.throws(()=>pair.thin(song,map,0,384,limit),/whole number/)
  for(const [start,end] of [[NaN,100],[-1,0],[90,90],[12,11],[0,96.1234],[0,400]])
    assert.throws(()=>pair.thin(song,map,start,end,1),/increasing ticks/)
  assert.throws(()=>pair.thin(Score.clone(song),map,0,384,1),/destination changed/)
  A.put(song,1,74,144000,10)
  assert.throws(()=>pair.thin(song,map,0,384,1),/destination changed/)
})

test('a full 8,192-point lane thins without losing its first or last millitick',()=>{
  const song=Score.make(),points=Array.from({length:8192},(_,t)=>[t,t%128])
  song.automation=[{channel:1,cc:74,points}]
  const pair=new A.TakePair(song,1,74),map=Score.timeline(song)
  const plan=pair.thin(song,map,0,384,127)
  assert.deepEqual(plan.lane.points,[[0,0],[8191,127]])
  assert.equal(plan.peak,127)
  assert.equal(plan.removed,8190)
  assert.equal(pair.thin(song,map,0,384,0).automation,null)
})
