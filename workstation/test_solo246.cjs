'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./project');require('./midi');require('./latency');require('./setlist')
const K=require('../keys/voice'),B=require('../beats/voice'),R=require('./solo_parts')
const P=require('./solo_playback'),T=require('./solo_transport')
function pair(){
  let ms=0,keys,beats
  const k=KeysCapture.recorder(()=>K.defaults,v=>keys=v,()=>ms)
  k.arm(120,2);k.down('k',62,105);ms=600;k.control('cutoff',18)
  ms=2260;k.up('k');k.stop()
  ms=0
  const muted=B.notes.map(()=>false),b=BeatsCapture.recorder(()=>B.defaults,muted,v=>beats=v,()=>ms)
  b.arm(100,4);b.hit(1,99)
  ms=20;b.hit(1,65);b.control('depth',30);muted[1]=true;b.mutes()
  ms=2230;b.hit(3,100);b.stop()
  const p=KeysCapture.project(keys,Score)
  p.soloNative=true
  return {keys,beats,p,merged:R.merge(p,beats,{native:true,extend:true}).project}
}
test('Solo import keeps the existing tempo, scene data, samples and route choices on both paths',()=>{
  const {keys,beats,p,merged:q}=pair()
  assert.equal(q.bpm,120);assert.equal(q.chain,'ABCD')
  assert.equal(p.chain,'AB');assert.equal(p.beatsTake,undefined)
  assert.deepEqual(q.keysTake,keys);assert.deepEqual(q.beatsTake,beats)
  assert.ok(T.owns(q,3)&&T.owns(q,12)&&T.owns(q,21)&&!T.owns(q,22))
  const other=BeatsCapture.project(beats,Score)
  other.soloGrid=true;other.soloStatic=true
  const reverse=R.merge(other,keys).project
  assert.equal(reverse.bpm,100)
  assert.deepEqual(reverse.soloPair.beats,{grid:true,native:false,frozen:true})
  assert.equal(Score.playEvents(reverse,0,13,0,16).length,1)
  R.setting(reverse,'beats','grid',false)
  assert.equal(Score.playEvents(reverse,0,13,0,16).length,2)
  R.setting(q,'beats','native',false)
  assert.ok(T.owns(q,3)&&!T.owns(q,13))
  q.mix[3].level=38;q.scenes[0][3].steps[0].velocity=66
  q.chain='BAABA'
  R.setLane(q,'keys','peak',[{at:4,value:92}]);R.setLane(q,'beats','grain',[{at:5,value:30}])
  const next=R.merge(q,{...beats,bars:1}).project
  assert.deepEqual(next.scenes[0][3],q.scenes[0][3]);assert.deepEqual(next.mix,q.mix)
  assert.deepEqual(next.soloCurves.keys,q.soloCurves.keys)
  assert.equal(next.soloCurves.beats,undefined)
  assert.equal(next.chain,'BAABA');assert.equal(next.soloPair.beats.native,false)
  assert.deepEqual(next.scenes[3][13],Score.empty(13))
  assert.throws(()=>R.merge(q,{...beats,bpm:0}))
  assert.deepEqual(q.beatsTake,beats)
})
test('Edited points do not mutate captures and survive snapshots, set files and Project MIDI',()=>{
  const {keys,beats,merged:p}=pair()
  const rows=[{at:72000,value:22},{at:38000,value:67}]
  R.setLane(p,'keys','cutoff',rows);R.setLane(p,'beats','depth',[{at:20000,value:60}])
  R.setLane(p,'keys','voice',[{at:0,value:'poly ring'}])
  R.setting(p,'beats','frozen',true)
  const next=Score.snapshot(p)
  assert.deepEqual(next,StudioSetlist.decode({format:'volca-revival/set-1',title:'Duo',projects:[p]}).items[0].score)
  assert.deepEqual(next,MidiFile.decode(MidiFile.encode(p)).project)
  assert.deepEqual(next.keysTake,keys);assert.deepEqual(next.beatsTake,beats)
  assert.deepEqual(R.lane(p,'keys','cutoff'),rows.slice().reverse())
  const beat=R.select(p,'beats')
  const events=P.plan(beat,48000,false,false,true).events.filter(e=>e.frame===960)
  assert.deepEqual(events.map(e=>e.pad??e.control??e.muted[1]),[1,'depth',true])
  assert.equal(events[1].value,60)
  assert.equal(P.plan(beat,48000).events.find(e=>e.control).value,30)
  const seq=new T.Sequence(48000),step=()=>seq.step(R.select(p,'keys'),{scene:1,position:0},0,t=>t/192,true)
  assert.equal(step().reset.cutoff,22)
  R.setLane(p,'keys','cutoff',[])
  assert.equal(step().reset.cutoff,K.defaults.cutoff)
  R.setLane(p,'keys','cutoff',null)
  assert.equal(step().reset.cutoff,18)
  R.setting(p,'keys','frozen',true)
  assert.equal(step().reset.voice,K.defaults.voice)
  assert.equal(R.lane(next,'keys','cutoff').length,2)
})
test('Strict dual routes and curve bounds reject malformed imports without discarding legacy projects',()=>{
  const {p,merged}=pair()
  for(const change of [v=>delete v.soloPair,v=>v.soloNative=true,v=>v.soloPair.keys.native=1,
    v=>v.soloPair.keys.extra=0,v=>delete v.keysTake,v=>v.soloCurves={},
    v=>v.soloCurves={beats:{attack:[]}},v=>v.soloCurves={keys:{voice:[{at:1,value:'bad'}]}},
    v=>v.soloCurves={keys:{cutoff:[{at:4000000,value:1}]}},
    v=>v.soloCurves={keys:{peak:[{at:5,value:1},{at:4,value:10}]}},
    v=>v.soloCurves={beats:{depth:Array(2049).fill({at:1,value:8})}}]){
    const candidate=Score.clone(merged);change(candidate)
    assert.throws(()=>Score.validate(candidate))
  }
  assert.deepEqual(Score.upgrade(Score.clone(p)),p)
})
test('An entire Keys note in a single wake block sounds once, then releases. Panic cancels it.',()=>{
  const vm=require('node:vm')
  let Voice
  const notices=[]
  vm.runInNewContext(K.worklet(),{sampleRate:48000,currentFrame:128,
    AudioWorkletProcessor:class{constructor(){this.port={postMessage:m=>notices.push(m)}}},
    registerProcessor:(_,v)=>Voice=v})
  const voice=new Voice({processorOptions:K.defaults})
  const command=data=>voice.port.onmessage({data})
  const render=()=>{const block=new Float32Array(128);voice.process([],[[block]]);return block}
  const hit={notes:[{id:'one',note:62,velocity:100}],trigger:true}
  command({checkClock:3});command(hit);command({off:true})
  assert.ok(render().some(v=>Math.abs(v)>.0001))
  assert.equal(voice.engine.live.gate,false);assert.equal(notices.length,0)
  render();assert.equal(notices[0].rendered,3)
  command(hit);command({off:true});command({panic:true})
  assert.ok(render().every(v=>v===0))
  command(hit);command({off:true});command(hit);render()
  assert.equal(voice.engine.live.gate,true)
})
