// Deterministic Web MIDI monitoring, timestamps and releases. No drivers.
'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {routes,monitor,sequence,player}=require('./ports.js')
const {device}=require('./clock.js')

const frame=(index,notes=[],hits=[],unit='a',volume=127)=>({index,notes,hits,unit,volume})
const note=(tick,pitch,gate,tie=false,flux=false)=>({tick,pitch,gate,tie,flux})
const hit=(tick,part,level=127)=>({tick,part,level})
const messages=plan=>plan.events.map(({at,data})=>[at,...data])
const all=routes(5,9,true)

function fake(plan){
  let time=0
  const sent=[],port={
    state:'connected',connection:'open',clears:0,
    send(bytes,when){sent.push([when,...bytes])},
    clear(){this.clears++}
  }
  const output=player(port,plan,()=>time)
  function advance(position,bpm=120,stamp=position*15000/bpm){
    time=stamp
    output.advance(position,bpm)
  }
  return {advance,stop:output.stop,sent,port}
}

test('each enabled voice owns one channel and Off leaves the route empty',()=>{
  eq(all.map(l=>l.channel),[5,6,7,8,9,11,12,13])
  eq(routes(0,0,false),[])
  eq(routes(0,16,false),[{channel:16,unit:'b',part:'synth'}])
  throws(()=>routes(5,5,false),/different/)
  throws(()=>routes(1,11,true),/different/)
})

test('notes and Studio drums are filtered, and reset and panic release only held notes',()=>{
  const notes=[],input=monitor(e=>notes.push([e.unit,e.part,e.pitch,e.velocity,e.time]),()=>99)
  const send=(...data)=>input.receive({data,timeStamp:17},all)
  send(0x90,60,120)
  send(0xf8)
  send(0x94,60,140)
  send(0x94,62,0)
  send(0x94,62)
  send(0x95,38,65)
  eq(notes,[])
  send(0x94,60,114)
  send(0x98,64,55)
  send(0x94,60,0)
  send(0x95,36,65)
  send(0x85,36,43)
  send(0x9b,38,27)
  send(0x9c,42,22)
  send(0xbb,123,0)
  send(0xbc,120,0)
  send(0xff)
  input.release()
  eq(notes,[
    ['a','synth',60,114,17],['b','synth',64,55,17],['a','synth',60,0,17],
    ['a','kick',36,65,17],['a','kick',36,0,17],['b','snare',38,27,17],
    ['b','hat',42,22,17],['b','snare',38,0,99],['b','hat',42,0,99],['b','synth',64,0,99]
  ])
})

test('input bend follows the original key per synth, including a wheel moved before a note',()=>{
  const notes=[],input=monitor(e=>notes.push([e.pitch,e.bend,!!e.move,e.velocity]),()=>0)
  const send=(...data)=>input.receive({data},all)
  send(0xe4,0,112)
  send(0x94,61,90)
  send(0x98,57,10)
  send(0xe4,0,0)
  send(0xb4,121,0)
  send(0x84,61,0)
  send(0xe4,127,127)
  input.release()
  send(0x94,61,80)
  eq(notes,[[61,150,false,90],[57,0,false,10],[61,-200,true,90],[61,0,true,90],
    [61,0,false,0],[57,0,false,0],[61,0,false,80]])
})

test('loop origin, cross-step ties, volume, muted channels and all drum rolls survive compilation',()=>{
  const frames=[
    frame(32,[note(0,60,24)],[hit(0,'kick'),hit(0,'snare',96),hit(1,'kick',77)]),
    frame(32,[note(0,60,1)],[hit(0,'hat',45)],'b',64),
    frame(33,[note(0,60,12,true),note(12,61,12)]),
    frame(34,[note(0,61,24,true)],[],'a',0),
    frame(35,[note(0,61,24,true)])
  ]
  const plan=sequence(frames,all)
  eq(plan.length,96)
  eq(messages(plan),[
    [0,148,60,96],[0,149,36,127],[0,150,38,96],[0,152,60,48],[0,156,42,45],
    [1,133,36,0],[1,134,38,0],[1,136,60,0],[1,140,42,0],
    [1,149,36,77],[2,133,36,0],
    [36,132,60,0],[36,148,61,86],[48,132,61,0],[72,148,61,96],[96,132,61,0]
  ])
  eq(messages(sequence(frames,routes(0,1,false))),[[0,144,60,48],[1,128,60,0]])
})

