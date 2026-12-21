'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const module of ['project','benchmark','long_rehearsal'])require('./'+module)
const rows=require('./clock-restarts-2.24.json')
const hosts=['macos-15','macos-26','macos-15-intel']

test('each Mac ran two mirrored sets of fresh and automatic starts on three requested buffers',()=>{
  const digest=require('./continuity-2.24.json').releases['2.24.0'].htmlSha256
  match(digest,/^[0-9a-f]{64}$/)
  eq([rows.length,new Set(rows.map(r=>r.job)).size],[36,3])
  for(const host of hosts){
    const group=rows.filter(r=>r.host===host)
    const reverse=host==='macos-26'
    const plan=[['interactive','direct'],['balanced','auto'],['playback','direct'],
      ['interactive','auto'],['balanced','direct'],['playback','auto']]
    if(reverse)plan.reverse()
    plan.push(...[...plan].reverse())
    eq(group.length,12)
    eq(new Set(group.map(r=>r.job)).size,1)
    for(const [i,r] of group.entries()){
      eq([r.round,r.order,r.edition,r.sha256],[i+1,reverse?'reverse':'forward','2.24',digest])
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
    misses:t.late?.map(e=>[e.step,e.source,e.marginMs,e.wakeMs])??[],peakMs:t.maxResidualMs??null}
}

test('the offline clock display uses the same measurements as the full archive',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../docs/studio-2.24/clocks.html'),'utf8')
  const captures=source.match(/<script type="application\/json" id="measurements">([\s\S]*?)<\/script>/)
  eq(JSON.parse(captures[1]),rows.map(display))
  ok(source.includes('/actions/runs/50803051470/job/'))
})

test('the early-only warning and the missed Balanced deadline are separate observations',()=>{
  eq(rows.filter(r=>r.early&&!r.slowdown).map(r=>[r.host,r.round]),[['macos-15-intel',1]])
  eq(rows.filter(r=>r.report?.lateVoices).map(r=>[r.host,r.round]),[['macos-26',5]])
  for(const buffer of ['interactive','balanced','playback']){
    const group=rows.filter(r=>r.buffer===buffer)
    eq(group.filter(r=>r.early).length,{interactive:4,balanced:0,playback:12}[buffer])
    eq(group.filter(r=>r.slowdown).length,{interactive:4,balanced:1,playback:12}[buffer])
    ok(group.every(r=>r.report?.status==='ok'&&r.report.attacks===160&&!r.report.restarts))
  }
  const r=rows.find(r=>r.report.lateVoices)
  eq([r.buffer,r.intervention,r.early,r.slowdown],['balanced','auto',null,null])
  eq([r.report.lateVoices,r.report.minMarginMs,r.report.maxResidualMs],[7,-28.5,28.639])
  ok(r.report.late.every(e=>e.step===227&&e.wakeMs===249.6))
  eq(r.report.late.map(e=>e.source),[...Array(6).fill('ordinary'),'probe'])
})
