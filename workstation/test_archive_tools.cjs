'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['./samples','./synth','./project','../recovery/preservation',
    '../recovery/rig','../recovery/rig_refs','./archive'])require(file+'.js')
const A=StudioArchive,R=RecoveryRig,P=Preservation,refs=RigReferences
const fresh=()=>({...R.fixture(refs),format:'revival-virtual-rig/2',preservation:P.empty()})

test('Encrypted backups authenticate the entire header, payload and receipt',async()=>{
  const pass='practice music 🎼'
  const plain=await R.backup(fresh(),refs)
  const first=await A.seal(plain,pass),other=await A.seal(plain,pass)
  assert.notEqual(first.pin,other.pin)
  assert.notDeepEqual(first.data.slice(8,24),other.data.slice(8,24))
  assert.notDeepEqual(first.data.slice(24,36),other.data.slice(24,36))
  assert.equal(first.data.length,plain.data.length+52)
  const decoded=await A.unseal(first.data,pass,first.pin)
  assert.deepEqual(decoded.data,plain.data)
  assert.equal(decoded.pin,plain.pin)
  assert.equal(decoded.sealedPin,first.pin)
  await assert.rejects(A.unseal(first.data,pass,other.pin),/mismatch/)
  await assert.rejects(A.unseal(first.data,pass+' '),/Cannot unlock/)
  await assert.rejects(A.unseal(first.data.slice(0,-1),pass),/Cannot unlock/)
  for(const i of [0,8,24,36,first.data.length-1]){
    const edited=first.data.slice()
    edited[i]^=1
    await assert.rejects(A.unseal(edited,pass),/unsupported|Cannot unlock/)
  }
  await assert.rejects(A.seal({...plain,pin:other.pin},pass),/mismatch/)
  for(const raw of ['short',' short            ',pass+'\n',pass+'\ud800','é'.repeat(513)])assert.throws(()=>A.password(raw))
})

test('Changing the passphrase keeps original bytes and supports previous archive layouts',async()=>{
  const current='old test phrase',next='new test phrase'
  const input=await R.backup(R.fixture(refs),refs)
  const old=await A.seal(input,current)
  const initial=old.data.slice()
  await assert.rejects(A.migrate(old.data,current,current),/different/)
  await assert.rejects(A.migrate(old.data,current,'tiny'),/12 characters/)
  await assert.rejects(A.migrate(old.data,current,next,'a'.repeat(64)),/mismatch/)
  await assert.rejects(A.migrate(old.data,current+' ',next),/Cannot unlock/)
  const {data,receipt}=await A.migrate(old.data,current,next,old.pin)
  assert.deepEqual(old.data,initial)
  assert.deepEqual((await A.unseal(initial,current)).data,input.data)
  assert.equal(receipt.sourcePin,old.pin)
  assert.equal(receipt.plainPin,input.pin)
  assert.notDeepEqual(initial.slice(8,24),data.slice(8,24))
  assert.notDeepEqual(initial.slice(24,36),data.slice(24,36))
  assert.equal(await A.verifyCopy(data,next,receipt),true)
  await assert.rejects(A.verifyCopy(initial,current,receipt),/mismatch/)
  await assert.rejects(A.verifyCopy(data,next,{...receipt,plainPin:old.pin}),/differ/)
  await assert.rejects(A.verifyCopy(data,current,receipt),/Cannot unlock/)
  data[36]^=1
  await assert.rejects(A.verifyCopy(data,next,receipt),/mismatch/)
})

test('Partial restore keeps excluded data and does not mutate either snapshot',async()=>{
  const a=fresh(),b=fresh()
  b.units.fm.patterns[0].program=25
  b.units.keys.config.tempo=87
  b.studio=JSON.stringify(Score.make(false))
  b.preservation.manual.bass.note='VCO 1'
  b.preservation.manual.keys.note='Flux'
  const before=JSON.stringify([a,b])
  const merged=A.select(a,b,['fm','record/bass'])
  assert.deepEqual(merged.units.fm,b.units.fm)
  assert.deepEqual(merged.units.keys,a.units.keys)
  assert.equal(merged.studio,a.studio)
  assert.equal(merged.preservation.manual.bass.note,'VCO 1')
  assert.equal(merged.preservation.manual.keys.note,'')
  await R.backup(merged,refs)
  merged.units.fm.patterns[0].program=1
  merged.preservation.manual.bass.note='revised'
  assert.equal(JSON.stringify([a,b]),before)
  assert.deepEqual(A.select(a,b,A.options(true)),b)
  const v1=R.fixture(refs)
  a.preservation.manual.bass.note='keep'
  assert.deepEqual(A.select(a,v1,['song']).preservation,a.preservation)
  assert.throws(()=>A.select(a,v1,['record/bass']))
  assert.throws(()=>A.select(a,b,[]))
  b.preservation.manual.bass.alias=a.preservation.manual.keys.alias
  b.preservation.manual.keys.alias='other'
  assert.throws(()=>A.select(a,b,['record/bass']),/different alias/)
  assert.deepEqual(A.select(a,b,['record/bass','record/keys']).preservation,b.preservation)
})
