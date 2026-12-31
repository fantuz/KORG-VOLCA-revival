// Run at the evidence revision. This verifies retained software observations.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const d=require('./observations-2.39.json')
const hash=file=>createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',file))).digest('hex')
const eq=assert.deepEqual,ok=assert.ok,sum=(rows,k)=>rows.reduce((s,r)=>s+r[k],0)
eq(d.format,'studio-validation/3')
eq(d.editor,hash('studio.html'))
eq(d.editor,hash('docs/index.html'))
eq(d.simulator,hash('docs/monotribe.html'))
eq(d.restore,hash('docs/restore.html'))
eq(d.contents.offlineEntries,212)
eq(d.contents.pages,{'studio.html':d.editor,'monotribe.html':d.simulator})
eq(Number(d.contents.run),d.runs.build)
eq(Object.keys(d.contents.archives).length,4)
for(const [name,pages] of Object.entries(d.contents.archives)){
  eq(pages['studio.html'],d.editor)
  if(!name.endsWith('-portable.zip'))eq(pages['monotribe.html'],d.simulator)
}
eq(d.onlineSelection,{examples:2,selection:['bass','record/monotribe-b'],instruments:7,
  rollbacks:10,retry:true,importedBytes:true,applied:true,undoBytes:true,midiRequests:0})
// Recompute the score positions independently of the stored times.
for(const m of ['samples','synth','project','automation','benchmark','show'])require('./'+m)
const plan=StudioShow.plan(StudioShow.fixture(),2)
eq(plan.seconds,115)
eq(plan.markers.length,96)
const labels=['ABABABAB','AABBAABB','BAABAABB'].map(s=>s.repeat(2)).join('').repeat(2)
eq(plan.markers.map(m=>m.scene).join(''),labels)
eq(Object.keys(d.interface).sort(),['ff-ui','offline-ui','page-ff-ui','page-ui'])
for(const result of Object.values(d.interface))eq(result,d.interface['page-ui'])
eq(d.hostedInterface,d.interface['page-ui'])
eq(d.hostedInterface,{format:'studio-set-check/1',bars:18,unchanged:true,cancelled:true,
  privateFieldsOmitted:true,damagedSong:2,midiRequests:0})
eq(d.checks.map(r=>r.host).sort(),['Linux','Windows'])
eq([d.firstBuild.firefox.expected,d.firstBuild.firefox.markers.length,d.firstBuild.firefox.ordered,
  d.firstBuild.firefox.signal,d.firstBuild.firefox.voices],[96,0,false,true,4936])
