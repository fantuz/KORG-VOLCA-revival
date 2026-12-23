// Deterministic Web MIDI monitoring, timestamps and releases. No drivers.
'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {routes,monitor,sequence,player,readReport,profiles}=require('./ports.js')
const {device}=require('./clock.js')

const frame=(index,notes=[],hits=[],unit='a',volume=127)=>({index,notes,hits,unit,volume})
const note=(tick,pitch,gate,tie=false,flux=false)=>({tick,pitch,gate,tie,flux})
const hit=(tick,part,level=127)=>({tick,part,level})
const messages=plan=>plan.events.map(({at,data})=>[at,...data])
const all=routes(5,9,true)

function fake(plan,options){
  let time=0
  const sent=[],port={
    state:'connected',connection:'open',clears:0,
    send(bytes,when){sent.push([when,...bytes])},
    clear(){this.clears++}
  }
  const output=player(port,plan,()=>time,options)
  function advance(position,bpm=120,stamp=position*15000/bpm,reference=stamp){
    time=stamp
    output.advance(position,bpm,reference)
  }
  return {advance,stop:output.stop,revise:output.revise,sent,port}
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

test('only the four automation controllers on enabled synth channels reach the CC callback',()=>{
  const captured=[],input=monitor(()=>{},()=>420,e=>captured.push(e))
  for(const data of [[180,1,22],[184,7,23],[180,11,24],[184,74,25],[182,74,26],
    [178,1,10],[181,11,15],[180,123,0],[180,101,1],[180,6,8],[180,1,128],[180,7,-1]])
    input.receive({data},all)
  eq(captured,[
    {unit:'a',cc:1,value:22,time:420},{unit:'b',cc:7,value:23,time:420},
    {unit:'a',cc:11,value:24,time:420},{unit:'b',cc:74,value:25,time:420}
  ])
})

test('CC output requires opt-in, follows synth lanes, precedes notes and chases automation on locate',()=>{
  const frames=[
    {...frame(32,[note(0,60,2)]),controls:[
      {tick:0,cc:74,value:64},{tick:1,cc:74,value:60},{tick:2,cc:11,value:80},
      {tick:3,cc:123,value:0},{tick:24,cc:1,value:0},{tick:1,cc:7,value:128}]},
    {...frame(32,[],[],'b',0),controls:[{tick:2,cc:1,value:0}]},
    {...frame(33,[note(0,64,20)]),controls:[{tick:0,cc:11,value:90}]}
  ]
  ok(sequence(frames,all).events.every(e=>e.data[0]>>4!==11))
  eq(messages(sequence(frames,routes(0,2,true),true)),[[2,177,1,0]])
  const plan=sequence(frames,all,true)
  eq(messages(plan),[
    [0,180,74,64],[0,148,60,96],[1,180,74,60],[2,132,60,0],
    [2,180,11,80],[2,184,1,0],[24,180,11,90],[24,148,64,96],[44,132,64,0]
  ])
  const {sent,advance}=fake(plan)
  advance(1)
  eq(sent.map(row=>row.slice(1)),[[180,74,60],[184,1,0],[180,11,90],[148,64,96]])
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

test('clock-only playback sends one Start, 24 pulses per quarter, then a single immediate Stop',()=>{
  const plan=sequence([frame(0)],[])
  for(const bpm of [40,120,137,240]){
    const {sent,advance,stop}=fake(plan,{clock:true})
    for(let time=0;time<2000;time+=12){
      advance(time*bpm/15000,bpm,time,time+5)
      advance(time*bpm/15000,bpm,time,time+5)
    }
    eq(sent.shift(),[4,250])
    for(const [i,[when,status]] of sent.entries()){
      eq(status,248)
      ok(Math.abs(when-5-i*2500/bpm)<1e-6)
    }
    ok(sent.length>=2000*bpm/2500)
    sent.length=0
    stop()
    stop()
    eq(sent,[[undefined,252]])
  }
})

test('resume and nonzero positions send a 14-bit SPP before Continue and the downbeat',()=>{
  for(const [position,resume,spp] of [[0,true,0],[257,false,257],[16383,false,16383],[16387,false,3]]){
    const plan=sequence(Array.from({length:8},(_,i)=>frame(i)),[])
    const {advance,sent}=fake(plan,{clock:true,resume})
    advance(position,120,position*125,position*125+5)
    eq(sent.slice(0,3).map(row=>row.slice(1)),[[242,spp&127,spp>>7],[251],[248]])
    eq(sent.slice(0,3).map(row=>row[0]),[3,4,5].map(ms=>position*125+ms))
  }
})

test('early and late compensation shifts clock and notes together, with a bounded first launch',()=>{
  const plan=sequence([frame(0,[note(0,60,4)])],all)
  for(const [offset,expected] of [[-100,-50],[-35,-35],[15,15],[140,100]]){
    const {advance,sent,stop}=fake(plan,{clock:true,offset})
    const lead=5+Math.max(0,-expected)
    advance(0,120,1000,1000+lead)
    const first=1000+lead+expected
    eq(sent.slice(0,3),[[first-1,250],[first,248],[first,148,60,96]])
    ok(Math.abs(sent[3][0]-first-2500/120)<1e-6)
    eq(sent[3].slice(1),[248])
    eq(sent[4],[sent[3][0],132,60,0])
    stop()
    eq(sent.slice(-2),[[undefined,252],[undefined,132,60,0]])
  }
  const {advance,sent}=fake(plan,{offset:-50})
  advance(0,120,2000)
  eq(sent[0],[2000,148,60,96])
  ok(sent.every(row=>row[0]>=2000))
})

test('a stall skips stale pulses and seeks at the next sixteenth before resuming',()=>{
  const {advance,sent,port}=fake(sequence([frame(0)],[]),{clock:true})
  advance(0)
  sent.length=0
  advance(.65)
  eq(sent,[[undefined,252]])
  eq(port.clears,1)
  advance(.9)
  eq(sent.slice(1),[[123,242,1,0],[124,251],[125,248]])
  sent.length=0
  advance(257)
  eq(sent.slice(0,4),[[undefined,252],[32125,242,1,2],[32126,251],[32127,248]])
})

test('live replacement preserves clock phase and releases the last old gate without clearing future pulses',()=>{
  const take=pitch=>sequence([frame(0,[note(0,pitch,24)])],all)
  const {advance,revise,sent,port}=fake(take(60),{clock:true,offset:35})
  advance(0)
  revise(take(64))
  for(let t=12;t<=240;t+=12)advance(t/125,120,t)
  eq(port.clears,0)
  const pulses=sent.filter(row=>row[1]===248)
  pulses.forEach(([when],i)=>ok(Math.abs(when-35-i*2500/120)<1e-6))
  ok(pulses.length>=12)
  eq(sent.filter(row=>row[1]>248),[[34,250]])
  const notes=sent.filter(row=>row[1]<240)
  eq(notes.slice(0,3).map(row=>row.slice(1)),[[148,60,96],[132,60,0],[148,64,96]])
  eq(notes[1][0],notes[2][0])
})

test('steady master clock filters block jitter without drifting away from the playhead',()=>{
  const {advance,sent}=fake(sequence([frame(0)],[]),{clock:true})
  for(let time=0;time<10000;time+=12){
    const audio=time*1.00008+(time===0?0:time%24?1.5:-1.5)
    advance(audio/125,120,time,time+5)
  }
  const pulses=sent.filter(row=>row[1]===248)
  for(let i=1;i<pulses.length;i++){
    ok(Math.abs(pulses[i][0]-pulses[i-1][0]-2500/120)<.2)
    ok(Math.abs((pulses[i][0]-5)*1.00008-i*2500/120)<.3)
  }
  ok(pulses.length>=480)
})

test('a revised loop preserves matching held keys, with or without outbound clock',()=>{
  for(const clock of [false,true]){
    const take=pitch=>sequence([frame(0,[note(0,pitch,24,false,true)])],all)
    const {advance,revise,sent,port}=fake(take(60.25),{clock,offset:25})
    advance(0)
    revise(take(60))
    advance(.1)
    eq(sent.filter(row=>[132,148].includes(row[1])).map(row=>row.slice(1)),[[148,60,96]])
    eq(sent.filter(row=>row[1]===228).at(-1).slice(1),[228,0,64])
    revise(take(62))
    advance(.2)
    eq(sent.filter(row=>[132,148].includes(row[1])).map(row=>row.slice(1)),
      [[148,60,96],[132,60,0],[148,62,96]])
    eq(port.clears,0)
  }
})

const report={
  format:'monotribe-offset/1',physical_restore:'unverified',synthetic:null,same_timebase:true,
  reference_port:'OUT',observed_port:'IN',reference_events:16,observed_events:16,matched_events:16,
  median_us:4000,jitter_mad_us:100,p95_abs_deviation_us:100,max_abs_deviation_us:100,
  drift_us:0,outliers:0,reasons:[],suggested_offset_ms:-4
}

test('the timing report uses the Python sign, half-away rounding and inclusive stability bounds',()=>{
  for(const [median_us,suggested_offset_ms] of [[-100000,100],[-3500,4],[-499.5,0],[0,0],[500,-1],[50000,-50]]){
    const result=readReport({...report,median_us,suggested_offset_ms,jitter_mad_us:1000,
      p95_abs_deviation_us:2000,max_abs_deviation_us:3000,drift_us:-1500})
    eq(result.offset,suggested_offset_ms)
    eq(result.synthetic,false)
  }
  eq(readReport({...report,synthetic:true}).synthetic,true)
})

test('incomplete, inconsistent and unstable reports cannot pass as usable calibration',()=>{
  for(const invalid of [
    {format:'monotribe-offset/2'},{synthetic:false},{synthetic:undefined},{physical_restore:'confirmed'},
    {observed_port:'UNKNOWN'},{same_timebase:1},{same_timebase:false},{reasons:['passage_too_short']},
    {reference_events:15},{matched_events:14,reference_events:14,observed_events:14},
    {matched_events:17,reference_events:17,observed_events:17},{observed_events:18},
    {outliers:1},{drift_us:1501},{drift_us:-1501},{jitter_mad_us:null},{jitter_mad_us:-100},
    {jitter_mad_us:1001,p95_abs_deviation_us:1010,max_abs_deviation_us:1100},
    {p95_abs_deviation_us:2100,max_abs_deviation_us:2300},{max_abs_deviation_us:3000.5},
    {p95_abs_deviation_us:99},{max_abs_deviation_us:99},{median_us:'4000'},
    {median_us:50001,suggested_offset_ms:-50},{median_us:-100001,suggested_offset_ms:100},
    {suggested_offset_ms:4},{suggested_offset_ms:null}
  ])throws(()=>readReport({...report,...invalid}))
  throws(()=>readReport(null))
})

test('input calibration requires a confirmed IN observation and preserves synthetic preview flags',()=>{
  eq(readReport(report,'input').offset,-4)
  throws(()=>readReport({...report,observed_port:'OUT'},'input'),/IN observation/)
  eq(readReport({...report,observed_port:'OUT',synthetic:true},'input').synthetic,true)
})

test('a profile stores only a bounded user alias and one whole millisecond correction',()=>{
  eq([...profiles([['Left',-50],['Right',100]])],[['Left',-50],['Right',100]])
  for(const rows of [null,{},[['',1]],[[' Left',1]],[['Right',101]],[['Room',-51]],[['Room','1']],
    [['Room',.5]],[['Room',5,'unexpected id']],[['Room',1],['Room',2]],[['x'.repeat(33),1]],
    [['line\nbreak',0]],Array.from({length:33},(_,i)=>['Pair '+i,1])])throws(()=>profiles(rows))
})
