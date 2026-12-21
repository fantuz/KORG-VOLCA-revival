'use strict'
// Raw observations stay in trial order, including unverified and partial runs.
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
for(const module of ['project','latency','benchmark','long_rehearsal'])require('./'+module)
const editors=['2.20','2.21']
const hashes=['20d4cc4587bc9b02ad86e5dc773b2203a1369e80dee8df644fdc2b3beb32fc9f','ef629e9152e8816180ef1fa791804604acbeb5a7e9beedb681b63cc015282ad6']
const count=(rows,key)=>new Set(rows.map(x=>x[key])).size

test('each computer saw 20 cold clicks for each button and edition, with saved WAV checks',()=>{
  const rows=require('./cold-clicks-2.21.json')
  eq([rows.length,count(rows,'job')],[320,4])
  for(const host of ['Windows','Apple silicon 15','Apple silicon 26','Intel 15']){
    const trials=rows.filter(r=>r.host===host)
    eq(trials.map(r=>r.arm).join(''),'03122130'.repeat(10))
    eq(count(trials,'job'),1)
    for(const [index,{job,run,arm,edition,measurement:m}] of trials.entries()){
      const record=arm>=2,current=!!(arm%2)
      ok(host==='Windows'?job===null:Number.isSafeInteger(job)&&job>0)
      eq([run,edition,m.edition],[index+1,editors[arm%2],'Volca Revival Studio '+edition])
      eq([m.format,m.mode,m.button,m.context,m.chord],['studio-action/1','live',record?'Record':'Play','cold','dense'])
      eq([m.opening.voices,m.leadMs,m.clock.targetMs],[12,44,40])
      eq(m.margins.firstMs,+m.firstMarginMs.toFixed(3))
      ok(m.margins.lastMs>=m.opening.minimumMs)
      eq(m.opening.minimumMs<0,m.opening.late>0)
      let verified=m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0
      if(record){
        const {writer,frames,first,deltaFrames}=m.wav
        eq(writer.duringSetup,current)
        ok(writer.requestedMs>=0&&writer.requestedMs<=writer.readyMs)
        ok(Number.isSafeInteger(first)&&first>=0&&first<frames)
        ok(Number.isSafeInteger(deltaFrames))
        verified=verified&&first>=128&&deltaFrames===0
      }else eq(m.wav,undefined)
      eq(m.status,verified?'observed':'unverified-onset')
    }
    for(let arm=0;arm<4;arm++)
      ok(trials.filter(r=>r.arm===arm&&r.measurement.status==='observed').length>=15)
  }
})

test('cold-start order check rotates each position over both buttons and editions on each Mac',()=>{
  const rows=require('./cold-order-2.21.json')
  eq([rows.length,count(rows,'job')],[640,2])
  for(const host of ['Apple silicon 15','Apple silicon 26']){
    const trials=rows.filter(r=>r.host===host)
    eq([trials.length,count(trials,'job')],[320,1])
    for(let block=0;block<4;block++){
      const round=trials.filter(r=>r.rotation===String(block))
      eq(round.length,80)
      const transitions=new Set()
      for(const [i,{job,run,arm,edition,measurement:m}] of round.entries()){
        const expected=(Number('0010203112132233'[i%16])+block)%4
        ok(Number.isSafeInteger(job)&&job>0)
        eq([run,arm,edition],[i+1,expected,editors[expected%2]])
        if(i)transitions.add(round[i-1].arm*4+arm)
        eq([m.edition,m.format,m.mode,m.button,m.context,m.chord],
          ['Volca Revival Studio '+edition,'studio-action/1','live',arm>=2?'Record':'Play','cold','dense'])
        eq([m.opening.voices,m.leadMs,m.clock.targetMs],[12,44,40])
        ok(m.clock.waitMs>=0)
        let valid=m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0
        if(arm>=2){
          const {first,frames,deltaFrames,writer}=m.wav
          eq(writer.duringSetup,arm===3)
          ok(writer.readyMs>=writer.requestedMs&&writer.requestedMs>=0)
          ok(Number.isSafeInteger(first)&&first>=0&&first<frames&&Number.isSafeInteger(deltaFrames))
          valid=valid&&first>=128&&deltaFrames===0
        }else eq(m.wav,undefined)
        eq(m.status,valid?'observed':'unverified-onset')
      }
      eq(transitions.size,16)
      for(let arm=0;arm<4;arm++)
        ok(round.filter(r=>r.arm===arm&&r.measurement.status==='observed').length>=15)
    }
  }
})

test('the timed-out macOS 26 build retains its tail and both completed controls',()=>{
  const attempts=require('./incomplete-rehearsals-2.21.json')
  eq(attempts[0].job,156450849878)
  for(const a of attempts){
    eq(a.run,50701390842)
    eq(a.trials.length,18)
    const partial=StudioLongRehearsal.reviewPartial(a.partial)
    eq([partial.reason,partial.mode,partial.workload],['timeout','live','dense'])
    const clocks=partial.clocks.concat(partial.tail?[partial.tail]:[])
    const sum=k=>Math.round(clocks.reduce((n,c)=>n+c[k],0))
    ok(sum('playbackMs')>sum('audioClockMs'))
    if(a.job===156450849878)eq([sum('playbackMs'),sum('audioClockMs')],[149806,48360])
    for(const r of [a.desktop,a.quiet]){
      const t=StudioLongRehearsal.review(r)
      eq([t.mode,t.status,t.attacks],['live','ok',160])
    }
  }
})

