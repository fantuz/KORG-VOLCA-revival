// Every endpoint is a local stub. An outgoing note never leaves this process.
'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
for(const file of ['project','midi','devices','ports','preflight'])require('./'+file+'.js')

function port(id){
  return {
    id,state:'connected',connection:'closed',opens:0,closes:0,clears:0,pending:[],sent:[],
    async open(){this.opens++;this.connection='open';return this},
    async close(){this.closes++;this.connection='closed'},
    clear(){this.clears++;this.pending.length=0},
    send(bytes,at){
      if(this.connection!=='open'||this.state!=='connected')throw Error('Port unavailable')
      if(at===undefined)this.sent.push(bytes)
      else this.pending.push([bytes,at])
    }
  }
}
const row=(id,config,clock=false,notes=true)=>({id,config,notes,clock})
const fm=(channel=4)=>({id:'fm2',track:3,channel})
const bass=(channel=1)=>({id:'synth',track:0,channel,transpose:-12,velocity:70})
function rig(){
  const [a,b,c,input]=['a','b','c','keyboard'].map(port)
  const lost=[],notes=[]
  const live=new LiveMidi({lost:(...event)=>lost.push(event),note:(...event)=>notes.push(event)})
  const access={inputs:new Map([[input.id,input]]),outputs:new Map([a,b,c].map(p=>[p.id,p]))}
  live.access=access
  const at=performance.now()+1000
  const mix=Score.make().mix
  const hit=(i,note=60)=>live.hit(i,{note,velocity:98,offset:3,gate:6},mix[i],at,5)
  const plan=(extra,mode='internal')=>live.plan(input.id,a.id,mode,true,false,undefined,{device:fm(),extra})
  return {a,b,c,input,lost,notes,access,live,at,hit,plan}
}
const attacks=p=>p.pending.filter(([[cmd]])=>cmd>>4===9)
const clocks=p=>p.pending.filter(([[cmd]])=>cmd>=0xf8)

test('new Volca destinations send notes and releases on their assigned ports only',async()=>{
  const {a,b,c,live,hit,plan}=rig()
  await live.arm(plan([row('b',{id:'nubass',track:0,channel:2}),row('b',{id:'kick',track:22,channel:3}),
    row('b',{id:'bass',track:1,channel:4}),row('c',{id:'keys',track:3,channel:6}),
    row('c',{id:'beats',channel:9}),row('c',{id:'drum-single',channel:10})]))
  for(const [i,n] of [[0,36],[1,41],[22,43],[3,65],[12,36],[15,50],[21,49]])hit(i,n)
  const notes=p=>attacks(p).map(([[s,n]])=>[(s&15)+1,n])
  assert.deepEqual(notes(a),[[4,65]])
  assert.deepEqual(notes(b),[[2,36],[4,41],[3,43]])
  assert.deepEqual(notes(c),[[6,65],[9,36],[10,60],[9,50],[10,65],[9,49]])
  for(const port of [a,b,c]){
    const releases=port.pending.filter(([[cmd]])=>cmd>>4===8)
    assert.deepEqual(releases.map(([[cmd,n]])=>[(cmd&15)+1,n]),notes(port))
  }
  live.disconnect()
})

