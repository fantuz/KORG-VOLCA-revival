'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const f of ['./project','../recovery/preservation','../recovery/rig',
  '../recovery/rig_refs','./archive','./inspection'])require(f+'.js')
const R=RecoveryRig,P=Preservation,I=StudioInspection,refs=RigReferences

test('Original and current archives distinguish virtual slots and the evidence inside',async()=>{
  const rig=R.fixture(refs),v1=await R.backup(rig,refs)
  const first=await I.inspect(v1.data,v1.pin.toUpperCase())
  assert.equal(first.report.privateData,null)
  assert.equal(first.report.instruments.length,7)
  assert.equal(first.report.instruments.reduce((n,row)=>n+row.slots,0),58)
  assert.ok(first.report.instruments.every(row=>row.coverage===null))
  assert.deepEqual(first.positions,{})
  const score=Score.prism()
  score.name='Title held locally'
  score.automation=[{channel:1,cc:74,points:[[0,3],[24000,58]]}]
  rig.studio=JSON.stringify(score)
  const book=rig.preservation=P.empty()
  rig.format='revival-virtual-rig/2'
  book.manual.kick.note='Recording reference'
  book.manual.kick.alias='device-x'
  book.manual.kick.slots[15]='recorded'
  book.manual.beats.working='partial'
  book.manual.keys.slots[3]='conflict'
  book.instrumentRecords={'kick/16':P.instrumentRecord('kick','device-x'),
    'beats/live':P.instrumentRecord('beats','beats-1')}
  book.fmTakes=[P.fmTake('fm-a',7),P.fmTake('fm-a',7)]
  P.setFormat(book)
  const plain=await R.backup(rig,refs)
  const x=await I.inspect(plain.data,plain.pin)
  assert.equal(x.title,score.name)
  assert.equal(x.report.song.samples,3)
  assert.equal(x.report.song.lanes,1)
  assert.equal(x.report.song.points,2)
  assert.equal(x.report.privateData.records,2)
  assert.equal(x.report.privateData.fmTakes,2)
  assert.equal(x.positions.kick[15].observations,1)
  assert.equal(x.positions.beats[8].status,'partial')
  assert.equal(x.positions.fm[6].observations,2)
  assert.equal(x.report.instruments[1].coverage.conflict,1)
  assert.equal(x.report.instruments[1].coverage.unknown,7)
  const counts=JSON.stringify(x.report)
  for(const secret of [score.name,'Recording reference','device-x',plain.pin,'beats/live','points":['])
    assert.ok(!counts.includes(secret))
  const pass='A generated passphrase'
  const sealed=await StudioArchive.seal(plain,pass)
  const y=await I.inspect(sealed.data,'',pass)
  assert.equal(y.encrypted,true)
  assert.equal(y.filePin,sealed.pin)
  assert.equal(y.pin,plain.pin)
  assert.deepEqual(y.report,x.report)
  assert.equal(await R.hash(plain.data),plain.pin)
  assert.equal(await R.hash(sealed.data),sealed.pin)
  await assert.rejects(I.inspect(plain.data),/64-digit/)
  await assert.rejects(I.inspect(plain.data,sealed.pin),/mismatch/)
  await assert.rejects(I.inspect(sealed.data,plain.pin,pass),/mismatch/)
  await assert.rejects(I.inspect(sealed.data,'',pass+'x'),/Cannot unlock/)
  sealed.data[8]^=1
  await assert.rejects(I.inspect(sealed.data,'',pass),/Cannot unlock/)
})

test('A correct file digest cannot excuse invalid unit data or duplicate fields',async()=>{
  const state=R.fixture(refs)
  const raw=JSON.stringify(state)
  state.units.beats.patterns.pop()
  for(const data of [R.bytes(JSON.stringify(state)),R.bytes('{"format":"bad",'+raw.slice(1))]){
    const hash=await R.hash(data)
    await assert.rejects(I.inspect(data,hash),/invalid|Duplicate/i)
  }
})
