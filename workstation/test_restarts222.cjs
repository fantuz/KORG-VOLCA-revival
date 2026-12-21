'use strict'
// Keep a failed minute separate from the follow-up one-second observation.
const {test}=require('node:test')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
for(const module of ['project','benchmark','long_rehearsal'])require('./'+module)

test('36 Mac starts preserve cancellation order, actual wait, controls and any timeouts',()=>{
  const rows=require('./clock-restarts-2.22.json')
  const hash=require('./continuity-2.22.json').releases['2.22.0'].htmlSha256
  match(hash,/^[0-9a-f]{64}$/)
  eq([rows.length,new Set(rows.map(r=>r.job)).size],[36,3])
  for(const host of ['macos-15','macos-26','macos-15-intel']){
    const group=rows.filter(r=>r.host===host)
    const reverse=host==='macos-26'
    const plan=['direct',0,1000,'auto',500,1500]
    if(reverse)plan.reverse()
    plan.push(...[...plan].reverse())
    eq(group.length,12)
    eq(new Set(group.map(r=>r.job)).size,1)
    for(const [i,r] of group.entries()){
      ok(Number.isSafeInteger(r.job)&&r.job>0)
      eq([r.round,r.order,r.edition,r.sha256],[i+1,reverse?'reverse':'forward','2.22',hash])
      eq(r.arch,host==='macos-15-intel'?'x64':'arm64')
      match(r.browser,/^\d+\./)
      const kind=plan[i],index=kind==='direct'?0:1
      eq(r.intervention,typeof kind==='number'?'controlled':kind)
      eq(r.pauseMs,index?(kind==='auto'?1500:kind):null)
      eq(!!r.report,!r.partial)
      const take=r.report?StudioLongRehearsal.review(r.report):StudioLongRehearsal.reviewPartial(r.partial)
      eq([take.mode,take.workload,take.cycles],['live','dense',8])
      if(r.partial)ok(['timeout','stopped'].includes(take.reason))
      eq(StudioLongRehearsal.clockRecovery(take),r.recovery)
      const {contexts,starts,cancels,waits,midiRequests}=r.history
      const attempts=index+1+Number(!!r.partial)
      eq([contexts.length,starts.length,cancels.length,midiRequests],[attempts,attempts,attempts-1,0])
      const ms=x=>+x.toFixed(3)
      eq(r.requestMs,ms(contexts[index].at-starts[index]))
      eq(r.gapMs,index?ms(contexts[1].at-contexts[0].closed):null)
      for(const w of waits)ok(Number.isInteger(w.run)&&w.run>1&&w.run<=attempts)
      for(const [j,c] of contexts.entries()){
        ok(starts[j]<=c.at&&c.at<=c.created&&c.created<=c.starting&&c.starting<=c.armed)
        ok(c.detached&&c.armed<=c.discard&&c.discard<=c.closing&&c.closing<=c.closed)
        if(j>=index)ok(c.firstSecond.playbackMs>=1000&&c.firstSecond.audioClockMs>=0)
        if(j!==index){
          const cancel=cancels[j<index?0:index]
          ok(c.armed<=cancel&&cancel<=c.discard)
        }
        if(!j){
          eq(c.restart,undefined)
          continue
        }
        const prev=contexts[j-1],delay=j===index?r.pauseMs:1500
        ok(c.restart.ready&&c.restart.advances>=2&&c.restart.audioClockMs>=12)
        ok(prev.closed+delay<=c.at+1)
        const signals=waits.filter(w=>w.run===j+1)
        if(!delay)eq(signals,[])
        if(signals.length){
          eq(signals.length,2)
          const [start,end]=signals
          ok(starts[j]<=start.at&&prev.closed<=start.at&&start.at<=end.at&&end.at<=c.at)
          ok(start.ms>=0&&start.ms<=delay)
          eq(end.ms,0)
        }
      }
    }
  }
})
