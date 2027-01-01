'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./project')
require('./midi')
require('./latency')
const K=require('../keys/voice'),C=require('../keys/capture')
const B=require('../beats/voice'),D=require('../beats/capture')
const Solo=require('./solo_playback')
function drums(){
  let time=0,take
  const kit={...B.defaults},muted=B.notes.map(()=>false)
  const r=D.recorder(()=>kit,muted,t=>take=t,()=>time)
  r.arm(120,8,2000)
  r.hit(1,35);time=2050;r.hit(1,55)
  kit.master=0;time=2065;r.hit(1,96)
  muted[1]=true;r.mutes();r.hit(1,83)
  time=16030;muted[1]=false;r.mutes();r.hit(6,119)
  time=18000;r.poll()
  return take
}
function keys(){
  let time=0,take
  const r=C.recorder(()=>K.defaults,t=>take=t,()=>time)
  r.arm(120,2,2000)
  r.down('before',50);time=2200;r.down('ma',62.13,96)
  time=3000;r.midi([176,64,127],1);r.up('ma')
  time=4410;r.midi([176,64,0],1);r.stop()
  return take
}
test('Eight scenes retain all strikes, mute order and opening kit through a project MIDI file',()=>{
  const t=drums(),p=D.project(t,Score)
  assert.equal(p.chain,'ABCDEFGH')
  assert.equal(t.kit.master,B.defaults.master)
  assert.deepEqual(t.events.map(e=>e.at),[0,50000,65000,65000,65000,14030000,14030000])
  const strikes=()=>Score.playEvents(p,0,13,0,16).map(e=>[e.offset,e.velocity])
  assert.deepEqual(strikes(),[[10,55],[12,96]])
  assert.equal(Solo.mode(p),'Take')
  p.scenes[0][13].steps[0].velocity=91
  assert.deepEqual(strikes(),[[0,91]])
  assert.equal(Solo.mode(p),'Mixed')
  assert.equal(Score.playEvents(p,7,18,0,16)[0].velocity,119)
  p.soloGrid=true
  assert.equal(Solo.mode(p),'Grid')
  assert.equal(Score.playEvents(p,7,18,0,16)[0].offset,0)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
  assert.deepEqual(p.beatsTake,t)
})
test('Count-in rejects pickups, keeps rests and projects sustained notes across scenes',()=>{
  const t=keys(),p=C.project(t,Score)
  assert.deepEqual(t.notes,[{pitch:6213,velocity:96,at:200000,up:1000000,end:2410000}])
  assert.equal(Score.playEvents(p,1,3,0,16)[0].gate,79)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
  const plan=Solo.plan(p,48000)
  assert.equal(plan.events[0].note,62.13)
  assert.deepEqual(plan.events.map(e=>e.frame),[9600,115680])
  assert.equal(Solo.plan(p,48000,true).events.filter(e=>e.velocity).length,2)
})
test('Native preview is audible, releases all keys, zeroes its tail and leaves the score alone',()=>{
  for(const [p,Voice] of [[D.project(drums(),Score),B.Engine],[C.project(keys(),Score),K.Engine]]){
    const before=structuredClone(p)
    for(const grid of [false,true]){
      const plan=Solo.plan(p,44100,grid),player=new Solo.Player(plan,Voice),block=new Float32Array(128)
      let peak=0
      while(player.render(block)){
        for(const v of block)peak=Math.max(peak,Math.abs(v))
      }
      assert.ok(peak>.001&&Number.isFinite(peak))
      assert.equal(player.held.size,0)
      assert.equal(player.render(block),false)
      assert.ok(block.every(v=>v===0))
      assert.deepEqual(p,before)
    }
  }
})
test('Capture validates malformed kits, event times, formats, and ambiguous projects',()=>{
  for(const bad of [t=>t.bars=3,t=>t.events[0].mask=1024,t=>t.events[1].velocity=0,
    t=>t.events[2].at=0,t=>t.events[1].pad=10,t=>t.events[1].mask=2,t=>t.kit.kick=101,
    t=>t.events[6].at=16000000,t=>t.events.length=2049]){
    const t=drums();bad(t);assert.throws(()=>D.validate(t))
  }
  assert.throws(()=>C.validate({...keys(),bars:3}))
  assert.throws(()=>Score.validate({...D.project(drums(),Score),keysTake:keys()}))
  assert.throws(()=>Score.validate({...Score.make(),soloGrid:true}))
})
test('Muted starters do not arm a silent drum take and a full take stops without overrunning',()=>{
  let t
  const muted=B.notes.map(()=>true),r=D.recorder(()=>B.defaults,muted,v=>t=v,()=>42)
  r.arm(100);r.hit(0,80);r.stop()
  assert.equal(t,null)
  muted[0]=false;r.arm(100)
  for(let j=0;j<2048;j++)r.hit(0,80)
  assert.equal(t.events.length,2048)
  assert.equal(t.trimmed,true)
})

test('Dense wall time covers a slow audio clock once, only on local uninterrupted playback',()=>{
  for(const kind of ['local','writing','midi','sparse','cue','restart','live','step zero','short']){
    const score=Score.make(),t=new StudioTiming(),next={scene:0,step:2,position:2}
    if(kind==='live')t.select('live')
    t.begin({},score)
    if(kind!=='sparse')for(let i=12;i<=21;i++)score.scenes[0][i].steps[2].velocity=100
    t.steps=t.sinceRestart=kind==='restart'?10:40;t.stepVoices=14;t.setupSeconds=.005
    t.setupStartedMs=kind==='short'?null:performance.now()-120
    t.previewNext(score,next)
    if(kind==='cue')next.queued=1
    if(kind==='step zero')next.step=0
    const allowed=t.canRead(.59,0,score,next,kind==='midi'?{notes:true}:null,kind==='writing')
    assert.equal(allowed,kind==='local',kind)
    assert.equal(t.batchReads,+allowed)
    assert.equal(t.canRead(.59,0,score,next),false,kind)
  }
})