eq([d.firstBuild.edge.maxGapMs,d.firstBuild.edge.retimed,d.firstBuild.edge.shiftMs],[528.6,1,332.5])
ok(d.firstBuild.archive!==d.archive&&d.firstBuild.commit!==d.build)
eq(Object.values(d.shows).map(r=>r.engine),['chromium','chromium','firefox','msedge'])
for(const r of [...Object.values(d.shows),...d.checks.map(g=>g.show)]){
  eq([r.format,r.songs,r.passes,r.seconds,r.steps,r.changes,r.voices],['studio-show/1',3,2,115,896,60,4936])
  eq([r.edits,r.controllers,r.pauses,r.pauseAdvanceMs,r.interruptions],[6,198,1,0,0])
  eq([r.signal,r.ordered,r.expected,r.markers.length],[true,true,96,96])
  eq([r.retimed,r.shiftMs,r.lateVoices],r.engine==='msedge'?[1,393.833,0]:[0,0,0])
  ok(r.rate>0&&r.maxGapMs>0&&r.elapsedMs>0)
  eq(Math.max(...r.markers.map(m=>Math.abs(m.errorFrames))),r.maxErrorFrames)
  for(const [i,m] of r.markers.entries()){
    const {id,pass,song,bar,scene,seconds}=plan.markers[i]
    eq([m.id,m.pass,m.song,m.bar,m.scene,m.intendedMs],[id,pass,song,bar,scene,+((seconds*1000).toFixed(3))])
    const shift=r.engine==='msedge'&&i>0?r.shiftMs:0
    ok(Math.abs(m.actualMs-m.intendedMs-shift)<=(Math.abs(m.errorFrames)+1)*1000/r.rate+.001)
  }
}
eq(d.edgeStarts.map(r=>r.settleMs),[0,1500,1500,0,0,1500,1500,0])
for(const [index,row] of d.edgeStarts.entries()){
  eq([row.pair,row.engine,row.signal,row.ordered,row.markers.length],[1+Math.floor(index/2),'msedge',true,true,4])
  eq(row.markers.map(m=>m.scene).join(''),'ABAB')
  ok(row.startMs>=row.settleMs-2)
  eq(row.retimed,row.settleMs?0:1)
  eq(row.shiftMs>0,row.settleMs===0)
}
eq(d.reconnect.length,4)
eq(d.hostedReconnect.length,4)
for(const rows of [d.reconnect,d.hostedReconnect]){
  for(const follower of [false,true])for(const clear of [false,true]){
    const group=rows.filter(r=>r.follower===follower&&r.cancellable===clear)
    eq(group.length,1)
    const r=group[0]
    ok(r.before>0&&r.after>0)
    if(follower)eq([r.clocks,r.transport],[0,[]])
    else ok(r.clocks>0&&r.transport.at(-1)===252)
  }
}
const compare=d.matrix.filter(t=>t.control),trials=d.matrix.filter(t=>!t.control)
eq([trials.length,compare.length,sum(trials,'truncated'),sum(compare,'truncated')],[16,2,0,2])
eq(trials.filter(r=>r.wait).map(r=>r.wait),[17,17,17])
eq(sum(trials,'manualRelease'),7)
eq(sum(trials,'duplicates'),1)
for(const pulse of [215,239])for(const cancellable of [true,false]){
  const group=trials.filter(r=>r.pulse===pulse&&r.cancellable===cancellable)
  eq(group.map(r=>[r.action,r.policy]),[['loss','drain'],['stop','drain'],['disconnect','drain'],['disconnect','discard']])
}
eq(d.transport,d.onlineTransport)
eq(d.transport,d.hostedTransport)
eq(d.transport.length,30)
for(const [step,placement,late] of [[3,'none',0],[47,'first',9],[47,'spread',3],[47,'last',1],[53,'none',9]]){
  const rows=d.transport.filter(r=>r.step===step&&r.placement===placement)
  const [control,...early]=rows
  eq([control.early,control.firstRestart,control.late,control.startMs],[false,Number(step===3),late,step===3?581.044:500])
  eq(early.map(r=>r.editMs),[null,5,6,7,12])
  for(const r of rows){
    ok(r.frames>=10&&r.changes===2&&r.taps[0]>=0)
    const replacement=r.editMs>6
    eq(r.taps.slice(1).map(x=>x>=0),[!replacement,replacement])
    if(r.editMs)eq(r.outcome,replacement?'queued':'late')
    if(r.early)eq([r.firstLate,r.firstRestart,r.late,r.restarts,r.startMs],[0,0,0,0,500])
  }
}
eq(d.onlineStalls.length,18)
eq(d.onlineStalls,d.hostedStalls)
for(const rows of [d.onlineLoss,d.hostedLoss]){
  eq(rows.length,12)
  for(const pulse of [215,239])for(const clear of [true,false]){
    const group=rows.filter(r=>r.cancellable===clear&&r.pauseAtPulse===pulse)
    eq(group.length,3)
    for(const r of group){
      const held=!clear&&pulse===215
      eq(r.action,'dropout')
      eq([r.missedFrames,r.wrongPitch,r.pending,r.dueAtCollection],[0,0,0,0])
      eq(r.attacks,r.releases)
      eq(r.atLoss.future,Number(!held))
      ok(r.loss.includes(held?'1 pending':'1 queued'))
      if(held)ok(r.workerAfterPulseMs>=1990&&r.atLoss.depthMs===0)
      else{
        ok(Math.abs(r.workerAfterPulseMs-(clear?250:16))<65)
        eq(r.processedDuringPause,1)
      }
    }
  }
}
// Follow-up availability never converts either original failure to success.
for(const [failure,stage,lastBusyMs,firstAvailableMs] of [
  [d.refusal,'reopen',6734,6765],[d.secondRefusal,'reopen-repeat',6719,6750]]){
  const rows=failure.observations
  ok(rows.length&&rows.every(row=>row.stage===stage))
  const gates=rows.filter(r=>r.phase==='exit-read')
  eq(gates.map(r=>r.fileRole),['executable','editor','metadata'])
  eq(gates.map(r=>r.codes),[Array(21).fill(32),[0],[0]])
  eq(gates[0].result,'still-busy')
  const follow=rows.find(r=>r.phase==='exit-followup')
  eq(follow.releaseWindow,{fileRole:'executable',lastBusyMs,firstAvailableMs,widthMs:firstAvailableMs-lastBusyMs})
  eq(follow.codes.slice(-2),[32,0])
  const during=rows.filter(r=>r.phase==='exit-resources-during')
  eq(during.length,2)
  for(const sample of during){
    ok(sample.bracketed)
    eq(sample.categories,{console:1})
    eq(sample.matches,{test:0,other:1,uncertain:0})
  }
  const later=rows.find(r=>r.phase==='exit-resources-after')
  eq(later.recheck.codes,[0,0,0])
  eq(later.controlComparison,'returned to idle counts')
}
eq(new Set([d.refusal.job,d.secondRefusal.job,d.receipts.find(r=>r.edition==='setup').job]).size,3)
const {held,lateReader,reacquired,crossDrive,restart}=d.windows
eq([restart.preserved,restart.priorRefusals],[true,4])
eq(restart.visits.map(r=>r.stage),['launch-after','reopen-after','reopen-final','launch-final'])
for(const row of restart.visits){
  eq(row.gate.result,'available')
  eq([row.clear.codes,row.reacquired.codes,row.fresh.codes],[[0,0,0],[32],[0,0,0]])
}
eq(held.visits.map(r=>r.stage),['launch-only','reopen-only','reopen-repeat','launch-repeat'])
for(const {refused:r} of held.visits){
  eq(r.result,'still-busy')
  eq(r.codes,Array(21).fill(32))
}
eq(held.later.files.map(f=>f.codes),[[0],[0],[0]])
eq(lateReader.gate.result,'still-busy')
eq(lateReader.followup.codes.slice(-2),[32,0])
const [lastBusyMs,firstAvailableMs]=lateReader.followup.samplesMs.slice(-2)
eq(lateReader.window,{fileRole:'executable',lastBusyMs,firstAvailableMs,widthMs:firstAvailableMs-lastBusyMs})
for(const rows of [reacquired,crossDrive])eq(rows.map(r=>r.edition).sort(),['portable','setup'])
for(const r of reacquired){
  ok(r.originalPreserved&&r.profilePreserved&&r.verified)
  eq(r.refusal.decision,'refused')
}
for(const r of crossDrive){
  ok(r.profileRejected&&r.reuseRefused&&r.distinctVolumes&&r.workingPreserved&&r.snapshotPreserved&&r.partialPreserved)
  eq(r.snapshotSha256,r.restoredSha256)
  eq(r.reopened,{...r.seed,samples:3})
}
eq(d.receivers.length,19)
for(const r of d.receivers)eq([r.pending,r.missedFrames,r.wrongPitch],[0,0,0])
eq(d.hostedFirefox.length,1)
for(const mode of ['balanced','live']){
  const x=d.hostedFirefox[0][mode]
  eq([x.status,x.progress.probes],['unavailable',0])
}
for(const browser of ['chromium','firefox']){
  const rows=d.windowsBrowser.filter(r=>r.browser===browser)
  eq(rows.map(r=>r.first),['balanced','live'])
  for(const r of rows)for(const mode of ['balanced','live']){
    const x=r[mode]
    eq([x.status,x.attacks,x.lateVoices,x.restarts],['ok',6,0,0])
  }
}
eq(d.checks.length,2)
for(const group of d.checks){
  eq(group.commit,d.build)
  eq(group.archive,d.archive)
  eq(group.tests.length,54)
  eq(sum(group.tests,'expected'),408)
  for(const r of group.tests){
    eq(r.attacks,r.expected)
    eq([r.status,r.unmatched,r.late,r.lateVoices,r.restarts],['ok',0,0,0,0])
  }
  const x=group.chromium
  eq([x.probes,x.attacks,x.lateVoices,x.lateSteps,x.restarts],[160,160,0,0,0])
}
const prior=require('./installations-2.36.json').release.jobs
const known=Object.assign({},...Object.values(prior).map(r=>r.digests))
eq(d.receipts.map(r=>r.edition||'linux').sort(),['linux','portable','setup'])
const assets=new Set()
for(const r of d.receipts){
  eq(r.commit,d.build)
  eq(r.version,'2.39.0')
  ok(['Windows-X64','Linux-X64'].includes(r.runner)&&r.removed&&r.projectPreserved)
  if(r.edition==='setup'){
    eq(r.exitReads.length,12)
    eq(r.exitReads.slice(1,5).map(e=>e.stage),held.visits.map(r=>r.stage))
    for(const exit of r.exitReads){
      eq(exit.files.length,3)
      for(const f of exit.files)eq(f.codes,[0])
    }
  }
  for(const [name,digest] of Object.entries(r.digests)){
    ok(!assets.has(name))
    assets.add(name)
    const u=r.upgrades[name]
    eq(u.fromVersion,'2.36.0')
    eq(u.fromSha256,known[name.replace('2.39.0','2.36.0')])
    eq(u.toSha256,digest)
    eq(u.snapshotSha256,u.restoredSha256)
    eq(u.interruptedAt,'after-first-close')
    eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
    ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed&&u.samples===3)
  }
}
eq(assets.size,4)
const expected=new Map([['Volca-Revival-Studio-2.39-portable.zip',d.archive]])
for(const r of d.receipts)for(const [name,digest] of Object.entries(r.digests))expected.set(name,digest)
const sums=fs.readFileSync(path.join(__dirname,'SHA256SUMS-2.39.txt'),'ascii').trimEnd().split(/\r?\n/)
eq(sums.length,5)
for(const line of sums){
  const match=/^([a-f0-9]{64})  ([A-Za-z0-9_.-]+)$/.exec(line)
  ok(match)
  const [,digest,name]=match
  eq(expected.get(name),digest)
  expected.delete(name)
  if(process.argv[2]){
    const fd=fs.openSync(path.resolve(process.argv[2],name),'r')
    try{
      const h=createHash('sha256'),buffer=Buffer.alloc(1024*1024)
      let n
      while((n=fs.readSync(fd,buffer,0,buffer.length,null)))h.update(buffer.subarray(0,n))
      eq(h.digest('hex'),digest,name)
    }finally{fs.closeSync(fd)}
  }
}
eq(expected.size,0)
console.log('Studio 2.39 · verified web, offline, synthetic MIDI, Windows and Linux evidence')
