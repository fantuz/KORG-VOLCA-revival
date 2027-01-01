// Offline audit of the 2.41 software evidence. Pass the folder of five
// unwrapped validation files to verify the original downloads as well.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const d=require('./observations-2.41.json')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const eq=assert.deepEqual,ok=assert.ok,sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)
eq(d.format,'studio-validation/5')
eq(d.apple,'held')
eq(d.runs.build,53065071835)
eq(d.run,d.runs.build)
eq(d.build,'d5b92edf6c74f15b3e378d567b8405c0d527b068')
eq(Number(d.pages.run),d.run)
eq(d.pages.offlineEntries,216)
eq(d.restore,hash(read('docs/restore.html')))
const original=d.pages.pages
eq(original,{'studio.html':hash(read('studio.html')),'solo.html':hash(read('docs/solo.html')),
  'bass.html':hash(read('docs/bass.html')),
  'monotribe.html':hash(read('docs/monotribe.html'))})
eq(original['studio.html'],hash(read('docs/index.html')))
let live=read('docs/monotribe.html').toString()
for(const [url,local] of Object.entries(d.pages.offlineLinks)){
  const from='href="'+url+'"'
  eq(live.split(from).length,3)
  live=live.replaceAll(from,'href="'+local+'"')
}
const solo=read('docs/solo.html').toString().replaceAll('href="./"','href="studio.html"')
const bass=read('docs/bass.html').toString().replaceAll('href="./"','href="studio.html"')
const offlineName='Volca-Revival-Studio-2.41-portable.zip'
eq(Object.keys(d.pages.archives).length,4)
for(const [name,seen] of Object.entries(d.pages.archives))
  eq(seen,name===offlineName?{...original,'solo.html':hash(solo),'bass.html':hash(bass),'monotribe.html':hash(live)}:original)
eq(d.roundtrip.results.map(t=>t.version),['2.32','2.39','2.41','2.41','2.39','2.32'])
eq(new Set(d.roundtrip.hashes).size,3)
for(const r of d.roundtrip.results){
  eq(r.songs,3)
  eq(r.editor,{'2.32':'f7e470bc0bf4e2d214abc4ccbbcf17957e2a00cc1e43451a445511f29a78bdb7',
    '2.39':'b2acbb85cf88a7f4f3569410a10782fb306709ed02e3efdc8ea94bb937da849f','2.41':original['studio.html']}[r.version])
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
  let lastShift=0,changes=0
  for(const [i,m] of r.markers.entries()){
    const {id,set,localSong,bar,scene,seconds}=score.markers[i]
    eq(m.slice(0,6),[id,set,localSong,bar,scene,+((seconds*1000).toFixed(3))])
    const shift=m[6]-m[5]-m[7]*1000/r.rate
    // Timestamps are rounded to milliseconds with three decimal places.
    const tolerance=1.1*1000/r.rate
    if(shift>lastShift+tolerance)changes++
    ok(shift>=lastShift-tolerance&&shift<=r.shiftMs+tolerance)
    lastShift=shift
  }
  ok(Math.abs(lastShift-r.shiftMs)<=1.1*1000/r.rate&&changes<=r.retimed)
}
eq(d.local.map(r=>r.order.join('/')),['chromium','chromium/firefox','chromium/firefox','firefox/chromium','firefox/chromium','firefox'])
eq(d.local.map(r=>r.engine),['chromium','chromium','firefox','firefox','chromium','firefox'])
for(const [a,b] of [[1,2],[3,4]])ok(d.local[b].launchMs>=2400&&d.local[b].launchMs+160000<d.local[a].finishMs)
eq(d.local.map(r=>r.shiftMs),[0,0,0,131,0,83])
eq(d.local.map(r=>r.maxErrorFrames),[0,0,0,0,0,0])
eq(d.local.filter(r=>r.retimed).map(r=>r.markers.find(m=>m[6]!==m[5])[0]),[23,139])
for(const r of [...d.local,...d.live,...[...d.checks,...d.earlier].map(t=>t.show)]){
  inspect(r,plan)
  eq([r.songs,r.sets,r.passes,r.seconds,r.steps,r.changes,r.voices],[9,3,1,172.5,1344,90,7404])
  eq([r.edits,r.boundaryEdits,r.controllers,r.pauses,r.pauseAdvanceMs,r.interruptions],[9,99,297,2,0,0])
  ok(r.prepared&&r.audioElapsedMs>=172500&&r.elapsedMs>=172500)
  eq(r.boundaryPauses.map(x=>x.marker),[2,49])
  ok(r.boundaryPauses.every(x=>x.advanceMs===0&&x.offsetMs<0))
}
const pair=fixture().slice(0,2)
for(const s of pair)s.chain='AB'
const short=StudioShow.plan(pair,1,[1,1])
eq(d.live.length,2)
eq(d.live.map(t=>[t.retimed,t.maxErrorFrames]),[[0,128],[0,0]])
eq(d.edge.length,2)
eq(d.edge.flat().filter(t=>t.retimed).length,0)
eq(d.edge.flat().filter(t=>t.maxErrorFrames).map(t=>[t.rate,t.headed,t.prepared,t.markers[1][7]]),[[44100,true,false,-128]])
for(const trial of d.edge){
  eq(trial.length,16)
  for(const headed of [true,false]){
    const rows=trial.filter(t=>t.headed===headed)
    eq(rows.map(t=>t.pair),[1,1,2,2,3,3,4,4])
    eq(rows.map(t=>t.prepared),[false,true,true,false,false,true,true,false])
    for(const t of rows){
      inspect(t,short)
      eq([t.changes,t.boundaryEdits],[2,4])
      ok(t.firstCallbackMs>0&&t.visible)
    }
  }
}

