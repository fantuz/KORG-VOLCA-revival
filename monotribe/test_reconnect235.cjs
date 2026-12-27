'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {device}=require('./clock.js')
function rig(type){
  const access=new EventTarget(),messages=[],losses=[]
  const collection=access[type+'s']=new Map()
  function port(id='1',name='Bridge'){
    const p=Object.assign(new EventTarget(),{id,name,manufacturer:'Test',state:'connected',
      opens:0,clears:0,connection:'closed',
      async open(){this.opens++;this.connection='open'},
      async close(){this.connection='closed'},
      clear(){this.clears++}})
    collection.set(id,p)
    return p
  }
  let choices=[]
  const make=()=>device(type,{ports:list=>{choices=list},receive:e=>messages.push(e),
    detach:lost=>losses.push(lost)},{navigator:{requestMIDIAccess:async()=>access}})
  return {link:make(),make,port,access,losses,messages,choices:()=>choices}
}
const update=p=>p.dispatchEvent(new Event('statechange'))
for(const type of ['input','output'])test(type+' loss, pending reconnect and same-id replacement stay disarmed',async()=>{
  const {link,port,access,losses,choices,messages}=rig(type),p=port()
  await link.enable()
  await link.select('1')
  p.connection='pending'
  update(p)
  assert.equal(link.selected,'')
  assert.equal(p.clears,Number(type==='output'))
  p.dispatchEvent(new Event('midimessage'))
  assert.deepEqual(messages,[])
  const next=port()
  update(access)
  assert.equal(choices()[0].returned,true)
  assert.equal(next.opens,0)
  const dup=port('2')
  update(access)
  assert.ok(!choices().some(x=>x.returned))
  dup.state='disconnected'
  next.manufacturer='Other'
  update(access)
  assert.ok(!choices()[0].returned)
  next.manufacturer='Test'
  await link.select('1')
  update(p)
  assert.equal(link.selected,'1')
  port()
  assert.equal(link.check(),false)
  assert.deepEqual(losses,[true,true])
})
test('a late open never supersedes the reconnect and pending is not a usable output',async()=>{
  const {link,port,access}=rig('output'),old=port()
  await link.enable()
  let resolve
  old.open=()=>new Promise(r=>{resolve=r})
  const late=link.select('1'),fresh=port()
  update(access)
  await link.select('1')
  resolve()
  assert.equal(await late,false)
  assert.equal(link.port,fresh)
  fresh.open=async()=>{fresh.connection='pending'}
  await assert.rejects(link.select('1'),/disconnected/)
  assert.equal(link.selected,'')
})
test('notes and clock sharing one input detach once each and require separate rearm',async()=>{
  const {link,make,port,losses,messages}=rig('input'),other=make(),p=port()
  for(const route of [link,other]){await route.enable();await route.select('1')}
  p.connection='pending'
  update(p)
  assert.deepEqual(losses,[true,true])
  await other.select('1')
  p.dispatchEvent(new Event('midimessage'))
  assert.equal(messages.length,1)
  assert.equal(link.selected,'')
})
