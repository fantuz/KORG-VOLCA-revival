// No MIDI or audio devices. Exercise the exact graph scheduled by the renderer.
'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./synth.js')
require('./sound.js')
const {validate,make,presets,graph,save,library,storageKey}=StudioSynth

test('four independent built-ins per sound with strict fixed-shape validation',()=>{
  for(const voice of ['fm','fm2','modular']){
    assert.equal(presets(voice).length,4)
    for(const [i] of presets(voice).entries()){
      const a=make(voice,i),b=make(voice,i)
      assert.ok(validate(voice,a))
      assert.deepEqual(a,b)
      if(voice==='modular')a.routes[0].depth=101
      else a.operators[0].attack=0
      assert.ok(!validate(voice,a))
      assert.ok(validate(voice,b))
      assert.ok(!validate(voice,{...b,path:'private.wav'}))
    }
  }
  assert.deepEqual(make('fm2'),make('fm',1))
  for(const x of [null,'',undefined,'drum','nubass','__proto__']){
    assert.equal(validate(x,make('fm')),false)
    assert.throws(()=>make(x))
    assert.throws(()=>storageKey(x))
  }
  assert.equal(validate('modular',make('fm')),false)
  assert.throws(()=>make('fm',4))
})

test('malformed chains, extra fields, control ranges and invalid route names fail closed',()=>{
  const fm=make('fm'),mod=make('modular')
  for(const algorithm of ['__proto__','unknown',[],null,{}])
    assert.ok(!validate('fm',{...fm,algorithm}))
  for(const invalid of [{ratio:0},{ratio:1.111},{ratio:'1'},{attack:251},{decay:19},{level:-1},{level:101},{extra:null}]){
    const p=make('fm')
    Object.assign(p.operators[0],invalid)
    assert.ok(!validate('fm',p))
  }
  for(const invalid of [{routes:new Array(2)},{routes:[null,null]},{rate:0},{rate:1.22},{fold:-1},{contour:2001},{wave:'noise'}])
    assert.ok(!validate('modular',{...mod,...invalid}))
  for(const invalid of [{source:'__proto__'},{target:'output'},{depth:-101},{depth:NaN}]){
    const p=make('modular')
    Object.assign(p.routes[1],invalid)
    assert.ok(!validate('modular',p))
  }
})

test('FM presets are shared across FM and FM2 with isolated modular names and conflict checks',()=>{
  const data=new Map()
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
  const read=v=>library(v,storage.getItem(storageKey(v)))
  const yes=()=>true,no=()=>false
  const patch=make('fm')
  save(storage,'fm','Bell',patch,yes)
  patch.operators[0].level=0
  assert.deepEqual(read('fm2').get('Bell'),make('fm'))
  assert.equal(read('modular').size,0)
  assert.equal(save(storage,'fm2','Bell',patch,no),false)
  assert.equal(save(storage,'fm2','Bell',null,no),false)
  assert.ok(save(storage,'fm2','Bell',patch,yes))
  assert.deepEqual(read('fm').get('Bell'),patch)
  assert.throws(()=>save(storage,'fm','Bell',patch,()=>{save(storage,'fm','Second',patch,yes);return true}),/Another tab/)
  assert.ok(read('fm').has('Second'))
  assert.ok(save(storage,'fm','Bell',null,yes))
  assert.equal(read('fm').has('Bell'),false)
  assert.throws(()=>save(storage,'fm','',patch,yes))
  assert.throws(()=>save(storage,'fm','wrong',make('modular'),yes))
  assert.throws(()=>library('fm','[{"name":"Bad","patch":null}]'))
})

class Param {
  values=[]
  setValueAtTime(value,at){
    assert.ok(Number.isFinite(value)&&at>=(this.values.at(-1)?.at??0))
    this.values.push({value,at})
  }
  linearRampToValueAtTime(value,at){this.setValueAtTime(value,at)}
  exponentialRampToValueAtTime(value,at){assert.ok(value>0&&this.values.at(-1).value>0);this.setValueAtTime(value,at)}
}
class Node {
  frequency=new Param()
  detune=new Param()
  gain=new Param()
  offset=new Param()
  Q=new Param()
  connect(to){this.to=to;return to}
  disconnect(){this.to=null}
  start(t){assert.equal(this.at,undefined);this.at=t}
  stop(t){this.end=t}
}
const node=()=>new Node()
const ctx={sampleRate:44100,currentTime:0,createOscillator:node,createGain:node,createWaveShaper:node,
  createConstantSource:node,createBiquadFilter:node}
function hit(voice,patch,midi=60){
  const engine=new Voices(ctx,null,{})
  engine.hit(node(),1,.012,midi,100,'keys',{voice,patch,slideFrom:69})
  const [note]=engine.live
  assert.ok(note.end<2.012&&note.end>1.012)
  assert.ok(note.sources.every(x=>x.at===1&&x.end===note.end))
  return {engine,note}
}
test('the four FM diagrams agree with oscillator destinations and silent operators stay muted',()=>{
  for(const [i] of presets('fm').entries()){
    const patch=make('fm',i)
    patch.operators[1].level=0
    const {engine,note}=hit('fm',patch)
    assert.equal(note.sources.length,4)
    for(const [j,destination] of graph(patch.algorithm).entries()){
      const source=note.sources[j],amp=source.to
      assert.equal(source.frequency.values.at(-1).value,440*2**(-9/12)*patch.operators[j].ratio)
      if(destination===-1)assert.equal(amp.to.type,'lowpass')
      else assert.equal(amp.to,note.sources[destination].frequency)
      if(j===1)assert.ok(amp.gain.values.every(x=>x.value===0))
    }
    note.sources.forEach(x=>x.onended())
    assert.equal(engine.live.size,0)
  }
})

test('modular shares active modulation sources and cancels every queued source',()=>{
  for(const [i] of presets('modular').entries())for(const key of [0,127]){
    const patch=make('modular',i)
    const {engine,note}=hit('modular',patch,key)
    assert.equal(note.sources.length,3)
    assert.ok(!note.sources[0].studioLFO)
    assert.ok(note.sources.slice(1).every(s=>s.studioLFO))
    engine.stop()
    assert.equal(engine.live.size,0)
    assert.ok(note.sources.every(n=>n.to===null&&n.end===0))
    patch.routes[1].source='lfo'
    assert.equal(hit('modular',patch,key).note.sources.length,2)
    for(const cord of patch.routes)cord.depth=0
    assert.equal(hit('modular',patch,key).note.sources.length,1)
  }
  assert.equal(hit('modular',undefined).note.sources.length,3)
})
