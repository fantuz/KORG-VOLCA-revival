// Keep injected conflicts separate from package receipts. Only the hosted
// installer and portable jobs can establish whether the released binaries ran.
'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,notEqual}=require('node:assert/strict')
const stages=['upgrade','rollback','retry']
const roles=['executable','editor','metadata']
const digest=/^[0-9a-f]{64}$/
const jobId=id=>ok(Number.isSafeInteger(id)&&id>0)

function read(row,role,result='available',followup=false){
  eq(row.fileRole,role)
  eq(row.result,result)
  const {samplesMs:times,codes}=row
  eq(times.length,codes.length)
  ok(times.length>0&&times.length<=(followup?32:21))
  eq(codes.at(-1)===0,result==='available')
  for(const [i,ms] of times.entries()){
    ok(Number.isSafeInteger(ms)&&ms>=0)
    if(i)ok(ms>times[i-1]&&times[i-1]<(followup?10000:2000))
    if(i<times.length-1||result!=='available')ok([32,33].includes(codes[i]))
  }
  if(result==='still-busy')ok(times.at(-1)>=2000||times.length===21)
}

function decision(d){
  eq(d.attempts,d.codes.length)
  ok(d.attempts>=1&&d.attempts<=9)
  eq(d.winerror,d.codes.at(-1))
  ok(d.codes.slice(0,-1).every(c=>Number.isSafeInteger(c)&&c!==0))
  if(d.attempts>5)ok(d.codes.slice(0,-1).every(c=>c===32))
  if(d.decision==='refused'){
    if(d.reason==='sharing')eq(d.codes,Array(9).fill(32))
    else eq([d.reason,d.codes],['access-denied',Array(5).fill(5)])
  }else if(d.decision==='ready')eq([d.reason,d.winerror],['available',0])
  else ok(d.decision==='absent'&&d.attempts===1&&d.reason==='missing'&&[2,3].includes(d.winerror))
}

