// PYTHON can point to any Python 3.10+ interpreter. No hardware or vendor files.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const path=require('node:path')
require('./project.js')
require('./library.js')
require('./import.js')
const S=globalThis.Score
const single=(...records)=>({format:'revival-library/1',records})
const draft=()=>exportScene(S.make(true),0)

test('a Studio library restores the complete editable project and returns detached copies',()=>{
  const p=S.make(true)
  p.name='After midnight'
  p.scene=7
  p.chain='HHEABC'
  p.chaining=p.linked=true
  p.meta={artist:'Session A',notes:'Compare the drum fill.\nCheck the hat.'}
  p.fx={drive:41,delay:84,feedback:55}
  Object.assign(p.mix[22],{pan:-33,send:67,mute:true})
  const parts=p.scenes[7]
  parts[2].steps[15].note=64
  parts[2].locks[15]={cutoff:90,color:51,decay:15}
  parts[4].steps[2].half=70
  Object.assign(parts[8].steps[2],{note:48,gate:24,tie:true})
  Object.assign(parts[13].steps[15],{velocity:119,stutter:48,condition:'odd',depth:92})
  Object.assign(parts[22].steps[15],{roll:'3/1',accent:true,condition:'even'})
  const saved=S.clone(p)
  const library=exportLibrary(p)
  assert.equal(library.format,'revival-library/2')
  assert.deepEqual(library.records,[])
  parts[2].locks[15].color=0
  const {project,warnings}=importLibrary(library)
  assert.deepEqual(warnings,[])
  assert.deepEqual(project,saved)
  assert.deepEqual(exportLibrary(project),library)
  project.scenes[7][22].steps[15].roll=null
  assert.equal(library.studio.project.scenes[7][22].steps[15].roll,'3/1')
  assert.equal(exportScene(p,7).format,'revival-library/1')
})

test('snapshots reject corrupt hidden cells and unrelated evidence instead of partial import',()=>{
  for(const change of [
    d=>d.format='revival-library/3', d=>d.records=draft().records,
    d=>d.studio.id='other', d=>d.studio.media={audio:'take.wav'},
    d=>d.studio.project.scenes.pop(), d=>d.studio.project.mix[22].send=101,
    d=>d.studio.project.scenes[7][2].locks[15]={decay:13},
    d=>d.studio.project.scenes[0][4].steps[7].half=128,
    d=>d.studio.project.scenes[0][13].steps[15].condition='never',
    d=>d.studio.project.scenes[0][22].steps[15].roll='5/1'
  ]){
    const library=exportLibrary(S.make(true))
    change(library)
    assert.throws(()=>importLibrary(library),/Invalid/)
  }
  const p=S.make()
  p.scenes[0][0].length=0
  assert.throws(()=>exportLibrary(p),/Invalid/)
})

test('original Python 0.5 library keeps hidden notes, off-grid attacks and separate units',()=>{
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3')
  const input=JSON.parse(execFileSync(python,['-c',
    'import json; from librarian.example import library; print(json.dumps(library()))'],
    {cwd:path.join(__dirname,'..'),encoding:'utf8'}))
  const saved=S.clone(input)
  const {project:p,warnings}=importLibrary(input)
  S.validate(p)
  const parts=p.scenes[0]
  assert.equal(parts[2].length,8)
  assert.equal(parts[2].steps[11].note,58)
  assert.deepEqual(parts[3].steps.flatMap((s,i)=>s.note===null?[]:[[24*i+s.offset,s.gate]]),
    [[3,95],[98,73],[199,96],[298,75]])
  assert.equal(parts[3].steps[1].cutoff,24)
  assert.deepEqual([parts[7].length,parts[11].length],[8,7])
  for(const i of [4,8,12,22])assert.deepEqual(parts[i],S.empty(i))
  for(const term of ['unseen','Program','delay','stepped','retrigger','rests','96 ticks'])
    assert.ok(warnings.some(w=>w.includes(term)),term)
  parts[2].steps[11].note=34
  assert.deepEqual(input,saved)
  assert.equal(p.chain,'A')
})

test('all eight Studio scene drafts round-trip separately and together',()=>{
  const source=S.make(true)
  source.bpm=163
  source.name='Call · response'
  const drafts=source.scenes.map((scene,i)=>exportScene(source,i))
  for(const [i,scene] of drafts.entries()){
    const {project,warnings}=importLibrary(scene)
    assert.equal(project.scene,i)
    assert.equal(project.bpm,163)
    assert.deepEqual(warnings,[])
    assert.deepEqual(exportScene(project,i),scene)
  }
  const result=importLibrary(single(...drafts.flatMap(d=>d.records).reverse()))
  assert.equal(result.project.chain,'ABCDEFGH')
  assert.deepEqual(drafts.map((_,i)=>exportScene(result.project,i)),drafts)
})

