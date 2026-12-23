// Only synthetic clocks, fake ports, and deterministic watchdog timers.
'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,rejects}=require('node:assert/strict')
const {create,device,inputStep,inputTime}=require('./clock.js')

function deferred() {
  let resolve,reject
  const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
  return {promise,resolve,reject}
}

test('capture timestamps respect the page clock and signed compensation can cross pulses',()=>{
  eq(inputTime(812,1000),812)
  for(const bad of [null,NaN,-1,Infinity,500,1500,1750000000000])eq(inputTime(bad,1000),1000)
  eq(inputStep(2,1000,120,1000,-50),1.6)
  eq(inputStep(2,1000,120,975,50),2.2)
  eq(inputStep(2,1000,120,1050,0),2+1/6)
  eq(inputStep(2,1000,120,1050,100),2+1/6+.8)
})
function port(id,name) {
  return {
    id,name,state:'connected',connection:'closed',opens:0,closes:0,
    async open() {this.opens++;this.connection='open';return this},
    async close() {this.closes++;this.connection='closed';return this}
  }
}
function fixture() {
  let time=0
  const events=[], lists=[], requests=[], timers=new Map()
  const a=port('one','First'), b=port('two','')
  const access={
    inputs:new Map([[a.id,a],[b.id,b]]),
    get outputs(){throw Error('Unexpected output access')}
  }
  const browser={
    performance:{now:()=>time},
    setTimeout(fn,delay){timers.set(fn,time+delay);return fn},
    clearTimeout(fn){timers.delete(fn)},
    navigator:{requestMIDIAccess(opts){requests.push(opts);return Promise.resolve(access)}}
  }
  const midi=create({event:e=>events.push(e),ports:items=>lists.push(items)},browser)
  async function connect(){
    eq(await midi.enable(),true)
    eq(await midi.select('one'),true)
  }
  function wait(ms,dispatch=true){
    time+=ms
    if(dispatch) for(const [fn,deadline] of timers) if(deadline<=time) {
      timers.delete(fn)
      fn()
    }
  }
  function send(data,stamp=time) {
    a.onmidimessage({data:new Uint8Array([data].flat()),timeStamp:stamp})
  }
  function clocks(n,tempo) {
    for(let i=0;i<n;i++) {
      wait(2500/tempo)
      send(0xf8)
    }
  }
  return {midi,connect,wait,send,clocks,events,lists,requests,access,a,b,timers,browser}
}

test('a gesture requests MIDI without SysEx, then a separate choice opens only one input',async()=>{
  const {midi,events,lists,requests,a,b,send,access}=fixture()
  eq([midi.enabled,midi.selected,midi.running],[false,'',false])
  eq(requests,[])
  await midi.enable()
  eq(requests,[{sysex:false,software:true}])
  eq(lists,[[{id:'one',name:'First'},{id:'two',name:'Input 2'}]])
  eq([a.opens,b.opens,midi.selected],[0,0,''])
  await midi.select(a.id)
  const stale=a.onmidimessage
  send(0xfa)
  await midi.select(b.id)
  eq([midi.selected,midi.running,a.closes,b.opens],[b.id,false,1,1])
  stale({data:[0xfa],timeStamp:0})
  eq(events.map(e=>e.type),['start','pause'])
  await midi.select('')
  eq([midi.selected,midi.enabled,b.closes],['',true,1])
  midi.close()
  eq(access.onstatechange,null)
  eq(lists.at(-1),[])
  eq(midi.enabled,false)
})

test('SPP locates sixteenths, Start resets, Stop and Continue preserve partial steps',async()=>{
  const {midi,connect,events,clocks,send}=fixture()
  await connect()
  clocks(25,100)
  eq(events,[])
  send([0xf2,17,1])
  send(0xfb)
  send(0xf8)
  eq(events.map(e=>[e.type,e.position,e.bpm]),[
    ['locate',145,100],['continue',145,100],['tick',145,100]
  ])
  clocks(7,100)
  eq(events.at(-1).position,145+7/6)
  send([0xf2,0,0])
  send(0xfa)
  send(0xfb)
  eq(events.length,10)
  send(0xfc)
  clocks(24,120)
  eq(events.at(-1).type,'stop')
  send(0xfb)
  clocks(1,120)
  eq(events.at(-1).position,145+8/6)
  eq(events.at(-1).bpm,120)
  midi.pause()
  send([0xf2,127,127])
  eq(events.at(-1).position,16383)
  send(0xfa)
  eq(midi.running,true)
  clocks(25,120)
  eq(events.slice(-25).map(e=>e.position),Array.from({length:25},(_,i)=>i/6))
  send(0xff)
  eq(midi.running,false)
  eq(events.at(-1).position,0)
  midi.close()
})

