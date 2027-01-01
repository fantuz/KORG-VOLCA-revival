'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
for(const mod of ['project','midi','mix','solo_playback','solo_transport','fm_solo','setlist',
  '../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction','archive','inspection','preservation_drill'])require('./'+mod)
const R=SoloParts,S=Score,F=FMCapture
function capture(bars=1){
  let now=0,take
  const r=F.recorder(t=>take=t,()=>now)
  r.arm(120,bars,FMSolo.preset(1),false)
  r.control(1,41,72);r.control(1,64,127)
  now=500
  const a=r.down(60,99,72,1),b=r.down(66,90,72,1)
  now=700;r.up(a);now=1000;r.control(1,64,0);r.end(a)
  now=2600;r.up(b);r.end(b);r.stop()
  return take
}
test('FM raw and effective velocity, pedal gates, bar splits, project MIDI and grid fallback',()=>{
  const t=capture(2)
  assert.deepEqual(t.notes[0],{at:0,note:60,raw:99,velocity:72,channel:1,up:200000,end:500000})
  const original=S.make(),p=F.place(original,t,1,1)
  assert.ok(!original.fmTakes)
  assert.deepEqual(S.playEvents(p,1,1,0,16).map(n=>[n.note,n.gate]),[[60,96],[66,384]])
  assert.equal(S.playEvents(p,2,1,0,16)[0].gate,19)
  assert.equal(S.playEvents(p,1,1,1,16,{chase:true}).length,2)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
  assert.throws(()=>F.place(p,t,1,2),/occupies/)
  assert.throws(()=>F.place(p,t,1,7))
  const moved=F.place(p,t,2,3,true,0)
  assert.equal(S.playEvents(moved,1,1,0,16).length,0)
  p.scenes[1][1].steps[0].note=72
  assert.deepEqual(S.playEvents(p,1,1,0,16).map(n=>n.note),[72])
  const q=F.remove(p,0)
  assert.equal(q.scenes[1][1].steps[0].note,72)
  assert.ok(!q.fmTakes)
})
test('FM accepts 8 placements and rejects overlaps, malformed channels, releases and a fourth voice',()=>{
  const t=capture()
  assert.equal(t.reason,'limit')
  let p=S.make()
  for(let n=0;n<8;n++)p=F.place(p,t,0,n)
  assert.throws(()=>F.place(p,t,1,0),/Eight/)
  p.fmTakes[1].at=0
  assert.throws(()=>S.validate(p))
  for(const field of [{raw:0},{channel:17},{up:-1},{end:0},{up:500001}]){
    const x=S.clone(t);Object.assign(x.notes[0],field)
    assert.throws(()=>F.validate(x))
  }
  assert.throws(()=>F.validate({...t,notes:t.notes.concat(t.notes)}))
  assert.throws(()=>F.validate({...t,controls:[{cc:42,value:2,channel:0,at:0}]}))
})
test('FM empty cancel, simultaneous voice stealing, held keys and MIDI disconnect',()=>{
  let done='unset'
  const r=F.recorder(t=>done=t,()=>0)
  const arm=()=>r.arm(200,1,FMSolo.preset(2),true)
  arm();r.stop()
  assert.equal(done,null)
  arm()
  const a=r.down(60,100,100,1)
  r.down(61,100,100,1);r.down(62,100,100,1)
  r.end(a);r.down(63,100,100,1);r.stop('input')
  assert.equal(done.reason,'input')
  assert.equal(done.notes[3].at,1)
  assert.equal(done.notes[3].up,null)
})
function duo(n){
  let ms=0,keys,beats
  const k=KeysCapture.recorder(()=>KeysVoice.defaults,v=>keys=v,()=>ms)
  k.arm(120);k.down('a',60+n,80);ms=200;k.up('a');k.stop()
  ms=0
  const b=BeatsCapture.recorder(()=>BeatsVoice.defaults,Array(10).fill(false),v=>beats=v,()=>ms)
  b.arm(120);b.hit(1,99);ms=10;b.hit(1,100+n);b.stop()
  return {keys,beats}
}
test('Four sources per instrument keep independent curves, native scheduling and scene ownership',()=>{
  let p=S.make()
  for(let at=0;at<4;at++){
    const pair=duo(at)
    for(const k of R.kinds){
      p=R.merge(p,pair[k],{native:true,keep:true,place:{at}}).project
      R.setLane(p,k,k==='keys'?'cutoff':'depth',[{at:0,value:50+at}])
    }
  }
  for(const k of R.kinds)assert.throws(()=>R.merge(p,duo(4)[k],{keep:true}),/Four/)
  const swapped=R.switchTake(R.switchTake(p,'keys',0),'beats',2)
  assert.equal(R.lane(swapped,'keys','cutoff')[0].value,50)
  const restored=MidiFile.decode(MidiFile.encode(swapped)).project
  assert.deepEqual(restored,swapped)
  for(const q of [p,restored])for(let scene=0;scene<4;scene++){
    assert.equal(S.playEvents(q,scene,3,0,16)[0].note,60+scene)
    assert.equal(S.playEvents(q,scene,13,0,16)[1].velocity,100+scene)
    const seq=new SoloTransport.Sequence(48000)
    const packet=seq.step(R.select(q,'keys'),{scene,position:0},0,t=>t/192,true)
    assert.ok(packet.events.some(e=>e.note===60+scene))
    assert.ok(packet.events.some(e=>e.control==='cutoff'&&e.value===50+scene))
  }
  const bad=S.clone(p)
  bad.soloBank.keys[0].map[1]=0
  assert.throws(()=>S.validate(bad))
  const removed=R.switchTake(p,'keys',1,true)
  assert.equal(removed.soloBank.keys.length,3)
  assert.equal(removed.soloBank.beats.length,4)
})
test('Render lead-in clamps to start and rejects unsupported ranges',()=>{
  assert.deepEqual([0,1,2,4,'all'].map(x=>StudioMix.leadStart(4,x)),[4,3,2,1,1])
  assert.throws(()=>StudioMix.leadStart(1,-1))
})

test('Boundary review distinguishes monitor gaps, quiet clocks and unmeasured intervals',()=>{
  const D=PreservationDrill,r=D.review([StudioSetlist.evening(),D.fixture().preservation])
  r.panel=D.panelSheet(r);r.context=D.observationSheet(r);r.cycles=D.cycleSheet(r);r.passes=D.passSheet(r)
  Object.assign(r.context.beats[0],{fromMs:0,toMs:4000,input:'active'})
  const list=r.passes.beats[0]
  list.push({startMs:0,endMs:2000,notes:'unknown',pulse:'active',transport:'active'})
  list.push({...list[0],startMs:2000,endMs:4000,event:'continue',gapMs:42})
  const a=D.dated(r,'2026-11-01')

  function evidence(override,log={}){
    const copy=S.clone(r)
    Object.assign(copy.context.beats[0],log)
    Object.assign(copy.passes.beats[0][1],{gapMs:null,event:'unknown'},override)
    const b=D.dated(copy,'2026-11-02')
    return D.compareDates(a,b).rows.flatMap(row=>row.panel).join(' ')
  }
  assert.match(evidence({}),/measured → active, interval unmeasured/)
  assert.match(evidence({startMs:2040}),/40 ms between logged passes/)
  assert.match(evidence({pulse:'quiet'}),/quiet clock pass/)
  assert.match(evidence({pulse:'unknown',transport:'unknown'},{toMs:2200}),/outside monitor coverage/)
})
