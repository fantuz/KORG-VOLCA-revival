// Compare a read-only forecast with synthetic controller output. No Web MIDI.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['automation','project','midi','devices','ports','preflight'])require('./'+file+'.js')
const {routing,inspect}=StudioPreflight
const bus=(extra={})=>({id:'',notes:true,clock:false,...extra})
const profile=(channel,id='bass')=>({id,track:0,channel})
function song(note=44){
  const p=Score.make()
  if(note!==null)p.scenes[0][0].steps[0].note=note
  return p
}
const armed={controls:true}

test('rehearsal cables leave live routing and port requirements unchanged',async()=>{
  const rows=[bus({cable:1,clock:true}),bus({cable:1,config:profile(1),clock:true}),
    bus({cable:2,config:profile(1)}),bus({id:'1',config:profile(1)}),
    bus({id:'private-device',cable:1,config:profile(1),available:false}),bus(),bus()]
  const before=structuredClone(rows)
  const result=await routing([song(),song(null)],rows)
  assert.deepEqual(result.conflicts,[{a:1,b:2,channels:[1],clock:true}])
  assert.match(result.issues.at(2),/share Ch 1 and clock on rehearsal cable 1/)
  assert.deepEqual(result.missing,[1,2,3,5,6,7])
  assert.equal(JSON.stringify(result).includes('private-device'),false)
  assert.deepEqual(result.review.songs.map(s=>s.overlaps[0]),[
    {a:1,b:2,active:[1],reserved:[],clock:true},{a:1,b:2,active:[],reserved:[1],clock:true}])
  assert.deepEqual(result.review.songs[1].inactive,[1,2,3,4,5,6,7])
  assert.deepEqual(inspect(rows).conflicts,[])
  assert.deepEqual(rows,before)
})

test('a channel used only by a CC lane can activate an overlap on the Studio row',async()=>{
  const p=song(null),channels=LiveMidi.defaultChannels()
  p.scenes[0][0].steps[0].note=36
  channels[3]=16
  CCAutomation.put(p,4,1,0,81)
  const rows=[bus({id:'a',channels}),bus({id:'a',config:profile(16)})]
  const on=await routing([p],rows,armed),off=await routing([p],rows)
  assert.deepEqual(on.review.songs[0].overlaps[0].active,[16])
  assert.deepEqual(off.review.songs[0].overlaps[0].reserved,[16])
  assert.equal(off.review.songs[0].lanes[0].status,'cc-off')
  assert.deepEqual(off.review.songs[0].controllers,[])
})

test('conditional automation and generated controller coverage match a mock live output',async()=>{
  const p=song(),channels=LiveMidi.defaultChannels()
  channels[0]=16
  const ticks=Score.timeline(p).ticks
  CCAutomation.put(p,1,74,100,13)
  CCAutomation.put(p,1,74,ticks*1000,42)
  CCAutomation.put(p,1,1,0,50)
  const before=structuredClone(p),rows=[bus({id:'a',channels})]
  const result=await routing([p],rows,armed)
  assert.deepEqual(p,before)
  const {lanes,controllers}=result.review.songs[0]
  assert.deepEqual(lanes.find(l=>l.cc===74),
    {channel:1,cc:74,wire:16,count:1,skipped:1,status:'ready',overrides:true,late:true})
  assert.deepEqual(controllers,[{wire:16,cc:[7,10,71,74,75,94]}])
  const playback=new CCAutomation.Playback(),events=[]
  const live=new LiveMidi({automated:(...args)=>playback.owns(...args)})
  const port={id:'a',state:'connected',send(bytes){
    if(bytes[0]>>4===11)events.push([(bytes[0]&15)+1,bytes[1]])
  }}
  live.access={outputs:new Map([['a',port]])}
  live.connect('','a','internal',true,true,channels)
  playback.step(p,live,0,0,t=>t/1000,ticks)
  live.hit(0,{note:44,offset:0,velocity:90,gate:24},p.mix[0],0,1)
  const expected=lanes.map(l=>[l.wire,l.cc])
  for(const {wire,cc} of controllers)for(const number of cc)
    if(!lanes.some(l=>l.wire===wire&&l.cc===number))expected.push([wire,number])
  assert.deepEqual(events.sort(),expected.sort())
})

test('held values span silent songs until a first-note mix CC or initial lane resets them',async()=>{
  const a=song(),b=song(null),c=song(),d=song(),e=song(),f=song()
  CCAutomation.put(a,1,1,0,112)
  CCAutomation.put(a,1,74,0,100)
  CCAutomation.put(d,1,1,500,120)
  CCAutomation.put(e,1,1,0,0)
  const {review}=await routing([a,b,c,d,e,f],[bus()],armed)
  const held=from=>[{wire:1,cc:1,from}]
  assert.deepEqual(review.songs.map(s=>s.carry),[[],[],held(1),held(1),[],held(5)])
  assert.equal(review.carry,3)
  assert.equal(review.ready,4)
})

test('outside, muted, clock-only and profile choices do not forecast stored CCs',async()=>{
  const p=song()
  p.mix[0].mute=true
  CCAutomation.put(p,1,74,0,12)
  CCAutomation.put(p,2,1,Score.timeline(p).ticks*1000,12)
  CCAutomation.put(p,4,7,100,64)
  const profileOnly=bus({config:profile(2)}),clockOnly=bus({notes:false,clock:true})
  const {review}=await routing([p],[profileOnly,clockOnly],armed)
  assert.deepEqual(review.songs[0].lanes.map(l=>l.status).sort(),['muted','outside','profile'])
  assert.deepEqual(review.songs[0].inactive,[1])
  assert.equal(review.ready,0)
  const clock=await routing([p],[clockOnly,profileOnly],armed)
  assert.ok(clock.review.songs[0].lanes.some(l=>l.status==='notes-off'))
  const muted=await routing([p],[bus()],armed)
  assert.equal(muted.review.ready,1)
  assert.equal(muted.review.songs[0].lanes.find(l=>l.status==='ready').late,false)
  await assert.rejects(routing([p],[bus()],{signal:AbortSignal.abort()}),{name:'AbortError'})
})
