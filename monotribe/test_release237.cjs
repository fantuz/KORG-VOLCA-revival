'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {player}=require('./ports.js')
const on=[148,61,95],off=[132,61,0]
for(const mode of ['clear','missing','throws'])for(const overdub of [true,false])
  for(const end of [true,false])test('live Stop · '+mode+' · overdub '+overdub+' · release already queued '+end,()=>{
    let wall=0
    const queue=[],port={send(data,at=wall){queue.push({data,at})}}
    if(mode!=='missing')port.clear=()=>{
      if(mode==='throws')throw Error('unavailable')
      queue.length=0
    }
    const events=[{at:0,data:on},{at:2,data:off},{at:2,data:on}]
    if(end)events.push({at:4,data:off})
    const out=player(port,{events,length:768},()=>wall,{clock:true,overdub,offset:40})
    out.advance(0,120,5)
    wall=10
    out.stop()
    const n=queue.length
    out.stop()
    assert.equal(queue.length,n)
    const future=queue.filter(e=>e.at>wall&&e.data[0]<240).sort((a,b)=>a.at-b.at)
    assert.deepEqual(future.map(e=>e.data),mode==='clear'?[]:[on,off,on,off])
    if(future.length)assert.equal(future[3].at-future[2].at>0,end)
    assert.deepEqual(out.releaseCounts(),{pending:0,queued:0})
  })
test('snapshot the gate counts before rejoining a live clock, detach never sends',()=>{
  let wall=0,sends=0
  const out=player({send(){sends++}},{events:[{at:0,data:on}],length:768},()=>wall,{clock:true,overdub:true})
  out.advance(0,120)
  wall=250
  out.advance(2,120)
  const item=out.history().incidents[0]
  assert.deepEqual([item.open,item.queued],[1,0])
  const count=sends
  out.stop(true)
  assert.equal(sends,count)
})
