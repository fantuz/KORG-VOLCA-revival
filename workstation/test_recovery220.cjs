'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const module of ['project','benchmark','long_rehearsal','recorder'])require('./'+module)
const {clockRecovery,recoveryText,reviewPartial}=StudioLongRehearsal
const block=lag=>({playbackMs:7500+lag,audioClockMs:7500})

test('steady rate alone cannot erase accumulated lag, with exact threshold and relapse',()=>{
  const r={clocks:[125,.001,0,-.001,130,-132,200,0].map(block)}
  const t=clockRecovery(r)
  assert.equal(t.first.lastBar,8)
  assert.equal(t.caughtUp.lastBar,24)
  assert.equal(t.episodes,3)
  assert.equal(t.peakMs,323)
  assert.equal(t.behind,true)
  assert.match(recoveryText(r),/after bar 8 .*still behind/)
  const recovered={clocks:[300,-150,-55,0].map(block)}
  assert.match(recoveryText(recovered),/caught up after bar 12 .*95.0 ms behind/)
  assert.equal(clockRecovery({}),null)
  assert.equal(recoveryText({clocks:[]}),"")
})
test('partial tails describe interrupted blocks without inventing a completed bar',()=>{
  const r={clocks:[block(120)],tail:block(15),reason:'timeout'}
  assert.deepEqual(clockRecovery(r).first,{firstBar:5,lastBar:null,lagMs:135})
  assert.match(recoveryText(r),/partial block from bar 5 .*at interruption/)
  for(const {partial} of require('./incomplete-rehearsals-2.19.json')){
    const original=JSON.stringify(partial)
    const t=clockRecovery(reviewPartial(partial))
    assert.ok(t.finalMs>90000&&t.behind)
    assert.equal(t.points.length,partial.clocks.length+1)
    assert.equal(t.points.at(-1).lastBar,null)
    assert.equal(JSON.stringify(partial),original)
  }
})
test('distinguish unobserved onset from silence and unavailable clock without inventing latency',()=>{
  const reading=signal=>TakeRecorder.openingEvidence(signal,48000)
  const voice={armFrame:1000,armMs:5,frame:1480}
  assert.deepEqual(reading(null),{state:'quiet',ms:null})
  for(const sample of [0,1,127])assert.deepEqual(reading({...voice,sample}),{state:'unobserved',ms:null})
  assert.deepEqual(reading({...voice,sample:128}),{state:'observed',ms:15})
  assert.deepEqual(reading({...voice,sample:300,frame:999}),{state:'unavailable',ms:null})
  assert.deepEqual(reading({...voice,sample:300,frame:null}),{state:'unavailable',ms:null})
  const lost=require('./unconfirmed-starts-2.19.json').filter(r=>r.measurement.initialSilence===0)
  assert.equal(lost.length,15)
  for(const {measurement} of lost)assert.equal(reading({...voice,sample:measurement.initialSilence}).ms,null)
})
