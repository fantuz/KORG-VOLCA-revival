'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fixture=require('./history_fixture.cjs')()
const R=RecoveryRig,H=StudioArchiveHistory

test('File sets are independent of order and names. Re-encryption keeps a separate file identity.',async()=>{
  const {original,plain,sealed,rows,list,pin,pass}=await fixture
  assert.deepEqual(await H.load(list,pin.toUpperCase(),rows.slice(0,2)),rows)
  assert.equal(rows[2].content,rows[1].file)
  assert.notEqual(rows[2].file,rows[1].file)
  for(const text of [pass,'test evidence','monotribe','note'])assert.ok(!R.decode(list).includes(text))
  const files=[sealed,original,plain].map(x=>new Blob([x.data]))
  assert.deepEqual(await H.verify(rows,files),{ok:true,matched:[2,3,1],missing:[],duplicates:[],extra:[]})
  const edited=original.data.slice()
  edited[30]^=1
  assert.deepEqual(await H.verify(rows,[files[0],files[0],new Blob([edited])]),
    {ok:false,matched:[null,null,1],missing:[1,2],duplicates:[2],extra:[3]})
  await assert.rejects(H.verify(rows,[{size:1,arrayBuffer(){throw Error('sensitive')}}]),/Could not read file 1/)
  await assert.rejects(H.verify(rows,[new Blob()]),/empty/)
  await assert.rejects(H.verify(rows,Array(129).fill(files[0])),/128/)
  assert.equal(await R.hash(list),pin)
})

test('Separate digests, earlier entries, canonical fields and bounds are checked before replacing a list',async()=>{
  const {rows,list,pin}=await fixture,record=rows[0],doc=R.decode(list)
  await assert.rejects(H.load(list,'0'.repeat(64)),/mismatch/)
  await assert.rejects(H.load(list,''),/64-digit/)
  await assert.rejects(H.load(list,pin,[rows[1]]),/earlier/)
  const shortened=H.encode(rows.slice(0,2))
  await assert.rejects(H.load(shortened,await R.hash(shortened),rows),/earlier/)
  for(const text of [doc.trim(),doc.replace('{"kind"','{"junk":1,"kind"'),
    doc.replace('{"kind"','{"kind":"plain","kind"'),doc.replace('/1','/2'),'null','{}']){
    const data=R.bytes(text)
    await assert.rejects(H.load(data,await R.hash(data)),/Invalid/)
  }
  for(const entries of [[record,record],[{...record,kind:'encrypted'}],[],[{...record,size:0}],
    [{...record,file:'Z'.repeat(64)}],[{...rows[2],size:53,content:rows[2].file}]]){
    assert.throws(()=>H.encode(entries))
  }
  assert.throws(()=>H.append(Array(64),{}),/full/)
})