// Model one possible position of the preceding poll. Only the observed
// gap, deadline and final margins are inputs from the runner. No wire timing.
test('Intel step 2 can miss before the reactive window opens, at both recorded gaps',()=>{
  const trials=require('./clock-restarts-2.21.json').filter(r=>
    r.host==='macos-15-intel'&&r.edition==='2.21'&&r.report?.late.some(h=>h.step===2))
  eq(trials.map(r=>r.pauseMs),[1500,0])
  const session=StudioLongRehearsal.session('live',8)
  const band=session.repeat(StudioBenchmark.denseFixture(true))
  const markers=session.repeat(StudioBenchmark.fixture(true))
  const timeline=Score.timeline(band)
  const hits=(score,i)=>{
    const s=Score.timeline(score).steps[i]
    return score.scenes[s.scene].flatMap((part,k)=>{
      const n=Score.timeAt(score,k,s.position)
      return n===null?[]:Score.events(part,k,n,n+1,{linked:score.linked})
        .map(e=>[k+1,e.note,e.offset])
    })
  }
  const opening=[...hits(band,0),...hits(markers,0)]
  eq(opening.length,13)
  eq(hits(markers,1),[])
  for(const {report:r} of trials){
    const first=r.late[0]
    eq(r.rate,44100)
    eq(r.late.map(v=>[v.track,v.note,v.offsetTicks]),hits(band,1))
    const t=new StudioTiming()
    t.select('live')
    const lead=t.begin({},band,timeline.steps[0])
    eq(lead,.044)
    t.wake(0,lead,0)
    t.observeStep(lead,0)
    for(const voice of opening)t.observeVoice(lead,0)
    t.previewNext(band,timeline.steps[1])
    // This archived replay models 2.21. Isolate its original 36 ms window
    // from the new post-opening guard. test_intel222_ui runs both editors.
    t.cancelRollPair()
    const due=lead+timeline.secondsAt(24),block=128/r.rate
    const ms=s=>+(s*1000).toFixed(3)
    eq(ms(due-lead),first.dueMs)
    // Simulate timely polls through quantum 50, followed by one recorded wall gap.
    for(let q=2;q<=50;q+=2)t.wake(q*block*1000,due,q*block)
    eq(t.horizon,.036)
    eq([49,50,51].map(q=>due<q*block+t.horizon),[false,false,true])
    ok(due<50*block+.075)
    t.wake(50*block*1000+first.wakeMs,due,64*block)
    eq(t.horizon,.075)
    eq(t.longestWake.windowMs,36)
    eq(ms(due-64*block),-4.26)
    for(const hit of r.late)eq([hit.stepMs,hit.marginMs,hit.wakeMs],[-4.26,-4.26,first.wakeMs])
  }
})

test('24 Mac clock trials keep both pause conditions and the fresh observation following timeout',()=>{
  const rows=require('./clock-restarts-2.21.json')
  eq([rows.length,count(rows,'job')],[24,3])
  const plan=[[0,0],[1,1500],[1,0],[0,1500]]
  plan.push(...[...plan].reverse())
  for(const host of ['macos-15','macos-26','macos-15-intel']){
    const trials=rows.filter(r=>r.host===host),rev=host==='macos-26'
    eq([trials.length,count(trials,'job')],[8,1])
    for(const [n,r] of trials.entries()){
      const [version,wait]=plan[n],v=rev?1-version:version
      eq([r.round,r.order,r.edition,r.sha256,r.pauseMs],[n+1,rev?'reverse':'forward',editors[v],hashes[v],rev?1500-wait:wait])
      eq(r.arch,host==='macos-15-intel'?'x64':'arm64')
      match(r.browser,/^\d+\./)
      const {contexts,starts,cancels,midiRequests}=r.history
      eq(Boolean(r.report),!r.partial)
      const t=r.report?StudioLongRehearsal.review(r.report):StudioLongRehearsal.reviewPartial(r.partial)
      if(r.partial)eq(t.reason,'timeout')
      eq([t.mode,t.cycles,t.workload],['live',8,'dense'])
      eq(StudioLongRehearsal.clockRecovery(t),r.recovery)
      eq([contexts.length,starts.length,cancels.length,midiRequests],r.report?[2,2,1,0]:[3,3,2,0])
      ok(starts[1]-cancels[0]>=r.pauseMs-1)
      for(const [i,c] of contexts.entries()){
        ok(c.detached&&starts[i]<=c.at&&c.at<=c.created&&c.created<=c.starting&&c.starting<=c.armed)
        ok(c.armed<=c.discard&&c.discard<=c.closing&&c.closing<=c.closed)
        if(i){
          ok(contexts[i-1].closed<=c.at)
          ok(c.firstSecond.playbackMs>=1000&&c.firstSecond.audioClockMs>=0)
          if(v)ok(c.restart.ready&&c.restart.advances>=2&&c.restart.audioClockMs>=12)
        }
      }
    }
  }
})
