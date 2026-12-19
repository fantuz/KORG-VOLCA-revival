'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare
const windows=require('../docs/studio-2.6/Windows-2.5-vs-2.6.json')
const hosted=require('../docs/studio-2.6/Hosted-2.5-vs-2.6.json')
const [a,b]=C.review(windows)
const current=()=>structuredClone(windows.find(x=>x.edition==='Studio 2.6'))
const live=(a,b)=>C.rollMatches(C.review(a),C.review(b)).find(r=>r.left?.mode==='live')
test('one peak per take, same position in each repetition, split by playback order',()=>{
  const rows=C.rollMatches(a,b)
  assert.equal(rows.length,4)
  assert.ok(rows.every(r=>!r.warning&&!r.reason))
  const first=rows.find(r=>r.left.mode==='live'&&r.left.first==='live')
  assert.deepEqual([first.left.total,first.left.planned,first.left.probes,first.left.tracked],[2,8,8,0])
  assert.deepEqual([first.right.total,first.right.starts,first.right.tracked,first.right.early],[2,16,16,16])
  assert.equal(first.left.minMarginMs,null)
  assert.equal(first.right.minMarginMs,142.333)
  assert.equal(first.delta.minMarginMs,undefined)
  assert.equal(first.delta.lateLoads,undefined)
  assert.deepEqual([first.left.median,first.right.median,first.delta.median],[.024,.023,-.001])
  assert.deepEqual([first.left.worst,first.right.worst,first.delta.worst],[.025,.023,-.002])
  assert.deepEqual([first.left.peakPair,first.left.peakStep],[2,48])
  assert.deepEqual(first.positions.map(x=>x.step),[6,13,20,27,34,41,48,55])
  assert.equal(first.positions[6].delta.worst,-.002)
  assert.equal(first.positions[6].left.planned,2)
  assert.equal(first.positions[1].left.planned,0)
  assert.equal(first.positions[1].right.probes,0)
  assert.deepEqual(first.positions[1].delta,{})
  const second=rows.find(r=>r.left.mode==='live'&&r.left.first==='balanced')
  assert.equal(second.delta.worst,0)
  assert.equal(second.positions[0].delta.worst,.002)
  assert.deepEqual(C.rollMatches(b,a).map(r=>r.delta.worst),rows.map(r=>r.delta.worst?-r.delta.worst:0))
})

test('unprobed steps compare full load traces without inventing a zero probe',()=>{
  const x=current(),y=current()
  const roll=y.live.rollTrace[2]
  assert.equal(roll.step,13)
  roll.minMarginMs=-2.5
  roll.lateVoices=4
  roll.preview=false
  y.live.lateVoices+=4
  const row=live(x,y)
  assert.equal(row.delta.worst,0)
  assert.equal(row.delta.lateLoads,4)
  assert.equal(row.delta.early,-1)
  assert.ok(row.warning)
  const step=row.positions[1]
  assert.equal(step.reason,'')
  assert.equal(step.right.voices,20)
  assert.equal(step.right.minMarginMs,-2.5)
  assert.ok(step.delta.minMarginMs<0)
  assert.equal(step.delta.worst,undefined)
  assert.equal(step.delta.early,-1)
  assert.equal(step.left.median,null)
  const partial=current()
  delete partial.live.rollTrace
  const mixed=live([x,x],[partial,y])
  assert.equal(mixed.right.tracked,8)
  assert.equal(mixed.right.starts,16)
  assert.equal(mixed.delta.minMarginMs,undefined)
  assert.equal(mixed.positions[1].reason,'Setup evidence unavailable')
  assert.equal(mixed.delta.worst,0)
})