test('split notes, same-port channel sharing and separate clock destinations use one timeline',async()=>{
  const {live,plan,a,b,c,input,hit,at,notes}=rig()
  const extra=[row('a',bass()),row('b',{id:'sample2-single',channel:10}),row('c',null,true,false)]
  const proposal=plan(extra,'send')
  extra[0].config.channel=4 // Editing a form cannot change the prepared route.
  await live.arm(proposal)
  assert.deepEqual([a,b,c,input].map(p=>p.opens),[1,1,1,1])
  input.onmidimessage({data:[0x90,68,88],timeStamp:7})
  assert.deepEqual(notes,[[0,68,88,7]])
  assert.equal(a.pending.length+b.pending.length+c.pending.length,0)
  live.start(false,at)
  live.tick(at,t=>t<12?t*2:24+(t-12)*3)
  hit(3);hit(0,48);hit(12);hit(21);hit(8)
  assert.deepEqual(clocks(a),clocks(c))
  assert.deepEqual(clocks(b),[])
  assert.deepEqual(clocks(a).map(([,t])=>t-at),[0,0,8,16,24,36,48])
  assert.deepEqual(attacks(a),[[[0x93,60,98],at+15],[[0x90,36,70],at+15]])
  assert.deepEqual(attacks(b),[[[0x99,48,98],at+15],[[0x99,57,98],at+15]])
  assert.deepEqual(attacks(c),[])
  for(const p of [a,b])for(const [[cmd,n]] of attacks(p))
    assert.ok(p.pending.some(([[status,pitch],t])=>status===cmd-16&&pitch===n&&t===at+45))
  live.panic()
  assert.deepEqual(a.sent,[[0x83,60,0],[0x80,36,0],[0xfc]])
  assert.deepEqual(b.sent,[[0x89,48,0],[0x89,57,0]])
  assert.deepEqual(c.sent,[[0xfc]])
  live.disconnect()
  assert.deepEqual([a,b,c].map(p=>[p.clears,p.closes,p.pending.length]),[[1,1,0],[1,1,0],[1,1,0]])
})

test('extra outputs can run without a primary destination and keep clock after a scheduling stall',async()=>{
  const {live,a,b,c,at,hit}=rig()
  await live.arm(live.plan('','','internal',false,false,undefined,
    {extra:[row('b',null,true,false),row('c',fm(16))]}))
  assert.equal(a.opens,0)
  assert.equal(live.mode,'send')
  assert.equal(live.notes,true)
  live.start(true,at);hit(3)
  assert.deepEqual(b.pending,[[[0xfb],at]])
  assert.deepEqual(attacks(c),[[[0x9f,60,98],at+15]])
  live.silence(false)
  assert.deepEqual(c.sent,[[0x8f,60,0]])
  assert.deepEqual(b.sent,[])
  live.tick(at+50,120)
  assert.equal(clocks(b).length,6)
  assert.deepEqual(clocks(c),[])
  live.disconnect()
  assert.deepEqual(b.sent,[[0xfc]])
})

test('primary automation stays on its port and distinct receivers can reuse a note channel',async()=>{
  const {live,hit,a,b,c}=rig()
  const channels=LiveMidi.defaultChannels().reverse()
  await live.arm(live.plan('','a','internal',true,true,channels,
    {extra:[row('b',null),row('c',fm(11))]}))
  hit(3)
  for(const p of [a,b,c])assert.equal(attacks(p)[0][0][0],0x9a)
  assert.ok(a.pending.some(([[status]])=>status===0xba))
  assert.equal(b.pending.length,2);assert.equal(c.pending.length,2)
  live.disconnect()
  for(const p of [a,b,c])assert.deepEqual(p.sent,[[0x8a,60,0]])
})

test('collisions, invalid routing and clock forwarding fail before touching a working route',async()=>{
  const {live,plan,hit,a,b}=rig()
  await live.arm(plan([]));hit(3)
  const wire=structuredClone(a.pending)
  assert.throws(()=>plan([row('a',fm())]),/share/)
  assert.throws(()=>plan([row('a',{id:'drum'})]),/share/)
  assert.throws(()=>plan([row('a',null,true,false)],'send'),/clock/)
  assert.throws(()=>plan([row('b',bass(),true)],'follow'),/clock/)
  for(const extra of [false,[row('',bass())],[row('b',null,false,false)],[row('unknown',null)],
    [row('b',fm(17))],[row('b',null,'yes')]])assert.throws(()=>plan(extra))
  assert.equal(b.opens+a.clears+a.closes,0)
  assert.deepEqual(a.pending,wire)
  assert.equal(live.output,a)
})

