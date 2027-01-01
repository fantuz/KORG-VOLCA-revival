'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
require('./project');require('./midi')
const C=RackClips,T=RackTape
function setup(){
  const p=Object.assign(Score.make(),{chaining:true,chain:'ABA',timing:[
    {bar:1,tick:0,meter:'3/4',us:500000},{bar:2,tick:0,meter:'7/8',us:600000},{bar:3,tick:96,us:300000}]})
  const tracks=[3,4,0].map(slot=>({slot,channel:slot+1,velocity:87,patch:slot===4?FMSolo.preset(0):T.voice(slot).defaults,
    events:[{type:'on',key:1,note:50+slot,velocity:100,midi:true,at:0},{type:'off',key:1,at:1200000}]}))
  const t={format:'studio-rack-take/1',tracks,bpm:120,duration:1600000,reason:'stop'}
  tracks[0].events.unshift({type:'set',id:'pitch',value:21,at:0})
  tracks[0].events.push({type:'set',id:'pitch',value:91,at:1350000})
  tracks[1].events[0].at=750000
  return {p,t}
}
test('Anchor independent layers by bar, keep the grid and raw capture intact across moves and recalls',()=>{
  const {p,t}=setup(),original=structuredClone(t),grid=structuredClone(p.scenes)
  assert.equal(C.place(p,t,[3,4],3),true)
  C.place(p,t,[3],1)
  assert.deepEqual(p.scenes,grid);assert.deepEqual(t,original)
  let lanes=C.lanes(p,Score.timeline(p))
  assert.deepEqual(lanes.map(r=>[r.row.slot,r.begin]),[[3,624],[4,624],[3,0]])
  assert.equal(lanes[1].row.events[0].at,624+144)
  assert.equal(lanes[0].end,960)
  p.timing[2].us=600000
  lanes=C.lanes(p,Score.timeline(p))
  assert.equal(lanes[1].row.events[0].at,768)
  assert.equal(lanes[0].end,960)
  p.chain='A'
  assert.equal(C.lanes(p,Score.timeline(p)).length,1)
  p.chain='ABA';C.remove(p,0)
  assert.equal(p.rackClips.length,1);C.remove(p,0)
  assert.ok(!Object.hasOwn(p,'rackClips'))
  assert.deepEqual(p.rackRecording,original)
})
test('Project and sequence MIDI carry all Rack tracks with changing meter and tempo, mute and excerpt chase',()=>{
  const {p,t}=setup()
  C.place(p,t,[0,3,4],3)
  const file=MidiFile.encode(p)
  assert.deepEqual(MidiFile.decode(file).project,p)
  const info=MidiFile.inspect(file)
  assert.equal(info.tracks,27);assert.equal(info.notes,3)
  for(const format of [1,0])for(const ppq of [96,480,960]){
    const f=MidiFile.inspect(MidiFile.encode(p,{format,ppq,embed:false,from:3}))
    assert.equal(f.meters[0].meter,'7/8')
    assert.deepEqual(f.tempos.map(x=>x.tick),[0,ppq])
    assert.equal(f.notes,3);assert.equal(f.tracks,format?27:1)
  }
  p.mix[3].mute=true;assert.equal(MidiFile.inspect(MidiFile.encode(p)).notes,2)
  p.mix[3].mute=false
  const held=structuredClone(t);held.duration=2100000;held.tracks[2].events[1].at=2000000
  C.place(p,held,[0],1)
  const part=MidiFile.inspect(MidiFile.encode(p,{from:2,to:2,embed:false}))
  assert.equal(part.notes,1)
  for(const lift of [1400000,1900000]){
    const {p,t}=setup(),row=t.tracks[1]
    t.duration=2100000
    row.events.unshift({at:0,type:'pedal',value:127})
    row.events.push({at:lift,type:'pedal',value:0})
    C.place(p,t,[4],1)
    for(const format of [0,1]){
      const file=MidiFile.encode(p,{from:2,to:2,format,embed:false})
      assert.equal(MidiFile.inspect(file).notes,lift>1500000?1:0)
    }
  }
})
test('Invalid clocks, slots, bars and empty selections never replace a valid project',()=>{
  const {p,t}=setup()
  assert.throws(()=>C.place(p,t,[],1));assert.throws(()=>C.place(p,t,[3],4))
  assert.ok(!p.rackClips)
  C.place(p,t,[3],1)
  for(const corrupt of [c=>c.bar=0,c=>c.bar=257,c=>c.clock[0][1]=-1,c=>c.clock[0][0]=1,c=>c.clock.push([0,500000]),
    c=>c.take.tracks[0].slot=7,c=>c.take.tracks[0].events.reverse(),c=>c.extra=1]){
    const q=Score.clone(p);corrupt(q.rackClips[0]);assert.throws(()=>Score.validate(q))
  }
  assert.throws(()=>C.remove(p,-1));assert.equal(Score.validate(p),p)
})
test('Two timed Kick points produce a bounded linear ramp and no change to an earlier placement',()=>{
  const {p,t}=setup();C.place(p,t,[3],1)
  const copy=T.ramp(t,0),pitch=copy.tracks[0].events.filter(e=>e.id==='pitch')
  assert.equal(pitch.length,71);assert.equal(pitch[35].at,675000);assert.equal(pitch[35].value,56)
  assert.deepEqual(p.rackClips[0].take.tracks[0],t.tracks[0]);assert.throws(()=>T.ramp(t,1))
  assert.equal(MidiFile.inspect(T.midi(copy)).notes,3)
})
test('Split Drum routes each channel to one part with combined-layer CCs, including send and shared resonator',()=>{
  for(let i=0;i<6;i++){
    for(const n of [0,24,91,127])assert.deepEqual(DrumVoice.split([144+i,n,100],8),[151,DrumVoice.notes[i],100])
    for(const [key,cc] of Object.entries({pitch:28,source:16,level:19,attack:22,release:25,amount:31,rate:48,send:103})){
      const [,mapped]=DrumVoice.split([176+i,cc,127],8)
      assert.equal(DrumVoice.mapping[mapped],key+(i+1))
    }
    assert.deepEqual(DrumVoice.split([176+i,119,13],8),[183,119,13])
    assert.equal(DrumVoice.split([176+i,14,99],8),null)
  }
  assert.equal(DrumVoice.split([150,44,11],8),null)
})
test('Rendered slices chase absolute offsets and stop all outstanding sources',async()=>{
  const {p,t}=setup();C.place(p,t,[3],3)
  const calls=[],ctx={createBuffer:(_,length,rate)=>({duration:length/rate,copyToChannel:data=>assert.ok(data.some(Boolean))}),
    createBufferSource:()=>({connect(){},disconnect(){},playbackRate:{},start(...args){calls.push(args)},stop(){calls.push('off')}})}
  const ready=await C.prepare(ctx,p)
  const graph={ctx,parts:p.mix.map(()=>({input:{}}))}
  ready.step(graph,0,0,.125);assert.equal(calls.length,0)
  ready.step(graph,624,5,.15);assert.deepEqual(calls[0].slice(0,2),[5,0])
  ready.step(graph,720,6,.075);assert.ok(Math.abs(calls[1][1]-.6)<1e-6)
  ready.stop();assert.equal(calls.filter(x=>x==='off').length,2)
  await assert.rejects(C.prepare(ctx,p,{cancel:()=>true}),/Cancelled/)
})