// The old engine's Float32 renders are fingerprinted from b859053.
// Re-render the same note, legato interval and release after v1 migration.
const V=require('../monotribe/voice')
eq(d.legacy.engine,'ac74e0169eb2f0ed57079e59eef866ea9d772b4f42f1054722b2d8ed42a4813d')
eq(d.legacy.rows.map(t=>[t.name,t.rate]),Object.keys(V.patches).flatMap(name=>[44100,48000,96000].map(rate=>[name,rate])))
for(const {name,rate,digest} of d.legacy.rows){
  const {warmth,...patch}={...V.defaults,...V.patches[name]}
  const old=V.read({format:'monotribe-voice/1',patch})
  eq(old.warmth,0)
  const engine=new V.Engine(rate,old), pcm=[]
  for(const event of [{note:48,trigger:true,velocity:92},{note:60,trigger:false,velocity:118},{off:true}]){
    const frames=new Float32Array(rate/2)
    engine.command(event)
    engine.render(frames)
    pcm.push(Buffer.from(frames.buffer))
  }
  eq(hash(Buffer.concat(pcm)),digest,name+' '+rate)
}
// JSON normalizes a rounded negative zero in the mean sample.
eq(JSON.parse(JSON.stringify(require('../monotribe/measure241.cjs').measure())),d.tones)
for(const r of d.tones)for(const t of r.tones)ok(Math.abs(t.dc)<.0001&&t.peak<1)
eq(d.before.inputs[0],[0,0])
eq(d.before.signals.length,30)
eq(d.cold.length,4)
eq(d.captures.length,10)
eq(d.public.length,4)
eq(new Set(d.public.map(x=>x.instrument+'/'+x.engine)).size,4)
eq(d.offline.map(r=>r.instrument),['bass','monotribe'])
for(const r of [...d.public,...d.offline]){
  eq([r.synthetic,r.grants,r.viewports,r.replacements,r.changedId,r.patchRoundTrip],[true,1,5,2,true,true])
  ok(r.peak>0&&r.peak<1)
}
for(const r of d.cold)eq([r.engine,r.instrument],['chromium','bass'])
for(const r of [...d.cold,...d.captures]){
  eq([r.inputs.length,r.signals.length],[16,32])
  ok([44100,48000].includes(r.rate))
  ok(r.inputs[0][0]>0)
  for(const [i,[on,off]] of r.inputs.entries()){
    const [[a,x],[b,y]]=r.signals.slice(2*i,2*i+2)
    eq([a,b],['on','off'])
    ok(on<=x&&x<off&&off<y&&y<(r.inputs[i+1]?.[0]??Infinity))
  }
}
eq(d.reconnect.length,4)
eq(new Set(d.reconnect.map(r=>[r.follower,r.cancellable].join('/'))).size,4)
for(const r of d.reconnect){
  if(r.follower)eq([r.clocks,r.transport],[0,[]])
  else ok(r.clocks>0&&r.transport.at(-1)===252)
}
for(const r of d.reconnect)eq([r.before,r.after],[1,1])

