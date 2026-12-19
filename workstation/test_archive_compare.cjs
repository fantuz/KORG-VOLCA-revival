'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fixture=require('./history_fixture.cjs')()
require('../recovery/preview.js')
require('./archive_compare.js')
const R=RecoveryRig,C=StudioArchiveCompare
test('Identity, re-encryption, invalid replacements and private v1/v2 coverage in either direction',async()=>{
  const {original,plain,sealed,pass}=await fixture,pair=new C.Pair()
  await pair.put('A',plain.data,plain.pin)
  assert.equal(pair.result(),null)
  await pair.put('B',plain.data,plain.pin)
  assert.ok(pair.result().report.fileSame)
  await pair.put('B',sealed.data,'',pass)
  const {report}=pair.result()
  assert.ok(!report.fileSame&&report.contentSame)
  assert.ok(report.sections.every(g=>!g.changed))
  await assert.rejects(pair.put('A',original.data,'0'.repeat(64)),/mismatch/)
  await assert.rejects(pair.put('B',sealed.data,'',pass+'x'),/unlock/)
  assert.deepEqual(pair.result().report,report)
  await pair.put('B',original.data,original.pin)
  assert.match(pair.result().sections[2].rows[0].text,/Only in A/)
  pair.swap()
  assert.match(pair.result().sections[2].rows[0].text,/Only in B/)
  assert.equal(pair.info('B').pin,plain.pin)
  pair.clear()
  assert.equal(pair.info('A'),null)
  assert.equal(pair.result(),null)
  const wait=pair.put('A',plain.data,plain.pin)
  pair.clear()
  await wait
  assert.equal(pair.info('A'),null)
})
test('Changed contents with equal counts, controller edits and separate hardware observations',async()=>{
  const {plain}=await fixture,pair=new C.Pair(),s=await R.open(plain.data,plain.pin,RigReferences)
  const song=JSON.parse(s.studio)
  song.name='Hidden title'
  song.automation=[{channel:1,cc:44,points:[[0,15],[48000,85]]}]
  s.studio=JSON.stringify(song)
  const left=await R.backup(s,RigReferences)
  song.automation[0].points=[[0,18],[36000,70]]
  s.studio=JSON.stringify(song)
  s.units.kick.patterns[15].steps[0]=50
  s.preservation.manual['monotribe-b'].note='Another hidden note'
  const right=await R.backup(s,RigReferences)
  for(const [side,file] of [['A',left],['B',right]])await pair.put(side,file.data,file.pin)
  const {sections,report}=pair.result()
  assert.ok(sections.every(s=>s.changed))
  assert.match(JSON.stringify(sections),/1 added · 1 removed · 1 edited/)
  assert.match(JSON.stringify(sections),/Saved phrases 16/)
  for(const privateText of ['Another hidden note','Hidden title',plain.pin,left.pin,'CC 44','Monotribe B'])
    assert.ok(!JSON.stringify(report).includes(privateText))
  assert.equal(await R.hash(plain.data),plain.pin)
})
