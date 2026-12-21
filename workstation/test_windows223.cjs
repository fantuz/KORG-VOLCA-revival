'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const {createHash}=require('node:crypto')
require('./windows_evidence.cjs')('2.23','2.22')

test('independent Windows recovery checks the prior ZIP, staged refusal, restored copy and reopened song',()=>{
  const {job,recoveryJob,recovery}=require('./lock-controls-2.23.json')
  ok(Number.isSafeInteger(recoveryJob)&&recoveryJob>0)
  notEqual(job,recoveryJob)
  const name='Volca-Revival-Studio-2.22.0-windows-x64.zip'
  const prior=Object.values(require('./installations-2.22.json').release.jobs).find(r=>r.edition==='portable')
  const pinned=prior.digests[name]
  match(pinned,/^[0-9a-f]{64}$/)
  eq(recovery.map(r=>[r.fileRole,r.refusal,r.readerCode]),[['editor','reader',32],['metadata','occupied',null]])
  for(const r of recovery){
    eq([r.fixture,r.version,r.packageSha256],['independent-recovery','2.22.0',pinned])
    eq([r.launcherAbsent,r.workingPreserved,r.snapshotPreserved],[true,true,true])
    const {sha256,...parts}=r.snapshot
    eq(Object.keys(parts).sort(),['application','format','profile','project','version'])
    eq([parts.format,parts.version],['studio-windows-copy/1',r.version])
    for(const value of [parts.application,parts.profile,parts.project,r.reopened.draft,r.reopened.checkpoint])
      match(value,/^[0-9a-f]{64}$/)
    const expected=createHash('sha256').update(JSON.stringify(parts,Object.keys(parts).sort())).digest('hex')
    eq([sha256,r.refusedSha256,r.restoredSha256],[expected,expected,expected])
    eq([r.reopened.project,r.reopened.samples],[parts.project,3])
    notEqual(r.reopened.project,r.reopened.draft)
  }
  eq(recovery[0].snapshot.application,recovery[1].snapshot.application)
  eq(recovery[0].reopened,recovery[1].reopened)
})
