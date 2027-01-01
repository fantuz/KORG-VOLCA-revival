'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const K=require('../keys/voice'),T=require('../monotribe/voice'),B=require('../bass/voice')
const {measure}=require('../keys/measure242.cjs')
function instrument(p={},rate=48000){
  const patch={...K.defaults,...p},engine=new K.Engine(rate,patch)
  const keys=K.keys(e=>engine.command(e),assert.fail,(k,v)=>{patch[k]=v;engine.command({patch:{...patch}})},()=>patch)
  const pitches=()=>engine.notes.map(n=>n.note)
  return {engine,keys,pitches,send:(...bytes)=>keys.midi(bytes,1)}
}
test('Three assigned keys retain their slots and a stolen key returns after release',()=>{
  const {engine,send,pitches}=instrument()
  for(const key of [48,52,55,60])send(144,key,100)
  assert.deepEqual(pitches(),[52,55,60])
  assert.deepEqual(engine.voices.map(v=>v.target),[60,52,55])
  send(128,60,0)
  assert.deepEqual(engine.voices.map(v=>v.target),[48,52,55])
  send(176,64,127);send(128,52,0);send(144,55,0);send(224,0,96)
  assert.deepEqual(pitches(),[49,53,56])
  send(176,121,0);assert.deepEqual(pitches(),[48])
  send(144,48,100);send(128,48,0);assert.equal(engine.gate,true)
  send(128,48,0);assert.equal(engine.gate,false)
})
test('Independent fingers and pedal do not steal each other’s release',()=>{
  const {keys,send,pitches}=instrument()
  keys.down('left',53);keys.down('right',59);send(144,63,100)
  send(176,64,127);send(128,63,0);keys.move('left',55.3)
  assert.deepEqual(pitches(),[55.3,59,63])
  send(176,64,0);keys.up('right');assert.deepEqual(pitches(),[55.3])
  send(144,65,90);send(176,123,0);assert.deepEqual(pitches(),[])
})
test('Mode and octave change held notes, only the highest-priority note feeds stacks',()=>{
  const {send,engine}=instrument()
  send(144,60,100);send(144,64,100)
  for(const [value,interval] of [[25,0],[48,12],[71,7],[89,0]]){
    send(176,40,value)
    assert.deepEqual(engine.voices.map(v=>v.target),[64,64,64+interval])
  }
  send(176,41,127);send(176,40,127)
  assert.deepEqual(engine.notes.map(v=>v.note),[96,100])
  for(const k of [5,11,42,43,44,45,46,47,48,49,50,51,52,53]){
    send(176,k,127);assert.equal(engine.p[K.mapping[k]],100)
  }
})
test('All Keys voice modes produce finite bounded audio and Panic clears the echo',()=>{
  for(const rate of [44100,48000,96000])for(const patch of Object.values(K.patches)){
    const {engine,send}=instrument({...patch,cutoff:100,peak:100,feedback:100,drive:100},rate)
    const pcm=new Float32Array(rate/4)
    for(const k of [40,71,127])send(144,k,120)
    engine.render(pcm)
    assert.ok(pcm.every(v=>Number.isFinite(v)&&Math.abs(v)<=.75)&&pcm.some(v=>v>.005))
    engine.command({panic:true});engine.render(pcm);assert.ok(pcm.every(v=>v===0))
    assert.ok(engine.delay.every(v=>v===0))
  }
})
test('Delay rings after the dry gate and fades without input',()=>{
  const tail=feedback=>{
    const {send,engine}=instrument({attack:0,decay:0,time:50,feedback})
    send(144,69,100);engine.render(new Float32Array(2400));send(128,69,0)
    engine.render(new Float32Array(7200))
    const block=new Float32Array(2400)
    engine.render(block)
    const early=Math.max(...block.map(Math.abs))
    engine.render(new Float32Array(48000*4));engine.render(block)
    return [early,Math.max(...block.map(Math.abs))]
  }
  const [on,late]=tail(60)
  assert.ok(on>.01&&late<.0001)
  assert.ok(tail(0)[0]<.0001)
})
test('Keys patches stay separate, including bad modes, missing fields and extra identifiers',()=>{
  const file=K.patchFile(K.defaults)
  assert.deepEqual(K.read(JSON.parse(JSON.stringify(file))),K.defaults)
  for(const other of [T,B]){
    assert.throws(()=>other.read(file))
    assert.throws(()=>K.read(other.patchFile(other.defaults)))
  }
  for(const patch of [null,{},...['sine',7].map(voice=>({...K.defaults,voice})),{...K.defaults,level:101},{...K.defaults,port:'extra'}])
    assert.throws(()=>K.read({...file,patch}))
})
test('MONOTRIBE dry comparison tracks levels and Bass distinguishes slides from new attacks',()=>{
  for(const {comparisons,slides} of measure()){
    for(const c of comparisons)assert.ok(c.wet>0&&Math.abs(c.deltaDb)<.1)
    for(const s of slides)assert.ok(s.overlap?s.to90Ms>126&&s.to90Ms<129:s.to90Ms===0)
  }
})