test('the estimator handles timestamp jitter, tempo changes, duplicate times and long sequences',async()=>{
  const {connect,send,wait,events,clocks}=fixture()
  await connect()
  send(0xfa)
  for (let i=0;i<40;i++) {
    wait(2500/120)
    send(0xf8,Math.round(i*2500/120)+(i===35?11:0))
  }
  ok(Math.abs(events.at(-1).bpm-120)<.6)
  for(const tempo of [240,40,137,92,192,120]){
    clocks(14,tempo)
    eq(events.at(-1).bpm,tempo)
  }
  for(let i=0;i<15;i++) send(0xf8)
  eq(events.at(-1).bpm,120)
  clocks(6*560,120)
  eq(events.at(-1).position,(40+6*14+15-1)/6+560)
  ok(events.filter(e=>e.bpm!==null).every(e=>e.bpm>=40&&e.bpm<=240))
  eq(events.length,1+40+6*14+15+6*560)
})

test('millisecond timestamps shared by pairs of clock pulses retain their full phase',async()=>{
  for(const tempo of [40,80,120,137,240]){
    const {connect,send,events}=fixture()
    await connect()
    send(0xfa)
    for(let i=0;i<96;i++) send(0xf8,Math.round(Math.floor(i/2)*2*2500/tempo))
    eq(events.at(-1).position,95/6)
    for(const {bpm} of events.slice(25)) ok(Math.abs(bpm-tempo)<2)
  }
})

test('clock loss stops once, including before the first pulse, during a stall and on local pause',async()=>{
  const {midi,connect,send,wait,events,timers,clocks}=fixture()
  await connect()
  send(0xfa)
  wait(249)
  eq(midi.running,true)
  wait(1)
  eq([midi.running,events.at(-1).type,timers.size],[false,'loss',0])
  clocks(50,240)
  eq(events.length,2)
  send(0xfb)
  clocks(7,40)
  wait(270,false)
  send(0xf8)
  eq([midi.running,events.at(-1).type,events.at(-1).position],[false,'loss',7/6])
  send(0xfb)
  clocks(1,80)
  eq(events.at(-1).position,7/6)
  midi.pause()
  wait(300)
  clocks(10,100)
  eq(events.at(-1).type,'pause')
  send(0xfa,4000)
  send(0xf8,4400)
  eq(events.at(-1).type,'loss')
  eq(timers.size,0)
})

test('a disconnected input never auto-resumes, even on reuse of its ID or a late event',async()=>{
  const {midi,connect,access,a,send,events,lists,timers}=fixture()
  await connect()
  send(0xfa)
  const stale=a.onmidimessage
  a.state='disconnected'
  send(0xf8) // disconnected before statechange arrives
  access.onstatechange()
  eq([midi.selected,a.onmidimessage,midi.running,timers.size],['',null,false,0])
  eq(lists.at(-1).map(p=>p.id),['two'])
  const replacement=port(a.id,a.name)
  access.inputs.set(a.id,replacement)
  access.onstatechange()
  eq([midi.selected,replacement.opens],['',0])
  stale({data:[0xfa]})
  eq(events.map(e=>e.type),['start','disconnect'])
  await midi.select(a.id)
  replacement.onmidimessage({data:[0xf8]})
  eq(midi.running,false)
  replacement.connection='closed'
  access.onstatechange()
  eq([midi.selected,events.at(-1).type],['','disconnect'])
})

