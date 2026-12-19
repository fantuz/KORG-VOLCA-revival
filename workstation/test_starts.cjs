'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare
const study=require('../docs/studio-2.7/Hosted-2.6-vs-2.7.json')
const repeat=require('../docs/studio-2.7/Repeat-2.6-vs-2.7.json')
const sample=()=>structuredClone(study.find(p=>p.balanced.maxResidualMs===83.617))
const inspect=pair=>C.starts(C.review(pair)[0]).find(r=>r.mode==='balanced')

test('separate a late first setup from a long wake with headroom and a later peak',()=>{
  const raw=JSON.stringify(study),rows=C.starts(C.review(study))
  assert.equal(rows.length,384)
  const delayed=rows.filter(r=>r.ready<0)
  assert.equal(delayed.length,1)
  const r=delayed[0]
  assert.deepEqual([r.group.edition,r.group.other,r.group.workload,r.pair,r.first,r.mode],
    ['Studio 2.7','stage','dense',2,'stage','balanced'])
  assert.deepEqual([r.step,r.entry,r.ready,r.shift],[35,-81.1,-81.1,81.1])
  assert.deepEqual([r.firstDeviation,r.laterPeak,r.laterStep],[83.617,.193,14])
  assert.deepEqual([r.take.gap,r.wake,r.next,r.margin],[433.8,'pending',3,183.18])
  const later=rows.find(r=>r.laterPeak===4.626)
  assert.deepEqual([later.firstDeviation,later.ready,later.laterStep],[-.272,24,34])
  assert.equal(JSON.stringify(study),raw)
})

test('an uncertain trace keeps full counts and margins without assigning the first detection',()=>{
  const rows=C.starts(null,C.review(repeat))
  const missing=rows.filter(r=>r.firstDeviation===null)
  assert.equal(missing.length,10)
  assert.equal(missing.filter(r=>r.take.trace.state==='offset').length,7)
  assert.equal(missing.filter(r=>r.take.trace.state==='unmatched').length,3)
  for(const r of missing){
    assert.equal(r.side,'B')
    assert.equal(r.take.attacks,r.group.expected)
    assert.equal(r.laterPeak,null)
    assert.equal(r.laterStep,null)
    assert.ok(Number.isFinite(r.ready)&&Number.isFinite(r.take.worst))
  }
  const pair=sample()
  pair.balanced.markerTrace[1].attackMs=null
  assert.equal(inspect(pair).firstDeviation,null)
  pair.balanced.markerTrace[0].step=2
  assert.equal(inspect(pair).entry,null)
  assert.equal(inspect(pair).ready,null)
})

test('missing, malformed and tail observations are distinct from actual negative or zero margins',()=>{
  const p=sample(),t=p.balanced
  t.leadMs=128
  t.longestWake={nextStep:2,marginMs:-4}
  assert.equal(inspect(p).take.lead,128)
  assert.equal(inspect(p).margin,-4)
  t.longestWake.marginMs=0
  assert.equal(inspect(p).margin,0)
  t.longestWake={nextStep:null,marginMs:null}
  assert.equal(inspect(p).wake,'tail')
  for(const value of [undefined,{},false,{nextStep:15,marginMs:1},{nextStep:0,marginMs:1},
    {nextStep:null,marginMs:2},{nextStep:3,marginMs:'=1+1'}]){
    t.longestWake=value
    const r=inspect(p)
    assert.deepEqual([r.wake,r.next,r.margin],['unknown',null,null])
  }
  t.markerTrace[0].entryMs='=1+1'
  assert.equal(inspect(p).entry,null)
  t.status='incomplete'
  t.attackMs.shift()
  t.attacks--
  assert.equal(inspect(p).firstDeviation,null)
  assert.equal(inspect(p).ready,-81.1)
  delete t.markerTrace
  assert.equal(inspect(p).ready,null)
})

test('unfiltered CSV keeps both files, protects labels and leaves absent values blank',()=>{
  const p=sample()
  p.edition='=x,"formula"'
  p.stage={status:'unavailable'}
  const text=C.startsCsv(C.review(p),C.review(repeat))
  assert.match(text,/"Studio · =x,""formula""/)
  const [header,...rows]=text.trim().split('\r\n').map(r=>r.slice(1,-1).split('","'))
  assert.equal(rows.length,386)
  assert.ok(rows.every(r=>r.length===header.length))
  const field=(row,k)=>row[header.indexOf(k)]
  assert.equal(field(rows[0],'firstDeviationMs'),'83.617')
  assert.equal(field(rows[0],'nextMarginMs'),'183.18')
  assert.equal(field(rows[1],'takeStatus'),'unavailable')
  assert.equal(field(rows[1],'firstDeviationMs'),'')
  assert.equal(field(rows[1],'firstReadyMarginMs'),'')
  assert.equal(field(rows[2],'source'),'B')
  assert.doesNotMatch(text,/undefined|NaN|null/)
})
