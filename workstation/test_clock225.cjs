'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,match,throws}=require('node:assert/strict')
const {source,replay}=require('./replay_clock225.cjs')
const {session,review,reviewPartial,clockCsv,csv,parse,stallText,schedulingStall,earlySlowdown,lateSlowdown}=StudioLongRehearsal

test('the original Mac timing file retains its data, including the 249.6 ms gap at step 227',()=>{
  const archived=JSON.stringify(source)
  const result=schedulingStall(parse(archived))
  eq(result,{step:227,entryMs:3.5,wakeMs:249.6,late:7,marginMs:-28.5,phaseMs:0,next:null})
  eq([earlySlowdown(source),lateSlowdown(source),source.restarts,source.maxResidualMs],[null,null,0,28.639])
  match(stallText(source),/bar 17, step 227.*249.6 ms.*7 late voices.*3.5 ms.*-28.5 ms.*offset 0 ms$/)
  eq(JSON.stringify(source),archived)
  ok(!clockCsv(source).includes('stallStep'))
  for(const t of require('./clock-restarts-2.24.json'))
    if(!t.report.lateVoices)eq(schedulingStall(t.report),null)
})

test('real score and scheduler reproduce every recorded setup miss with no grid shift',()=>{
  const r=replay()
  eq(r.misses,source.late.map(e=>[e.step,e.voice,e.source,e.track,e.note,e.offsetTicks,e.dueMs,e.readyMs,e.marginMs]))
  eq([r.restarts,r.phase,r.late],[0,0,7])
  eq(r.first.stall,schedulingStall(source))
  eq(r.partial.stall.next,{step:228,entryMs:111.5,marginMs:103.5,phaseMs:0})
  eq(r.notices.filter(e=>e.stall).map(r=>r.stall),[r.first.stall,r.partial.stall])
  eq(replay({delay:110}).partial.stall.next,{step:228,entryMs:11.5,marginMs:3.5,phaseMs:0})
  for(const t of [r.first,r.partial]){
    eq(earlySlowdown(t),null)
    eq(lateSlowdown(t),null)
  }
  eq(reviewPartial(r.first).stall.next,null)
  const full={...source,stall:r.partial.stall}
  eq(parse(JSON.stringify(full)),full)
  for(const text of [clockCsv(r.partial),clockCsv(full),csv(full)]){
    const [header,...rows]=text.trim().split('\r\n')
    match(header,/"stallStep","stallWakeMs","stallLateVoices"/)
    for(const row of rows){
      eq(row.split(',').length,header.split(',').length)
      ok(row.endsWith('"227","249.6","7","3.5","-28.5","0","228","111.5","103.5","0"'))
    }
  }
})

test('a long wake alone and a missed voice alone do not produce the combined warning',()=>{
  const earlier=replay({extra:32})
  eq([earlier.late,earlier.phase,earlier.partial.stall],[0,0,undefined])
  const short=replay({gap:124.999})
  eq([short.late,short.phase,short.partial.stall],[7,0,undefined])
  eq(replay({gap:125}).partial.stall.wakeMs,125)
  const archived={...source,late:source.late.map(e=>({...e,wakeMs:124.999}))}
  eq(schedulingStall(review(archived)),null)
})

test('reject malformed, private and contradictory stall records on import and export',()=>{
  const {partial}=replay()
  const full={...source,stall:partial.stall}
  const alter=(r,change)=>{
    const bad=structuredClone(r)
    change(bad.stall,bad)
    return bad
  }
  for(const change of [
    s=>s.step=0,s=>s.step=449,s=>s.wakeMs=124.999,s=>s.wakeMs=250,s=>s.late=0,s=>s.late=65,
    s=>s.entryMs='manual',s=>s.marginMs=.001,s=>s.phaseMs=-1,s=>s.next.step=229,s=>s.next=false,
    s=>s.next.note='private',s=>s.next.entryMs=null,s=>s.next.marginMs=NaN,s=>s.next.phaseMs=-1,
    s=>s.project='private',(_,r)=>r.stall=null
  ]){
    for(const fn of [reviewPartial,clockCsv])throws(()=>fn(alter(partial,change)))
    for(const fn of [review,clockCsv,csv])throws(()=>fn(alter(full,change)))
  }
  for(const change of [
    s=>s.entryMs++,s=>s.late--,s=>s.wakeMs--,s=>s.marginMs++,s=>s.phaseMs=1,
    s=>s.next=null,s=>s.next.marginMs=-1,s=>s.next.phaseMs=1
  ])throws(()=>parse(JSON.stringify(alter(full,change))))
})

test('slow audio, a late marker after a callback gap, and an interrupted take can coexist',()=>{
  const s=session('live',8,null,'reference')
  s.arm(0,0)
  s.origin=.1
  s.observeClock(0,0)
  s.observeClock(.8,1000)
  s.observeClock(1.6,2000)
  s.step(11,false,null,1.6)
  s.voice(11,1,'probe',0,{note:55,offset:0},1.6,1.605,1.605,0,1000)
  const first=reviewPartial(s.snapshot('cancelled'))
  ok(earlySlowdown(first))
  eq(first.stall,{step:12,entryMs:0,late:1,wakeMs:1000,phaseMs:0,marginMs:-5,next:null})
  s.step(14,false,null,1.975)
  s.voice(14,1,'probe',0,{note:36,offset:0},1.975,1.8,1.975,180,10)
  const second=reviewPartial(s.snapshot('cancelled'))
  eq(second.stall.next,{step:15,entryMs:180,marginMs:175,phaseMs:0})
  second.stall.next.phaseMs=100
  eq(s.snapshot('stopped').stall.next.phaseMs,0)
  eq(first.stall.next,null)
  second.stall.next.step=13
  throws(()=>reviewPartial(second))
})