test('permission denial, cancellation and missing Web MIDI never activate an input',async()=>{
  const {midi,browser,access,a}=fixture()
  const grant=deferred()
  browser.navigator.requestMIDIAccess=()=>grant.promise
  const pending=midi.enable()
  midi.close()
  grant.resolve(access)
  eq(await pending,false)
  eq([midi.enabled,a.opens,access.onstatechange],[false,0,undefined])
  browser.navigator.requestMIDIAccess=async()=>{throw Error('Denied')}
  await rejects(midi.enable(),/permission/)
  delete browser.navigator.requestMIDIAccess
  await rejects(midi.enable(),/unavailable/)
  eq(midi.enabled,false)
})

test('superseded port opens cannot reattach or close a fresh selection',async()=>{
  const {midi,a,b,access}=fixture()
  await midi.enable()
  const pending=deferred()
  a.open=()=>pending.promise
  const old=midi.select(a.id)
  await midi.select(b.id)
  a.open=async()=>{a.connection='open'}
  await midi.select(a.id)
  pending.resolve()
  eq(await old,false)
  eq([midi.selected,a.connection,typeof a.onmidimessage],[a.id,'open','function'])
  const removed=deferred()
  b.open=()=>removed.promise
  const request=midi.select(b.id)
  access.inputs.delete(b.id)
  access.onstatechange()
  removed.resolve()
  eq(await request,false)
  eq([midi.selected,b.onmidimessage],['',null])
  await rejects(midi.select('missing'),/available/)
  a.open=async()=>{throw Error('Unavailable')}
  await rejects(midi.select(a.id),/Could not open/)
  eq(midi.selected,'')
})

test('notes, CC, unrelated real-time and malformed messages cannot move the playhead',async()=>{
  const {connect,events,send}=fixture()
  await connect()
  for (const data of [[144,60,90],[176,1,20],[0xf2,0x80,0],[0xf2,0,0x80],[0xf2,100],
    [0xf0,1,0xf7],[0xfe],[0xfa,0xf8],[0xf2],[]]) send(data)
  eq(events,[])
})

test('clock and note listeners share one input until both have released it',async()=>{
  const {midi,browser,a,access,connect,events,send}=fixture()
  const notes=[]
  const link=device('input',{ports(){},receive:e=>notes.push(e.data[0]),detach(){}},browser)
  await connect()
  await link.enable()
  await link.select(a.id)
  send([144,60,127])
  send(0xfa)
  eq(notes,[144,0xfa])
  eq(events.at(-1).type,'start')
  link.close()
  send(0xf8)
  eq([a.closes,notes.length,events.at(-1).type],[0,2,'tick'])
  await link.enable()
  await link.select(a.id)
  midi.close()
  send(0xf8)
  eq([a.closes,notes.length,events.at(-1).type],[0,3,'pause'])
  a.state='disconnected'
  access.onstatechange()
  eq([link.selected,a.closes,a.onmidimessage],['',1,null])
  link.close()
  eq(access.onstatechange,null)
})

test('synthetic master-to-follower loopback decodes the transport, phase and tempo',async()=>{
  const {player,sequence}=require('./ports.js')
  for(const [position,bpm] of [[0,40],[258,137],[119,240]]){
    const {connect,midi,events,send,wait}=fixture()
    await connect()
    const messages=[]
    let wall=0
    const sink={clear(){},send(data,time=wall){messages.push({data,time})}}
    const master=player(sink,sequence([{index:0}],[]),()=>wall,{clock:true,offset:32})
    for(;wall<2000;wall+=12)master.advance(position+wall*bpm/15000,bpm,wall+5)
    wall=messages.at(-1).time+1
    master.stop()
    let previous=0
    for(const {data,time} of messages){
      wait(time-previous)
      send(data,time)
      previous=time
    }
    const ticks=events.filter(e=>e.type==='tick')
    eq(events.slice(0,position?2:1).map(e=>e.type),position?['locate','continue']:['start'])
    eq(ticks[0].position,position)
    eq(ticks.at(-1).position,(position*6+ticks.length-1)/6)
    eq(ticks.at(-1).bpm,bpm)
    eq(events.at(-1).type,'stop')
    eq(midi.running,false)
    midi.close()
  }
})
