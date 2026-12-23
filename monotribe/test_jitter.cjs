// Run with node --test monotribe/test_jitter.cjs. No MIDI port or audio device.
'use strict'
const {test}=require('node:test')
const {deepStrictEqual:eq,throws,ok}=require('node:assert/strict')
const {capture,example}=require('./jitter.js')

function feed(m,time,data,age=1){
  m.receive({data:Uint8Array.from(data),timeStamp:time},time+age)
}
const note=[0x94,73,94]
function run({offset=4,start=0xfa,bpm=120,pulse=i=>0,adjust=i=>0,skip=-1,duplicate=-1,count=192,age=i=>1}={}){
  const m=capture('paired',5)
  feed(m,20,[0xf8])
  feed(m,40,note)
  eq(m.count,0)
  eq(m.waiting,true)
  feed(m,99,[start])
  for(let i=0;i<count;i++){
    const t=100+i*2500/bpm+pulse(i)
    feed(m,t,[0xf8],age(i))
    if(i%6===0&&i!==skip){
      const at=t+offset+adjust(i)
      feed(m,at,note)
      if(i===duplicate)feed(m,at+1,note)
    }
  }
  return m.finish().report
}

test('clock timestamps distinguish browser delay from cadence, with a hard sample limit',()=>{
  const m=capture('clock')
  for(let i=0;i<1000;i++){
    const time=1000+i*20
    feed(m,time,note)
    feed(m,time,[0xf8],i%10===1?18:2)
  }
  eq([m.count,m.limit,m.end],[192,192,'complete'])
  const {report,deviations}=m.finish()
  eq(report.spacing,{medianMs:20,madMs:0,p95DeviationMs:0,peakDeviationMs:0})
  eq(report.dispatch,{medianMs:2,p95Ms:18,peakMs:18})
  eq(deviations.length,191)
  eq([report.mode,report.tempoBpm,report.relativeTrimMs,report.notes],['clock',125,null,0])
})

test('straight notes measure positive note-ons on one channel only',()=>{
  for(const channel of [0,17,1.3,null])throws(()=>capture('notes',channel))
  throws(()=>capture('other',5))
  const m=capture('notes',5)
  for(let i=0;i<32;i++){
    const time=10+i*125
    for(const data of [[0xfa,0xf8],[0xf8],[0x93,73,80],[0x94,73,0],[0x94,73],[0x94,128,42],[0x84,73,94],[0xb4,74,92],[0xe4,0,64]])
      feed(m,time,data)
    feed(m,time,note)
  }
  eq(m.count,32)
  const {report}=m.finish()
  eq([report.tempoBpm,report.spacing.medianMs,report.notes,report.clocks],[120,125,32,0])
  eq([report.phase,report.relativeTrimMs],[null,null])
})

test('Start or Continue anchors the first pulse and half-millisecond ties round away from zero',()=>{
  for(const [offset,expected] of [[4,-4],[3.5,-4],[-2.5,3],[0,0],[.499,0],[-.499,0]]){
    const r=run({start:offset<0?0xfb:0xfa,offset})
    eq([r.phase.medianMs,r.relativeTrimMs],[offset,expected])
    eq([r.end,r.fallbacks,r.phase.peakDeviationMs],['complete',0,0])
  }
  const e=example().report
  eq([e.example,e.relativeTrimMs,e.phase.madMs,e.dispatch.p95Ms],[true,-4,.125,6])
})

test('one wrong note, a clock jump, drift, extreme phase or unstable offsets suppress calibration',()=>{
  for(const options of [{skip:6},{duplicate:12},{count:191},{offset:51},{offset:-101},
    {bpm:240,offset:-32},{bpm:30},{bpm:300},{adjust:i=>i<96?0:1.51},
    {adjust:i=>i===120?4:0},{adjust:i=>i%12?1.2:-1.2},
    {pulse:i=>i===60?9:0},{age:i=>i===20?250:1}]){
    eq(run(options).relativeTrimMs,null,JSON.stringify(options))
  }
  const r=run({pulse:i=>i===2?2500/120:0})
  eq([r.tempoBpm,r.shortIntervals,r.longIntervals,r.relativeTrimMs],[null,1,1,null])
  eq(run({age:i=>i===20?250:1}).fallbacks,1)
  eq(run({duplicate:12}).end,'extra-note')
})

test('no stale measurements across transport changes, missing timestamps or invalid batches',()=>{
  for(const [status,end] of [[0xfa,'restart'],[0xfb,'restart'],[0xfc,'stop'],[0xff,'stop']]){
    const m=capture('clock')
    for(const now of [100,120,140])m.receive({data:[0xf8]},now)
    feed(m,150,[status])
    feed(m,160,[0xf8])
    const r=m.finish().report
    eq([r.clocks,r.dispatch,r.fallbacks,r.end,r.relativeTrimMs],[3,null,3,end,null])
  }
  const partial=capture('paired',5)
  feed(partial,100,[0xf8])
  eq(partial.finish('timeout'),null)
  const m=capture('clock')
  feed(m,100,[0xf8])
  feed(m,100,[0xf8])
  feed(m,90,[0xf8],15)
  const r=m.finish().report
  eq([r.end,r.tempoBpm,r.shortIntervals],['manual',null,2])
  ok(!JSON.stringify(r).includes('NaN'))
})

test('exportable summary excludes identifiers, message history, absolute time and note content',()=>{
  const m=capture('notes',5)
  for(let i=0;i<32;i++)m.receive({target:{id:'private-a',name:'Rig'},data:note,timeStamp:987654+i*125},987655+i*125)
  const text=JSON.stringify(m.finish().report)
  ok(!/private-a|Rig|987654|987655|73|94|timeStamp|channel|pitch|unit|\[/.test(text))
})
