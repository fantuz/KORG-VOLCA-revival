'use strict'
const assert=require('node:assert/strict')

// Shuffle an equal number of AB and BA pairs. Save the seed with the
// observation so an interrupted launch cannot silently shift later pairs.
function orders(seed,pairs=20){
  assert.ok(Number.isInteger(seed)&&seed>0&&seed<=0xffffffff)
  assert.ok(Number.isInteger(pairs)&&pairs>0&&pairs<=100&&pairs%2===0)
  const a=Array.from({length:pairs},(_,i)=>i%2)
  let x=seed
  for(let i=pairs-1;i>0;i--){
    x^=x<<13;x^=x>>>17;x^=x<<5
    const j=Math.floor((x>>>0)/0x100000000*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a.flatMap(k=>k?['fixed','bounded']:['bounded','fixed'])
}
function validate(rows,smoke=false,edition='2.25'){
  assert.ok(['2.25','2.26','2.27','2.28','2.29','2.30','2.31','2.32','2.33','2.34','2.35','2.36','2.37','2.38','2.39','2.40','2.41','2.42','2.43','2.44','2.45','2.46','2.47','2.48','2.49','2.50','2.51'].includes(edition))
  const {seed,block}=rows[0],plan=orders(seed,smoke?2:20)
  assert.ok(Number.isInteger(block)&&block>=0&&block<4)
  assert.equal(rows.length,plan.length)
  const count={bounded:0,fixed:0}
  for(const [i,row] of rows.entries()){
    const {schedule,measurement:m}=row
    assert.deepEqual([row.index,row.seed,row.block,schedule],[i,seed,block,plan[i]])
    assert.deepEqual([m.edition,m.button,m.chord,m.mode,m.context,m.clock.targetMs,m.leadMs,m.opening.voices],
      ['Volca Revival Studio '+edition,'Record','dense','live','cold',40,44,12])
    assert.ok(m.clock.clockAgeMs>=40&&m.wav.writer.duringSetup&&m.wav.frames>m.wav.first)
    assert.ok(m.delays.every(v=>v===8||v===4&&schedule==='bounded'))
    assert.ok(m.delays.filter(v=>v===4).length<=3)
    assert.equal(m.polls.length,m.delays.length+1)
    const {sampledFlatMs,longIntervals,longMs}=m.samples
    assert.ok(Number.isInteger(longIntervals)&&longIntervals>=0&&longIntervals<=m.clock.checks)
    assert.ok(longMs>=16*longIntervals&&longMs<=m.clock.waitMs+.001)
    assert.equal(longMs===0,longIntervals===0)
    assert.ok(sampledFlatMs>=0&&sampledFlatMs<=m.gateTrace.flatMs+.001)
    assert.ok(sampledFlatMs+longMs<=m.clock.waitMs+.002)
    assert.ok([m.audioMs,m.armMs,m.wav.first,m.wav.deltaFrames,m.initialSilence].every(Number.isFinite))
    const valid=m.initialSilence>=128&&m.audioMs>=m.armMs&&m.armMs>=0&&m.wav.first>=128&&m.wav.deltaFrames===0
    assert.equal(m.status,valid?'observed':'unverified-onset')
    if(valid)count[schedule]++
  }
  assert.ok(Object.values(count).every(n=>n>=(smoke?1:15)),'Too few verified onsets')
}
module.exports={orders,validate}
