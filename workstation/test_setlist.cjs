'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./setlist.js')
const {entry,encode,decode,time,matches,csv}=StudioSetlist

test('built-in Evening set matches the published file and all three arrangements',()=>{
  const saved=require('../docs/Evening.set.json')
  assert.deepEqual(StudioSetlist.evening(),saved)
  assert.ok(StudioSetlist.isSet(saved))
  const {items}=decode(saved)
  assert.deepEqual(items.map(x=>x.score.name),['Night Transit','Cloud Atlas','Velvet Drive'])
  assert.equal(time(items.reduce((sum,x)=>sum+x.seconds,0)),'0:42.5')
  assert.deepEqual(JSON.parse(encode(saved.title,items)),saved)
})

test('Evening CSV uses all three arrangements, unrounded seconds and a tempo change between beats',()=>{
  const {items}=decode(require('../docs/Evening.set.json'))
  assert.equal(csv(items),[
    '\uFEFF"Position","Title","Start (s)","Duration (s)","Min BPM","Max BPM","Meters","Scenes","Bars"',
    '1,"Night Transit",0,16,120,120,"4/4 time","AABCEFGH",8',
    '2,"Cloud Atlas",16,4.7,100,150,"3/4 → 7/8 → 4/4","ABB",3',
    '3,"Velvet Drive",20.7,'+(48*60/132)+',132,132,"4/4 time","EEFFGGHHABCH",12',''
  ].join('\r\n'))
})

test('CSV handles quotes, separators, Unicode and formula prefixes without modifying private projects',()=>{
  const song=entry(project())
  const title='雨, "Zürich"; 東京 🎹'
  song.score.name=title
  const saved=encode('Set',[song],true)
  const text=csv([song])
  assert.ok(text.includes('1,"雨, ""Zürich""; 東京 🎹",0,4.7,'))
  assert.doesNotMatch(text,/Private|artist|notes|meta|port|path/i)
  assert.equal(encode('Set',[song],true),saved)
  for(const start of ['=',' +','-','@','＠','＋','＝','－','−','\u00A0\u200B=','\uFEFF@']){
    song.score.name=start+'1+2",=3'
    assert.ok(csv([song]).includes('1,"Title · '+start+'1+2"",=3",0,4.7,'))
    assert.equal(song.score.name,start+'1+2",=3')
  }
  song.score.name='line\u0085two\u2028three\u2029four'
  assert.ok(csv([song]).includes('"line two three four"'))
})

test('CSV follows chain state, retains all meter changes, repeated songs and limits',()=>{
  const p=project()
  p.timing.push({bar:4,tick:0,meter:'7/8'},{bar:5,tick:0,meter:'3/4'})
  p.chain='ABBCA'
  const long=entry(p)
  assert.match(long.summary,/…/)
  assert.ok(csv([long]).includes('"3/4 → 7/8 → 4/4 → 7/8 → 3/4","ABBCA",5'))
  p.chaining=false;p.scene=5
  const single=entry(p)
  const rows=csv(Array(32).fill(single)).trimEnd().split('\r\n')
  assert.equal(rows.length,33)
  assert.equal(rows[2],'2,"City lights",1.3,1.3,100,150,"3/4 time","F",1')
  assert.throws(()=>csv([]),/32 projects/)
  assert.throws(()=>csv(Array(33).fill(single)),/32 projects/)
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
