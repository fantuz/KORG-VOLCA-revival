'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const scene=require('./scenes.js')
const model=require('./performance.js')
const {player,replayLeadMs}=require('./ports.js')
const html=readFileSync(join(__dirname,'../docs/monotribe.html'),'utf8')
const panel=JSON.parse(html.match(/<script id="reference" type="application\/json">(.*?)<\/script>/)[1]).project
const set=()=>model.motionDemo(panel)
function demo(){
  const r=scene.recording('midi')
  r.land({at:8,slot:1,grid:8,locked:true,phase:24})
  r.land({at:32,slot:2,grid:32})
  r.land({at:40,slot:0,grid:8})
  return r.finish(set(),143.83,'loss')
}

test('a scene take preserves repeated slots, natural wrap and the complete final set',()=>{
  const s=demo(), recovered=scene.read(JSON.parse(JSON.stringify(s)))
  eq(recovered,s)
  eq(s.steps,144)
  eq(s.set.order,[0,1,0])
  eq(s.launches[0],{at:8,slot:1,grid:8})
  eq([0,7,8,31,32,39,40,71,72,135,136,143].map(i=>scene.cursor(s,i)),
    [0,7,32,55,64,71,0,31,32,95,0,7])
  for(const i of [-1,.5,144])throws(()=>scene.cursor(s,i))
  recovered.launches[0].slot=0
  recovered.set.patterns[1].analog.a.seed=197
  eq(s,demo())
})

test('the last touched step, including a one-step interrupted take, is retained',()=>{
  const recording=scene.recording('midi')
  for(const reason of ['disconnect','loss','stop']){
    const s=recording.finish(set(),0,reason)
    eq([s.steps,s.end,s.launches],[1,reason,[]])
  }
  const r=scene.recording('internal')
  for(let at=8;at<=4096;at+=8)r.land({at,slot:at/8%3,grid:8})
  eq(r.count,511)
  const source=set()
  const full=r.finish(source,4096,'stop')
  eq([full.steps,full.end,full.launches.length],[4096,'limit',511])
  eq(scene.cursor(full,4095),full.launches.at(-1).slot*32+7)
  eq(r.finish(source,4106.9,'stop'),full)
  eq(r.finish(source,4095.9,'stop').end,'stop')
  source.order[0]=1
  eq(full.set.order,[0,1,0])
})

test('reject unlanded, duplicate, reordered, unquantized or incomplete launches',()=>{
  for(const edit of [
    s=>s.format='monotribe-scenes/0',s=>s.clock='device',s=>s.clock='internal',s=>s.end='limit',
    s=>s.steps=4097,s=>s.steps=0,s=>s.steps=41.25,s=>s.steps=40,s=>s.set.chain=false,
    s=>s.set.order=[0],s=>s.set.patterns[0].panel.bpm=19,s=>s.extra='port',
    s=>s.launches[0].key='alias',s=>s.launches[0].at=0,s=>s.launches[0].at=9,
    s=>s.launches[0].grid=32,s=>s.launches[0].grid=16,s=>s.launches[0].slot=3,
    s=>s.launches[0].slot=-1,s=>s.launches[0].slot=.25,s=>s.launches.reverse(),
    s=>s.launches[2].at=32,s=>s.launches.push(null),s=>s.launches.splice(1,0,s.launches[0])
  ]){
    const s=demo()
    edit(s)
    throws(()=>scene.read(s))
  }
})

test('finite MIDI lookahead leaves the next turn silent even with early output trim',()=>{
  for(const bpm of [40,240])for(const offset of [-50,0,100]){
    const messages=[]
    let now=0
    const port={send:data=>messages.push(data),clear(){}}
    const events=Array.from({length:12},(_,i)=>({at:24*i,data:[144,48+i,100]}))
    const midi=player(port,{length:12*24,events},()=>now,{offset,clock:true})
    for(let i=0;i<48;i++){
      now=i*2500/bpm
      midi.advance(i/6,bpm,now+55,8)
    }
    eq(messages.filter(x=>x[0]===144).map(x=>x[1]),[48,49,50,51,52,53,54,55])
    eq(messages.filter(x=>x[0]===248).length,48)
    midi.stop()
    ok(messages.some(x=>x[0]===252))
  }
})

