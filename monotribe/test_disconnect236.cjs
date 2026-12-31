'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {device}=require('./clock.js')
const {player}=require('./ports.js')

for(const follower of [true,false])for(const clear of ['requested','failed','unavailable']){
  test((follower?'follow':'send')+' · unplug before Note Off · cancellation '+clear,async()=>{
    let wall=0,report,output,clears=0
    const queue=[],received=[],cancelled=[]
    const port=Object.assign(new EventTarget(),{
      id:'test',name:'Synth',state:'connected',connection:'closed',
      async open(){this.connection='open'},async close(){this.connection='closed'},
      send(data,at=wall){queue.push({at,data})}
    })
    function deliver(){
      while(queue.length&&queue[0].at<=wall)received.push(queue.shift().data[0])
    }
    if(clear!=='unavailable')port.clear=()=>{
      clears++
      if(clear==='failed')throw Error('offline')
      cancelled.push(...queue.splice(0))
    }
    const access=Object.assign(new EventTarget(),{outputs:new Map([[port.id,port]])})
    const link=device('output',{ports(){},detach(lost,p,result){
      assert.ok(lost)
      assert.equal(p,port)
      report={...output.releaseCounts(),result}
      output.stop(true)
    }},{navigator:{requestMIDIAccess:async()=>access}})
    await link.enable()
    await link.select('test')
    const take={steps:2,launches:[]}
    const plan={length:768,events:[{at:0,data:[144,60,80]},{at:768,data:[128,60,0]}]}
    output=player(port,plan,()=>wall,follower?{follower:take}:{clock:true,replay:take})
    output.advance(0,240,50,2)
    // A port without clear() commits only 25 ms. Advance normally up
    // to 15 ms before the last release in every case.
    for(wall=50;wall<=160;wall+=5){
      output.advance((wall-50)/62.5,240,wall,2)
      deliver()
    }
    deliver()
    assert.equal(received.filter(n=>n===144).length,1)
    assert.deepEqual(output.releaseCounts(),{pending:0,queued:1})
    port.connection='pending'
    port.dispatchEvent(new Event('statechange'))
    assert.deepEqual(report,{pending:0,queued:1,result:clear})
    assert.equal(link.selected,'')
    assert.equal(clears,Number(clear!=='unavailable'))
    assert.deepEqual(output.releaseCounts(),{pending:0,queued:0})
    // This simulated receiver drains retained messages even while offline.
    // Another physical adapter could discard them instead.
    wall=400
    deliver()
    const count=xs=>xs.filter(n=>n===128).length
    assert.equal(count(cancelled.map(e=>e.data[0])),Number(clear==='requested'))
    assert.equal(count(received),Number(clear!=='requested'))
    if(follower)assert.ok(!received.some(n=>n>=240))
    port.connection='closed'
    access.dispatchEvent(new Event('statechange'))
    await link.select('test')
    assert.deepEqual(queue,[])
  })
}
test('live overdub distinguishes open sustains from queued releases, including when the route is replaced',()=>{
  let now=0
  const calls=[]
  const port={send(data,at){calls.push({data,at})}}
  const p=player(port,{length:768,events:[{at:0,data:[144,61,92]},
    {at:0,data:[145,64,91]},{at:4,data:[129,64,0]}]},()=>now,{overdub:true,clock:true})
  p.advance(0,240,0)
  assert.deepEqual(p.releaseCounts(),{pending:1,queued:1})
  now=12
  assert.deepEqual(p.releaseCounts(),{pending:1,queued:0})
  const before=calls.length
  p.stop(true)
  assert.equal(calls.length,before)
})
