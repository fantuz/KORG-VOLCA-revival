// Node only. No browser or physical MIDI connection.
'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./midi.js')
require('./ports.js')

function fixture(){
  const events=[],pending=[],sent=[],calls=[]
  const input={id:'in',state:'connected',close(){calls.push('input closed')}}
  const output={id:'out',state:'connected',
    send(data,time){
      if(time===undefined)sent.push(data)
      else pending.push({data,time})
    },
    clear(){calls.push('clear');pending.length=0},
    close(){calls.push('output closed')}
  }
  const access={inputs:new Map([['in',input]]),outputs:new Map([['out',output]])}
  const actions=['note','release','program','control','lost','ports','transport']
  const live=new LiveMidi(Object.fromEntries(actions.map(name=>[name,(...args)=>events.push([name,...args])])))
  live.access=access
  const rx=(data,time=0)=>input.onmidimessage({data:new Uint8Array(data),timeStamp:time})
  const hit=(i=0,pitch=43,at=performance.now()+1000)=>live.hit(i,
    {note:pitch,offset:3,velocity:77,gate:6},Score.make().mix[i],at,5)
  return {live,rx,hit,input,output,pending,sent,events,calls,access}
}

const routes=()=>[16,15,14,13,12,11,10,9,8,7,6,5,4,3]

test('clock pulses and delayed Keys release integrate a tempo event inside one step',()=>{
  const {live,pending}=fixture()
  live.connect('','out','send',true)
  const p=Score.make()
  p.timing=[{bar:1,tick:12,us:1000000}]
  const map=Score.timeline(p)
  const elapsed=t=>map.secondsAt(t)*1000
  live.start(false,0)
  live.tick(0,elapsed)
  live.hit(3,{note:65,offset:6,gate:18,velocity:90},p.mix[3],0,elapsed)
  assert.deepEqual(pending.slice(1,7).map(x=>Math.round(x.time*1000)),
    [0,20833,41667,62500,104167,145833])
  assert.deepEqual(pending.slice(-2).map(x=>x.time),[31.25,187.5])
})

test('validates unique channels before replacing live routes and owns a copy',()=>{
  const {live,rx,events,calls}=fixture()
  const map=routes()
  live.connect('in','','internal',false,false,map)
  map[0]=1
  assert.deepEqual(live.channels,routes())
  for(const bad of [null,[],Array(14),Array(14).fill(3),routes().slice(1),
    ...[0,-1,17,1.5,'2',true].map(v=>[v,...routes().slice(1)])]){
    assert.throws(()=>live.connect('in','out','send',true,true,bad),/channels/)
  }
  assert.throws(()=>live.connect('in','','send',false,false))
  assert.throws(()=>live.connect('','out','follow',true,false))
  assert.throws(()=>live.connect('','out','internal',false,true))
  assert.throws(()=>live.connect('','out','other',false,false))
  rx([0x9f,60,77],5)
  assert.deepEqual(events,[['note',0,60,77,5]])
  assert.deepEqual(calls,[])
})

test('all 23 parts receive the same logical note and timbre assignments they transmit',()=>{
  const {live,pending,hit,events,rx}=fixture()
  live.connect('in','out','internal',true,true,routes())
  for(const [i,t] of Score.tracks.entries()){
    const time=performance.now()+500
    const before=pending.length
    hit(i,t.pitch,time)
    const messages=pending.slice(before)
    const [logical,pitch]=MidiFile.route(i,t.pitch)
    assert.equal(MidiFile.inverse(logical,pitch),i)
    const wire=routes()[logical]-1
    assert.deepEqual(messages.slice(-2),[
      {data:[0x90|wire,pitch,77],time:time+15},
      {data:[0x80|wire,pitch,0],time:time+45}
    ])
    const len=pending.length
    for(const {data,time} of messages)rx(data,time)
    assert.equal(pending.length,len,'Input must never echo')
    const [cutoff,color,decay,on,off]=events.slice(-5)
    assert.deepEqual([cutoff,color,decay].map(row=>[row[0],row[1],row[5],row[6]]),
      ['cutoff','color','decay'].map(key=>['control',logical,i,key]))
    assert.deepEqual(on,['note',logical,pitch,77,time+15])
    assert.deepEqual(off,['release',logical,pitch,time+45])
    hit(i,t.pitch,time+100)
    assert.equal(pending.length,len+2,'Do not repeat unchanged CCs')
  }
  assert.equal(live.stats.tx,pending.length)
  assert.equal(live.stats.controlChanges,69)
  assert.equal(live.stats.noteOns,23)
})

test('input only, velocity-zero release, Program Change, CC, unmapped and malformed events',()=>{
  const {live,events,rx,pending}=fixture()
  live.connect('in','','internal',false,false,routes())
  rx([0x9f,0,0],1)
  rx([0xcf,127])
  rx([0xb6,29,0],2)
  assert.deepEqual(events,[['release',0,0,1],['program',0,127],['control',9,29,0,2,21,'cutoff']])
  for(const data of [[0x90,70,64],[0xc1,2],[0xbf,7,10],[0xcf,128],[0xcf,1,0],[0x9f,128,10],
    [0x8f,0,220],[0x9f,1],[0x9f,60,1,2],[0xf8,0],[0xf0,0xf7],[]])rx(data)
  assert.equal(events.length,3)
  assert.equal(live.stats.rx,15)
  assert.equal(live.stats.ignored,12)
  assert.equal(live.stats.programChanges,1)
  assert.deepEqual(pending,[])
})