test('Flux slides under a held key, re-anchors outside two semitones and centers the wheel',()=>{
  const frames=[frame(0,[
    note(0,60.25,10,false,true),note(10,62,8,true,true),note(18,64.75,6,true,true)
  ]),frame(1,[note(0,63,4,true,true),note(4,65,20,false,true)])]
  eq(messages(sequence(frames,all)),[
    [0,228,0,72],[0,148,60,96],[10,228,127,127],[18,132,60,0],
    [18,228,0,64],[18,228,0,56],[18,148,65,96],[24,228,0,0],
    [28,132,65,0],[28,228,0,64],[28,148,65,96],[48,132,65,0]
  ])
})

test('clock pulses and 12 ms polls both schedule dense rolls once across repeated loops',()=>{
  const rolls=Array.from({length:24},(_,tick)=>hit(tick,'snare'))
  const plan=sequence([frame(0,[],rolls)],all)
  for(const bpm of [40,120,240])for(const interval of [12,2500/bpm]){
    const {sent,advance}=fake(plan)
    for(let time=0;time<1000;time+=interval){
      advance(time*bpm/15000,bpm,time)
      advance(time*bpm/15000,bpm,time)
    }
    const attacks=sent.filter(row=>row[1]===150)
    ok(attacks.length>=Math.floor(1000*bpm/625))
    attacks.forEach(([time],i)=>ok(Math.abs(time-i*625/bpm)<1e-6))
    for(let i=1;i<sent.length;i+=2)eq(sent[i].slice(1),[134,38,0])
  }
})

test('a locate exactly on a release boundary never replays the old key',()=>{
  const plan=sequence([frame(0,[note(0,64.5,24,false,true)],[hit(23,'kick')]),
    frame(1,[note(0,66,24)],[hit(0,'snare')])],all)
  const {advance,sent}=fake(plan)
  advance(1)
  eq(sent.map(row=>row.slice(1)),[[148,66,96],[150,38,127],[134,38,0]])
})

test('song position, stalls and backwards seeks chase only sounding gates',()=>{
  const plan=sequence([frame(0,[note(0,64,24)]),frame(1,[note(0,64.5,24,true,true)])],all)
  const {advance,sent,port}=fake(plan)
  advance(101.5)
  eq(sent,[[12687.5,228,0,80],[12687.5,148,64,96]])
  sent.length=0
  advance(400)
  eq(port.clears,1)
  eq(sent,[[undefined,132,64,0],[undefined,228,0,64],[50000,148,64,96]])
  sent.length=0
  advance(0)
  eq(port.clears,2)
  eq(sent,[[undefined,132,64,0],[0,148,64,96]])
})

test('stop clears pending sends and releases active notes and bends even with a queued note-off',()=>{
  const plan=sequence([frame(0,[note(0,61.5,4,false,true)],[hit(0,'kick')])],all)
  const {advance,stop,sent,port}=fake(plan)
  advance(0)
  ok(sent.some(([time,status])=>time>0&&status===132))
  sent.length=0
  stop()
  eq(port.clears,1)
  eq(sent,[[undefined,132,62,0],[undefined,133,36,0],[undefined,228,0,64]])
  port.state='disconnected'
  advance(0)
  stop()
  eq(port.clears,1)
  eq(sent.length,3)
})

test('a late output open cannot steal a connection or auto-select a replacement',async()=>{
  const grant=new EventTarget(), a={id:'a',state:'connected',close(){}}
  const b={id:'b',state:'connected',open(){},close(){}}
  const browser={navigator:{requestMIDIAccess:async()=>grant}}
  grant.outputs=new Map([['a',a],['b',b]])
  const lost=[]
  const link=device('output',{ports(){},detach:(gone,port)=>lost.push([gone,port.id])},browser)
  await link.enable()
  let complete
  a.open=()=>new Promise(resolve=>{complete=resolve})
  const pending=link.select('a')
  await link.select('b')
  complete()
  eq(await pending,false)
  eq(link.port,b)
  grant.outputs.set('b',{...b})
  grant.dispatchEvent(new Event('statechange'))
  eq(link.port,null)
  eq(lost,[[false,'a'],[true,'b']])
  link.close()
})
