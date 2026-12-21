'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const {createHash}=require('node:crypto')
require('./windows_evidence.cjs')('2.25','2.24')

test('Windows recovery across volumes stops before a partial profile receives an app and reopens both editions',()=>{
  const {job,recoveryJob,recovery}=require('./lock-controls-2.25.json')
  ok(Number.isSafeInteger(recoveryJob)&&recoveryJob>0)
  notEqual(job,recoveryJob)
  const prior=Object.values(require('./installations-2.24.json').release.jobs)
  eq(recovery.map(r=>[r.edition,r.registeredPathChecked,r.fileRole,r.refusal,r.readerCode]),[
    ['portable',false,'editor','reader',32],['setup',true,'metadata','occupied',null]
  ])
  for(const r of recovery){
    const {drives:d,profileInterruption:cut}=r
    for(const drive of [d.application,d.working,d.snapshot,d.interrupted,d.restored])
      match(drive,/^[A-Z]:$/)
    eq(r.exitReads.map(read=>read.fileRole),['executable','editor','metadata'])
    for(const {codes,samplesMs:times,result} of r.exitReads){
      eq(result,'available')
      ok(codes.length>0&&codes.length<=21)
      eq(codes.length,times.length)
      ok(codes.slice(0,-1).every(v=>v===32||v===33))
      eq(codes.at(-1),0)
      ok(times.every((ms,i)=>Number.isSafeInteger(ms)&&ms>=0&&(!i||ms>times[i-1]&&times[i-1]<2000)))
    }
    eq(r.observed.map(v=>v.stage),['seed','rollback'])
    for(const {files,follow,matchingProcesses} of r.observed){
      eq(files.map(v=>v.fileRole),['executable','editor','metadata'])
      const pending=files.filter(v=>v.result==='still-busy')
      eq(follow.map(v=>v.fileRole),pending.map(v=>v.fileRole))
      if(pending.length)ok(Number.isSafeInteger(matchingProcesses)&&matchingProcesses>=0)
      else eq(matchingProcesses,null)
      for(const v of [...files,...follow]){
        const {codes,samplesMs:times,result}=v
        const previous=pending.find(p=>p.fileRole===v.fileRole)
        ok(codes.length>0&&codes.length<=(follow.includes(v)?32:21))
        eq(codes.length,times.length)
        ok(times.every((ms,i)=>Number.isSafeInteger(ms)&&ms>=0&&(!i||ms>times[i-1])))
        if(previous===v){
          ok(codes.every(c=>c===32||c===33))
          eq(codes.at(-1),32)
          ok(times.at(-1)>=2000||codes.length===21)
        }else{
          eq(result,'available')
          eq(codes.at(-1),0)
          ok(codes.slice(0,-1).every(c=>c===32||!previous&&c===33))
          if(previous)ok(times[0]>previous.samplesMs.at(-1))
        }
      }
    }
    eq(d.distinctVolumes,true)
    notEqual(d.snapshot,d.working)
    eq([d.interrupted,d.restored],[d.working,d.working])
    ok(['Local Storage','IndexedDB'].includes(cut.store))
    eq(cut.copiedBytes,32)
    ok(Number.isSafeInteger(cut.sourceBytes)&&cut.sourceBytes>cut.copiedBytes)
    eq([cut.verificationRefused,cut.reuseRefused],[true,true])
    eq(cut.review,{format:'studio-windows-partial/1',action:'preserve-and-retry',
      application:'missing',profile:'different',project:'match'})
    match(cut.sha256,/^[0-9a-f]{64}$/)
    notEqual(cut.sha256,r.partialSha256)
    eq([cut.project,r.seed.project],[r.snapshot.project,r.snapshot.project])
    eq(Object.keys(r.seed).sort(),['checkpoint','draft','project'])
    eq(r.reopened,{...r.seed,samples:3})
    const suffix=r.edition==='setup'?'-setup.exe':'.zip'
    const name='Volca-Revival-Studio-2.24.0-windows-x64'+suffix
    const pinned=prior.find(j=>j.runner==='Windows-X64'&&j.edition===r.edition).digests[name]
    match(pinned,/^[0-9a-f]{64}$/)
    eq([r.fixture,r.version,r.packageSha256],['independent-recovery','2.24.0',pinned])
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
  // The interrupted MIDI copy precedes the profile and application. Only 32
  // bytes of the same file were present for both editions.
  eq(recovery[0].partialSha256,recovery[1].partialSha256)
  eq(recovery[0].reopened,recovery[1].reopened)
})

test('failed Setup attempts stay separate from the clean retry of the same installer',()=>{
  const attempts=require('./setup-locks-2.25.json')
  const installs=require('./installations-2.25.json')
  ok(attempts.length>0)
  for(const {round,run,job,buildJob,file,digest,events,failed} of attempts){
    const final=installs[round]
    eq(run,final.run)
    ok(!final.jobs[job]&&job!==buildJob)
    const setup=Object.values(final.jobs).find(j=>j.edition==='setup')
    eq(digest,setup.digests[file])
    match(digest,/^[a-f0-9]{64}$/)
    eq([failed.phase,failed.state,failed.error],['driver','failed','ValueError'])
    const checks=events.filter(r=>r.phase==='exit-read')
    eq(checks.map(r=>r.fileRole),['executable','editor','metadata'])
    for(const row of events){
      eq([row.stage,row.version],[failed.stage,failed.version])
      eq(row.samplesMs.length,row.codes.length)
      ok(row.samplesMs.every((n,i)=>i===0||n>row.samplesMs[i-1]))
      eq(row.codes.at(-1)===0,row.result==='available')
    }
    const busy=checks.find(r=>r.result==='still-busy')
    ok(busy.codes.every(n=>n===32))
    const extra=events.find(r=>r.phase==='exit-followup'&&r.fileRole===busy.fileRole)
    ok(extra.samplesMs[0]>busy.samplesMs.at(-1))
    if(job===156982556488){
      eq([busy.fileRole,busy.samplesMs.at(-1),failed.stage],['executable',2000,'restart'])
      eq(extra.samplesMs.slice(-2),[5765,6015])
      eq(extra.codes.slice(-2),[32,0])
      ok(extra.codes.slice(0,-1).every(n=>n===32))
    }
  }
})
