'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)
const all=Object.values(require('./paired-2.33.json').jobs).flat()
const {report:late}=all.find(r=>r.report?.lateVoices)
const [trace]=all.find(r=>r.report?.restarts).report.restartLog.wakes
const score=StudioLongRehearsal.session('balanced',8,undefined,'dense').repeat(StudioBenchmark.denseFixture(true))
const grid=Score.timeline(score),due=n=>grid.secondsAt((n-1)*24)

test('Intel 109 replay uses one late warning at depth four, leaving 0.379 ms at step 110',()=>{
  for(const blocked of [true,false]){
    const t=new StudioTiming()
    t.steps=t.sinceRestart=108
    t.firstDue=t.previousWake=0
    t.dense=8
    t.futureSteps=[105,106,107,108].map(due)
    for(const [i,w] of trace.slice(0,3).entries()){
      const audio=due(109)-w.marginMs/1000
      t.wake(t.previousWake+w.gapMs,due(109),audio)
      assert.deepEqual(t.recentWakes.at(-1),w)
      const read=t.canRead(due(109),audio,score,grid.steps[108],null,false,blocked)
      assert.equal(read,i===2&&!blocked)
      if(read){
        assert.ok(!t.observeStep(due(109),audio))
        assert.ok(!t.canRead(due(110),audio,score,grid.steps[109]))
      }
    }
    const next=t.steps+1,now=due(109)-trace[3].marginMs/1000
    t.wake(t.previousWake+trace[3].gapMs,due(next),now)
    assert.equal(t.recentWakes.at(-1).marginMs,blocked?-125.379:-.379)
    assert.equal(t.observeStep(due(next),now),blocked)
    assert.equal(t.extraReads,blocked?0:1)
  }
})
test('busy automatic transition gets an early read at 240 ms, within this scene only',()=>{
  const next=grid.steps[212]
  assert.equal(due(213)*1000,late.late[0].dueMs)
  for(const [change,port,writing,blocked,allowed] of [
    [{},null,false,false,true],[{position:0}],[{position:3}],[{step:0}],[{scene:1}],[{queued:0}],
    [{resumeBars:[1]}],[{},{mode:'internal',buses:[],notes:true}],[{},null,true],[{},null,false,true]
  ]){
    const t=new StudioTiming()
    t.steps=t.sinceRestart=210
    for(const i of [209,210,211,212])t.previewNext(score,grid.steps[i])
    const n={...next,...change}
    assert.ok(!t.canRead(.288,0,score,n,port,writing,blocked))
    assert.equal(t.canRead(.24,0,score,n,port,writing,blocked),!!allowed)
    assert.equal(t.sceneReads,allowed?1:0)
    if(allowed||blocked)assert.ok(!t.canRead(.24,0,score,next))
  }
})
test('the rehearsal uses the backing scene for deadlines, including the second half of a marker bar',()=>{
  const reference=StudioLongRehearsal.session('balanced',8).repeat(StudioBenchmark.fixture(true))
  const steps=Score.timeline(reference).steps
  const t=new StudioTiming()
  t.steps=t.sinceRestart=210
  const read=(i,load)=>StudioBenchmark.canSchedule(t,.24,0,reference,steps,load,load&&grid.steps,i)
  for(const i of [209,210,211,212])t.previewNext(score,grid.steps[i])
  assert.deepEqual(steps[212],{scene:1,position:2})
  assert.deepEqual(grid.steps[212],{scene:0,position:2})
  assert.ok(!read(212,null))
  assert.ok(read(212,score))
  t.spareStep=true
  t.spareLimit=.560
  t.dense=3
  assert.equal(steps[217].position,7)
  assert.equal(grid.steps[217].position,0)
  assert.ok(!read(217,score))
  assert.equal(t.spareStep,false)
})
test('late callbacks survive report and CSV export without requiring a restart',()=>{
  // The older capture saved the final gap only. Supply a synthetic queue depth.
  const r=structuredClone(late)
  const w={nextStep:213,depth:0,marginMs:-14.167,windowMs:208,gapMs:226.9}
  r.lateWakes=[{step:213,wakes:[w]}]
  const read=()=>StudioLongRehearsal.parse(JSON.stringify(r))
  assert.deepEqual(read().lateWakes,r.lateWakes)
  const csv=StudioLongRehearsal.csv(r).trim().split(/\r?\n/)
  assert.ok(csv.some(l=>l.includes('late-wake')))
  assert.ok(csv.every(l=>l.split(',').length===csv[0].split(',').length))
  for(const invalid of [{gapMs:223},{marginMs:-16},{depth:20},{windowMs:560},{nextStep:214},{extra:true}]){
    r.lateWakes[0].wakes=[{...w,...invalid}]
    assert.throws(read)
  }
})
test('a missing meter cannot postpone the audible receipt or count as a silent compressor',()=>{
  let Processor
  const messages=[],env={AudioWorkletProcessor:class{},sampleRate:48000,currentFrame:0,
    registerProcessor:(name,p)=>{Processor=p}}
  require('node:vm').runInNewContext('('+require('../desktop/signal234.cjs').toString()+')()',env)
  const processor=new Processor()
  processor.port={postMessage:message=>messages.push(structuredClone(message))}
  const sound=[Float32Array.of(.01)],quiet=[Float32Array.of(0)]
  for(let i=0;i<4;i++){
    env.currentFrame=i*128
    processor.process([i<2?quiet:sound,sound,i<2?quiet:sound,i<3?[]:sound])
    assert.equal(messages.length,[0,0,1,2][i])
  }
  const {output,master,compressor,meter}=messages[1].paths
  assert.deepEqual([messages[0].frame,output.frame,master.frame,compressor.frame,meter.frame],[256,256,0,256,384])
  assert.deepEqual([meter.afterDryMissing,meter.quiet,compressor.afterDryQuiet,compressor.missing],[2,0,1,0])
})
