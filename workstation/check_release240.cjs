// Offline audit of the 2.40 software evidence. Pass the folder of five
// unwrapped validation files to verify the original downloads as well.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const d=require('./observations-2.40.json')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const eq=assert.deepEqual,ok=assert.ok,sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)
eq(d.format,'studio-validation/4')
eq(d.apple,'held')
eq(d.build,'7085d7afbcc4d5b9180584035d8fa9ddb5fad0f4')
eq(Number(d.pages.run),d.run)
eq(d.pages.offlineEntries,214)
eq(d.restore,hash(read('docs/restore.html')))
const original=d.pages.pages
eq(original,{'studio.html':hash(read('studio.html')),'solo.html':hash(read('docs/solo.html')),
  'monotribe.html':hash(read('docs/monotribe.html'))})
eq(original['studio.html'],hash(read('docs/index.html')))
let live=read('docs/monotribe.html').toString()
for(const [url,local] of Object.entries(d.pages.offlineLinks)){
  const from='href="'+url+'"'
  eq(live.split(from).length,3)
  live=live.replaceAll(from,'href="'+local+'"')
}
const solo=read('docs/solo.html').toString().replaceAll('href="./"','href="studio.html"')
const offlineName='Volca-Revival-Studio-2.40-portable.zip'
eq(Object.keys(d.pages.archives).length,4)
for(const [name,seen] of Object.entries(d.pages.archives))
  eq(seen,name===offlineName?{...original,'solo.html':hash(solo),'monotribe.html':hash(live)}:original)
eq(d.roundtrip.results.map(t=>t.version),['2.32','2.39','2.40','2.40','2.39','2.32'])
eq(new Set(d.roundtrip.hashes).size,3)
for(const r of d.roundtrip.results){
  eq(r.songs,3)
  eq(r.editor,{'2.32':'f7e470bc0bf4e2d214abc4ccbbcf17957e2a00cc1e43451a445511f29a78bdb7',
    '2.39':'b2acbb85cf88a7f4f3569410a10782fb306709ed02e3efdc8ea94bb937da849f','2.40':original['studio.html']}[r.version])
}
eq(d.review,[{sets:3,songs:9,bars:27,records:7,swappedRejected:true},
  {format:'studio-set-check/1',bars:18,unchanged:true,cancelled:true,privateFieldsOmitted:true,damagedSong:2,midiRequests:0}])

// Reconstruct bar identities and due times independently of the capture.
for(const m of ['samples','synth','project','automation','benchmark','show'])require('./'+m)
const fixture=StudioShow.fixture
const plan=StudioShow.plan([...fixture(),...fixture().reverse(),...fixture()],1,[3,3,3])
eq([plan.seconds,plan.markers.length],[172.5,144])
function inspect(r,score){
  eq(r.format,'studio-show/1')
  eq([r.signal,r.ordered,r.missing,r.duplicates,r.unexpected,r.lateVoices],[true,true,0,0,0,0])
  eq([r.expected,r.markers.length],[score.markers.length,score.markers.length])
  eq(r.markerFields,['id','set','localSong','bar','scene','intendedMs','actualMs','errorFrames'])
  eq(Math.max(...r.markers.map(m=>Math.abs(m[7]))),r.maxErrorFrames)
  ok(r.rate>0&&r.maxGapMs>0&&r.elapsedMs>0)
  for(const [i,m] of r.markers.entries()){
    const {id,set,localSong,bar,scene,seconds}=score.markers[i]
    eq(m.slice(0,6),[id,set,localSong,bar,scene,+((seconds*1000).toFixed(3))])
    const shift=i?r.shiftMs:0
    ok(Math.abs((m[6]-m[5]-shift)*r.rate/1000-m[7])<=1.1)
  }
}
eq(Object.keys(d.shows),['chromium','firefox','edge-show','offline','pages','single-offline','single-pages','single-firefox'])
eq(Object.values(d.shows).map(s=>s.maxErrorFrames),[0,0,256,1024,128,0,0,0])
for(const r of [...Object.values(d.shows),...[...d.checks,...d.earlier].map(t=>t.show)]){
  inspect(r,plan)
  eq([r.songs,r.sets,r.passes,r.seconds,r.steps,r.changes,r.voices],[9,3,1,172.5,1344,90,7404])
  eq([r.edits,r.boundaryEdits,r.controllers,r.pauses,r.pauseAdvanceMs,r.interruptions],[9,99,297,2,0,0])
  eq([r.prepared,r.retimed,r.shiftMs],[true,0,0])
  eq(r.boundaryPauses.map(x=>x.marker),[2,49])
  ok(r.boundaryPauses.every(x=>x.advanceMs===0&&x.offsetMs<0))
}
const pair=fixture().slice(0,2)
for(const s of pair)s.chain='AB'
const short=StudioShow.plan(pair,1,[1,1])
eq(Object.keys(d.edge).length,8)
for(const [name,rows] of Object.entries(d.edge)){
  eq(rows.map(t=>t.pair),[1,1,2,2,3,3,4,4])
  eq(rows.map(t=>t.prepared),[false,true,true,false,false,true,true,false])
  eq(sum(rows,'retimed'),name==='visible'?3:name==='edge'?4:0)
  for(const t of rows){
    inspect(t,short)
    eq([t.headed,t.changes,t.boundaryEdits],[name==='visible',2,4])
    ok(t.firstCallbackMs>0&&t.visible)
    if(t.prepared)eq([t.retimed,t.shiftMs],[0,0])
    if(t.retimed)ok(t.shiftMs>=223&&t.shiftMs<=563)
  }
}

