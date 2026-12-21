'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const {createHash}=require('node:crypto')
require('./windows_evidence.cjs')('2.24','2.23')

test('independent recovery saves both prior editions, rejects a partial project and reopens a fresh copy',()=>{
  const {job,recoveryJob,recovery}=require('./lock-controls-2.24.json')
  ok(Number.isSafeInteger(recoveryJob)&&recoveryJob>0)
  notEqual(job,recoveryJob)
  const prior=Object.values(require('./installations-2.23.json').release.jobs)
  eq(recovery.map(r=>[r.edition,r.registeredPathChecked,r.fileRole,r.refusal,r.readerCode]),[
    ['portable',false,'editor','reader',32],['setup',true,'metadata','occupied',null]
  ])
  for(const r of recovery){
    const suffix=r.edition==='setup'?'-setup.exe':'.zip'
    const name='Volca-Revival-Studio-2.23.0-windows-x64'+suffix
    const pinned=prior.find(j=>j.runner==='Windows-X64'&&j.edition===r.edition).digests[name]
    match(pinned,/^[0-9a-f]{64}$/)
    eq([r.fixture,r.version,r.packageSha256],['independent-recovery','2.23.0',pinned])
    eq([r.launcherAbsent,r.workingPreserved,r.snapshotPreserved],[true,true,true])
    eq([r.projectValidated,r.interruptedProjectBytes,r.partialPreserved,r.reuseRefused],[true,32,true,true])
    const {sha256,...parts}=r.snapshot
    eq(Object.keys(parts).sort(),['application','format','profile','project','version'])
    eq([parts.format,parts.version],['studio-windows-copy/1',r.version])
    for(const value of [parts.application,parts.profile,parts.project,r.partialSha256,r.reopened.draft,r.reopened.checkpoint])
      match(value,/^[0-9a-f]{64}$/)
    const expected=createHash('sha256').update(JSON.stringify(parts,Object.keys(parts).sort())).digest('hex')
    eq([sha256,r.refusedSha256,r.restoredSha256],[expected,expected,expected])
    notEqual(r.partialSha256,expected)
    eq([r.reopened.project,r.reopened.samples],[parts.project,3])
    notEqual(r.reopened.project,r.reopened.draft)
  }
  // Setup includes uninstaller files. The two applications differ while the same performance reopens.
  notEqual(recovery[0].snapshot.application,recovery[1].snapshot.application)
  notEqual(recovery[0].partialSha256,recovery[1].partialSha256)
  eq(recovery[0].reopened,recovery[1].reopened)
})
