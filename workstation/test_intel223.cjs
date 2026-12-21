'use strict'
const assert=require('node:assert/strict')
for(const name of ['project','latency','benchmark','long_rehearsal'])require('./'+name)

const intel=require('./rehearsals-2.22.json').find(r=>r.host==='Intel Mac Electron'&&r.report.mode==='live')
const {maxGapMs:maxGap,maxResidualMs:peak}=intel.report

// Control the scheduler input independently from the deadline clock.
// The original report locates one restart in block six. Neither a step nor
// the relationship between the longest gap and the peak was recorded.
function simulate(stalls,mode='live'){
  const session=StudioLongRehearsal.session(mode,8)
  const map=Score.timeline(session.repeat(StudioBenchmark.fixture(true)))
  const t=new StudioTiming()
  t.select(mode)
  const lead=t.begin({})
  let when=lead,wall=0,aligned,markers=0
  for(let i=0;i<448;i++){
    const base=map.secondsAt(i*24),event=stalls.find(e=>e.step===i+1)
    const now=event?when+event.lateMs/1000:when-.024
    wall+=event?.gapMs??8
    t.wake(wall,when,now)
    if(t.observeStep(when,now))when=t.restartAt(when,now)
    if(t.restarts&&aligned==null&&Math.abs(when-lead-base)<1e-9)aligned=i+1
    if([0,2,5,8,11].includes(i%14))markers++
    const elapsed=t.stepTime(k=>map.secondsAt(i*24+k)-base)
    when+=elapsed(24)
  }
  return {mode,markers,aligned:aligned??null,steps:t.steps,restarts:t.restarts,
    totalMs:+((when-lead)*1000).toFixed(3),restartLog:t.restartLog()}
}

function modeled(step=281){
  return {step,lateMs:+(peak-12).toFixed(3),gapMs:maxGap}
}
// This clones an old capture only to test report parsing. Its historical
// rows remain unaltered and the synthetic log is never a measured result.
function receipt(stalls=[modeled()],mode='live'){
  const r=structuredClone(intel.report)
  r.mode=mode
  r.restartLog=simulate(stalls,mode).restartLog
  r.lateSteps=r.restarts=stalls.length
  for(const [i,b] of r.blocks.entries())b.restarts=stalls.filter(e=>Math.floor((e.step-1)/56)===i).length
  return r
}

function checkEdit(r,current){
  const {routed}=r
  assert.deepEqual([r.original,r.shifted,r.gapMs,r.restarts],[2024,2390.4,394.4,1])
  assert.equal(r.decision,routed?'Next loop · queued step unchanged':'Queued')
  assert.equal(r.requested,'Scene G · Bar 03 · Queued')
  assert.equal(r.reached,'Scene G · Bar 03 · Reached')
  assert.deepEqual(r.notes,routed?[[43,24],[43,2390.4],[55,4390.4]]:[])
  assert.deepEqual(r.ticks,routed?Array.from({length:6},(_,i)=>+(2390.4+i*125/6).toFixed(3)):[])
  const times=routed?[24,2390.4,4390.4]:[24,2390.4,2515.4,4390.4]
  assert.equal(r.attacks.length,times.length)
  assert.ok(r.attacks.every((time,i)=>time>=times[i]&&time<times[i]+1))
  if(current){
    assert.equal(r.reported,true)
    assert.deepEqual(r.restartLog,{events:[{step:17,gapMs:394.4,originalMs:2000,dueMs:2000,
      lateMs:354.4,shiftMs:366.4,queuedMs:2366.4,recover:false}],endOffsetMs:366.4})
  }else assert.equal(r.restartLog,undefined)
}

module.exports={intel,simulate,modeled,receipt,checkEdit}
if(require.main===module){
  const {test}=require('node:test')
  const {review,parse,csv,clockCsv}=StudioLongRehearsal
  test('every placement in block six retains the 394.4 ms wake, original deadline and shifted step',()=>{
    assert.deepEqual([intel.report.blocks[5].restarts,maxGap,peak],[1,394.4,128.662])
    const map=Score.timeline(StudioLongRehearsal.session('live',8).repeat(StudioBenchmark.fixture(true)))
    for(let step=281;step<=336;step++){
      const r=receipt([modeled(step)])
      const time=+(map.secondsAt((step-1)*24)*1000).toFixed(3)
      assert.deepEqual(parse(JSON.stringify(r)),r)
      assert.deepEqual(r.restartLog,{events:[{step,gapMs:394.4,originalMs:time,dueMs:time,
        lateMs:116.662,shiftMs:128.662,queuedMs:+(time+128.662).toFixed(3),recover:true}],endOffsetMs:0})
    }
    const t=simulate([modeled()])
    assert.equal(t.markers,160)
    assert.equal(t.totalMs,60000)
    assert.ok(t.aligned>281&&t.aligned<448)
  })
  test('another pause cancels repayment without hiding the initial delay',()=>{
    const r=receipt([modeled(281),modeled(283),modeled(331)])
    const [first,next,last]=review(r).restartLog.events
    assert.deepEqual([first.recover,next.recover,last.recover],[true,false,true])
    // The first two intervals of a bar reclaim 4.0625 ms. Round only
    // when reading each independently observed timestamp.
    assert.ok(Math.abs(next.dueMs-37912.0995)<.001)
    assert.ok(Math.abs(last.dueMs-last.originalMs-253.2615)<.001)
    assert.ok(Math.abs(r.restartLog.endOffsetMs-253.2615)<.001)
    for(const mode of ['balanced','stage'])assert.equal(review(receipt([modeled()],mode)).restartLog.events[0].recover,false)
  })
  test('validate every event, keep old recordings readable and align restart columns in CSV',()=>{
    const r=receipt(),rows=csv(r).trim().split('\r\n')
    assert.ok(rows.every(row=>row.split(',').length===rows[0].split(',').length))
    assert.equal(rows.length,10)
    assert.match(rows.at(-1),/^"restart"/)
    assert.equal(review(intel.report).restartLog,undefined)
    for(const bad of [
      (e,l)=>l.events.pop(),(e,l)=>l.endOffsetMs++,
      e=>e.step++,e=>e.gapMs++,e=>e.recover=false,e=>e.dueMs++,e=>e.lateMs++,
      e=>e.originalMs++,e=>e.shiftMs++,e=>e.queuedMs++,e=>e.private=true,
      e=>e.queuedMs='=SUM()',e=>e.gapMs=Infinity
    ]){
      const copy=structuredClone(r)
      bad(copy.restartLog.events[0],copy.restartLog)
      for(const verify of [review,csv,clockCsv])assert.throws(()=>verify(copy),/valid Studio/)
    }
    const repeated=receipt([modeled(),modeled(282)])
    repeated.restartLog.events[1]=repeated.restartLog.events[0]
    assert.throws(()=>review(repeated))
  })
  test('bounded restart history round trips even for a restart on every step',()=>{
    const r=receipt(Array.from({length:448},(_,i)=>modeled(i+1)))
    const text=JSON.stringify(r,null,2)
    assert.deepEqual(parse(text),r)
    assert.throws(()=>parse(text.padStart(256*1024+1)))
    const t=new StudioTiming()
    for(let i=0;i<500;i++){
      t.observeStep(i,i+.1)
      t.restartAt(i,i+.1)
    }
    assert.equal(t.restartLog().events.length,448)
    assert.match(t.report(),/Last restart at step 500/)
    t.begin({})
    assert.deepEqual(t.restartLog(),{events:[],endOffsetMs:0})
  })
}