test('a partial failed open closes staged outputs and preserves the previous connection and queue',async()=>{
  const {live,plan,input,hit,a,b,c}=rig()
  await live.arm(plan([]));hit(3)
  const listener=input.onmidimessage,wire=structuredClone(a.pending)
  c.open=async()=>{throw Error('Busy')}
  await assert.rejects(live.arm(plan([row('b',bass()),row('c',null)])),/Busy/)
  assert.equal(input.onmidimessage,listener)
  assert.equal(live.output,a)
  assert.equal(live.opening,false)
  assert.deepEqual([a,b,c,input].map(p=>p.closes),[0,1,1,0])
  assert.deepEqual(a.pending,wire)
  hit(0)
  assert.deepEqual(a.pending,wire)
  assert.equal(b.pending.length,0)
})

test('replacing a port mid-open never arms the substitute or leaves another staged output open',async()=>{
  const {live,plan,access,input,a,b,c}=rig()
  const replacement=port('b')
  c.open=async()=>{access.outputs.set('b',replacement);c.connection='open'}
  await assert.rejects(live.arm(plan([row('b',bass()),row('c',null)])),/changed/)
  assert.deepEqual([a,b,c,input].map(p=>p.closes),[1,1,1,1])
  assert.equal(replacement.opens,0)
  assert.equal(live.output,null)
  assert.equal(live.input,null)
})

function delayOpen(p){
  let started,finish
  const waiting=new Promise(resolve=>{started=resolve})
  const open=p.open.bind(p)
  p.open=()=>new Promise(resolve=>{finish=()=>resolve(open());started()})
  return {waiting,finish:()=>finish()}
}

test('even a brief port loss cancels a pending open before the driver replies',async()=>{
  const {live,plan,input,a,b,c}=rig()
  const delay=delayOpen(c)
  const apply=live.arm(plan([row('b',bass()),row('c',null)]))
  await delay.waiting
  b.state='disconnected';live.portsChanged()
  b.state='connected';live.portsChanged()
  await assert.rejects(apply,/changed/)
  assert.equal(live.opening,false)
  assert.deepEqual([input,a,b,c].map(p=>p.closes),[1,1,1,1])
  assert.ok(!input.onmidimessage&&!live.input&&!live.output)
  delay.finish()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(c.connection,'closed')
  assert.equal(c.closes,2)
})

test('late driver replies after a timeout cannot open a hidden port or close a newer route',async()=>{
  for(const retry of ['none','staged','active']){
    const {live,plan,input,a}=rig()
    const original=input.open
    const delay=delayOpen(input)
    await assert.rejects(live.arm(plan([]),()=>true,5),/respond/)
    assert.equal(input.closes,1)
    input.open=original
    const output=retry==='staged'?delayOpen(a):null
    const next=retry==='none'?null:live.arm(plan([]))
    if(output)await output.waiting
    else await next
    delay.finish()
    await new Promise(resolve=>setImmediate(resolve))
    if(output){output.finish();await next}
    const active=retry!=='none'
    assert.equal(input.connection,active?'open':'closed')
    assert.equal(input.closes,active?1:2)
    assert.equal(live.input,active?input:null)
  }
})

test('cancelling a pending expansion closes only its additions and keeps the old queue',async()=>{
  const {live,plan,input,hit,a,b,c}=rig()
  await live.arm(plan([]));hit(3)
  const listener=input.onmidimessage,queue=structuredClone(a.pending)
  const delay=delayOpen(c)
  const apply=live.arm(plan([row('b',bass()),row('c',null)]))
  await delay.waiting
  live.cancelOpen()
  await assert.rejects(apply,/changed/)
  assert.equal(input.onmidimessage,listener)
  assert.equal(live.output,a)
  assert.deepEqual([input,a,b,c].map(p=>p.closes),[0,0,1,1])
  assert.deepEqual(a.pending,queue)
  delay.finish()
})