function simulator({clock=true,offset=0,replay,follower,clearable=true}={}){
  let time=0
  const queued=[], sent=[]
  function flush(){
    while(queued.length&&queued[0][0]<=time)sent.push(queued.shift())
  }
  const port={send(data,when=time){queued.push([when,...data]);flush()}}
  if(clearable)port.clear=()=>{flush();queued.length=0}
  const plan={length:96*24,events:[]}
  for(let i=0;i<3;i++){
    const at=i*32*24
    if(!i)plan.events.push({at,data:[224,0,72]})
    plan.events.push({at,data:[144,50+i,100]},{at:at+32*24,data:[128,50+i,0]})
  }
  const midi=player(port,plan,()=>time,{clock,offset,replay,follower})
  return {midi,sent,queued,pause(now){time=now;flush()},at(now){
    time=now
    flush()
    return midi.advance(now/62.5,240,now+50,replay?.steps??follower.steps)
  }}
}

test('immutable take queues adjacent launches, releases and the final Stop across half-second pauses',()=>{
  const replay={steps:17,launches:[{at:8,slot:2},{at:16,slot:1}]}
  for(const offset of [-50,0,100]){
    const {at,midi,sent}=simulator({replay,offset})
    at(0)
    at(375)
    at(875)
    at(1063)
    eq(midi.finishing,offset>=0)
    at(1500)
    eq(midi.finishing,false)
    midi.stop()
    const zero=50+offset
    eq(sent.filter(m=>m[1]===144).map(m=>m.slice(0,3)),
      [[Math.max(1,zero),144,50],[zero+500,144,52],[zero+1000,144,51]])
    eq(sent.filter(m=>m[1]===128).map(m=>m.slice(0,3)),
      [[zero+500,128,50],[zero+1000,128,52],[zero+1062.5,128,51]])
    eq(sent.filter(m=>m[1]===248).length,102)
    eq(sent.filter(m=>m[1]>=250).map(m=>m[1]),[250,252])
    eq(sent.find(m=>m[1]===252)[0],zero+1062.5)
  }
})

test('Stop before a prepared launch clears its attacks and releases the currently held pitch and wheel',()=>{
  const replay={steps:10,launches:[{at:8,slot:1}]}
  const {at,midi,sent,queued}=simulator({replay})
  at(0)
  at(100)
  ok(queued.some(m=>m[1]===252))
  midi.stop()
  eq(queued,[])
  eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50])
  eq(sent.filter(m=>m[1]===128).map(m=>m[2]),[50])
  eq(sent.at(-1),[100,224,0,64])
  eq(sent.filter(m=>m[1]===252).length,1)
  const short=simulator({replay,clearable:false})
  short.at(0)
  ok(short.queued.every(m=>m[0]<=75))
})

test('the longer reserve covers step 32 and chases step 40 after a 2.83-second gap',()=>{
  const replay={steps:64,launches:[{at:8,slot:1},{at:32,slot:2},{at:40,slot:1}]}
  const {at,queued,sent}=simulator({replay})
  at(0)
  at(2830)
  at(3200)
  eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50,51,52,51])
  ok(!sent.some(m=>m[1]===248&&m[0]>=2812.5&&m[0]<2925))
  ok(queued.every(m=>m[0]>=3200))
})

test('beyond the new reserve the receiver skips over multiple missed jumps, never bursting clocks',()=>{
  const replay={steps:80,launches:[{at:8,slot:1},{at:40,slot:2},{at:48,slot:0}]}
  const {at,sent}=simulator({replay})
  at(0)
  at(3330)
  at(3750)
  eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50,51,50])
  eq(sent.filter(m=>m[1]===242).map(m=>m.slice(2)),[[54,0]])
  ok(!sent.some(m=>m[1]===248&&m[0]>2300&&m[0]<3425))
})

