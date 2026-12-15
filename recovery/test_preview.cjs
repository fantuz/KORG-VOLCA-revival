// Compare synthetic data locally. Reports contain positions and change types only.
'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('../workstation/project.js')
require('./rig_refs.js')
require('./rig.js')
require('./preservation.js')
require('./preview.js')

function pair(){
  const saved=RecoveryRig.fixture(RigReferences)
  saved.format='revival-virtual-rig/2'
  saved.preservation=Preservation.empty()
  return {saved,current:{song:RecoveryRig.project(saved.studio),units:Score.clone(saved.units),
    records:Score.clone(saved.preservation)}}
}
test('unchanged data, formatting and key order produce no differences',()=>{
  const {saved,current}=pair()
  current.song=Object.fromEntries(Object.entries(current.song).reverse())
  saved.studio=JSON.stringify(JSON.parse(saved.studio),null,2)
  const snapshot=JSON.stringify([current,saved])
  assert.equal(RestorePreview.compare(current,saved).count,0)
  assert.equal(JSON.stringify([current,saved]),snapshot)
})
test('version 1 retains private records even with changed aliases',()=>{
  const {current}=pair()
  current.records.manual.keys.alias='keep-my-alias'
  const result=RestorePreview.compare(current,RecoveryRig.fixture(RigReferences))
  assert.ok(result.keepsRecords)
  assert.equal(result.count,0)
})
test('hidden edits, locks, samples, timing and private notes are compared without exposing their contents',()=>{
  const {current,saved}=pair()
  const p=Score.prism(),after=Score.clone(p)
  p.scenes[7][0].length=after.scenes[7][0].length=4
  p.scenes[7][0].steps[15].note=113
  p.scenes[7][0].locks[13]={cutoff:80,color:60,decay:45}
  after.meta.notes='Private message'
  after.timing=[{bar:1,tick:0,us:500001}]
  const [a,b,c]=after.mix.filter(m=>m.sample)
  delete a.sample
  b.sample.gain+=1
  c.sample.pcm=p.mix.find(m=>m.sample).sample.pcm
  saved.studio=JSON.stringify(after)
  current.song=p
  current.records.manual.bass.note='Private message'
  current.records.manual.keys.alias='secret-alias'
  current.records.manual['monotribe-b'].working='partial'
  current.records.manual.kick.slots[15]='recorded'
  const result=JSON.stringify(RestorePreview.compare(current,saved))
  for(const key of ['Steps 16','Locks 14','Scene H','Tempo or meter','Sample audio removed',
    'Sample gain changed','Sample audio changed','Private note removed','Different unit alias',
    'Monotribe B','Slot status 16'])assert.ok(result.includes(key),key)
  for(const secret of ['Private message','secret-alias',c.sample.pcm.slice(20,55)])assert.ok(!result.includes(secret))
})
test('show program moves, multiple old sound locations and changed numbers separately from phrase data',()=>{
  const {current,saved}=pair()
  const fm=saved.units.fm,first=fm.programs[0]
  fm.programs[0]=fm.programs[31]
  fm.programs[31]=fm.programs[3]=first
  fm.patterns[15].program=1
  const rows=RestorePreview.compare(current,saved).sections[1].rows
  assert.equal(rows.find(r=>r.title==='FM sequence 1').text,'P1 → P1 · Different voice · Old voice at 4, 32')
  assert.equal(rows.find(r=>r.title==='FM sequence 16').text,'P32 → P1 · Same voice')
  assert.ok(!rows.some(r=>r.text.includes('Saved phrases')))
})
test('private inventories handle unknowns, moved references, missing locations and incompatible aliases',async()=>{
  const {current,saved}=pair()
  const a=await RecoveryRig.inventory(saved.units.fm)
  current.records.bank=a
  const b=saved.preservation.bank=Score.clone(a)
  b.programs[0]=null
  b.sequences[15].program=1
  b.sequences[5]=null
  let report=JSON.stringify(RestorePreview.compare(current,saved))
  for(const key of ['S1','P1 → P1','Voice unknown','P32 → P1','S6','Phrase unknown'])assert.ok(report.includes(key))
  assert.ok(!report.includes(a.programs[1]))
  b.unit='other-unit'
  report=JSON.stringify(RestorePreview.compare(current,saved))
  assert.ok(report.includes('Different unit alias'))
  assert.ok(!report.includes('other-unit'))
})
test('13 trials preserve source and distinguish each FM fault dimension',async()=>{
  const {saved}=pair()
  const {data,pin}=await RecoveryRig.backup(saved,RigReferences)
  const [first,last]=[1,16]
  const expectations={
    swapped:[[],[first,last],[]],missing:[[],[first],[first]],
    bank:[[],Array.from({length:16},(_,i)=>i+1),[]],relinked:[[first,last],[],[]]
  }
  for(const fault in RecoveryRig.faults){
    if(fault==='corrupt'){
      await assert.rejects(RecoveryRig.restore(data,pin,RigReferences,fault),/SHA-256 mismatch/)
      continue
    }
    const result=await RecoveryRig.restore(data,pin,RigReferences,fault)
    assert.equal(result.ok,fault==='exact')
    const fm=RestorePreview.sounds(result.before,result.after)
    assert.deepEqual(fm.phrases,[])
    assert.deepEqual([fm.references,fm.links,fm.unresolved],expectations[fault]??[[],[],[]])
    assert.deepEqual(fm.links,result.links)
  }
  assert.equal(await RecoveryRig.hash(data),pin)
})
