'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
require('./project')
require('./midi')
require('./latency')
const K=require('../keys/voice'),C=require('../keys/capture')
const B=require('../beats/voice'),D=require('../beats/capture')
const P=require('./solo_playback'),T=require('./solo_transport')
function project(keys){
  let ms=0,t
  const save=v=>t=v,now=()=>ms,muted=B.notes.map(()=>false)
  if(keys){
    const r=C.recorder(()=>K.defaults,save,now)
    r.arm(120,2);r.midi([144,60,101],1)
    ms=400;r.midi([176,74,32],1)
    ms=1540;r.control('voice','unison')
    ms=2110;r.midi([144,64,100],1)
    ms=2240;r.midi([128,60,0],1)
    ms=3120;r.midi([128,64,0],1);r.stop()
  }else{
    const r=D.recorder(()=>B.defaults,muted,save,now)
    r.arm(120,2);r.hit(0,120);r.hit(1,100)
    ms=130;r.control('depth',60)
    ms=1920;r.hit(9,110);r.hit(2,70)
    ms=1980;muted[2]=true;r.mutes()
    ms=2010;r.hit(2,100);r.control('master',40)
    ms=2130;muted[2]=false;r.mutes();r.hit(2,90)
    ms=2450;r.hit(6,101);r.stop()
  }
  const p=(keys?C:D).project(t,Score)
  p.soloNative=true
  return p
}
function run(p,rate,from=1){
  const keys=!!p.keysTake,Voice=keys?K.Engine:B.Engine
  const map=Score.timeline(p,from),seq=new T.Sequence(rate)
  const packets=map.steps.map((c,j)=>{
    const b=map.secondsAt(j*24)
    return seq.step(p,c,b,t=>map.secondsAt(j*24+t)-b,!j)
  })
  const kernel=new T.Kernel(rate,keys,P.Player,Voice)
  kernel.queue=structuredClone(packets)
  const tracks=Array.from({length:keys?1:10},()=>new Float32Array(packets.at(-1).end))
  for(let f=0;f<tracks[0].length;f+=128)kernel.render(tracks.map(l=>l.subarray(f,f+128)),f)
  return {tracks,packets}
}
for(const keys of [true,false]){
  const name=keys?'Keys':'BEATS'
  test(name+' control movements, freeze and engine choice survive MIDI, bad points fail closed',()=>{
    const p=project(keys),t=p.keysTake||p.beatsTake
    assert.equal(P.controls(t).length,2)
    p.soloStatic=true
    assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
    const {packets}=run(p,48000)
    assert.equal(packets.flatMap(x=>x.events).filter(e=>e.control).length,0)
    assert.equal(P.plan(p,48000).events.filter(e=>e.control).length,2)
    const point=P.controls(t)[0]
    for(const invalid of [{id:'toString'},{at:-1},{value:101},{id:'unknown'},{extra:true}]){
      const orig={...point}
      Object.assign(point,invalid);assert.throws(()=>Score.validate(p))
      for(const k in point)delete point[k]
      Object.assign(point,orig)
    }
    p.soloNative=false;assert.throws(()=>Score.validate(p))
  })
  test(name+' all strips sum to Solo across a scene boundary, at 44.1 and 48 kHz',()=>{
    const p=project(keys)
    for(const rate of [44100,48000]){
      const {tracks,packets}=run(p,rate)
      assert.equal(packets.filter(x=>x.reset).length,1)
      const reference=new Float32Array(tracks[0].length)
      const player=new P.Player(P.plan(p,rate),keys?K.Engine:B.Engine)
      for(let i=0;i<reference.length;i+=128)player.render(reference.subarray(i,i+128))
      let error=0,peak=0
      for(let i=0;i<reference.length;i++){
        let sum=0
        for(const t of tracks)sum+=t[i]
        error=Math.max(error,Math.abs(sum-reference[i]))
        peak=Math.max(peak,Math.abs(sum))
      }
      assert.ok(peak>.001&&error<.00001,'peak '+peak+' error '+error)
    }
  })
  test(name+' discontinuous seeks recover prior controls and holds or masks without replaying hits',()=>{
    const p=project(keys),rate=44100
    const {packets}=run(p,rate,2),start=packets[0]
    if(keys){
      assert.equal(start.reset.voice,'unison')
      assert.equal(start.reset.cutoff,25)
      assert.equal(start.events[0].note,60)
    }else{
      assert.equal(start.reset.depth,60)
      assert.ok(start.events[0].muted[2])
      assert.equal(start.events.filter(e=>e.pad!==undefined).length,1)
    }
    const seq=new T.Sequence(rate),step=pos=>seq.step(p,{scene:0,position:pos},0,t=>t/192)
    const first=step(0);step(1)
    assert.deepEqual(step(0),first)
    p.soloGrid=true
    const edited=step(0)
    assert.ok(edited.events.some(e=>e.velocity))
    assert.equal(edited.events.filter(e=>e.velocity).length,keys?1:2)
  })
}
test('Solo follows changes within steps and uses absolute frames, without cumulative drift',()=>{
  const p=project(true)
  p.timing=[{bar:1,tick:48,us:750000}]
  const {packets}=run(p,44100)
  const control=packets.flatMap(x=>x.events).find(e=>e.control)
  assert.equal(control.frame,Math.round(.475*44100))
  for(let i=1;i<packets.length;i++)assert.equal(packets[i-1].end,packets[i].start)
})

test('Only adjacent slow local groups can request one further dense step',()=>{
  for(const kind of ['wall','audio','short','gap','cancel','writing','sparse','midi','late','cue']){
    const p=Score.make(),t=new StudioTiming(),next={scene:0,step:2,position:2}
    t.begin({},p);t.steps=t.sinceRestart=40
    for(let i=12;i<=21;i++)p.scenes[0][i].steps[2].velocity=100
    t.stepVoices=10;t.setupStartedMs=null;t.setupSeconds=kind==='short'?.039:.043
    t.previewNext(p,next)
    assert.equal(t.canRead(.56,0,p,next),false,kind)
    t.steps+=kind==='gap'?2:1
    if(kind==='cancel')t.cancelRollPair()
    if(kind==='wall'){t.setupStartedMs=performance.now()-50;t.setupSeconds=.005}
    else t.setupSeconds=.047
    if(kind==='sparse')t.stepVoices=7
    t.previewNext(p,next)
    if(kind==='cue')next.queued=1
    const ok=t.canRead(kind==='late'?.641:.56,0,p,next,kind==='midi'?{notes:true}:null,kind==='writing')
    assert.equal(ok,['wall','audio'].includes(kind),kind)
    assert.equal(t.batchReads,+ok)
    if(ok)assert.equal(t.canRead(.56,0,p,next),false)
  }
})
