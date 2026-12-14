// Optional software voices travel with the music. No browser or hardware required.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./midi.js')
require('./library.js')
require('./import.js')
require('./setlist.js')

const json=x=>JSON.parse(JSON.stringify(x))
function song(){
  const p=Score.make(true)
  for(const [i,voice] of [[0,'nubass'],[3,'fm2'],[4,'fm'],[7,'drum'],[12,'drum'],[22,'nubass']])
    p.mix[i].voice=voice
  p.scenes[0][3].locks[0]={color:1,cutoff:96,decay:72}
  p.meta.notes='Private session'
  return p
}

test('classic songs and strict v1 upgrades retain their original instruments',()=>{
  const original=Score.make(true),saved=JSON.stringify(original)
  assert.equal(original.format,'volca-revival/project-2')
  assert.ok(original.mix.every(m=>!Object.hasOwn(m,'voice')))
  assert.equal(JSON.stringify(Score.upgrade(JSON.parse(saved))),saved)
  const {meta,fx,linked,...v1}=original
  v1.format='volca-revival/project-1'
  v1.mix=v1.mix.slice(0,12).map(({pan,send,...mix})=>mix)
  v1.scenes=v1.scenes.slice(0,4).map(scene=>scene.slice(0,12).map(({locks,...part})=>part))
  assert.ok(Score.upgrade(v1).mix.every(m=>!Object.hasOwn(m,'voice')))
  v1.mix[0].voice='fm'
  assert.throws(()=>Score.upgrade(v1),/Invalid/)
})

test('every lane accepts its own voice family and keeps strict mixer validation',()=>{
  const p=Score.make()
  for(const [i,{drum}] of Score.tracks.entries()){
    for(const voice of ['fm','fm2','nubass','drum']){
      p.mix[i].voice=voice
      if(drum===(voice==='drum'))Score.validate(p)
      else assert.throws(()=>Score.validate(p),/Invalid/)
    }
    delete p.mix[i].voice
  }
  for(const value of [undefined,null,'',0,false,{},['fm'],'FM','constructor','__proto__']){
    p.mix[0].voice=value
    assert.throws(()=>Score.validate(p),/Invalid/)
  }
  p.mix[0].voice='fm'
  p.mix[0].unknown=1
  assert.throws(()=>Score.validate(p),/Invalid/)
})

test('song JSON and Project MIDI preserve voice choices through tone locks, plain MIDI stays identical',()=>{
  const p=song(),saved=json(p)
  assert.deepEqual(Score.upgrade(json(p)),saved)
  assert.deepEqual(Score.params(p,0,3,0),{...p.mix[3],color:1,cutoff:96,decay:72})
  const result=MidiFile.decode(MidiFile.encode(p))
  assert.equal(result.embedded,true)
  assert.deepEqual(result.project,saved)
  const classic=json(p)
  classic.mix.forEach(m=>delete m.voice)
  assert.deepEqual(MidiFile.encode(p,{embed:false}),MidiFile.encode(classic,{embed:false}))
  assert.deepEqual(p,saved)
})

test('set snapshots and full libraries isolate voice edits and reject mismatched lanes',()=>{
  const p=song(),original=json(p)
  const archive=json(exportLibrary(p))
  const items=[Score.make(),p].map(s=>StudioSetlist.entry(s))
  p.mix[3].voice='fm'
  assert.deepEqual(importLibrary(archive).project,original)
  const set=JSON.parse(StudioSetlist.encode('Glass',items))
  assert.deepEqual(StudioSetlist.decode(set).items[1].score,{...original,meta:{artist:'',notes:''}})
  set.projects[1].mix[12].voice='fm2'
  archive.studio.project.mix[3].voice='drum'
  assert.throws(()=>StudioSetlist.decode(set),/song 2/)
  assert.throws(()=>importLibrary(archive))
})

test('Glass Arcade plays all four voices and survives a complete Project MIDI round trip',()=>{
  const demo=Score.glass(),saved=json(demo)
  const sounding=new Set()
  for(const {scene,position} of Score.timeline(demo).steps){
    demo.mix.forEach(({voice,level},i)=>{
      const n=Score.timeAt(demo,i,position)
      if(voice && level && Score.audible(demo,i) && Score.events(demo.scenes[scene][i],i,n).length)
        sounding.add(voice)
    })
  }
  assert.deepEqual(sounding,new Set(['fm','fm2','nubass','drum']))
  assert.deepEqual(MidiFile.decode(MidiFile.encode(demo)).project,saved)
  demo.mix[0].mute=!demo.mix[0].mute
  assert.deepEqual(Score.glass(),saved)
})