test('at 1.5, 2 and 2.25 seconds the known route stays scheduled, with no resume or missing clocks',()=>{
  eq(replayLeadMs,2250)
  const replay={steps:56,launches:[{at:8,slot:2},{at:16,slot:1},{at:32,slot:0}]}
  for(const stall of [1500,2000,replayLeadMs])for(const offset of [-50,0,100]){
    const {at,midi,sent,queued}=simulator({replay,offset})
    at(0)
    ok(queued.every(([time])=>time<=replayLeadMs+50+Math.max(offset,0)))
    at(stall)
    at(3700)
    midi.stop()
    eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50,52,51,50])
    eq(sent.filter(m=>m[1]===128).map(m=>m[2]),[50,52,51,50])
    eq(sent.filter(m=>m[1]===248).length,56*6)
    eq(sent.filter(m=>m[1]>=250).map(m=>m[1]),[250,252])
  }
})

test('replay crosses two jumps during 1.2 s of silence from the UI, then ends with one Stop',()=>{
  for(const offset of [-50,0,100]){
    const replay={steps:19,launches:[{at:8,slot:2},{at:16,slot:1}]}
    const {at,midi,sent,queued}=simulator({replay,offset})
    at(0)
    eq(midi.releaseState,'queued')
    at(1200)
    at(1500)
    midi.stop()
    eq(queued,[])
    eq(midi.releaseState,'')
    eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50,52,51])
    eq(sent.filter(m=>m[1]===128).map(m=>m[2]),[50,52,51])
    eq(sent.filter(m=>m[1]===248).length,19*6)
    eq(sent.filter(m=>m[1]>=250).map(m=>m[1]),[250,252])
  }
})

test('a late Stop cancels a future repeat of the same key without releasing an unplayed key',()=>{
  const replay={steps:30,launches:[{at:8,slot:1},{at:16,slot:0},{at:24,slot:2}]}
  const {at,midi,sent,queued}=simulator({replay})
  at(0)
  at(650)
  ok(queued.some(m=>m[1]===144&&m[2]===50))
  midi.stop()
  eq(queued,[])
  eq(sent.filter(m=>m[1]===128).map(m=>m[2]),[50,51])
})

test('an incoming clock stopping one pulse before launch cannot send the next slot, even with trim',()=>{
  for(const offset of [-50,0,100]){
    const follower={steps:9,launches:[{at:8,slot:1}]}
    const {at,queued,sent,midi}=simulator({follower,offset,clock:false})
    at(0)
    for(let n=1;n<=47;n++){
      if(n===36)midi.scene(8,24)
      at(n*2500/240)
    }
    eq(midi.releaseState,'guarded')
    ok(!queued.some(m=>m[1]===144))
    midi.stop()
    eq(sent.filter(m=>m[1]===144).map(m=>m[2]),[50])
    eq(sent.filter(m=>m[1]===128).map(m=>m[2]),[50])
    eq(midi.releaseState,'')
  }
})

test('a cancellable follower renews only emergency releases and cannot revive an expired note',()=>{
  const follower={steps:16,launches:[{at:8,slot:1}]}
  const {at,pause,queued,sent,midi}=simulator({follower,clock:false,offset:100})
  at(0)
  eq(midi.releaseState,'pending')
  at(50)
  at(100)
  eq(queued.map(m=>m[1]),[224,144])
  at(150)
  at(200)
  eq(queued,[[450,128,50,0],[450,224,0,64]])
  for(const t of [250,300,350,400])at(t)
  midi.scene(8,24)
  at(450)
  at(490)
  eq(queued,[[740,128,50,0],[740,224,0,64]])
  pause(740)
  eq(sent.slice(-2),[[740,128,50,0],[740,224,0,64]])
  eq(at(741),false)
  midi.stop()
  eq(queued,[])
  eq(sent.map(m=>m[1]),[224,144,128,224])
})

test('positive trim cannot strand a delayed attack after Stop on an output without clear',()=>{
  const follower={steps:16,launches:[]}
  const {at,pause,sent,midi}=simulator({follower,clock:false,offset:100,clearable:false})
  at(0)
  midi.stop()
  pause(500)
  eq(sent.filter(m=>m[1]===144||m[1]===128),[[150,144,50,100],[150,128,50,0]])
  eq(sent.at(-1),[150,224,0,64])
})

