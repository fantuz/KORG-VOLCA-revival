// Synthetic position, timestamp and MIDI checks. No device access.
'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {boundary}=require('./transport.js')
const {sequence,routes,player}=require('./ports.js')

test('quantization follows clock time, skips late taps and waits for an armed recording',()=>{
  eq(boundary(1,120,0,96,2,8),{at:8,slot:2,phase:56,locked:false})
  eq(boundary(7.9,120,0,96,2,8).at,16)
  eq(boundary(7,240,0,96,1,8).at,16)
  eq(boundary(7,40,0,96,1,8).at,8)
  eq(boundary(2,120,0,96,2,8,24).at,24)
  eq(boundary(10,120,56,96,0,32,96).at,64)
  eq(boundary(10,120,56,96,0,8,96).at,40)
  for(const [i,grid] of [[-.5,8],[3,8],[2,24]])eq(boundary(0,120,0,96,i,grid),null)
  for(const grid of [8,32])for(let slot=0;slot<16;slot++){
    const cue=boundary(65537,192,200,512,slot,grid)
    eq((cue.at+cue.phase)%512,slot*32)
    eq(cue.at%grid,0)
  }
})

function fixture(){
  const frames=Array.from({length:96},(_,index)=>({
    index,unit:'a',volume:120,hits:[],
    notes:[{tick:0,pitch:48+Math.floor(index/32)*12+.25,gate:24,tie:true}],
    controls:index%32?[]:[{tick:0,cc:74,value:40+index}]
  }))
  return sequence(frames,routes(5,0),true)
}
function fake(plan,bpm,options){
  let now=0, clears=0
  const sent=[]
  const port={state:'connected',connection:'open',clear(){clears++},
    send(bytes,time){sent.push([time,...bytes])}}
  const midi=player(port,plan,()=>now,options)
  function pulse(i){
    now=i*2500/bpm
    midi.advance(i/6,bpm,now+55)
  }
  return {sent,midi,pulse,get clears(){return clears}}
}

test('a jump releases the old key, bends and attacks a new slot once without resetting MIDI Clock',()=>{
  for(const bpm of [40,120,192,240])for(const offset of [-50,0,100]){
    const f=fake(fixture(),bpm,{clock:true,offset})
    const {sent,midi,pulse}=f
    // Play eight steps of slot 1, jump to slot 3 and wrap naturally to 1.
    for(let i=0;i<=6*41;i++){
      if(i===24)midi.scene(8,56)
      pulse(i)
      pulse(i)
    }
    eq(f.clears,0)
    eq(sent.filter(s=>s[1]>=240&&s[1]!==248).map(s=>s[1]),[250])
    eq(sent.filter(s=>s[1]===148).map(s=>s[2]),[48,72,48])
    eq(sent.filter(s=>s[1]===132).map(s=>s[2]),[48,72])
    eq(sent.filter(s=>s[1]===180).map(s=>s[3]),[40,104,40])
    sent.filter(s=>s[1]===248).forEach(([at],i)=>ok(Math.abs(at-(i*2500/bpm+55+offset))<1e-6,
      JSON.stringify({bpm,offset,at,i,expect:i*2500/bpm+55+offset})))
    const at=8*15000/bpm+55+offset
    const switchEvents=sent.filter(s=>Math.abs(s[0]-at)<1e-6).map(s=>s.slice(1))
    eq(switchEvents,[[248],[132,48,0],[228,0,64],[180,74,104],[228,0,72],[148,72,91]])
    midi.stop()
    eq(sent.filter(s=>s[1]===252).length,1)
  }
})

test('a worker refresh before launch and a Continue in the new phase keep the right motion and pitch',()=>{
  const f=fake(fixture(),120,{clock:false})
  for(let i=0;i<=6*10;i++){
    if(i===12)f.midi.scene(8,56)
    if(i===26)f.midi.revise(fixture())
    f.pulse(i)
  }
  eq(f.sent.filter(s=>s[1]===148).map(s=>s[2]),[48,72])
  eq(f.sent.filter(s=>s[1]===180).at(-1)[3],104)
  eq(f.clears,0)
  const fresh=fake(fixture(),120,{clock:false,phase:56})
  fresh.pulse(6*10)
  eq(fresh.sent.filter(s=>s[1]===148).map(s=>s[2]),[72])
  eq(fresh.sent.filter(s=>s[1]===180).map(s=>s[3]),[104])
})

test('a stalled service chases only the held note after a queued jump',()=>{
  const f=fake(fixture(),120,{clock:false})
  f.pulse(0)
  f.midi.scene(8,56)
  f.pulse(6*10)
  eq(f.clears,1)
  eq(f.sent.filter(s=>s[1]===148).map(s=>s[2]),[48,72])
  eq(f.sent.filter(s=>s[1]===180).map(s=>s[3]),[40,104])
})
