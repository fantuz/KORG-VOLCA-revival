'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {player}=require('./ports.js')
for(const cancellable of [true,false])test('loss separates scheduled guards from unreleased notes · '+cancellable,()=>{
  let wall=0
  const sent=[],output={send(data,at){sent.push({data,at})}}
  if(cancellable)output.clear=()=>{sent.length=0}
  const plan={events:[{at:0,data:[144,60,90]}],length:768}
  const out=player(output,plan,()=>wall,{follower:{steps:61,launches:[]}})
  assert.equal(out.lossReport(1),null)
  out.advance(0,120,0)
  wall=12
  out.advance(.1,120,12)
  wall=2012
  const count=sent.length
  const report=out.lossReport(12)
  assert.deepEqual(report,{elapsedMs:2000,cancellable,guarded:cancellable,pending:+!cancellable,
    queued:+cancellable,deadlineMs:cancellable?250:null})
  assert.equal(sent.length,count)
  out.stop()
  assert.equal(report.pending,+!cancellable)
  assert.deepEqual(out.releaseCounts(),{queued:0,pending:0})
  const own=player(output,plan,()=>wall)
  own.advance(0,120,wall)
  assert.equal(own.lossReport(wall),null)
})