for(const edition of ['portable','setup']){
  const rows=d.guard.filter(r=>r.edition===edition)
  eq(rows.length,4)
  const byName=n=>rows.find(t=>t.fixture===n)
  const first=byName('before-copy'),busy=byName('during-copy'),retry=byName('reader-reacquired'),end=byName('independent-recovery')
  eq([first.code,first.verifiedMusic,first.applicationCopied,first.snapshotPreserved],[32,true,false,true])
  eq([busy.bytesAtOpen,busy.code,busy.partialVerified,busy.snapshotPreserved,busy.promoted],[1048576,32,true,true,false])
  ok(retry.originalPreserved&&retry.profilePreserved&&retry.verified)
  eq(retry.refusal.decision,'refused')
  ok(end.profileInterruption.verificationRefused&&end.reuseRefused&&end.drives.distinctVolumes&&end.workingPreserved&&end.snapshotPreserved&&end.partialPreserved)
  eq(end.snapshot.sha256,end.restoredSha256)
  eq(end.reopened,{...end.seed,samples:3})
}
eq(d.checks.map(t=>t.id),[164319043321,164319043635])
eq(d.earlier.map(t=>t.id),[164317250146,164317250476])
for(const t of [...d.checks,...d.earlier]){
  ok(t.python&&t.node)
  eq(t.archive,d.checks.includes(t)?d.archive:'84b0bb89af2391afcdbc2411327212bbaf1d2f421620de7e9cb683c9b83d37aa')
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
  eq(r.version,'2.41.0')
  ok(['Windows-X64','Linux-X64'].includes(r.runner)&&r.removed&&r.projectPreserved)
  if(r.edition==='setup'){
    eq(r.exitReads.map(x=>x.stage),['seed','launch-only','reopen-only','reopen-repeat','launch-repeat','reopen-reader',
      'reopen','open','restart','rollback','retry','retry-restart'])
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
    eq(u.fromSha256,known[name.replace('2.41.0','2.36.0')])
    eq(u.toSha256,digest)
    eq(u.snapshotSha256,u.restoredSha256)
    eq(u.interruptedAt,'after-first-close')
    eq(u.verifiedExits,['seed','open','restart','rollback','retry','retry-restart'])
    ok(u.rolledBack&&u.retried&&u.reopened&&u.restarted&&u.removed&&u.samples===3)
  }
}
eq(assets.size,4)
const expected=new Map([['Volca-Revival-Studio-2.41-portable.zip',d.archive]])
for(const r of d.receipts)for(const [name,digest] of Object.entries(r.digests))expected.set(name,digest)
const sums=fs.readFileSync(path.join(__dirname,'SHA256SUMS-2.41.txt'),'ascii').trimEnd().split(/\r?\n/)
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
console.log('Studio 2.41 · Bass and MONOTRIBE, show timing, MIDI, Windows and Linux evidence verified')