// Standard transport has its own short queue. Keep the Edge restart visible
// alongside the separate fixed-score rehearsal results.
eq(d.windowsReference.length,8)
for(const browser of ['firefox','msedge']){
  const rows=d.windowsReference.filter(r=>r.browser===browser)
  eq(rows.map(t=>t.mode),['balanced','live','live','balanced'])
  eq(rows.map(t=>t.restarts),[browser==='msedge'?1:0,0,0,0])
  for(const r of rows)eq([r.status,r.attacks,r.lateVoices,r.late],['ok',6,0,r.restarts])
}
const stall=d.windowsReference.find(r=>r.restarts)
eq([stall.maxGapMs,stall.longestWake.nextStep,stall.maxResidualMs],[626.2,3,462.091])

// The taps use the running context clock, never a hardware latency estimate.
eq(d.solo.filter,require('../monotribe/measure_voice240.cjs').measure())
eq(d.solo.expression,require('../monotribe/measure_expression240.cjs').measure())
eq(Object.keys(d.solo.ui).length,5)
for(const r of Object.values(d.solo.ui)){
  eq([r.synthetic,r.grants,r.changedId,r.patchRoundTrip,r.viewports],[true,1,true,true,5])
  ok(r.peak>0&&r.peak<1)
}
inspect(d.pilot.show,plan)
eq(d.pilot.show.markers[24][7],-1280)
eq(d.pilot.roundtrip.hashes,d.roundtrip.hashes)
eq(Object.keys(d.solo.timing).length,6)
const maxOffsets={'timing-chromium':2,'timing-msedge':2,'timing-firefox':514,
  'live-ff-timing':512,'hosted-firefox':2,'hosted-main':1024,chromium:2,msedge:512}