module.exports=function checkWindows(current,previous){
  const study=name=>require('./'+name+'-'+current+'.json')
  test('the earlier 40 reader controls keep their roles, decisions and original refusals',()=>{
    const {job,run,tests}=study('lock-controls')
    jobId(job);jobId(run)
    eq(tests.length,61)
    const first=tests.filter(t=>!['occupied-promotion','promotion-reader'].includes(t.fixture))
    const keys=rows=>rows.map(r=>[r.fixture,r.package,r.fileRole,r.sequence,r.stage])
    eq(keys(first),keys(require('./lock-controls-2.21.json').tests))
    const fixture=name=>first.find(t=>t.fixture===name)
    for(const t of first){
      if(t.decisions){
        t.decisions.forEach(decision)
        eq(t.decisions.map(d=>d.fileRole),roles.slice(0,t.decisions.length))
        const refused=t.decisions.at(-1).decision==='refused'
        eq(t.exitCode,refused?7:0)
        if(!refused)eq(t.decisions.length,3)
      }
      if(t.fixture==='transition'){
        eq(t.targetMs,[120,null,780][(stages.indexOf(t.stage)+2*t.sequence)%3])
        eq([t.exitCode,t.retryAfterRefusal],t.targetMs===null?[7,true]:[0,false])
        ok(t.projectPreserved)
      }
      if(t.fixture!=='late-reader')continue
      eq([t.originalIntact,t.projectPreserved,t.workingProfilePreserved,t.retryAfterRefusal],
        [true,true,true,true])
      match(t.snapshotSha256,digest)
      if(t.package==='setup'){
        eq(t.exitCode,3)
        t.initial.forEach(decision)
        t.final.forEach(decision)
        eq(t.initial.map(d=>[d.fileRole,d.decision]),roles.map(r=>[r,'ready']))
        eq(t.final.slice(0,-1),t.initial.slice(0,roles.indexOf(t.fileRole)))
        const last=t.final.at(-1)
        eq([last.fileRole,last.decision,last.reason],[t.fileRole,'refused','sharing'])
      }else{
        const retired=stages.indexOf(t.stage)!==t.sequence
        eq(t.blocked,{action:retired?'promote':'retire',fileRole:t.fileRole,winerror:32})
        eq(t.restoredAfterRetire,retired)
      }
    }
    for(const role of roles)
      read(fixture('held-'+role).recheck,role,role==='metadata'?'still-busy':'available')
    eq(fixture('denied-metadata').decisions.at(-1).winerror,5)
    eq(fixture('reserved-during-metadata').during,{executable:32,editor:32})
    eq(fixture('reserved-during-metadata').after,{executable:0,editor:0,metadata:0})
    fixture('staggered-releases').observations.forEach((row,i)=>read(row,roles[i]))
    const swap=fixture('portable-handoff')
    for(const t of [fixture('long-reader'),swap]){
      read(t.gate[0],'executable','still-busy')
      read(t.followup[0],'executable','available',true)
      ok(t.followup[0].samplesMs[0]>t.gate[0].samplesMs.at(-1))
    }
    eq(swap.secondReaderCodes,Array(41).fill(32))
    eq(swap.refusal,'refused')
    eq(swap.snapshotSha256,swap.restoredSha256)
  })

  test('18 readers during actual promotion retain a verified rollback copy for every stage and role',()=>{
    const rows=study('lock-controls').tests.filter(t=>t.fixture==='promotion-reader')
    eq(rows.length,18)
    for(const stage of stages)for(const kind of ['setup','portable']){
      const series=rows.filter(t=>t.stage===stage&&t.package===kind)
      eq(series.map(t=>t.fileRole),roles)
      for(const r of series){
        const role=r.fileRole
        eq([r.projectPreserved,r.workingProfilePreserved,r.retryAfterRefusal,r.finalReady,r.readerCode],
          [true,true,true,true,32])
        match(r.rollbackSha256,digest)
        match(r.snapshotSha256,digest)
        eq(r.restoredSha256,r.rollbackSha256)
        eq(typeof r.originalIntact,'boolean')
        if(kind==='setup'){
          eq([r.initialReady,r.exitCode],[true,5])
          // A reader on the editor or metadata may follow earlier writes.
          const n=roles.indexOf(role)
          eq(r.originalIntact,n===0)
          eq(r.placement,Object.fromEntries(roles.slice(0,n+1).map(k=>
            [k,k===role?'interrupted':'complete'])))
        }else{
          ok(r.originalIntact)
          eq(r.placement,{action:'blocked',fileRole:role,winerror:32})
        }
      }
    }
  })

  test('every occupied target remains separate from the retired and candidate trees',()=>{
    const {tests}=study('lock-controls')
    const rows=tests.filter(t=>t.fixture==='occupied-promotion')
    eq(rows.map(t=>t.stage),stages)
    for(const r of rows){
      eq([r.package,r.projectPreserved,r.workingProfilePreserved,r.destinationPreserved,r.candidatePreserved],
        ['portable',true,true,true,true])
      match(r.retiredSha256,digest)
      eq(r.retiredSha256,r.rollbackSha256)
      for(const v of tests.filter(t=>t.fixture==='promotion-reader'&&t.stage===r.stage))
        eq([v.rollbackSha256,v.snapshotSha256],[r.retiredSha256,r.snapshotSha256])
    }
    eq(rows[0].retiredSha256,rows[2].retiredSha256)
    notEqual(rows[0].retiredSha256,rows[1].retiredSha256)
  })

  test('both Setup logs match the installed package, file callbacks, refusal and 42 actual exit reads',()=>{
    const saved=study('windows-probes'),installations=study('installations')
    eq(Object.keys(saved).sort(),['release','repeat'])
    for(const [name,{job,events}] of Object.entries(saved)){
      jobId(job)
      const receipt=installations[name].jobs[job]
      eq(receipt.edition,'setup')
      const [next]=Object.keys(receipt.upgrades),old=next.replace(current+'.0',previous+'.0')
      notEqual(next,old)
      const pending=events.slice()
      function visit(file,state){
        for(const phase of ['setup-probe','setup-final'])for(const role of roles){
          const e=pending.shift()
          eq([e.phase,e.package,e.fileRole,e.state,e.decision],[phase,file,role,state,state])
          decision(e)
        }
        if(file===old&&previous==='2.21')return  // File callbacks began in 2.22.
        // Inno may process wildcard entries in a different order.
        const completed=pending.splice(0,3).map(({at,...entry})=>entry)
        eq(completed.map(e=>e.fileRole).sort(),roles.slice().sort())
        for(const e of completed)eq(e,{phase:'setup-placement',state:'complete',package:file,fileRole:e.fileRole})
      }
      const exit=stage=>{
        const r=receipt.exitReads.find(r=>r.stage===stage)
        eq(r.version,['seed','reopen','rollback'].includes(stage)?previous+'.0':current+'.0')
        const {version,appClosedMs,driverDoneMs,observerDelayMs,files,lastAvailableMs}=r
        eq(files.length,3)
        files.forEach((f,i)=>read(f,roles[i]))
        eq(lastAvailableMs,observerDelayMs+Math.max(...files.map(f=>f.samplesMs.at(-1))))
        const expected=files.map(f=>({stage,version,appClosedMs,driverDoneMs,observerDelayMs,
          state:'available',phase:'exit-read',...f}))
        eq(pending.splice(0,3).map(({at,...row})=>row),expected)
      }
      const busy=(phase,state,proof)=>{
        const {at,...row}=pending.shift()
        eq(row,{phase,state,package:next,...proof})
      }
      ok(events.every(e=>Number.isFinite(Date.parse(e.at))))
      visit(next,'absent')
      visit(old,'absent')
      exit('seed')
      decision(receipt.busyDestination.probe)
      read(receipt.busyDestination.recheck,'executable')
      busy('setup-probe','refused',receipt.busyDestination.probe)
      exit('reopen')
      busy('setup-recheck','available',receipt.busyDestination.recheck)
      visit(next,'ready')
      exit('open')
      exit('restart')
      visit(old,'ready')
      exit('rollback')
      visit(next,'ready')
      exit('retry')
      exit('retry-restart')
      eq(pending,[])
    }
  })

  test('both Windows ZIP jobs inspected all three actual promotions after rename',()=>{
    const saved=study('windows-probes'),installations=study('installations')
    for(const [name,{portableJob,portableEvents}] of Object.entries(saved)){
      jobId(portableJob)
      const receipt=installations[name].jobs[portableJob]
      eq([receipt.runner,receipt.edition],['Windows-X64','portable'])
      eq(portableEvents.length,3)
      for(const {at,...entry} of portableEvents){
        ok(Number.isFinite(Date.parse(at)))
        eq(entry,{phase:'portable-placement',action:'promoted',state:'ready'})
      }
    }
  })
}
