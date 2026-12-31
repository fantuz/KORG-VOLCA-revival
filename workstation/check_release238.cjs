// Run at the evidence revision. This verifies retained software observations.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const d=require('./observations-2.38.json')
const hash=file=>createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',file))).digest('hex')
const eq=assert.deepEqual,ok=assert.ok,sum=(rows,k)=>rows.reduce((s,r)=>s+r[k],0)
eq(d.format,'studio-validation/2')
eq(d.editor,hash('studio.html'))
eq(d.editor,hash('docs/index.html'))
eq(d.simulator,hash('docs/monotribe.html'))
eq(d.restore,hash('docs/restore.html'))
eq(d.baseline,require('./observations-2.37.json').editor)
eq(d.contents.offlineEntries,211)
eq(d.contents.pages,{'studio.html':d.editor,'monotribe.html':d.simulator})
eq(Number(d.contents.run),d.runs.build)
eq(Object.keys(d.contents.archives).length,4)
for(const [name,pages] of Object.entries(d.contents.archives)){
  eq(pages['studio.html'],d.editor)
  if(!name.endsWith('-portable.zip'))eq(pages['monotribe.html'],d.simulator)
}
eq(d.onlineSelection,{examples:2,selection:['bass','record/monotribe-b'],instruments:7,
  rollbacks:10,retry:true,importedBytes:true,applied:true,undoBytes:true,midiRequests:0})
eq(d.onlineStalls,d.stalls)
eq(d.hostedStalls,d.stalls)
eq(d.stalls.length,18)
for(const [step,late,delay] of [[3,7,3315],[47,1,1873],[53,9,2665]]){
  const [control,early,...edits]=d.stalls.filter(r=>r.step===step)
  eq([control.enabled,control.late,control.markerDelay],[false,late,delay])
  eq([early.enabled,early.early,early.markerSample,early.late],[true,1,24000,0])
  eq(edits.map(r=>r.editMs),[5,6,7,12])
  for(const r of edits){
    eq([r.late,r.markerDelay,r.retired,r.editResult],[0,0,r.editMs>6,r.editMs>6?'queued':'late'])
    ok(r.firstSample>=24000)
  }
}
const {starts,minutes,interruptedStarts}=d.local
eq(d.local.platform,'win32')
eq([starts.length,minutes.length,interruptedStarts.length],[20,4,9])
for(const version of ['2.37','2.38']){
  for(const drum of ['early','late',undefined])for(const warm of drum?[false,true]:[true]){
    const rows=starts.filter(r=>r.version===version&&r.drum===drum&&r.warm===warm)
    eq(rows.map(r=>r.ordinal).sort(),[0,1])
    for(const r of rows){
      eq([r.engine,r.leadMs,r.setup.voices.length,r.firstLate,r.restarts,r.status],
        ['chromium',drum?44:36,12,0,0,'ok'])
      if(drum)eq(r.setup.voices.findIndex(x=>x.part===17),drum==='early'?0:10)
      eq(r.firstMarginMs,Math.min(...r.marginsMs))
      ok(r.firstMarginMs>0&&r.actionToAudioMs>0)
    }
  }
}
eq(minutes.map(r=>r.version),['2.37','2.38','2.38','2.37'])
for(const {report:r,polls:p} of minutes){
  eq([r.mode,r.probes,r.attacks,r.lateSteps,r.lateVoices,r.restarts],['live',160,160,0,0,0])
  eq(p.flatPeak.peak.advance,0)
  ok(p.movingPeak.peak.advance>0)
  for(const w of [p.flatPeak,p.movingPeak])ok(w.before.length<=2&&w.after.length<=2)
}
for(const lead of [25,50]){
  const rows=d.sweep.filter(r=>r.lead===lead)
  eq(rows.map(x=>x.receiver.phase),Array(3).fill([0,3,6,9,12]).flat())
  eq(rows.filter(x=>x.transport.includes(251)).length,lead===25?15:13)
  eq(sum(rows.map(r=>r.receiver),'attacks'),lead===25?738:733)
  for(const r of rows){
    const m=r.receiver
    ok(r.pause===65&&r.elapsedMs>=65&&r.editTicks.some(t=>t<160))
    eq(m.offs,m.attacks)
    eq([m.held,m.pending,m.cancelledDue,r.missedSamples],[0,0,0,0])
  }
}
for(const rows of [d.loss,d.onlineLoss,d.hostedLoss]){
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
const {held,lateReader,reacquired,crossDrive}=d.windows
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
  ok(r.distinctVolumes&&r.workingPreserved&&r.snapshotPreserved&&r.partialPreserved)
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
  eq(r.version,'2.38.0')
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
    eq(u.fromSha256,known[name.replace('2.38.0','2.36.0')])
    eq(u.toSha256,digest)
    eq(u.snapshotSha256,u.restoredSha256)
    eq(u.interruptedAt,'after-first-close')
    eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
    ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed&&u.samples===3)
  }
}
eq(assets.size,4)
console.log('Studio 2.38 · verified web, offline, synthetic MIDI, Windows and Linux evidence')
