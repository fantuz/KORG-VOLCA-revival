'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const V=require('../monotribe/voice'),B=require('../bass/voice'),C=require('../monotribe/comparison')
for(const name of ['samples','synth','project','automation','benchmark','setlist','show',
    '../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction',
    'archive','inspection','preservation_drill'])require('./'+name)
test('legacy MONOTRIBE patches stay dry and invalid or cross-model files are refused',()=>{
  const {warmth,...patch}=V.defaults
  assert.deepEqual(V.read({format:'monotribe-voice/1',patch}),V.defaults)
  assert.throws(()=>V.read({format:'monotribe-voice/1',patch:V.defaults}))
  assert.throws(()=>V.read(V.patchFile(patch)))
  for(const [a,b] of [[V,B],[B,V]])for(const preset of Object.values(a.patches)){
    const sound=a.validate({...a.defaults,...preset}),file=a.patchFile(sound)
    assert.deepEqual(a.read(JSON.parse(JSON.stringify(file))),sound)
    assert.throws(()=>b.read(file))
    assert.throws(()=>a.read({...file,port:'private'}))
  }
  for(const bad of [{pitch2:1201},{pitch1:-1201},{wave2:'noise'},{rate:NaN},{amount:101},{octave:0}])
    assert.throws(()=>B.validate({...B.defaults,...bad}))
})
test('Bass follows the selected channel, including 10, with octave, pitch, pedal and Solo controls',()=>{
  const notes=[],p={...B.defaults}
  const k=B.keys(n=>notes.push(n),()=>assert.fail(),(id,value)=>p[id]=value,()=>p)
  k.midi([144,48,80],10)
  assert.equal(notes.length,0)
  for(const cc of [5,11,40,41,42,43,44,45,46,47,48,71,74]){
    k.midi([185,cc,127],10)
    assert.equal(p[B.mapping[cc]],cc===40?2:cc>=43&&cc<=45?1200:100)
  }
  k.midi([153,48,80],10)
  assert.equal(notes.at(-1).note,84)
  k.midi([185,64,127],10);k.midi([153,48,0],10)
  assert.equal(notes.at(-1).note,84)
  k.midi([185,64,0],10);assert.ok(notes.at(-1).off)
  k.midi([185,123,0],10);assert.ok(notes.at(-1).panic)
})
test('all Bass patches remain bounded at extreme settings, muted banks, Note Off and panic',()=>{
  for(const rate of [44100,48000,96000])for(const preset of Object.values(B.patches)){
    const out=new Float32Array(rate/4),e=new B.Engine(rate,{...B.defaults,...preset})
    e.command({note:45,velocity:127,trigger:true});e.render(out)
    assert.ok(out.some(v=>Math.abs(v)>.001))
    e.command({patch:{...e.p,cutoff:100,depth:100,target:'all',peak:100,level:100,drive:100}})
    e.command({note:127,velocity:127,trigger:true});e.render(out)
    assert.ok(out.every(v=>Number.isFinite(v)&&Math.abs(v)<=.60001))
    e.command({panic:true});e.render(out);assert.ok(out.every(v=>v===0))
    e.command({patch:{...B.defaults,wave1:'off',wave2:'off',wave3:'off'}})
    e.command({note:45,velocity:100,trigger:true});e.render(out)
    assert.ok(out.every(v=>v===0))
    e.command({patch:B.defaults});e.render(out);e.command({off:true});e.render(out)
    assert.ok(out.slice(-128).every(v=>Math.abs(v)<1e-6))
  }
})
test('each oscillator tunes independently and slide preserves the modulation phase',()=>{
  for(const j of [1,2,3]){
    const p={...B.defaults,wave1:'off',wave2:'off',wave3:'off',amount:0,cutoff:100}
    p['wave'+j]='saw';p['pitch'+j]=(j-2)*1200
    const e=new B.Engine(48000,p),x=new Float32Array(48000)
    e.command({note:69,velocity:120,trigger:true});e.render(x);e.render(x)
    let count=0
    for(let i=1;i<x.length;i++)if(x[i-1]<0&&x[i]>=0)count++
    assert.ok(Math.abs(count-440*2**(j-2))<=1)
    const phase=e.lfo
    e.command({note:76,velocity:120,trigger:true});assert.equal(e.lfo,phase)
    e.command({patch:{...p,glide:0}});e.command({note:65,velocity:120,trigger:true})
    assert.equal(e.lfo,0)
  }
})
test('isolated pitch, amplitude and noise measurements use the voice at all three rates',()=>{
  for(const rate of [44100,48000,96000]){
    for(const [mode,min,max] of [['rise',350,440],['slide',90,115],['peak',600,780]]){
      const data=C.reference(mode,rate)
      const values=C.compare(mode,data,data,rate)
      assert.equal(new Set(values).size,1)
      assert.ok(values[0]>=min&&values[0]<=max)
    }
    for(const over of [0,1])assert.throws(()=>C.measure('rise',new Float32Array(rate*2).fill(over),rate))
    assert.throws(()=>C.measure('slide',C.reference('rise',rate),rate))
  }
})
test('two dated observations keep per-slot transitions and reject alias swaps, malformed dates and private extras',()=>{
  const review=PreservationDrill.review([StudioSetlist.evening(),PreservationDrill.fixture().preservation])
  const first=PreservationDrill.dated(review,'2026-12-10')
  const next=PreservationDrill.dated(review,'2027-01-01')
  first.units.bass.slots[2]='conflict';next.units.bass.slots[2]='recorded'
  first.units.keys.working='recorded';next.units.keys.working='unknown'
  const result=PreservationDrill.compareDates(next,first)
  assert.equal(result.rows.flatMap(r=>r.slots).length,58)
  assert.equal(result.rows[0].slots[2],'conflict → recorded')
  assert.equal(result.rows[1].working,'recorded → unknown')
  for(const wrong of [{...next,date:'2026-02-30'},{...next,date:first.date},{...next,notes:'private'}])
    assert.throws(()=>PreservationDrill.compareDates(wrong,first))
  next.units['monotribe-a'].alias=first.units['monotribe-b'].alias
  assert.throws(()=>PreservationDrill.compareDates(first,next))
})
