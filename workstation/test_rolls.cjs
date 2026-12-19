'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
require('./benchmark.js')
require('./timing_compare.js')
const study=require('../docs/Studio-2.5-rolls.json')
const {review,rolls,rollCsv}=StudioTimingCompare
const [a,b,dense,reference]=review(study)
const short=()=>structuredClone(study.find(r=>r.workload==='dense'))

test('Intel Mac captures distinguish a late probe at the start of a roll from isolated markers',()=>{
  const takes=rolls(a),late=takes[5]
  assert.deepEqual([late.pair,late.first,late.mode],[3,'balanced','live'])
  const start=late.phases[0]
  assert.deepEqual([start.steps,start.measurements,start.worst,start.peakStep,start.minReadyMs],[8,4,45.283,48,-42.525])
  assert.equal(start.lateVoices,null)
  assert.deepEqual(late.events.find(e=>e.step===48),{
    step:48,phase:'first',roll:7,marker:18,deviation:45.283,readyMs:-42.525,stepMs:64.867,
    shiftMs:42.525,setup:undefined})
  assert.deepEqual(late.phases.map(p=>[p.phase,p.markers]),[['first',4],['follow',0],['after',3],['between',13]])
  assert.equal(late.phases[1].worst,null)
  assert.equal(rolls(b)[5].events.find(e=>e.step===48).readyMs,180.967)
  const offset=takes[6]
  assert.equal(offset.take.trace.state,'offset')
  assert.equal(offset.take.worst,.249)
  assert.ok(offset.events.every(e=>e.deviation==null))
  assert.deepEqual(rolls(dense)[0].events.map(e=>e.step),[1,3,6,7,9,12,13,14])
  const isolated=rolls(reference)[0].phases
  assert.deepEqual(isolated.map(p=>[p.phase,p.measurements]),[['isolated',6]])
})

function traced(){
  const trial=short()
  trial.live.lateVoices=1
  trial.live.rollTrace=[6,7,13,14].map((step,i)=>({
    step,stepMs:100,voices:i%2?23:20,preview:i%2===0,restarted:false,
    lateVoices:step===13?1:0,minMarginMs:step===13?-8:15
  }))
  return trial
}
test('unprobed roll steps still expose setup times and late counts without inventing audio',()=>{
  const trial=traced()
  const [start,end]=rolls(review(trial)[0])[1].phases
  assert.deepEqual([start.voices,start.lateVoices,start.minMarginMs,start.measurements],[40,1,-8,1])
  assert.deepEqual([end.voices,end.lateVoices,end.minMarginMs,end.measurements],[46,0,15,1])
  for(const patch of [{step:5},{preview:1},{voices:21},{lateVoices:3},{minMarginMs:null},{minMarginMs:-1}]){
    const bad=traced()
    Object.assign(bad.live.rollTrace[0],patch)
    assert.throws(()=>review(bad))
  }
  trial.live.rollTrace.pop()
  assert.throws(()=>review(trial))
})

test('legacy, incomplete, mismatched and unavailable observations never gain step deviations',()=>{
  for(const change of [
    s=>delete s.markerTrace,
    s=>s.markerTrace[2].step=7,
    s=>s.markerTrace[2].attackMs+=1,
    s=>{s.status='incomplete';s.attacks--;s.attackMs.pop()}
  ]){
    const trial=short()
    change(trial.live)
    const row=rolls(review(trial)[0])[1]
    assert.ok(row.events.every(e=>e.deviation==null))
    assert.ok(row.phases.every(p=>p.worst==null))
  }
  const trial=short()
  trial.live={status:'unavailable'}
  trial.edition='=HYPERLINK("x")'
  const out=rollCsv(review(trial)[0],dense)
  assert.match(out,/Studio · =HYPERLINK\(""x""\)/)
  assert.match(out,/"unavailable"/)
  assert.match(out,/"B","Studio · Studio 2.5/)
  assert.equal(out.trim().split('\r\n').length,1+8+1+16)
  assert.doesNotMatch(out,/undefined|null|NaN/)
})
