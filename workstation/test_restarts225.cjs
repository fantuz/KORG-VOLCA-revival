'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const module of ['project','benchmark','long_rehearsal'])require('./'+module)
const rows=require('./clock-restarts-2.25.json')
const hosts=["macos-15", "macos-15-intel", "macos-26"]

test('each Mac ran two mirrored sets of fresh and automatic starts on two requested buffers',()=>{
  const digest='f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466'
  match(digest,/^[0-9a-f]{64}$/)
  eq([rows.length,new Set(rows.map(r=>r.job)).size],[hosts.length*8,hosts.length])
  for(const host of hosts){
    const group=rows.filter(r=>r.host===host)
    const reverse=host==='macos-26'
    const plan=[['interactive','direct'],['balanced','auto'],
      ['interactive','auto'],['balanced','direct']]
    if(reverse)plan.reverse()
    plan.push(...[...plan].reverse())
    eq(group.length,8)
    eq(new Set(group.map(r=>r.job)).size,1)
    for(const [i,r] of group.entries()){
      eq([r.round,r.order,r.edition,r.sha256],[i+1,reverse?'reverse':'forward','2.25',digest])
      eq(r.arch,host==='macos-15-intel'?'x64':'arm64')
      ok(r.job>0&&Number.isSafeInteger(r.job))
      match(r.browser,/^\d+\./)
      eq([r.buffer,r.intervention],plan[i])
      const {contexts,clicks,midiRequests}=r.history
      const retry=r.intervention==='auto'
      eq([contexts.length,clicks.length,midiRequests],[retry?2:1,retry?2:1,0])
      for(const [i,c] of contexts.entries()){
        eq(c.buffer,r.buffer)
        ok(Number.isSafeInteger(c.rate)&&c.rate>=8000&&c.rate<=768000)
        ok(c.baseMs===null||Number.isFinite(c.baseMs)&&c.baseMs>=0)
        ok(clicks[i]<=c.at&&c.at<=c.created&&c.created<=c.closing&&c.closing<=c.closed)
        if(i===0)eq(c.restart,undefined)
        else{
          ok(c.restart.ready&&c.restart.audioClockMs>=12&&c.restart.advances>=2)
          ok(c.at>=contexts[0].closed+1499)
        }
      }
      const c=contexts.at(-1)
      eq(r.gapMs,retry?+(c.at-contexts[0].closed).toFixed(3):null)
      ok(c.firstSecond.playbackMs>=1000&&c.firstSecond.audioClockMs>=0)
    }
  }
})

test('clock intervals reproduce the first sustained slowdown independently of closure and first-second progress',()=>{
  for(const r of rows){
    eq(!!r.report,!r.partial)
    const t=r.report?StudioLongRehearsal.review(r.report):StudioLongRehearsal.reviewPartial(r.partial)
    eq([t.mode,t.workload,t.cycles],['live','dense',8])
    if(r.partial){
      ok(['timeout','stopped'].includes(t.reason))
      eq(t.buffer,r.buffer)
    }else{
      eq(t.rate,r.history.contexts.at(-1).rate)
      eq(t.restartLog?.events.length??0,t.restarts)
    }
    eq(!!t.after20,t.clocks.length>=5)
    eq(StudioLongRehearsal.schedulingStall(t),r.stall)
    eq(t.stall??null,r.stall)
    const notice=r.history.contexts.at(-1).firstWarning
    if(notice){
      eq(notice.step,r.stall.step)
      ok(Number.isFinite(notice.elapsedMs)&&notice.elapsedMs>0)
    }
    if(t.late){
      const found=t.late.find(e=>e.wakeMs>=125)
      if(found)eq(found.step,r.stall.step)
      else if(t.late.length===t.lateVoices)eq(r.stall,null)
    }
    eq(StudioLongRehearsal.clockRecovery(t),r.recovery)
    eq(StudioLongRehearsal.lateSlowdown(t),r.slowdown)
    ok(Array.isArray(t.before20))
    eq(StudioLongRehearsal.earlySlowdown(t),r.early)
    verifySeries(t.before20,r.early)
    verifySeries(t.after20??[],r.slowdown)
  }
})

function verifySeries(pairs,result){
  const micros=n=>Math.round(n*1000)
  const slow=([wall,audio])=>micros(audio)*100<micros(wall)*95
  const i=pairs.findIndex((p,n)=>{
    if(!n||!slow(p)||!slow(pairs[n-1]))return false
    const q=pairs[n-1]
    return micros(p[0])+micros(q[0])-micros(p[1])-micros(q[1])>125000
  })
  if(i===-1)eq(result,null)
  else{
    const stamp=n=>pairs.slice(0,n).reduce((sum,p)=>sum+micros(p[0]),0)
    const audio=micros(pairs[i][1])+micros(pairs[i-1][1])
    eq(result,{fromMs:stamp(i-1)/1000,toMs:stamp(i+1)/1000,audioMs:audio/1000,
      speed:100*audio/(stamp(i+1)-stamp(i-1))})
  }
}