test('clock jitter reports the last 24 intervals and resets between transport runs',()=>{
  const {live,rx,events}=fixture()
  live.connect('in','','follow',false,false)
  rx([0xf2,127,127],0);rx([0xfb],1)
  assert.deepEqual(events,[['transport',0xf2,0,16383],['transport',0xfb,1]])
  rx([0xf8],10);rx([0xf8],29)
  assert.equal(live.stats.jitterMs,null)
  rx([0xf8],50)
  assert.equal(live.stats.jitterMs,1)
  for(let i=1;i<=24;i++)rx([0xf8],50+20*i)
  assert.equal(live.stats.jitterMs,0)
  assert.equal(live.stats.clocks,27)
  rx([0xfc],560);rx([0xfa],600);rx([0xf8],610)
  assert.equal(live.stats.jitterMs,null)
  live.resetStats()
  assert.equal(live.stats.rx,0)
  assert.equal(live.stats.clocks,0)
})

test('panic clears queued attacks first and releases only the mapped pitches and running clock',()=>{
  const {live,hit,pending,sent,calls}=fixture()
  live.connect('','out','send',true,false,routes())
  const now=performance.now()
  live.start(false,now)
  live.tick(now,120)
  assert.deepEqual(pending.map(m=>m.data[0]),[0xfa,...Array(6).fill(0xf8)])
  hit(0,50);hit(0,50);hit(3,60)
  live.panic()
  assert.deepEqual(pending,[])
  assert.deepEqual(sent,[[0x8f,50,0],[0x8c,60,0],[0xfc]])
  assert.equal(live.started,false)
  assert.equal(live.stats.panics,1)
  live.silence();live.disconnect()
  assert.deepEqual(calls,['clear','output closed'])
})

test('re-timing silences notes without stopping a running clock, rerouting releases the old map',()=>{
  const {live,rx,hit,sent,input,events}=fixture()
  live.connect('in','out','send',true,true,routes())
  const stale=input.onmidimessage
  live.start(true,performance.now())
  hit()
  live.silence(false)
  assert.equal(live.started,true)
  assert.deepEqual(sent,[[0x8f,43,0]])
  hit(1,48)
  live.connect('in','out','internal',true,false)
  assert.deepEqual(sent.slice(-2),[[0x8e,48,0],[0xfc]])
  stale({data:[0x90,1,1],timeStamp:1})
  rx([0x90,1,1],2)
  assert.deepEqual(events,[['note',0,1,1,2]])
})

test('a failed scheduled Note Off still gets an immediate release before disarming',()=>{
  const {live,output,events,hit,pending,sent}=fixture()
  live.connect('in','out','follow',true,false)
  const send=output.send
  output.send=(data,time)=>{
    if(data[0]===0x80&&time!==undefined)throw Error('test')
    send(data,time)
  }
  hit()
  assert.equal(live.output,null)
  assert.equal(live.input,null)
  assert.equal(live.stats.errors,1)
  assert.deepEqual(pending,[])
  assert.deepEqual(sent,[[0x80,43,0]])
  assert.equal(events[0][0],'lost')
  assert.equal(events[0][2],true)
  assert.equal(live.sent.size,0)
})

test('permanent sends and queue failures disarm without recursion',()=>{
  const {live,output,events,hit}=fixture()
  live.connect('','out','send',true,false)
  live.start(false,performance.now())
  hit()
  output.clear=()=>{throw Error('queue unavailable')}
  output.send=()=>{throw Error('port unavailable')}
  live.silence()
  assert.equal(events.length,1)
  assert.equal(live.output,null)
  assert.equal(live.started,false)
  assert.equal(live.stats.errors,3)
  assert.equal(live.stats.disconnects,1)
})

test('loss of the selected input also cancels queued output and rejects stale events',async()=>{
  const {live,input,output,access,events,sent,pending,hit}=fixture()
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    requestMIDIAccess:async opts=>{assert.deepEqual(opts,{sysex:false});return access}
  }})
  try{
    await live.enable()
    live.connect('in','out','follow',true,false)
    const stale=input.onmidimessage
    hit()
    input.state='disconnected'
    access.onstatechange()
    stale({data:[0x90,43,127],timeStamp:10})
    assert.deepEqual(events.map(e=>e[0]),['ports','lost','ports'])
    assert.equal(live.stats.disconnects,1)
    assert.deepEqual(sent,[[0x80,43,0]])
    assert.deepEqual(pending,[])
    assert.equal(input.onmidimessage,null)
    assert.throws(()=>live.connect('in','out','follow',true,false))
    live.connect('','out','send',true,false)
    live.start(false,performance.now())
    output.state='disconnected'
    access.onstatechange()
    assert.equal(live.stats.disconnects,2)
    assert.equal(live.started,false)
    assert.deepEqual(pending,[])
    assert.deepEqual(sent,[[0x80,43,0]])
  }finally{
    if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor)
    else delete globalThis.navigator
  }
})
