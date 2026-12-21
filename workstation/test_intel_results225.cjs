'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const {readFileSync}=require('node:fs')
const {check}=require('./intel225.cjs')
const data=JSON.parse(readFileSync(require.resolve('./intel-2.25.json'),'utf8'))
const C=StudioTimingCompare

test('one Intel host, four comparison blocks, no lost pair or incorrectly assigned version',()=>{
  for(const p of data){
    assert.equal(p.edition,'Studio 2.'+p.block.slice(1,3))
    assert.equal(p.job,156968878425)
    assert.equal(p.version,'151.0.7922.34')
    assert.deepEqual([p.live.rate,p.balanced.rate],[44100,44100])
  }
  const results=check(data)
  const groups=C.review(data)
  const starts=C.starts(groups)
  assert.equal(groups.length,4)
  assert.equal(starts.length,64)
  for(const [edition,late] of [['2.24',10],['2.25',0]]){
    const rows=results.filter(r=>r.edition===edition)
    assert.equal(rows.length,32)
    assert.equal(rows.filter(t=>t.aligned).length,31)
    assert.equal(rows.filter(t=>t.reserve).length,edition==='2.24'?0:8)
    assert.ok(rows.every(r=>!r.restarts&&r.status==='ok'))
    assert.equal(rows.reduce((n,t)=>n+t.late,0),late)
    assert.equal(starts.filter(s=>s.group.edition==='Studio '+edition)
      .reduce((n,t)=>n+t.take.attacks,0),192)
    const live=rows.filter(r=>r.mode==='live'&&r.load==='reference').map(r=>r.margin).sort((a,b)=>a-b)
    assert.equal(live[0],18.195)
    assert.equal((live[3]+live[4])/2,edition==='2.24'?18.195:24)
  }
  assert.throws(()=>check(data.slice(1)))
  assert.throws(()=>check(data.toReversed()))
})

test('the two displaced timelines retain all markers and keep their setup observations separate',()=>{
  const offsets=data.filter(t=>t.live.traceCheck.state==='offset')
  assert.deepEqual(offsets.map(t=>[t.block,t.run]),[['224a',2],['225a',4]])
  const before=structuredClone(offsets)
  const [older,current]=offsets.map(raw=>{
    const t=C.starts(C.review(raw))[1]
    assert.equal(t.replay,undefined)
    assert.equal(t.firstDeviation,null)
    assert.equal(t.laterPeak,null)
    assert.equal(t.take.trace.unmatched,6)
    const c=t.take.evidence.opening
    assert.equal(c.firstJumpSample,128)
    assert.equal(c.equalDrift,6)
    assert.equal(c.graphMs,c.wavMs)
    assert.equal(c.armFrame-c.firstFrame,c.priorDriftFrames)
    return t.take
  })
  assert.deepEqual(older.evidence.deadlines,[null,'late entry'])
  assert.deepEqual(current.evidence.deadlines,[null,null])
  assert.equal(older.evidence.opening.priorDriftFrames,5120)
  assert.equal(current.evidence.opening.priorDriftFrames,5376)
  assert.equal(current.trace.dueMinusAttackMs,115.511)
  assert.equal(current.trace.mappedGapMs,-6.394)
  assert.equal(current.evidence.opening.graphMs,30.431)
  assert.deepEqual(offsets,before)
})
