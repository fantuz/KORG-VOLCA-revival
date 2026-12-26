'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {player}=require('./ports.js')
test('an output still draining the last gate and Stop keeps them once, including at the deadline',()=>{
  for(const offset of [-50,0,100])for(const delta of [0,1,80])for(const follows of [true,false]){
    let now=0,clears=0
    const pending=[],port={send(data,at=now){pending.push({at,data})},clear(){pending.length=0;clears++}}
    const plan={length:768,events:[{at:0,data:[224,0,72]},{at:0,data:[144,60,80]},{at:768,data:[128,60,0]}]}
    const take={steps:2,launches:[]}
    const midi=player(port,plan,()=>now,{offset,...(follows?{follower:take}:{replay:take,clock:true})})
    midi.advance(0,240,50,2)
    now=175+offset
    const last=pending.filter(e=>e.at===now)
    assert.deepEqual(last.map(e=>e.data[0]),follows?[128,224]:[128,224,252])
    pending.splice(0,pending.length,...last)
    now+=delta
    midi.stop()
    midi.stop()
    assert.equal(clears,0)
    assert.deepEqual(pending,last)
  }
})
function output(offset,repeat=false){
  let wall=0
  const sent=[],port={send:(data,at=wall)=>sent.push([at,...data])}
  const on=at=>({at,data:[144,60,80]}),off=at=>({at,data:[128,60,0]})
  const midi=player(port,{length:768,events:repeat?[on(0),off(3),on(4),off(768)]:[on(0),off(768)]},
    ()=>wall,{follower:{steps:32,launches:[]},offset})
  return {midi,port,sent,advance(pulse,time,bpm){wall=time;midi.advance(pulse/6,bpm,time,32)}}
}
test('Stop pairs the last queued retrigger once on an output without cancellation',()=>{
  const {midi,advance,sent}=output(100,true)
  advance(0,0,240)
  advance(1,625/60,240)
  midi.stop()
  midi.stop()
  assert.deepEqual(sent.map(e=>e[1]),[144,128,144,128])
  assert.equal(sent[2][0],sent[3][0])
})
test('a follower without clear keeps sustain across tempo changes and releases once on Stop',()=>{
  for(const offset of [-50,0,100]){
    const {midi,advance,sent}=output(offset)
    for(let i=0;i<36;i++)advance(i,i<24?i*25:600+(i-24)*12.5,i<24?100:200)
    assert.equal(midi.releaseState,'pending')
    assert.deepEqual(sent.map(e=>e[1]),[144])
    midi.stop()
    assert.deepEqual(sent.at(-1),[737.5,128,60,0])
    assert.equal(midi.releaseState,'')
  }
})
test('no old gate is sent to a disconnected or reselected port',()=>{
  const {midi,port,advance,sent}=output(0)
  advance(0,0,120)
  port.state='disconnected'
  midi.stop()
  port.state='connected'
  midi.stop()
  assert.equal(sent.length,1)
})