test('sparse Bass lanes keep disabled notes, group copies, mutes and Groove shifts',()=>{
  const [row]=draft().records
  const note={pitch:60,velocity:128,gate:7,link:true,pad:15}
  row.data.score={muted:[2],lanes:[{active:[4,1],events:[
    {...note,step:4},{...note,step:2,pitch:12},{...note,step:1,pitch:127}
  ]}]}
  const {project,warnings}=importLibrary(single(row))
  const [a,b,c]=project.scenes[0]
  assert.equal(a.length,2)
  assert.deepEqual(a.steps.slice(0,3).map(s=>s.note),[122,67,12])
  assert.equal(a.steps[1].gate,6)
  assert.equal(a.steps[2].velocity,88)
  assert.deepEqual(project.mix.slice(0,3).map(m=>m.mute),[false,true,false])
  assert.deepEqual(a,b)
  assert.deepEqual(b,c)
  a.steps[0].note=63
  assert.equal(b.steps[0].note,122)
  assert.ok(warnings.some(w=>w.includes('hidden')))
})

test('divided Keys phrase expands and ends at rests, including across the loop',()=>{
  const row=draft().records[1]
  const chord={pitches:[120,127],gate:55,velocity:1,link:false}
  row.data.score={steps:2,divisor:2,smooth:false,cutoff:[0,127],delay_time:null,
    events:[{...chord,tick:45},{tick:1,rest:true},{...chord,tick:12},{tick:23,rest:true}]}
  const keys=importLibrary(single(row)).project.scenes[0][3]
  assert.equal(keys.length,4)
  assert.deepEqual(keys.steps.slice(0,4).map(s=>s.cutoff),[0,0,127,127])
  assert.equal(keys.steps[1].gate,22)
  assert.equal(keys.steps[3].gate,8)
  assert.equal(keys.steps[3].offset,18)
  assert.equal(keys.steps[3].chord,'Fifth')
})

test('unsupported Keys material is skipped as a whole and cannot become partial notes',()=>{
  const [bass,keys]=draft().records
  const run=pattern=>{
    const {project,warnings}=importLibrary(single(bass,pattern))
    assert.deepEqual(project.scenes[0][3],S.empty(3))
    assert.ok(warnings.some(w=>w.includes('Skipped ' + pattern.id)))
    assert.throws(()=>importLibrary(single(pattern)),/No compatible/)
  }
  keys.data.score.events[1].tick=4
  run(keys)
  keys.data.score.events[1].tick=98
  keys.data.score.events[1].pitches=[60,61,62]
  run(keys)
  keys.data.score.divisor=2
  run(keys)
})

test('limits scenes per part and never merges a third Monotribe into either unit',()=>{
  const [bass,,a,b]=draft().records
  const many=Array.from({length:9},(_,i)=>({...bass,id:'track-'+i}))
  const c={...a,id:'third',unit:'private-alias'}
  const {project,warnings}=importLibrary(single(...many,c,b,a))
  assert.equal(project.chain,'ABCDEFGH')
  assert.ok(warnings.some(w=>w.includes('track-8')))
  assert.ok(warnings.some(w=>w.includes('third')))
  assert.deepEqual([project.scenes[0][7].length,project.scenes[0][11].length],[8,7])
  assert.ok(!JSON.stringify(project).includes(c.unit))
  assert.deepEqual(project.scenes[1][7],S.empty(7))
})

test('rejects malformed envelopes, duplicate events and invalid hidden notes',()=>{
  for(const change of [
    d=>{d.format='another'},
    d=>{d.extra=true},
    d=>d.records.push(d.records[0]),
    d=>{d.records[1].unit=d.records[0].unit},
    d=>{d.records[0].data.score.lanes[0].active=[1,1]},
    d=>{d.records[0].data.score.lanes[0].events.at(-1).pitch=128},
    d=>{d.records[1].data.score.events[1].tick=3},
    d=>{d.records[1].data.score.cutoff[1]=0.5},
    d=>{d.records[2].data.score.kick[2]=false},
    d=>{d.records[3].data.score.hat=[]}
  ]){
    const input=draft()
    change(input)
    assert.throws(()=>importLibrary(input),/Invalid library draft/)
  }
})