function display(r){
  const t=r.report??r.partial,c=r.history.contexts.at(-1)
  return {host:r.host,round:r.round,job:r.job,buffer:r.buffer,start:r.intervention,rate:c.rate,
    base:c.baseMs,gap:r.gapMs,state:t.status??t.reason,attacks:t.attacks??null,late:t.lateVoices??null,
    restarts:t.restarts??null,complete:t.clocks.length,
    blocks:[...t.clocks,...(t.tail?[t.tail]:[])].map(b=>[b.playbackMs,b.audioClockMs]),
    before:t.before20,early:r.early,after:t.after20??[],slow:r.slowdown,
    misses:t.late?.map(e=>[e.step,e.source,e.marginMs,e.wakeMs])??[],peakMs:t.maxResidualMs??null,
    maxGap:Math.max(...[...t.clocks,...(t.tail?[t.tail]:[])].map(b=>b.maxGapMs)),stall:r.stall,receipt:t}
}

test('the offline clock display uses the same measurements as the full archive',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../docs/studio-2.25/clocks.html'),'utf8')
  const captures=source.match(/<script type="application\/json" id="measurements">([\s\S]*?)<\/script>/)
  eq(JSON.parse(captures[1]),rows.map(display))
  ok(source.includes('/actions/runs/50857106823/job/'))
})

// Inject one restart or a miss after more than 128 earlier late voices.
// Walk the actual marker grid. No recorded signal is assumed.
test('the first stall can follow a full late list or accompany an independent phase correction',()=>{
  require('./latency')
  for(const restart of [true,false]){
    const s=StudioLongRehearsal.session('live',8,null,'reference')
    const clock=new StudioTiming()
    clock.select('live')
    clock.begin()
    const grid=Score.timeline(s.repeat(StudioBenchmark.fixture(true)))
    const markers=StudioBenchmark.markerSteps(true)
    const at=restart?226:364
    let when=s.origin=1,prior=.964
    s.arm(prior,0)
    const observe=now=>{
      const stamp=(now-.964)*1000
      s.observeClock(now,stamp)
      clock.wake(stamp,when,now)
      prior=now
    }
    for(let j=0;j<448;j++){
      const now=when+(j===at?(restart ? .080 : -.004):-.036)
      if(j!==at)while(prior+.010<now)observe(prior+.010)
      observe(now)
      const entry=Math.round((when-now)*1e6)/1000
      const moved=clock.observeStep(when,now)
      if(moved)when=clock.restartAt(when,now)
      const elapsed=clock.stepTime(t=>grid.secondsAt(24*j+t)-grid.secondsAt(24*j))
      s.step(j,moved,null,when)
      if(markers.includes(j%56+1)){
        const ready=when+(!restart||j===at ? .002 : -.020)
        clock.observeVoice(when,ready)
        s.voice(j,1,'probe',0,{note:48,offset:0},when,ready,Math.max(when,ready),entry,clock.wakeGapMs)
      }
      when+=elapsed(24)
    }
    observe(when)
    s.elapsed(0,(when-.964)*1000,.964,when)
    const metrics={steps:clock.steps,voices:clock.voices,loadVoices:0,late:clock.late,lateVoices:clock.lateVoices,
      maxGapMs:Math.round(clock.maxGapMs*1000)/1000,minMarginMs:-2,sustainedGuards:0,restarts:clock.restarts}
    if(restart)metrics.restartLog=clock.restartLog()
    const result=s.finish(metrics,{rate:48000,attacks:0,referenceAttacks:160,traceCheck:{state:'missing'}})
    eq(result.status,'incomplete')
    eq(result.stall.step,at+1)
    eq(result.stall.next.step,at+1+(restart?3:2))
    eq(result.stall.phaseMs,restart?92:0)
    ok(Math.abs(result.stall.next.phaseMs-(restart?85.4375:0))<.001)
    eq(result.stall.marginMs,-2)
    eq(result.stall.next.marginMs,restart?20:-2)
    eq([result.late.length,result.lateVoices],restart?[1,1]:[128,160])
    eq(StudioLongRehearsal.parse(JSON.stringify(result)),result)
  }
})