for(const [name,r] of Object.entries({...d.solo.timing,...d.pilot.taps})){
  eq([r.inputs.length,r.signals.length,r.rate],[16,32,48000])
  for(const [i,[on,off]] of r.inputs.entries()){
    const [[a,x],[b,y]]=r.signals.slice(2*i,2*i+2)
    eq([a,b],['on','off'])
    ok(on<=x&&x<off&&off<y&&y<(r.inputs[i+1]?.[0]??Infinity))
  }
  const delay=r.inputs.map(([on],i)=>r.signals[2*i][1]-on)
  eq(Math.max(...delay),maxOffsets[name])
  ok(delay.filter(x=>x===0).length>8)
}
eq(d.reconnect.length,4)
for(const r of d.reconnect)eq([r.before,r.after],[1,1])
for(const [key,rows] of Object.entries(d.midi)){
  const guarded=rows.filter(r=>!r.control),controls=rows.filter(r=>r.control),newPorts=key==='expanded'
  eq([guarded.length,sum(guarded,'truncated'),sum(guarded,'manualRelease'),sum(guarded,'duplicates')],
    [16,0,newPorts?10:7,newPorts?0:1])
  eq(guarded.filter(r=>r.wait>0).length,newPorts?12:9)
  eq([controls.length,sum(controls,'truncated')],newPorts?[6,6]:[2,2])
}
const {held,fresh,windows,beforeCopy,reacquired,crossDrive}=d.windows
eq(held.visits.length,4)
for(const visit of held.visits){
  eq(visit.refused.codes,Array(21).fill(32))
  eq(visit.controlled.categories,{console:1})
}
eq(fresh.visits.length,4)
for(const r of fresh.visits){
  eq([r.clear.codes,r.reacquired.codes,r.fresh.codes],[[0,0,0],[32],[0,0,0]])
  eq(r.ordinary.categories,{})
}
eq(windows.map(r=>r.releaseTargetMs),[6735,6750,6890])
for(const t of windows){
  eq(t.gate.result,'still-busy')
  eq(t.followup.codes.slice(-2),[32,0])
  const [lastBusyMs,firstAvailableMs]=t.followup.samplesMs.slice(-2)
  eq(t.window,{fileRole:'executable',lastBusyMs,firstAvailableMs,widthMs:firstAvailableMs-lastBusyMs})
}
for(const rows of [beforeCopy,reacquired,crossDrive])eq(rows.map(r=>r.edition).sort(),['portable','setup'])
for(const r of beforeCopy)eq([r.code,r.verifiedMusic,r.applicationCopied,r.snapshotPreserved],[32,true,false,true])
for(const r of reacquired){
  ok(r.originalPreserved&&r.profilePreserved&&r.verified)
  eq(r.refusal.decision,'refused')
}
for(const r of crossDrive){
  ok(r.profileRejected&&r.reuseRefused&&r.distinctVolumes&&r.workingPreserved&&r.snapshotPreserved&&r.partialPreserved)
  eq(r.snapshotSha256,r.restoredSha256)
  eq(r.reopened,{...r.seed,samples:3})
}
eq(d.checks.map(t=>t.id),[164271716476,164271716948])
eq(d.earlier.length,2)
for(const t of [...d.checks,...d.earlier]){
  ok(t.python&&t.node)
  eq(t.archive===d.archive,d.checks.includes(t))
  eq([t.tests.length,sum(t.tests,'expected'),sum(t.tests,'attacks')],[54,408,408])
  for(const r of t.tests)
    eq([r.status,r.unmatched,r.lateSteps,r.lateVoices,r.restarts],['ok',0,0,0,0])
  const m=t.minute
  eq([m.status,m.probes,m.attacks,m.lateVoices,m.lateSteps,m.restarts],['ok',160,160,0,0,0])
}
const prior=require('./installations-2.36.json').release.jobs
const known=Object.assign({},...Object.values(prior).map(r=>r.digests))
eq(d.receipts.map(r=>r.edition||'linux').sort(),['linux','portable','setup'])
const assets=new Set()
for(const r of d.receipts){
  eq(r.commit,d.build)
  eq(r.version,'2.40.0')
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
    eq(u.fromSha256,known[name.replace('2.40.0','2.36.0')])
    eq(u.toSha256,digest)
    eq(u.snapshotSha256,u.restoredSha256)
    eq(u.interruptedAt,'after-first-close')
    eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
    ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed&&u.samples===3)
  }
}
eq(assets.size,4)
const expected=new Map([['Volca-Revival-Studio-2.40-portable.zip',d.archive]])
for(const r of d.receipts)for(const [name,digest] of Object.entries(r.digests))expected.set(name,digest)
const sums=fs.readFileSync(path.join(__dirname,'SHA256SUMS-2.40.txt'),'ascii').trimEnd().split(/\r?\n/)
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
const {matrix,reconnect}=require('../monotribe/restart239.cjs')
async function replay(){
  eq(await matrix(),d.midi.previous)
  eq(await reconnect(),d.midi.expanded)
  console.log('Studio 2.40 · Solo, show timing, MIDI, Windows and Linux evidence verified')
}
replay().catch(e=>{console.error(e);process.exitCode=1})
