'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('../workstation/project.js')
require('./rig_refs.js')
require('./rig.js')
require('./preservation.js')
require('./preview.js')
require('./transaction.js')
const P=Preservation,R=RecoveryRig,T=RecoveryTransaction
function full(){
  const book=P.empty()
  book.instrumentRecords={}
  for(const id of Object.keys(P.instruments)){
    const {slots,alias}=book.manual[id]
    for(let i=0;i<=slots.length;i++){
      const key=id+'/'+(i===slots.length?'live':i+1)
      const record=book.instrumentRecords[key]=P.instrumentRecord(id,alias)
      record.evidence='Private recording · '+key
    }
  }
  P.setFormat(book)
  return book
}
test('30 separate positions preserve unknowns, edits and distinct unit identities',()=>{
  const book=full(),r=book.instrumentRecords
  assert.equal(Object.keys(r).length,30)
  r['kick/16'].masks.slide[15]=true
  r['beats/8'].masks.agogo[0]=false
  r['monotribe-a/1'].startup='Demo'
  r['monotribe-a/live'].masks.synth[6]=true
  r['monotribe-b/1'].startup='Saved'
  assert.equal(r['kick/live'].masks.slide[15],null)
  assert.equal(r['beats/8'].masks.claves[0],null)
  assert.equal(r['monotribe-b/live'].masks.synth[6],null)
  assert.equal(r['monotribe-a/live'].masks.bd[6],null)
  assert.equal(P.summary(book.manual).unknown,58)
  assert.strictEqual(P.validate(book),book)
})
test('old books remain valid and optional FM takes survive version changes',()=>{
  const book=P.empty(),save=()=>{
    P.setFormat(book)
    return P.validate(book).format
  }
  assert.equal(save(),'revival-preservation/1')
  book.fmTakes=[P.fmTake('fm-a',1)]
  assert.equal(save(),'revival-preservation/2')
  book.instrumentRecords=full().instrumentRecords
  assert.equal(save(),'revival-preservation/3')
  delete book.fmTakes
  assert.equal(save(),'revival-preservation/3')
  delete book.instrumentRecords
  assert.equal(save(),'revival-preservation/1')
})
test('invalid positions, incomplete observations and unsupported settings are rejected',()=>{
  for(const key of ['beats/9','kick/0','kick/01','kick/17','monotribe/1','monotribe-a/2','fm/1',
    'monotribe-b/live/1','toString','__proto__','constructor/1']){
    const book=full()
    book.instrumentRecords={[key]:book.instrumentRecords['kick/1']}
    assert.throws(()=>P.validate(book),/position/)
  }
  for(const edit of [
    r=>{r['monotribe-a/live'].startup='Default'},
    r=>{r['beats/1'].masks.agogo[3]=0},
    r=>{r['beats/8'].stutter='Everything'},
    r=>{r['kick/1'].motion=''},
    r=>{r['kick/1'].evidence='a\nb'},
    r=>{r['kick/1'].notes='a'.repeat(401)},
    r=>{r['monotribe-b/1'].masks.hh.push(null)},
    r=>{r['kick/1'].verified=true},
    r=>{delete r['beats/1'].masks.active},
    r=>{r['kick/live']=r['beats/1']}
  ]){
    const book=full()
    edit(book.instrumentRecords)
    assert.throws(()=>P.validate(book))
  }
  for(const change of [{format:'revival-preservation/1'},{fmTakes:[]},{instrumentRecords:{}},
    {instrumentRecords:null},{instrumentRecords:[]}])assert.throws(()=>P.validate({...full(),...change}))
})
test('exact virtual rollback readback and redacted changes include private records and FM takes',async()=>{
  const book=full()
  book.fmTakes=[P.fmTake('fm-a',16)]
  const state={...R.fixture(RigReferences),format:'revival-virtual-rig/2',preservation:book}
  const archive=await R.backup(state,RigReferences)
  const restored=await T.stage(archive,RigReferences)
  assert.deepEqual(restored,state)
  const current={song:R.project(state.studio),units:state.units,records:book}
  assert.equal(RestorePreview.compare(current,restored).count,0)
  const r=restored.preservation.instrumentRecords
  r['monotribe-a/1'].notes='Secret details'
  r['monotribe-b/live'].masks.hh[7]=true
  delete r['kick/9']
  const diff=RestorePreview.compare(current,restored)
  assert.equal(diff.count,3)
  const report=JSON.stringify(diff)
  assert.match(report,/Monotribe A · Slot 1/)
  assert.match(report,/Monotribe B · Live/)
  assert.match(report,/Kick · Slot 9/)
  assert.doesNotMatch(report,/Secret details|Private recording|tribe-b\/live|kick-1/)
  await assert.rejects(T.verify(restored,archive,RigReferences),/private records/)
  assert.throws(()=>T.assertWorkspace(current,restored,book),/private records/)
})
