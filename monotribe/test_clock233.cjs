'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {player}=require('./ports')
function rig(bpm,offset,{clear=true,overdub=true}={}){
  let wall=0
  const sent=[],port={send(data,stamp=wall){sent.push({data,stamp})}}
  if(clear)port.clear=()=>{for(let i=sent.length-1;i>=0;i--)if(sent[i].stamp>wall)sent.splice(i,1)}
  const clip={length:768,events:[{at:24,data:[144,60,80]},{at:30,data:[128,60,0]}]}
  const p=player(port,clip,()=>wall,{clock:true,offset,overdub})
  const origin=5+Math.max(0,-offset)
  function wake(time,tempo=bpm,shift=0){
    wall=time
    p.advance(time*bpm/15000,tempo,origin+time+shift)
  }
  wake(0)
  return {p,wake,clip,sent,origin:origin+offset}
}
test('regular 12 ms wakes preserve all pulse times and the first gate over 40 tempo/trim/queue cases',()=>{
  for(const bpm of [40,96,156,192,240])for(const offset of [-50,0,25,100])for(const clear of [false,true]){
    const {p,wake,sent,origin}=rig(bpm,offset,{clear})
    for(let i=12;i<=600;i+=12)wake(i)
    const r=p.history()
    assert.deepEqual([r.bpm,r.offsetMs,r.leadMs,r.restarts],[bpm,offset,clear?50:25,0])
    const pulses=sent.filter(x=>x.data[0]===248)
    assert.ok(pulses.length>=Math.floor(600*bpm/2500))
    pulses.forEach((x,i)=>assert.ok(Math.abs(x.stamp-origin-i*2500/bpm)<.001))
    for(const [status,tick] of [[144,24],[128,30]]){
      const notes=sent.filter(x=>x.data[0]===status)
      assert.equal(notes.length,1)
      assert.ok(Math.abs(notes[0].stamp-origin-tick*625/bpm)<.001)
    }
  }
})
test('a positive trim can cover a whole sixteenth with no skipped F8 or gate',()=>{
  for(const [bpm,offset,gap] of [[240,25,70],[192,50,85],[156,100,112]]){
    const {p,wake,sent,origin}=rig(bpm,offset)
    wake(gap)
    for(let i=12;i<=200;i+=12)wake(gap+i)
    const r=p.history()
    assert.deepEqual([r.coveredGaps,r.restarts],[1,0])
    assert.deepEqual(sent.filter(x=>x.data[0]!==248).map(x=>x.data[0]),[250,144,128])
    sent.filter(x=>x.data[0]===248).forEach((x,i)=>
      assert.ok(Math.abs(x.stamp-origin-i*2500/bpm)<.001))
  }
})
test('revision, clock jump, tempo change, missing clear and exhaustion retain the rejoin',()=>{
  for(const state of ['pending','locate','tempo','plain','uncancellable','empty','negative']){
    const {p,wake,clip}=rig(240,state==='negative'?-50:50,
      {clear:state!=='uncancellable',overdub:state!=='plain'})
    if(state==='pending')p.revise(clip)
    wake(state==='empty'?115:80,state==='tempo'?220:240,state==='locate'?15:0)
    assert.deepEqual([p.history().coveredGaps,p.history().restarts],[0,1],state)
  }
})
