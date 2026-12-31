// Simulated receiver, same pitch before and after a transport interruption.
// Detached queues may survive in an adapter. No pending send is assumed heard.
'use strict'
const assert=require('node:assert/strict')
const {device}=require('./clock')
const {player,restartGuard}=require('./ports')
async function trial(pulse,cancellable,action,policy='drain',control=false,changed=false){
  let wall=0,held=false,duplicates=0,truncated=0,waiting=false,manualRelease=false,detached=false
  const heard=[],queue=[],safety=restartGuard(()=>wall)
  const port=Object.assign(new EventTarget(),{id:'old',name:'Test',state:'connected',connection:'closed',
    async open(){this.connection='open'},async close(){this.connection='closed'},
    send(data,at=wall){
      assert.equal(this.connection,'open','no send to a detached port')
      queue.push({status:data[0]>>4,at})
      queue.sort((a,b)=>a.at-b.at)
    }})
  function tick(time){
    wall=time
    while(queue[0]?.at<=wall){
      const {status,at}=queue.shift()
      if(status===8){
        if(!held)duplicates++
        if(waiting)truncated++
        held=false
      }else if(status===9)held=true
      heard.push([status,at])
    }
  }
  if(cancellable)port.clear=()=>{
    tick(wall)
    if(!(policy==='retain'&&port.connection==='pending'))queue.length=0
  }
  const access=Object.assign(new EventTarget(),{outputs:new Map([[port.id,port]])})
  const link=device('output',{ports(){},detach(lost,p,queueState){
    if(!lost)return
    detached=true
    safety.remember(output.stop(true),queueState)
  }},{navigator:{requestMIDIAccess:async()=>access}})
  await link.enable()
  await link.select(port.id)
  const score={events:[{at:0,data:[144,60,92]}],length:1536}
  const follower={steps:61,launches:[{at:40,slot:1}]}
  const output=player(port,score,()=>wall,{follower})
  const period=2500/156
  for(let k=0;k<=pulse;k++){
    tick(k*period)
    output.advance(k/6,156,wall,61)
    if(k===190)output.scene(40,0)
    tick(wall)
  }
  assert.ok(held)
  const before=output.releaseCounts()
  if(action==='disconnect'){
    port.connection='pending'
    port.dispatchEvent(new Event('statechange'))
    assert.ok(detached)
    assert.equal(link.selected,'')
    if(policy==='discard')queue.length=0
    const sent=queue.length
    if(changed){
      access.outputs.delete(port.id)
      port.id='new'
      access.outputs.set(port.id,port)
    }
    port.connection='closed'
    access.dispatchEvent(new Event('statechange'))
    assert.equal(link.selected,'')
    await link.select(port.id)
    assert.equal(queue.length,sent,'reconnection must not play anything')
  }else{
    if(action==='loss')tick(wall+2000)
    safety.remember(output.stop())
  }
  tick(wall)
  const wait=safety.remaining(port.id)
  assert.equal(safety.remaining('another-output'),action==='disconnect'?wait:0)
  if(wait&&!control){
    tick(wall+wait-1)
    assert.equal(safety.remaining(port.id),1)
    tick(wall+1)
  }
  if(!control){
    assert.equal(safety.remaining(port.id),0)
    assert.equal(queue.length,0)
  }
  if(held){
    assert.equal(action,'disconnect')
    // Explicitly model a musician clearing a stuck key on the receiver.
    // Neither the app nor the simulation sends unsolicited recovery notes.
    manualRelease=true
    held=false
  }
  const next=player(port,score,()=>wall,{follower})
  next.advance(0,156,wall,61)
  tick(wall)
  assert.ok(held)
  waiting=true
  tick(wall+(policy==='retain'?260:100))
  assert.equal(held,!control)
  waiting=false
  next.stop()
  tick(wall)
  assert.ok(!held)
  assert.equal(truncated,Number(control))
  assert.equal(heard.filter(([s])=>s===9).length,2)
  return {pulse,cancellable,action,policy,control,changed,before,wait,manualRelease,duplicates,truncated}
}
async function matrix(){
  const results=[]
  for(const pulse of [215,239])for(const clear of [true,false]){
    for(const action of ['loss','stop','disconnect'])results.push(await trial(pulse,clear,action))
    results.push(await trial(pulse,clear,'disconnect','discard'))
  }
  for(const action of ['stop','disconnect'])results.push(await trial(239,false,action,'drain',true))
  return results
}
if(require.main===module)matrix().then(rows=>console.log(JSON.stringify(rows))).catch(e=>{console.error(e);process.exitCode=1})
async function reconnect(){
  const rows=[]
  for(const changed of [false,true])for(const pulse of [215,239])for(const cancellable of [true,false]){
    for(const policy of ['retain','discard'])
      rows.push(await trial(pulse,cancellable,'disconnect',policy,false,changed))
    if(cancellable||pulse===239)rows.push(await trial(pulse,cancellable,'disconnect','retain',true,changed))
  }
  return rows
}
module.exports={matrix,reconnect}