test('a non-cancellable follower releases the old slot one pulse ahead but never sends an unconfirmed launch',()=>{
  for(const offset of [-50,0,100])for(const confirm of [true,false]){
    const follower={steps:16,launches:[{at:8,slot:1}]}
    const {at,pause,sent,midi}=simulator({follower,clock:false,offset,clearable:false})
    for(let n=0;n<48;n++){
      if(n===36)midi.scene(8,24)
      at(n*2500/240)
      if(n===46)eq(midi.releaseState,'pending')
    }
    eq(midi.releaseState,'queued')
    if(confirm)at(500)
    pause(1200)
    midi.stop()
    eq(sent.filter(m=>m[1]===144).map(m=>m[2]),confirm?[50,51]:[50])
    eq(sent.filter(m=>m[1]===128).map(m=>m[2]),confirm?[50,51]:[50])
    ok(Math.abs(sent.find(m=>m[1]===128)[0]-(550+offset))<1e-6)
  }
})

test('an incoming final sustain follows tempo changes without erasing an attack or reopening its gate',()=>{
  for(const bpm of [90,200]){
    const queue=[]
    let now=0,clears=0
    const port={send(data,at=now){queue.push([at,...data])},clear(){clears++;queue.length=0}}
    const midi=player(port,{length:768,events:[{at:0,data:[144,60,99]}]},()=>now,
      {follower:{steps:2,launches:[]},offset:50})
    midi.advance(0,120,0,2)
    eq(queue,[[50,144,60,99],[300,128,60,0]])
    now=25
    midi.advance(1/6,bpm,now,2)
    eq(clears,0)
    now=75
    midi.advance(.5,bpm,now,2)
    const due=now+50+1.5*15000/bpm
    eq(clears,1)
    eq(queue,[[due,128,60,0]])
    eq(midi.releaseState,'queued')
    now=due+1
    midi.advance(1.99,120,now,2)
    eq(clears,1)
    eq(midi.releaseState,'')
  }
})

test('rejoining a replay cannot chase automation from a slot the take skipped',()=>{
  const replay={steps:64,launches:[{at:24,slot:2}]}
  const sent=[]
  let now=0
  const output={send(data){sent.push(data)},clear(){}}
  const plan={length:96*24,events:[
    {at:32*24,data:[176,74,42]},
    {at:64*24,data:[176,11,96]},
    {at:64*24,data:[144,60,110]},
    {at:72*24,data:[128,60,0]}
  ]}
  const midi=player(output,plan,()=>now,{replay})
  midi.advance(0,120)
  eq(sent,[])
  now=3250
  midi.advance(26,120)
  eq(sent,[[176,11,96],[144,60,110],[128,60,0]])
})

test('a follower cannot predict the final jump or skip a pending attack near the release boundary',()=>{
  const follower={steps:9,launches:[{at:8,slot:1}]}
  const {at,queued,midi}=simulator({follower,clock:false})
  at(0)
  for(let t=25;t<=450;t+=25)at(t)
  eq(midi.finishing,false)
  midi.scene(8,24)
  at(475)
  eq(midi.finishing,false)
  at(500)
  eq(midi.finishing,true)
  eq(queued.filter(m=>m[1]===144).map(m=>m[2]),[51])
  eq(queued.at(-1),[612.5,128,51,0])
})

test('a late incoming pulse replaces only an emergency release and never bursts overdue rolls',()=>{
  const plan={length:32*24,events:[
    {at:0,data:[144,60,99]},
    {at:13,data:[145,41,100]},{at:14,data:[129,41,0]},
    {at:15,data:[145,41,100]},{at:16,data:[129,41,0]},
    {at:17,data:[145,42,100]},{at:24,data:[129,42,0]},
    {at:26,data:[128,60,0]}
  ]}
  const sent=[],future=[]
  let now=0,clears=0
  const midi=player({send(data,time){(time>now?future:sent).push(data)},clear(){
    eq(future,[[128,60,0]])
    future.length=0
    clears++
  }},
    plan,()=>now,{follower:{launches:[]}})
  for(const tick of [0,8,20]){
    now=tick*625/120
    midi.advance(tick/24,120,now,32)
  }
  eq(clears,1)
  eq(sent,[[144,60,99],[145,42,100]])
  eq(future,[[129,42,0]])
})
