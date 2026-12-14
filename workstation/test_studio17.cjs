// End-to-end score and interchange checks with synthetic audio only.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['project','midi','library','import','setlist'])require('./'+file+'.js')
const S=Score
function fullKit(){
  const score=S.prism(),pcm=new Float32Array(22050)
  for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i*.017)*.45
  for(let i=12;i<22;i++)score.mix[i].sample=StudioSamples.slice(pcm,0,pcm.length,i+50)
  return S.validate(score)
}
test('all ten full slots survive Project MIDI and fit the portable limits',()=>{
  const p=fullKit()
  assert.equal(S.sampleCount(p),10)
  const midi=MidiFile.encode(p,{embed:true})
  assert.deepEqual(MidiFile.decode(midi).project,p)
  assert.deepEqual(importLibrary(exportLibrary(p)).project,p)
  const set=StudioSetlist.encode('Show',Array(32).fill({score:p}),true)
  assert.ok(Buffer.byteLength(set)<StudioSetlist.maxBytes)
  const songs=StudioSetlist.decode(JSON.parse(set)).items
  assert.equal(songs.length,32)
  assert.deepEqual(songs.at(-1).score,p)
})
test('audio-free copies preserve synth recipes and all musical events',()=>{
  const p=S.prism(),copy=S.withoutSamples(p)
  assert.equal(S.sampleCount(p),3)
  assert.equal(S.sampleCount(copy),0)
  assert.deepEqual(S.validate(copy).scenes,p.scenes)
  assert.deepEqual(MidiFile.encode(copy,{embed:false}),MidiFile.encode(p,{embed:false}))
  for(const i of [0,1,3])assert.deepEqual(copy.mix[i].patch,p.mix[i].patch)
  const text=StudioSetlist.encode('Private',[{score:p}],false,false)
  assert.ok(!text.includes('pcm')&&!text.includes(p.meta.notes))
  assert.equal(S.sampleCount(StudioSetlist.decode(JSON.parse(text)).items[0].score),0)
  const json=JSON.stringify(MidiFile.decode(MidiFile.encode(copy)).project)
  assert.ok(!json.includes('pcm'))
})
test('large undo snapshots isolate controls, patches and sample data',()=>{
  const p=fullKit(),snapshot=S.snapshot(p)
  assert.deepEqual(snapshot,p)
  p.mix[12].sample.gain=0
  p.mix[15].sample.pcm=''
  p.mix[0].patch.routes[0].depth=0
  assert.notEqual(snapshot.mix[12].sample.gain,0)
  assert.ok(snapshot.mix[15].sample.pcm)
  assert.notEqual(snapshot.mix[0].patch.routes[0].depth,0)
  S.validate(snapshot)
})
test('malformed and misplaced synthesis and sample fields cannot enter a song or set',()=>{
  const p=S.prism(),sample=p.mix[12].sample,patch=p.mix[1].patch
  for(const [i,changes] of [[22,{sample}],[6,{sample}],[12,{voice:'drum'}],[3,{sample}],
    [1,{patch:null}],[0,{patch}],[12,{sample:{...sample,file:'private.wav'}}],
    [12,{sample:{...sample,pcm:'!!!!'}}],[18,{voice:'modular'}],[2,{patch}],[1,{voice:'nubass'}]]){
    const bad=S.clone(p)
    Object.assign(bad.mix[i],changes)
    assert.throws(()=>S.validate(bad),/Invalid/)
    assert.throws(()=>StudioSetlist.entry(bad))
  }
  assert.deepEqual(S.upgrade(S.clone(p)),p)
})