test('missing, misaligned, restarted and partial runs block differences without discarding evidence',()=>{
  const base=current()
  for(const change of [
    t=>delete t.markerTrace,
    t=>t.markerTrace[2].step++,
    t=>t.markerTrace[0].attackMs=null,
    t=>{t.status='incomplete';t.attackMs.pop();t.attacks--},
    t=>t.restarts++
  ]){
    const bad=current()
    change(bad.live)
    const r=live([base,base],[bad,base])
    assert.ok(r.warning)
    assert.match(r.reason,/Restart|Incomplete/)
    assert.equal(r.right.starts,16)
    assert.equal(r.right.probes,bad.live.restarts?8:4)
    assert.equal(r.right.tracked,16)
    assert.deepEqual(r.delta,{})
    assert.deepEqual(r.positions[0].delta,{})
  }
  const unavailable={...base,live:{status:'unavailable'}}
  const r=live(unavailable,unavailable)
  assert.equal(r.reason,'Unknown sample rate')
  assert.equal(r.left.worst,null)
  assert.equal(r.left.planned,4)
  assert.equal(r.left.probes,0)
  assert.deepEqual(r.delta,{})
  const legacy=current()
  delete legacy.live.markerTrace[2].readyMs
  const mixed=live(base,legacy)
  assert.equal(mixed.right.ready,3)
  assert.equal(mixed.delta.worst,0)
  assert.equal(mixed.delta.minReadyMs,undefined)
})

test('keep workloads, alternate modes, source collisions, rates, order and trial counts separate',()=>{
  const x=current()
  for(const different of [{gapMs:2},{first:'live'},{browser:'firefox'},{host:'Other'},
    {arch:'arm64'},{platform:'darwin'},{version:'other'}]){
    const rows=C.rollMatches(C.review(x),C.review({...x,...different}))
    assert.ok(rows.every(r=>r.reason==='Only A'||r.reason==='Only B'))
    assert.ok(rows.every(r=>!Object.keys(r.delta).length))
  }
  assert.equal(live([x,x],x).reason,'Different trial counts')
  assert.equal(live(x,{...x,live:{...x.live,rate:44100}}).reason,'Only A')
  assert.equal(C.rollMatches([a,b],b)[0].reason,'Multiple sources')
  const gs=C.review(hosted)
  const rows=C.rollMatches(gs.filter(g=>g.edition==='Studio 2.5'),gs.filter(g=>g.edition==='Studio 2.6'))
  assert.equal(rows.length,104)
  assert.equal(rows.filter(r=>r.warning).length,2)
  assert.ok(rows.every(r=>!r.reason&&r.left.group.environment===r.right.group.environment))
  // 80 dense and 32 sustained takes, with 20 load voices per start.
  assert.equal(rows.reduce((n,r)=>n+r.right.voices,0),80*40+32*160)
  assert.equal(rows.reduce((n,r)=>n+r.right.lateLoads,0),0)
  assert.ok(rows.filter(r=>r.left.group.workload==='dense').every(r=>r.positions.length===2))
  assert.deepEqual(C.rollMatches(gs.filter(g=>g.workload==='reference'),gs.filter(g=>g.workload==='reference')),[])
})

test('CSV carries every step, preserves missing evidence and quotes source labels',()=>{
  const text=C.rollMatchesCsv(a,b)
  const [head,...rows]=text.trim().split('\r\n').map(l=>l.slice(1,-1).split('","'))
  assert.equal(rows.length,4*9)
  assert.ok(rows.every(r=>r.length===head.length))
  const field=(r,k)=>r[head.indexOf(k)]
  const r=rows.find(r=>field(r,'firstMode')==='live'&&field(r,'mode')==='live'&&field(r,'step')==='48')
  assert.equal(field(r,'A_peakPair'),'2')
  assert.equal(field(r,'B_minus_A_worstPeakMs'),'-0.002')
  assert.equal(field(r,'B_minus_A_minLoadMarginMs'),'')
  const unprobed=rows.find(r=>field(r,'step')==='13')
  assert.equal(field(unprobed,'B_worstPeakMs'),'')
  assert.equal(field(unprobed,'A_lateStartVoices'),'')
  assert.equal(field(unprobed,'B_lateStartVoices'),'0')
  const sample=current()
  sample.edition='=x,"label"'
  assert.match(C.rollMatchesCsv(C.review(sample),null),/"Studio · =x,""label""/)
  assert.doesNotMatch(text,/undefined|NaN|null/)
})