test('changed device metadata invalidates the selected plan and the active route',async()=>{
  const {live,plan,a,b,input,lost}=rig()
  const proposal=plan([])
  input.manufacturer='New maker'
  await assert.rejects(live.arm(proposal),/changed/)
  assert.equal(input.opens,0)
  await live.arm(plan([],'follow'))
  b.name='Different spare port';live.portsChanged()
  assert.equal(live.input,input)
  a.name='Replacement';live.portsChanged()
  assert.equal(live.input,null)
  assert.equal(live.output,null)
  assert.equal(lost.length,1)
  assert.equal(lost[0][1],true)
})

test('late access permissions cannot replace a newer MIDI inventory after another sleep',async t=>{
  const {live,access}=rig()
  const calls=[],waiting=[]
  const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    requestMIDIAccess:opts=>{calls.push(opts);return new Promise(resolve=>waiting.push(resolve))}
  }})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'navigator',prior)
    else delete globalThis.navigator
  })
  const first=live.enable()
  await assert.rejects(live.enable(),/permission request/)
  live.disconnect()
  assert.equal(await first,false)
  const second=live.enable()
  const current={inputs:new Map(),outputs:new Map()}
  waiting[1](current)
  assert.equal(await second,true)
  waiting[0](access)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(live.access,current)
  assert.equal(access.onstatechange,null)
  const closed=live.enable(()=>false)
  waiting[2](access)
  assert.equal(await closed,false)
  assert.equal(live.access,current)
  assert.deepEqual(calls,Array.from({length:3},()=>({sysex:false})))
})

test('a connected device whose driver closes its active port disarms MIDI',async()=>{
  for(const target of ['input','b']){
    const fixture=rig()
    const {live,plan,input,lost}=fixture
    await live.arm(plan([row('b',bass())],'follow'))
    const packet=input.onmidimessage
    fixture[target].connection='closed'
    live.portsChanged()
    assert.equal(lost.length,1)
    assert.equal(live.input,null)
    assert.equal(live.buses.length,0)
    packet({data:[0x90,68,88],timeStamp:performance.now()})
    assert.deepEqual(fixture.notes,[])
  }
})

test('a post-wake input rejects packets created before arming without silencing fresh notes',async()=>{
  const {live,plan,input,notes,access}=rig()
  live.suspend()
  live.access=access
  await live.arm(plan([]))
  const fresh=performance.now()
  for(const timeStamp of [-1,NaN,undefined,fresh])
    input.onmidimessage({data:[0x90,60,80],timeStamp})
  assert.deepEqual(notes,[[0,60,80,fresh]])
  assert.equal(live.stats.ignored,3)
  assert.equal(live.stats.stale,3)
  live.resetStats()
  assert.equal(live.stats.stale,0)
})

test('repeated sleep expires plans and subscriptions even when a driver reuses every object',async t=>{
  const {live,plan,input,access,a,b,at}=rig()
  const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{requestMIDIAccess:async()=>access}})
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'navigator',prior)
    else delete globalThis.navigator
  })
  let changes=0
  const clock=[]
  live.handlers.ports=()=>changes++
  live.handlers.transport=cmd=>clock.push(cmd)
  await live.enable()
  await live.arm(plan([],'follow'))
  for(const mode of ['send','internal','follow','send','follow']){
    const old=plan([],'follow'),notify=access.onstatechange,packet=input.onmidimessage
    live.suspend()
    assert.equal(live.access,null)
    assert.equal(access.onstatechange,null)
    assert.deepEqual([a,b,input].map(p=>p.connection),['closed','closed','closed'])
    assert.throws(()=>plan([]),/available/)
    await live.enable()
    const before=changes
    notify()
    assert.equal(changes,before)
    await assert.rejects(live.arm(old),/changed/)
    await live.arm(plan([row('b',bass())],mode))
    packet({data:[0xfa],timeStamp:performance.now()})
    input.onmidimessage({data:[0xfb],timeStamp:-1})
    input.onmidimessage({data:[0xfa],timeStamp:performance.now()})
    assert.deepEqual(clock.splice(0),mode==='follow'?[0xfa]:[])
    live.start(false,at)
    assert.equal(clocks(a).length,mode==='send'?1:0)
    assert.equal(clocks(b).length,0)
  }
  live.suspend()
  assert.deepEqual(a.sent,[[0xfc],[0xfc]])
  assert.equal(live.stats.stale,5)
  assert.equal(live.stats.rx,5)
})

