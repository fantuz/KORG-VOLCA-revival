'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {intel,simulate,modeled,checkEdit}=require('./test_intel223.cjs')
const results=require('./intel-replay-2.23.json')

test('archived Intel marker replays distinguish the recorded block from the modeled step',()=>{
  const control=modeled(),expected=simulate([control])
  assert.equal(results.length,6)
  for(const i of [0,3]){
    const row=results[i]
    assert.equal(row.scenario,'markers')
    assert.equal(row.edition,'Volca Revival Studio '+(i?'2.23':'2.22'))
    assert.deepEqual(row.plan,{job:intel.job,step:control.step,lateMs:control.lateMs,wakeMs:control.gapMs,
      rate:intel.report.rate,setupMs:0,details:true,placement:'modeled'})
    assert.deepEqual([row.settled,row.steps,row.attacks,row.restarts,row.lateSteps,row.lateVoices,
      row.trace,row.firstLate,row.endShiftMs,row.untouched],
      [expected.aligned,448,160,1,1,0,'aligned',null,0,true])
    assert.deepEqual(row.restartLog,i?expected.restartLog:undefined)
    assert.equal(row.blockPeaksMs.length,8)
    assert.equal(row.blockPeaksMs[5],128.39)
    assert.equal(row.blockPeaksMs[6],28.435)
    assert.ok(row.blockPeaksMs.every((peak,i)=>Number.isFinite(peak)&&peak>=0&&(i===5||i===6||peak<1)))
    assert.equal(row.finalResidualMs,-.001)
  }
})

test('both editors preserve local attacks, MIDI ticks and scene choice across the same 394.4 ms gap',()=>{
  for(const i of [0,3])for(const k of [1,2]){
    const row=results[i+k]
    assert.equal(row.scenario,'edit')
    assert.equal(row.edition,results[i].edition)
    assert.equal(row.routed,k===2)
    checkEdit(row,!!i)
    assert.deepEqual(row.attacks,results[k].attacks)
    if(k===1)assert.equal(row.attacks[2],2515.854)
  }
})
