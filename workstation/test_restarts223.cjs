'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const module of ['project','benchmark','long_rehearsal'])require('./'+module)
const rows=require('./clock-restarts-2.23.json')
const hosts=['macos-15','macos-26','macos-15-intel']

test('each Mac ran two mirrored sets of fresh and automatic starts on both requested buffers',()=>{
  const digest=require('./continuity-2.23.json').releases['2.23.0'].htmlSha256
  match(digest,/^[0-9a-f]{64}$/)
  eq([rows.length,new Set(rows.map(r=>r.job)).size],[24,3])
  for(const host of hosts){
    const group=rows.filter(r=>r.host===host)
    const reverse=host==='macos-26'
    const plan=[['interactive','direct'],['playback','auto'],['playback','direct'],['interactive','auto']]
    if(reverse)plan.reverse()
    plan.push(...[...plan].reverse())
    eq(group.length,8)
    eq(new Set(group.map(r=>r.job)).size,1)
    for(const [i,r] of group.entries()){
      eq([r.round,r.order,r.edition,r.sha256],[i+1,reverse?'reverse':'forward','2.23',digest])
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
    const pairs=t.after20??[]
    const micros=n=>Math.round(n*1000)
    const slow=([wall,audio])=>micros(audio)*100<micros(wall)*95
    const i=pairs.findIndex((p,n)=>{
      if(!n||!slow(p)||!slow(pairs[n-1]))return false
      const q=pairs[n-1]
      return micros(p[0])+micros(q[0])-micros(p[1])-micros(q[1])>125000
    })
    if(i===-1)eq(r.slowdown,null)
    else{
      const stamp=n=>pairs.slice(0,n).reduce((sum,p)=>sum+micros(p[0]),0)
      const audio=micros(pairs[i][1])+micros(pairs[i-1][1])
      eq(r.slowdown,{fromMs:stamp(i-1)/1000,toMs:stamp(i+1)/1000,audioMs:audio/1000,
        speed:100*audio/(stamp(i+1)-stamp(i-1))})
    }
  }
})

function display(r){
  const t=r.report??r.partial,c=r.history.contexts.at(-1)
  return {host:r.host,round:r.round,job:r.job,buffer:r.buffer,start:r.intervention,rate:c.rate,
    base:c.baseMs,gap:r.gapMs,state:t.status??t.reason,attacks:t.attacks??null,late:t.lateVoices??null,
    restarts:t.restarts??null,complete:t.clocks.length,
    blocks:[...t.clocks,...(t.tail?[t.tail]:[])].map(b=>[b.playbackMs,b.audioClockMs]),
    after:t.after20??[],slow:r.slowdown}
}

test('the offline clock display uses the same measurements as the full archive',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../docs/studio-2.23/clocks.html'),'utf8')
  const captures=source.match(/<script type="application\/json" id="measurements">([\s\S]*?)<\/script>/)
  eq(JSON.parse(captures[1]),rows.map(display))
  ok(source.includes('/actions/runs/50716072640/job/'))
})
