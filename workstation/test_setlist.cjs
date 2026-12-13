'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./setlist.js')
const {entry,encode,decode,time,matches}=StudioSetlist

test('built-in Evening set matches the published file and all three arrangements',()=>{
  const saved=require('../docs/Evening.set.json')
  assert.deepEqual(StudioSetlist.evening(),saved)
  assert.ok(StudioSetlist.isSet(saved))
  const {items}=decode(saved)
  assert.deepEqual(items.map(x=>x.score.name),['Night Transit','Cloud Atlas','Velvet Drive'])
  assert.equal(time(items.reduce((sum,x)=>sum+x.seconds,0)),'0:42.5')
  assert.deepEqual(JSON.parse(encode(saved.title,items)),saved)
})

test('classify by format and identify the broken song before replacing anything',()=>{
  const set=StudioSetlist.evening()
  for(const other of [null,{},set.projects[0],{format:1},{format:'revival-library/2'}])
    assert.equal(StudioSetlist.isSet(other),false)
  const future={...set,format:'volca-revival/set-2'}
  assert.equal(StudioSetlist.isSet(future),true)
  assert.throws(()=>decode(future),/Unsupported set version/)
  assert.throws(()=>decode(set.projects[0]),/Add files/)
  set.projects[1]={}
  assert.throws(()=>decode(set),/song 2/)
})

function project(){
  const p=Score.make(true)
  p.meta={artist:'Private artist',notes:'Private notes'}
  p.name='City lights'
  p.chaining=true
  p.chain='ABB'
  p.timing=[{bar:1,tick:0,meter:'3/4',us:600000},{bar:1,tick:48,us:400000},
    {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
  return p
}

test('snapshots and set exports isolate active edits and private details',()=>{
  const p=project(),saved=Score.clone(p)
  const items=[entry(p),entry(Score.make()),entry(p)]
  p.meta.notes='Changed'
  p.scenes[0][0].steps[0].note=44
  const text=encode('My set',items)
  assert.ok(!text.includes('Private'))
  const restored=decode(JSON.parse(text))
  assert.deepEqual(restored.items.map(x=>x.score.name),['City lights','Untitled','City lights'])
  assert.deepEqual(restored.items[0].score,{...saved,meta:{notes:'',artist:''}})
  restored.items[2].score.name='Change'
  assert.equal(restored.items[0].score.name,'City lights')
  const full=decode(JSON.parse(encode('My set',items,true)))
  assert.deepEqual(full.items[0].score,saved)
  assert.deepEqual(items[0].score,saved)
})

test('cue sheet follows the tempo map, including changes between downbeats',()=>{
  const item=entry(project())
  assert.equal(time(item.seconds),'0:04.7')
  assert.equal(time(59.99),'1:00.0')
  assert.deepEqual(item.cues,[
    'Bar 1 · A · 0:00.0 · 3/4 · 100 BPM  /  +48 ticks → 150 BPM',
    'Bar 2 · B · 0:01.3 · 7/8 · 150 BPM',
    'Bar 3 · B · 0:02.7 · 4/4 · 120 BPM'])
  assert.equal(item.summary,'100–150 BPM · 3/4 → 7/8 → 4/4 · 3 bars')
  assert.equal(matches(item,'  CiTy ','150'),true)
  assert.equal(matches(item,'','121'),false)
  assert.equal(matches(item,'Private',''),false)
})

test('one-scene playback ignores saved timing beyond bar one while retaining it in the project',()=>{
  const p=project()
  p.chaining=false;p.scene=5
  const item=entry(p)
  assert.deepEqual(item.tempos,[100,150])
  assert.equal(item.cues.length,1)
  assert.match(item.cues[0],/Bar 1 · F/)
  assert.deepEqual(item.score.timing,p.timing)
})

test('reject empty, oversized, malformed and partly corrupt sets before loading',()=>{
  const item=entry(project())
  const data=JSON.parse(encode('A',[item]))
  for(const bad of [null,{}, {...data,format:'v2'},{...data,projects:[]},
    {...data,projects:Array(33).fill(item.score)}, {...data,raw:'ignored'},
    {...data,projects:[item.score,{}]}, {...data,title:' '}, {...data,title:'A\nB'}]){
    assert.throws(()=>decode(bad))
  }
  assert.throws(()=>encode('A',[]))
  assert.throws(()=>encode('A',Array(33).fill(item)))
  assert.throws(()=>encode('A'.repeat(65),[item]))
})
