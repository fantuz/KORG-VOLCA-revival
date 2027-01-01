'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
for(const mod of ['project','midi','latency','mix','benchmark','solo_playback','solo_transport','setlist',
  '../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction','archive','inspection','preservation_drill'])require('./'+mod)
const fm=require('./fm_solo'),R=SoloParts,S=Score
function source(){
  let ms=0,keys,beats
  const k=KeysCapture.recorder(()=>KeysVoice.defaults,v=>keys=v,()=>ms)
  k.arm(120,4);k.down('key',60,104);ms=740;k.control('cutoff',20);ms=3020;k.up('key')
  ms=4200;k.down('key',61,85);k.stop()
  ms=0
  const b=BeatsCapture.recorder(()=>BeatsVoice.defaults,Array(10).fill(false),v=>beats=v,()=>ms)
  b.arm(120,4);b.hit(1,99);ms=2010;b.hit(2,105);ms=2030;b.hit(2,77);b.stop()
  return {keys,beats}
}
test('Map two separate takes into C–F. Repeat detailed hits and chase a trimmed held chord.',()=>{
  const {keys,beats}=source(),place={at:2,first:1,size:2,times:2}
  const original=S.make(true),stamp=JSON.stringify(original)
  const a=R.merge(original,keys,{place,native:true,extend:true}).project
  const p=R.merge(a,beats,{place,native:true}).project
  assert.deepEqual(R.mapping(p,'keys'),[-1,-1,1,2,1,2,-1,-1])
  assert.equal(JSON.stringify(original),stamp)
  for(const i of [0,1,6,7])assert.deepEqual(p.scenes[i],original.scenes[i])
  for(const scene of [2,4]){
    assert.equal(S.playEvents(p,scene,14,0,16).length,2)
    const seq=new SoloTransport.Sequence(48000),view=R.select(p,'keys')
    const packet=seq.step(view,{scene,position:0},0,t=>t/192,true)
    assert.equal(packet.reset.cutoff,20)
    assert.equal(packet.events.filter(e=>e.note===60).length,1)
    assert.equal(KeysCapture.source(p,scene)[0].note,60)
  }
  assert.equal(BeatsCapture.source(p,0,14),null)
  p.scenes[2][14].steps[0].velocity=1
  assert.equal(BeatsCapture.source(p,2,14),null)
  assert.equal(BeatsCapture.source(p,4,14).length,2)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
  const copy=R.merge(p,p.keysTake,{place:{at:7,first:0,size:1},reuse:true}).project
  assert.equal(copy.soloPlacement.keys[7],0)
  assert.deepEqual(copy.scenes.slice(0,7),p.scenes.slice(0,7))
  for(const q of [{at:-1},{first:3,size:2},{times:3},{size:0},{at:.5}])assert.throws(()=>R.placement(keys,q))
  for(const map of [[],[1],Array(8).fill(-1),[4,0,0,0,0,0,0,0],['1',0,0,0,0,0,0,0]])
    assert.throws(()=>S.validate({...p,soloPlacement:{keys:map}}))
})
test('Curve operations preview beat shifts without mutating the recorded microseconds',()=>{
  const {keys}=source(),rows=[{at:1000,value:1},{at:234000,value:2},{at:800000,value:3}]
  const opts={from:0,to:1,beats:2,snap:4}
  const shifted=R.range(keys,rows,opts)
  assert.deepEqual(shifted.list.map(x=>x.at),[800000,1000000,1250000])
  assert.deepEqual(R.range(keys,rows,{...opts,copy:true}).list.map(x=>x.at),[1000,234000,800000,1000000,1250000])
  for(const invalid of [{snap:1},{from:2},{to:3},{beats:-1},{beats:0,copy:true,snap:0},{beats:17}])
    assert.throws(()=>R.range(keys,rows,{...opts,...invalid}))
  assert.equal(rows[0].at,1000)
})
test('Six-operator local FM files, routes and Project MIDI use independent patches',()=>{
  for(let n=0;n<4;n++){
    const patch=fm.preset(n)
    assert.ok(StudioSynth.validate('fm',patch))
    assert.equal(StudioSynth.graph(patch.algorithm).length,6)
    const file={format:'studio-fm-solo/1',patch}
    const p=S.make()
    Object.assign(p.mix[1],{voice:'fm',patch:fm.read(file)})
    assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
    assert.throws(()=>fm.read({...file,patch:StudioSynth.make('fm')}))
    patch.operators[0].ratio=Infinity
    assert.throws(()=>fm.read(file))
    assert.notEqual(p.mix[1].patch.operators[0].ratio,Infinity)
  }
})
test('Replay the 2.46 Intel Live wake before step 52. Limit protection to this callback and scene.',()=>{
  const score=StudioBenchmark.denseFixture(true),grid=S.timeline(score)
  const make=()=>{
    const t=new StudioTiming()
    t.select('live');t.steps=t.sinceRestart=51;t.previousWake=0;t.dense=1
    t.futureSteps=[.028093,.153093];t.previewNext(score,grid.steps[51])
    t.wake(71.2,.278093,0)
    return t
  }
  for(const [port,record,block] of [[{mode:'external'}],[{mode:'internal',buses:[],notes:true}],[null,true],[null,false,true]]){
    const t=make()
    assert.equal(t.canRead(.278093,0,score,grid.steps[51],port,record,block),false)
  }
  for(const reason of ['normal','wake','scene','launch','cancel','boundary']){
    const t=make()
    for(let n=0;n<3;n++){
      const next={...grid.steps[51+n]},due=.278093+n*.125
      if(n===1){
        if(reason==='wake')t.wake(75,due,.002)
        if(reason==='scene')next.scene=0
        if(reason==='launch')next.queued=1
        if(reason==='cancel')t.cancelRollPair()
        if(reason==='boundary')next.step=0
        if(reason!=='normal'){assert.equal(t.canRead(due,0,score,next),false,reason);break}
      }
      assert.ok(t.canRead(due,0,score,next),String(n))
      t.observeStep(due,0);t.previewNext(score,grid.steps[52+n])
    }
    if(reason==='normal'){
      assert.equal(t.liveEarlyReads,3)
      assert.equal(t.canRead(.653093,0,score,grid.steps[54]),false)
    }
  }
})
test('Observed clock intervals need adjacent active cycles and a known transport event requires coverage',()=>{
  const D=PreservationDrill,r=D.review([StudioSetlist.evening(),D.fixture().preservation])
  r.panel=D.panelSheet(r);r.context=D.observationSheet(r);r.cycles=D.cycleSheet(r);r.passes=D.passSheet(r)
  Object.assign(r.context.beats[0],{fromMs:0,toMs:4000,input:'active'})
  const list=r.passes.beats[0]
  list.push({startMs:0,endMs:2000,notes:'unknown',pulse:'active',transport:'active'})
  list.push({...list[0],startMs:2000,endMs:4000,event:'continue',gapMs:42})
  const a=D.dated(r,'2026-11-01')
  list[1].gapMs=64;list[1].event='position'
  const b=D.dated(r,'2026-11-02')
  assert.equal(b.format,'revival-review/7')
  assert.match(D.compareDates(a,b).rows.flatMap(row=>row.panel).join(' '),/continue → position · Clock interval 42 ms → 64 ms/)
  for(const bad of [{startMs:2020},{pulse:'quiet'},{event:'misc'},{transport:'unknown'},{gapMs:100000},{gapMs:0}]){
    const c=S.clone(b)
    Object.assign(c.passes.beats[0][1],bad)
    assert.throws(()=>D.compareDates(a,c))
  }
})
