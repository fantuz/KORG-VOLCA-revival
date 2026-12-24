'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {player}=require('./ports')
function simulate({overdub=true,clear=true,clock=true,offset=0,events=[]}={}){
  const sent=[],delivered=[]
  let wall=0
  const port={send(data,stamp=wall){sent.push({data,stamp})}}
  if(clear)port.clear=()=>{flush();sent.length=0}
  function flush(){
    for(const e of sent)if(e.stamp<=wall)delivered.push(e)
    for(let i=sent.length-1;i>=0;i--)if(sent[i].stamp<=wall)sent.splice(i,1)
  }
  const p=player(port,{events,length:768},()=>wall,{clock,overdub,offset})
  const wake=(time,ref=time)=>{wall=time;flush();p.advance(time*192/15000,192,ref)}
  return {p,wake,sent,delivered,flush}
}

test('same callbacks at 192 BPM avoid a lost pulse after the short overdub stall',()=>{
  for(const [overdub,clear,lead,restarts] of [[false,true,25,1],[true,false,25,1],[true,true,50,0]]){
    const {p,wake,sent,delivered}=simulate({overdub,clear})
    for(const time of [0,52,64,76])wake(time,time+5)
    const r=p.history()
    assert.deepEqual([r.leadMs,r.restarts,r.maxGapMs],[lead,restarts,52])
    if(restarts){
      const e=r.incidents[0]
      assert.equal(e.reason,'late pulse')
      assert.deepEqual(e.wakes.map(w=>w.gapMs),[null,52])
      assert.ok(e.wakes[1].pulseMarginMs<0)
    }else{
      const pulses=[...delivered,...sent].filter(e=>e.data[0]===248)
      assert.ok(pulses.length>8)
      pulses.forEach((e,i)=>assert.ok(Math.abs(e.stamp-5-i*2500/192)<.001))
    }
  }
})

test('a longer pause resynchronizes once with no burst, and retains only bounded anonymous timings',()=>{
  const {p,wake,sent,delivered}=simulate()
  wake(0);wake(12);wake(24);wake(36)
  p.revise({length:768,events:[]})
  wake(120);wake(132)
  const first=p.history().incidents[0]
  assert.deepEqual(first.wakes.map(w=>w.gapMs),[12,12,12,84])
  assert.equal(first.editWaiting,true)
  assert.equal(first.reason,'gap')
  const joined=[...delivered,...sent].filter(e=>e.stamp>=120)
  assert.deepEqual(joined.slice(0,4).map(e=>e.data[0]),[252,242,251,248])
  assert.ok(joined[3].stamp>=156.25)
  for(let n=1;n<=20;n++){wake(132+n*125);wake(144+n*125)}
  const r=p.history()
  assert.equal(r.incidents.length,8)
  assert.equal(r.incidents.at(-1).index,r.restarts)
  for(const e of r.incidents)for(const w of e.wakes)
    assert.deepEqual(Object.keys(w),['gapMs','pulseMarginMs','queuedMs'])
  r.incidents[0].wakes[0].gapMs=999
  assert.notEqual(p.history().incidents[0].wakes[0].gapMs,999)
})

test('revise beyond committed events, then Stop clears scheduled notes, attacks and clock',()=>{
  const attack={at:12,data:[144,65,89]}
  const {p,wake,sent,delivered,flush}=simulate({events:[attack]})
  wake(0)
  p.revise({events:[{...attack,data:[144,66,89]}],length:768})
  wake(10)
  const gates=sent.filter(e=>e.data[0]===144)
  assert.deepEqual(gates.map(e=>e.data[1]),[65,66])
  assert.ok(gates[1].stamp>50)
  p.stop();flush()
  assert.equal(sent.length,0)
  assert.equal(delivered.filter(e=>e.data[0]===144).length,0)
  assert.equal(delivered.filter(e=>e.data[0]===252).length,1)
  assert.equal(simulate({clock:false}).p.history(),null)
})
