'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
require('./midi.js')
require('./ports.js')
const A=CCAutomation,S=Score,M=MidiFile

test('optional lanes validate and stay independent across drafts, history and project MIDI',()=>{
  const p=S.make(),baseline=S.snapshot(p)
  assert.equal('automation' in S.upgrade(p),false)
  A.put(p,1,74,12000,1)
  A.put(p,1,74,0,3)
  A.put(p,1,74,12000,4)
  A.put(p,1,74,500,5,12000)
  assert.throws(()=>A.put(p,1,74,0,64,500),/already/)
  assert.deepEqual(p.automation,[{channel:1,cc:74,points:[[0,3],[500,5]]}])
  const old=S.snapshot(p)
  const recovered=M.decode(M.encode(p))
  assert.equal(recovered.embedded,true)
  assert.deepEqual(recovered.project,old)
  A.remove(p,1,74,500)
  A.remove(p,1,74)
  assert.deepEqual(p,baseline)
  assert.equal(A.count(old),2)
})

test('reject unsafe controllers, malformed payloads, duplicates, oversized and unsorted data',()=>{
  const p=S.make(),row={channel:1,cc:1,points:[[0,0]]}
  for(const change of [{channel:15},{cc:0},{cc:32},{cc:64},{cc:120},{cc:101},{cc:127},{cc:1.5},
    {port:'leak'},{points:[]},{points:[[0,128]]},{points:[[0,0,0]]},{points:[[1.1,1]]},
    {points:[[S.automation.end,1]]},{points:[[1,1],[1,2]]},{points:[[10,2],[5,1]]}]){
    assert.throws(()=>S.validate({...p,automation:[{...row,...change}]}))
  }
  assert.throws(()=>S.validate({...p,automation:[row,row]}))
  p.automation=[{...row,points:Array.from({length:8192},(_,i)=>[i,i%128])}]
  S.validate(p)
  A.put(p,1,1,8191,7)
  assert.throws(()=>A.put(p,1,1,8192,9),/8,192/)
  p.automation.push({...row,cc:2})
  assert.throws(()=>S.validate(p))
})

test('match event timestamps to the correct scheduled frame across internal tempo, late arrival and a loop',()=>{
  const p=S.make(),capture=new A.Capture()
  p.timing=[{bar:1,tick:12,us:1000000}]
  const map=S.timeline(p)
  capture.step(360,800,t=>t/192)
  capture.step(0,925,map.secondsAt)
  capture.step(24,1112.5,t=>t/96)
  assert.equal(capture.position(799),null)
  assert.equal(capture.position(862.5),372000)
  assert.equal(capture.position(925),0)
  assert.equal(capture.position(925+1000*map.secondsAt(13.247)),13247)
  assert.equal(capture.position(1112.5),24000)
  for(const time of [NaN,Infinity,1380])assert.equal(capture.position(time),null)
})

test('output follows the mapped Studio channel, mute, seek, sub-step timing, queue and permission',()=>{
  const p=S.make(),player=new A.Playback(),sent=[]
  A.put(p,1,74,12250,88)
  A.put(p,1,74,24000,89)
  const ports=new LiveMidi({automated:(wire,cc)=>player.owns(wire,cc)})
  const port={id:'out',state:'connected',send:(data,time)=>sent.push([data,time]),clear:()=>sent.push('clear')}
  ports.access={inputs:new Map(),outputs:new Map([[port.id,port]])}
  ports.connect('',port.id,'internal',true,false,[16,...ports.channels.slice(1)])
  const step=tick=>player.step(p,ports,tick,50,t=>t*.01,384)
  step(0)
  assert.deepEqual(sent,[])
  ports.controls=true
  step(0)
  assert.deepEqual(sent,[[[0xbf,74,88],172.5]])
  assert.equal(player.owns(16,74),true)
  step(24);step(48);step(120)
  assert.deepEqual(sent.slice(1),[[[0xbf,74,89],50],[[0xbf,74,89],50]])
  p.mix[0].mute=true
  step(0)
  assert.equal(player.owns(16,74),false)
  ports.silence()
  assert.equal(sent[3],'clear')
})

function read(p,format,opts={}){
  const file=Buffer.from(M.encode(p,{format,ppq:960,embed:false,...opts})),result=[]
  let i=14
  function delta(){
    let n=0,b
    do{b=file[i++];n=n*128+(b&127)}while(b>127)
    return n
  }
  while(i<file.length){
    const end=i+8+file.readUInt32BE(i+4)
    i+=8
    let t=0
    while(i<end){
      t+=delta()
      const status=file[i++],a=file[i++]
      if(status===255){const n=delta();i+=n;continue}
      const b=file[i++]
      if(status===0xb0&&a===74)result.push([t,status&15,b])
    }
    assert.equal(i,end)
  }
  return result
}
test('SMF 0 and 1 preserve sub-tick offsets, chase across meters and avoid competing CCs',()=>{
  const p=S.make()
  p.chaining=true;p.chain='AB';p.timing=[{bar:1,tick:0,meter:'3/4'}]
  p.scenes[0][0].steps[0].note=48
  A.put(p,1,74,12345,50);A.put(p,1,74,288512,80)
  for(const format of [0,1]){
    assert.deepEqual(read(p,format),[[123,0,50],[2885,0,80]])
    assert.deepEqual(read(p,format,{from:2}),[[0,0,50],[5,0,80]])
    assert.deepEqual(read(p,format,{to:1}),[[123,0,50]])
  }
  p.mix[0].mute=true
  assert.deepEqual(read(p,1),[])
})
