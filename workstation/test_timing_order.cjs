'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare

function take(shift=0,{missing=false,delay=0,rate=48000}={}){
  const times=[0,287.5,737.5,1125,1500,1750]
  const reference=times.map(ms=>({ms:ms+1,db:-10}))
  const trace=times.map((ms,i)=>({dueMs:ms+24+delay,shiftMs:i===2?shift:0}))
  const attacks=reference.map(({ms,db},i)=>({ms:ms+24+(i===2?shift:0),db}))
  if(missing)attacks.splice(3,1)
  return {...StudioBenchmark.compare({rate,attacks,trace},{attacks:reference}),steps:14,
    late:0,restarts:0,leadMs:24,startupMs:89,maxGapMs:31,lateVoices:shift?1:0}
}
const pair=(first,live)=>({format:'studio-timing/1',first,balanced:take(),live})

test('Studio 2.3 Intel Mac sustained example separates runtime, order, scheduler and trace warnings',()=>{
  const data=require('../docs/Studio-2.3-order.json')
  const [desktop,web]=C.review(data)
  assert.equal(data.length,8)
  assert.match(desktop.source,/electron/)
  assert.match(web.source,/chromium/)
  for(const g of [desktop,web]){
    assert.equal(g.workload,'sustained')
    assert.deepEqual(g.pairs.map(p=>p.first),['balanced','live','balanced','live'])
    assert.ok(C.byOrder(g).every(s=>s.good===2&&s.total===2&&s.rate===44100&&s.attacks===40))
  }
  const results=g=>C.byOrder(g).map(s=>[s.mode,s.first,s.worst,s.peakPair,s.marker,s.offsets,s.loose])
  assert.deepEqual(results(web),[
    ['balanced','balanced',139.569,1,19,0,0],['live','balanced',4.626,3,8,1,0],
    ['balanced','live',0.249,2,6,0,0],['live','live',10.454,4,1,0,1]
  ])
  assert.deepEqual(results(desktop).map(row=>row[2]),[0.249,0.295,0.249,0.295])
  assert.equal(C.byOrder(desktop).find(s=>s.mode==='balanced'&&s.first==='live').lateVoices,9)
})

test('one worst residual per take, preserving first position and original pair numbering',()=>{
  const [group]=C.review([pair('live',take(9)),pair('balanced',take(2)),
    pair('live',take(9)),pair('balanced',take(15))])
  const before=structuredClone(group)
  const rows=C.byOrder(group)
  assert.equal(rows.length,4)
  const [first,second]=rows.filter(s=>s.mode==='live')
  assert.equal(first.first,'live')
  assert.equal(first.peakPair,1)
  assert.equal(first.marker,3)
  assert.equal(first.median,9)
  assert.equal(second.first,'balanced')
  assert.equal(second.peakPair,4)
  assert.equal(second.marker,3)
  assert.equal(second.median,8.5)
  assert.equal(second.p95,15)
  assert.equal(second.start,25)
  assert.equal(second.lateVoices,2)
  assert.equal(second.attacks,12)
  assert.deepEqual(group,before)
})

test('nearest-rank P95 can differ from the peak at twenty complete takes',()=>{
  const [g]=C.review(Array.from({length:20},(_,i)=>pair('live',take(20-i))))
  const live=C.byOrder(g).find(s=>s.mode==='live')
  assert.equal(live.good,20)
  assert.equal(live.median,10.5)
  assert.equal(live.p95,19)
  assert.equal(live.worst,20)
  assert.equal(live.peakPair,1)
})

test('trace diagnostics, partial and unavailable attempts cannot invent clean samples',()=>{
  const missing=take(0,{missing:true})
  missing.late=2
  missing.maxGapMs=109
  const [g]=C.review([pair('balanced',missing),pair('balanced',take(0,{delay:75})),
    pair('live',missing),pair('live',{status:'unavailable'})])
  const [second,first,unknown]=C.byOrder(g).filter(s=>s.mode==='live')
  assert.equal(second.good,1)
  assert.equal(second.total,2)
  assert.equal(second.attacks,11)
  assert.equal(second.expected,12)
  assert.equal(second.late,2)
  assert.equal(second.gap,109)
  assert.equal(second.offsets,1)
  assert.equal(second.missing,1)
  assert.equal(second.peakPair,2)
  assert.equal(second.median,0)
  assert.equal(first.missing,1)
  assert.equal(first.good,0)
  assert.equal(unknown.unavailable,1)
  assert.equal(unknown.total,1)
  for(const key of ['rate','attacks','late','restarts','gap'])assert.equal(unknown[key],null)
  for(const key of ['median','p95','worst','peakPair','marker','start']){
    assert.equal(first[key],null)
    assert.equal(unknown[key],null)
  }
})

test('separate rates, workloads, mode pairs and injected delays across all groups in CSV',()=>{
  const a=pair('live',take(80.5))
  const groups=C.review([a,pair('live',take(2,{rate:44100})),{...a,workload:'dense'},
    {...a,gapMs:67},{format:a.format,first:'stage',balanced:take(),stage:take(2)},
    {...a,edition:'=source "A"'}])
  assert.equal(groups.length,5)
  const live=C.byOrder(groups[0]).filter(s=>s.mode==='live')
  assert.deepEqual(live.map(s=>[s.rate,s.worst]),[[48000,80.5],[44100,2]])
  const csv=C.orderCsv(groups,groups[1])
  assert.equal(csv.trim().split('\r\n').length,14)
  assert.match(csv,/"A","","reference","67","live","live","live","1","48000"/)
  assert.match(csv,/"B","","dense","0","live","live","balanced","2","48000"/)
  assert.match(csv,/"stage","stage","stage","1"/)
  assert.match(csv,/"Studio · =source ""A"""/)
})
