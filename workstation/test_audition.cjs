'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
require('./midi.js')
require('./ports.js')
const A=CCAutomation

function setup(){
  const p=Score.make()
  p.timing=[{bar:1,tick:12,us:1000000}]
  const map=Score.timeline(p)
  for(const [t,value] of [[500,9],[12000,73],[12250,80],[24000,64],[48000,0],[78000,127]])
    A.put(p,1,74,t,value)
  const lane=A.find(p,1,74),clip=A.range(lane,map,6,48)
  const sent=[],clears=[],output={id:'test',state:'connected',
    send:(bytes,time)=>sent.push({bytes,time}),clear:()=>clears.push(true)}
  const ports=new LiveMidi({})
  ports.access={outputs:new Map([['test',output]])}
  ports.connect('','test','send',true,true,[16,...ports.channels.slice(1)])
  return {p,lane,map,clip,ports,sent,clears}
}

test('Bass and Keys chart semantics stay distinct and unmapped CCs cannot arm',()=>{
  const {bass,keys}=A.targets
  assert.deepEqual(Object.keys(bass).map(Number),[5,11,40,41,42,43,44,45,46,47,48,49])
  assert.deepEqual(Object.keys(keys).map(Number),[5,11,40,41,42,43,44,45,46,47,48,49,50,51,52,53])
  assert.equal(bass[44],'VCO 2 pitch')
  assert.equal(keys[44],'Cutoff')
  assert.equal(bass[48],'Filter envelope depth')
  assert.equal(keys[48],'LFO filter depth')
  const {ports,clip,sent}=setup()
  for(const [model,n] of [['bass',74],['keys',74],['bass',50],['keys',120],['fm',44],['toString',44]])
    assert.throws(()=>new A.Audition(ports,clip,model,n),/chart/)
  assert.deepEqual(sent,[])
})

test('ranges are half open, preserve held values and sub-tick tempo, and leave the source intact',()=>{
  const {lane,map,clip}=setup(),original=structuredClone(lane)
  assert.equal(clip.chase,true)
  assert.deepEqual(clip.events.map(({tick,value})=>[tick,value]),[[6,9],[12,73],[12.25,80],[24,64]])
  assert.equal(clip.events[0].ms,0)
  assert.equal(clip.events[1].ms,31.25)
  assert.ok(Math.abs(clip.events[2].ms-33.8541666667)<1e-6)
  assert.equal(clip.duration,406.25)
  const exact=A.range(lane,map,12.25,24)
  assert.equal(exact.chase,false)
  assert.deepEqual(exact.events,[{tick:12.25,value:80,ms:0}])
  assert.deepEqual(A.range(lane,map,80,map.ticks).events,[{tick:80,value:127,ms:0}])
  assert.deepEqual(A.range(lane,map,0,1).events.map(e=>e.tick),[.5])
  for(const [start,end] of [[0,.5],[-1,2],[0,map.ticks+.001],[15,15],[12,11],[null,12],[NaN,12],[.1234,12]])
    assert.throws(()=>A.range(lane,map,start,end))
  assert.deepEqual(lane,original)
})

test('arming is silent. Only the selected CC reaches the applied wire, with bounded scheduling',()=>{
  const {p,clip,ports,sent,clears}=setup(),before=Score.snapshot(p)
  const run=new A.Audition(ports,clip,'keys',44)
  assert.deepEqual(sent,[])
  assert.ok(run.pump(-15,1000))
  assert.deepEqual(sent.map(e=>e.bytes),[9,73,80].map(v=>[0xbf,44,v]))
  assert.equal(sent[1].time,1031.25)
  assert.ok(run.pump(130,1000))
  assert.deepEqual(sent[3],{bytes:[0xbf,44,64],time:1156.25})
  assert.equal(run.pump(clip.duration,1000),false)
  assert.equal(run.pump(0,2000),false)
  assert.equal(ports.cc.size,0)
  assert.equal(sent.length,4)
  assert.equal(clears.length,0)
  assert.deepEqual(Score.snapshot(p),before)
})

test('stop cancels queued events, stale arms cannot cross routes and late pumps skip the backlog',()=>{
  const {clip,ports,sent,clears}=setup()
  const run=new A.Audition(ports,clip,'bass',48)
  run.pump(120,1000)
  assert.deepEqual(sent.map(e=>e.bytes),[[0xbf,48,80],[0xbf,48,64]])
  run.stop();run.stop()
  assert.equal(clears.length,1)
  assert.equal(run.pump(180,1000),false)
  const stale=new A.Audition(ports,clip,'keys',53)
  ports.connect('','test','internal',true,true)
  assert.throws(()=>stale.pump(0,2000),/changed/)
  for(const patch of [{controls:false},{device:{}},{mode:'follow'},{opening:true},{started:true}]){
    const temporary=Object.assign({},ports,patch)
    assert.throws(()=>new A.Audition(temporary,clip,'keys',44),/output/)
  }
  assert.equal(sent.length,2)
})