test('both live Intel stall notices match recorded step margins without hiding the missing marker',()=>{
  const stalls=rows.filter(r=>r.stall)
  eq(stalls.map(r=>[r.host,r.buffer,r.round]),[
    ['macos-15-intel','interactive',1],['macos-15-intel','interactive',6]])
  eq(stalls.map(r=>r.history.contexts.at(-1).firstWarning.step),[102,368])
  eq(stalls.map(r=>[r.stall.entryMs,r.stall.marginMs,r.stall.next.marginMs,r.stall.phaseMs,r.stall.next.phaseMs]),
    [[8.314,-23.613,120.582,0,0],[-29.634,-52.854,68.121,0,0]])
  const [one,six]=stalls.map(r=>r.report)
  eq([one.trace,one.attacks,one.restarts,one.lateVoices,one.maxGapMs],['missing',159,1,31,655.8])
  eq(one.late.filter(e=>e.step===216).length,21)
  eq(one.late.filter(e=>e.step===217).length,2)
  eq(one.restartLog,{events:[{step:217,gapMs:464.8,originalMs:29000,dueMs:29000,
    lateMs:97.043,shiftMs:109.043,queuedMs:29109.043,recover:true}],endOffsetMs:0})
  eq([six.trace,six.attacks,six.restarts,six.lateVoices],['aligned',160,0,8])
  eq(rows.filter(r=>r.early||r.slowdown).length,13)
  eq(rows.filter(r=>r.report.status==='ok').length,23)
  eq(rows.reduce((n,r)=>n+r.report.attacks,0),3839)
  ok(rows.filter(r=>r.buffer==='balanced').every(r=>r.report.status==='ok'&&!r.report.lateVoices))
})

// Keep the measured wake on the wall clock and the voice setup readings
// on the audio clock. Do not invent a waveform for the missing marker.
test('Intel take 1 reproduces the late rolls on 216, the restart on 217 and recovery to the grid',()=>{
  require('./latency')
  const source=rows.find(r=>r.host==='macos-15-intel'&&r.round===1).report
  const evidence=source.late.filter(v=>v.step===216||v.step===217)
  const section=StudioLongRehearsal.session('live',8)
  const markers=section.repeat(StudioBenchmark.fixture(true))
  const load=section.repeat(StudioBenchmark.denseFixture(true))
  const grid=Score.timeline(markers),backing=Score.timeline(load)
  const timing=new StudioTiming()
  timing.select('live')
  timing.begin()
  const origin=1,round=x=>Math.round(x*1e6)/1000
  const misses=[]
  let when=origin,ready,restored,setup=0
  for(const [i,step] of grid.steps.entries()){
    const target=i===215||i===216
    if(i===215){
      // Only the interval between callbacks is known. Step 217 entered
      // on the last ready reading of 216 within this same callback.
      timing.wake(0)
      timing.wake(evidence[0].wakeMs)
      ready=origin+(evidence[0].dueMs-evidence[0].stepMs)/1000
    }
    const now=target?ready:when-.036
    const entry=round(when-now)
    const moved=timing.observeStep(when,now)
    eq(moved,i===216)
    if(moved)when=timing.restartAt(when,now)
    const tick=24*i
    const elapsed=timing.stepTime(t=>grid.secondsAt(tick+t)-grid.secondsAt(tick))
    if(target){
      eq(entry,i===215?67.316:-97.043)
      function schedule(score,{scene,position},remaining,source){
        for(const [track,part] of score.scenes[scene].entries()){
          const n=Score.timeAt(score,track,position)
          if(n===null)continue
          for(const hit of Score.events(part,track,n,remaining+n,{linked:score.linked})){
            const due=when+elapsed(hit.offset)
            const row=evidence.find(v=>v.step===i+1&&v.voice===timing.stepVoices+1)
            // The archive records late setups only. Model an unlisted setup
            // with the previous reading, the earliest it could have finished.
            if(row){
              ok(origin+row.readyMs/1000>=ready)
              ready=origin+row.readyMs/1000
            }
            setup++
            timing.observeVoice(due,ready)
            if(ready>due){
              ok(row)
              ok(Math.abs(round(due-origin)-row.dueMs)<=.0011)
              ok(Math.abs(round(due-ready)-row.marginMs)<=.0011)
              misses.push([i+1,timing.stepVoices,source,track+1,hit.note,hit.offset,entry,timing.wakeGapMs])
            }
          }
        }
      }
      const part=backing.steps[i]
      schedule(load,part,7-part.position,'roll')
      schedule(markers,step,grid.steps.length-i,'probe')
      timing.previewNext(load,backing.steps[i+1])
    }
    when+=elapsed(24)
    if(i>=216&&restored===undefined&&round(timing.gridOffset)===0)restored=i+2
  }
  eq(misses,evidence.map(v=>[v.step,v.voice,v.source,v.track,v.note,v.offsetTicks,v.stepMs,v.wakeMs]))
  eq([setup,timing.lateVoices,Math.round(timing.minMarginMs*1000)/1000],[44,23,-234.543])
  eq(timing.restartLog(),source.restartLog)
  eq(round(when-origin),60000)
  eq(restored,279)
  eq([source.attacks,source.trace,source.maxResidualMs,source.firstUnmatched],[159,'missing',null,undefined])
})
