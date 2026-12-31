'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
for(const f of ['samples','synth','project','../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction','archive','inspection','preservation_drill'])require('./'+f)
const D=PreservationDrill,R=RecoveryRig,refs=RigReferences
const workspace=()=>({...R.fixture(refs),format:'revival-virtual-rig/2',preservation:Preservation.empty()})
test('select any of seven private records independently, roll back every interrupted write and retry',async()=>{
  const base=workspace(),stored=D.fixture()
  base.preservation.manual.keys.note='Private words'
  const file=await R.backup(stored,refs),before=JSON.stringify(base),data=file.data.slice()
  for(const [id] of R.profiles){
    const result=await D.run(base,file,[id,'record/'+id])
    assert.deepEqual([result.interruptions,result.rollbacks,result.verifiedRetry],[10,10,true])
    assert.equal(result.instruments.reduce((sum,r)=>sum+r.slots,0),58)
    assert.equal(result.physical_restore,'unverified')
    for(const row of result.instruments){
      assert.equal(row.instrument,row.id===id?'restore':'keep')
      assert.equal(row.observations,Number(row.id===id))
      assert.equal(row.coverage.unknown,row.slots-Number(row.id===id))
    }
    for(const text of ['Private words','Example only',file.pin])assert.ok(!JSON.stringify(result).includes(text))
    assert.equal(JSON.stringify(base),before)
    assert.deepEqual(file.data,data)
  }
})
test('v1 archive can supply music but never replace notes, incomplete or altered choices fail closed',async()=>{
  const base=D.fixture(),file=await R.backup(R.fixture(refs),refs)
  const r=await D.run(base,file,['song','bass'])
  assert.ok(r.instruments.every(row=>row.records==='keep'&&row.observations===1))
  for(const choice of [[],['unknown'],['record/bass']])await assert.rejects(D.run(base,file,choice))
  const original=JSON.stringify(base)
  file.data[0]^=1
  await assert.rejects(D.run(base,file,['song']))
  assert.equal(JSON.stringify(base),original)
})
test('recording evidence never crosses devices, sources or cuts',async()=>{
  const row={unit:'monotribe-a',source:'clip',segment:'first',edit:1,multiplier:1}
  for(const delta of [{unit:'monotribe-b'},{segment:'new'},{source:'other'},{source:''}]){
    assert.deepEqual(D.evidence(row,{...row,...delta}),{continuity:'unknown'})
  }
  assert.throws(()=>D.evidence(row,{...row,edit:9}))
  const r=await D.example()
  assert.deepEqual(r.observations.a,{continuity:'unknown'})
  assert.deepEqual(r.observations.b,{continuity:'same segment',edit:'unknown',multiplier:'changed'})
})