test('a packet racing a replacement cannot start transport or target a changed route',async()=>{
  for(const target of ['input','output']){
    const {live,input,access,plan,lost}=rig()
    const received=[]
    live.handlers.transport=cmd=>received.push(cmd)
    await live.arm(plan([row('b',bass())],'follow'))
    if(target==='input')access.inputs.set(input.id,port(input.id))
    else access.outputs.set('b',port('b'))
    input.onmidimessage({data:[0xfa],timeStamp:performance.now()})
    assert.equal(live.input,null)
    assert.equal(live.buses.length,0)
    assert.equal(lost.length,1)
    assert.deepEqual(received,[])
  }
})

test('a lost output cannot reopen through a queued clock or an emergency release',async()=>{
  for(const state of ['closed','pending','replaced']){
    const {live,plan,a,b,access,at,lost}=rig()
    await live.arm(plan([row('b',null,true,false)],'send'))
    live.start(false,at)
    let attempts=0
    a.send=()=>{attempts++}
    if(state==='replaced')access.outputs.set('a',port('a'))
    else a.connection=state
    live.tick(at,120)
    assert.equal(attempts,0)
    assert.deepEqual(b.sent,[[0xfc]])
    assert.equal(lost.length,1)
    assert.equal(live.output,null)
  }
})

test('unplugging a secondary destination releases all surviving ports and ignores stale input',async()=>{
  const {live,access,plan,hit,input,a,b,c,at,notes,lost}=rig()
  const original=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
    requestMIDIAccess:async options=>{assert.deepEqual(options,{sysex:false});return access}
  }})
  try{
    await live.enable()
    await live.arm(plan([row('b',bass()),row('c',fm(9),true)],'send'))
    const old=input.onmidimessage
    live.start(false,at);hit(0);hit(3)
    b.state='disconnected'
    access.outputs.delete('b')
    access.onstatechange({port:b})
    assert.deepEqual(a.sent,[[0x83,60,0],[0xfc]])
    assert.deepEqual(c.sent,[[0x88,60,0],[0xfc]])
    assert.deepEqual([a,b,c,input].map(p=>p.closes),[1,1,1,1])
    old({data:[0x90,66,120],timeStamp:10})
    assert.deepEqual(notes,[])
    assert.equal(live.output,null);assert.equal(live.input,null)
    assert.equal(lost.length,1)
    const replacement=port('b')
    access.outputs.set('b',replacement)
    access.onstatechange({port:replacement});hit(3)
    assert.equal(replacement.opens,0)
    assert.equal(live.stats.disconnects,1)
  }finally{
    if(original)Object.defineProperty(globalThis,'navigator',original)
    else delete globalThis.navigator
  }
})

test('a failed scheduled release stops transmission to later outputs and drains earlier queues',async()=>{
  const {live,plan,hit,a,b,c,lost}=rig()
  await live.arm(plan([row('b',fm(5)),row('c',fm(6))]))
  const send=b.send.bind(b)
  b.send=(bytes,time)=>{
    if(bytes[0]===0x84&&time!==undefined)throw Error('Release failed')
    send(bytes,time)
  }
  hit(3)
  assert.deepEqual(a.sent,[[0x83,60,0]])
  assert.deepEqual(b.sent,[[0x84,60,0]])
  assert.deepEqual([c.sent,c.pending,a.pending,b.pending],[[],[],[],[]])
  assert.equal(live.output,null)
  assert.equal(lost.length,1)
})
