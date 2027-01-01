'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./project')
require('./midi')
require('./latency')
const K=require('../keys/voice'),C=require('../keys/capture'),B=require('../beats/voice')
function record(){
  let ms=0,result
  const patch={...K.defaults}
  const r=C.recorder(()=>patch,t=>result=t,()=>ms)
  r.arm(120)
  const at=(t,...d)=>{ms=t;if(d.length)r.midi(d,1);return r.poll()}
  return {r,patch,at,get take(){return result}}
}
test('Keys take begins on the first attack, distinguishes stacked keys and captures key-up before damper release',()=>{
  const s=record(),{at}=s
  at(0,145,60,120);at(4000,144,60,80);s.patch.level=94
  at(4050,144,60,90);at(4070,176,64,95)
  at(4090,144,60,0);at(4140,176,64,0);at(4250,128,60,0)
  at(6000)
  const t=s.take
  assert.equal(t.patch.level,K.defaults.level)
  assert.deepEqual(t.notes.map(n=>[n.pitch,n.at,n.up,n.end]),[[6000,0,90000,140000],[6000,50000,250000,250000]])
  const score=C.project(t,Score),events=()=>Score.playEvents(score,0,3,0,16)
  assert.deepEqual(events().map(e=>[e.offset,e.gate,e.velocity]),[[0,27,80],[10,38,90]])
  assert.deepEqual(MidiFile.decode(MidiFile.encode(score)).project,score)
  const step=score.scenes[0][3].steps[0]
  step.note++
  assert.equal(C.source(score),null);assert.equal(events()[0].note,61)
  step.note--
  assert.equal(events().length,2)
  assert.equal(Score.playEvents(score,0,3,1,16,{chase:true}).length,2)
  assert.deepEqual(score.keysTake,t)
})
test('Keys take limits, invalid fields, held notes at the cut and high pitches',()=>{
  const s=record()
  s.at(10,144,60,92);s.at(40,224,127,127);s.at(2010)
  assert.equal(s.take.notes[0].end,2000000)
  assert.ok(s.take.trimmed&&s.take.expression)
  for(const patch of [{bpm:1},{extra:1},{patch:{}},{notes:[]},{notes:Array(257).fill(s.take.notes[0])},
      {notes:[{...s.take.notes[0],up:-1}]},{pedal:[{at:1,value:128}]}])
    assert.throws(()=>C.project({...s.take,...patch},Score))
  const q=record()
  q.patch.octave=2
  for(let i=0;i<=256;i++)q.at(i,144,127,50)
  assert.equal(q.take.notes.length,256)
  assert.equal(Score.playEvents(C.project(q.take,Score),0,3,0)[0].note,127)
})
test('A remains frozen on edits and fades smoothly to a level-matched reference',()=>{
  const p={...K.defaults,level:80},engine=new K.Compare(48000,p),block=new Float32Array(128)
  const keys=K.keys(e=>engine.command(e),assert.fail,assert.fail,()=>p)
  keys.down('a',60,100);engine.command({reference:p})
  engine.command({patch:{...p,level:48}})
  engine.command({compare:true})
  engine.render(block)
  assert.ok(engine.mix>0&&engine.mix<1)
  for(let i=0;i<320;i++)engine.render(block)
  assert.equal(engine.mix,1);assert.ok(engine.gain>=.5&&engine.gain<.9)
  assert.ok(block.some(v=>Math.abs(v)>.001)&&block.every(v=>Math.abs(v)<=.95))
  engine.command({compare:false});for(let i=0;i<8;i++)engine.render(block)
  assert.equal(engine.mix,0);engine.command({panic:true});engine.render(block)
  assert.ok(block.every(v=>!v))
})
test('BEATS maps ten distinct notes, all twenty controls and panic on the chosen channel',()=>{
  assert.equal(new Set(B.notes).size,10)
  for(const [i,n] of B.notes.entries()){
    assert.deepEqual(B.midi([153,n,53],10),{pad:i,velocity:53})
    assert.equal(B.midi([153,n,0],10),undefined)
    assert.equal(B.midi([153,n,53],1),undefined)
  }
  for(let i=0;i<20;i++)assert.deepEqual(B.midi([185,i+40,127],10),{id:B.controls[i],value:100})
  for(const d of [[255],[185,120,0],[185,123,0]])assert.ok(B.midi(d,10).panic)
  assert.throws(()=>B.read({format:'volca-beats-kit/1',kit:{...B.defaults,master:101}}))
})
test('Every BEATS part renders in each kit, hats choke, mute and panic cancel repeats',()=>{
  const out=new Float32Array(8192)
  for(const settings of Object.values(B.kits)){
    const kit=B.read({format:'volca-beats-kit/1',kit:{...B.defaults,...settings}})
    const b=new B.Engine(48000,kit)
    for(let i=0;i<10;i++){
      b.command({pad:i,velocity:110});b.render(out)
      assert.ok(out.some(x=>Math.abs(x)>.005)&&out.every(x=>Math.abs(x)<1))
      b.command({panic:true});b.render(out);assert.ok(out.every(x=>x===0))
    }
    b.command({pad:5,velocity:100});b.command({pad:4,velocity:100})
    assert.equal(b.voices[5],null)
    b.command({muted:B.notes.map((_,i)=>i===4)});b.command({pad:4,velocity:90})
    b.render(out);assert.ok(out.every(x=>!x))
  }
})
test('Balanced can prepare exactly one additional dense group after costly local setup',()=>{
  for(const kind of ['local','writing','route','cue','cheap','live','sparse','new bar']){
    const score=Score.make(),t=new StudioTiming(),next={scene:0,step:2,position:2}
    if(kind==='live')t.select('live')
    t.begin({},score)
    if(kind!=='sparse')for(let i=12;i<=21;i++)score.scenes[0][i].steps[2].velocity=100
    t.steps=t.sinceRestart=30;t.stepVoices=16;t.setupSeconds=kind==='cheap'?.023:.120
    t.previewNext(score,next)
    if(kind==='cue')next.queued=1
    if(kind==='new bar')next.step=0
    const allowed=t.canRead(.59,0,score,next,kind==='route'?{notes:true}:null,kind==='writing')
    assert.equal(allowed,kind==='local',kind)
    assert.equal(t.batchReads,+allowed)
    assert.equal(t.canRead(.59,0,score,next),false,kind)
  }
})
