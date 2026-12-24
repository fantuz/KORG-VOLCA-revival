'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)

test('a normal last reading keeps the accumulated loss visible without moving the score',()=>{
  const timing=new StudioTiming()
  timing.sampleClock(500,10)
  timing.sampleClock(1500,10.875)
  timing.sampleClock(2500,11.875)
  assert.equal(timing.clockRatio,1)
  assert.deepEqual(timing.clockBalance,{lagMs:125,elapsedMs:2000})
  assert.match(timing.report(),/125.0 ms behind wall time over 2.0 s · Check Audio buffer/)
  timing.sampleClock(3500,13.125)
  assert.match(timing.report(),/125.0 ms ahead of wall time over 3.0 s/)
  assert.equal(timing.gridOffset,0)
  assert.equal(timing.restarts,0)
})

test('a new clock, sleep gap, transport start, MIDI or overdub clears the local interval',()=>{
  for(const end of [
    t=>t.sampleClock(2000,.2),
    t=>t.sampleClock(800,3),
    t=>t.sampleClock(4010,4),
    t=>t.sampleClock(2000,3,{mode:'send'}),
    t=>t.sampleClock(2000,3,null,true),
    t=>t.begin({})]){
    const timing=new StudioTiming()
    timing.sampleClock(0,1)
    timing.sampleClock(1000,1.75)
    end(timing)
    assert.equal(timing.clockBalance,null)
    assert.doesNotMatch(timing.report(),/wall time/)
  }
})

test('a warm Live clock must clear the original 84 ms minimum first deadline',()=>{
  const score=StudioBenchmark.denseFixture(),cursor=Score.cursor(score)
  for(const age of [.039,.040,.059,.060,.080]){
    const t=new StudioTiming(),ctx={state:'running',currentTime:age}
    t.select('live')
    const preview=t.preopened(ctx)
    const gate=t.startupGate(ctx,score,cursor,null,false,preview)()
    if(age<.040){assert.equal(gate,null);continue}
    const lead=t.begin(ctx,score,cursor,null,false,preview)
    assert.equal(lead,age>=.060?.024:.044)
    assert.equal(gate.targetMs+lead*1000,84)
    assert.ok(lead+age>=.084-1e-8)
    ctx.state='suspended'
    assert.equal(t.preopened(ctx),null)
  }
})

// Replay the scheduling decision before the step 146 roll. Both readings
// use the actual part phases. Test edits with a deterministic audio clock.
for(const reserve of [true,false]){
  test('dense reserve '+(reserve?'on':'off')+' keeps the 6 ms edit boundary at the recorded fill',()=>{
    for(const lead of [5,6,7]){
      const score=StudioLongRehearsal.session('balanced',8).repeat(StudioBenchmark.denseFixture(true))
      const grid=Score.timeline(score),target=grid.steps[145],due=grid.secondsAt(145*24)
      const t=new StudioTiming()
      if(!reserve)t.denseReserve=false
      for(let i=0;i<145;i++){
        const {scene,position}=grid.steps[i],when=grid.secondsAt(i*24)
        t.observeStep(when,when-.07)
        for(const [k] of score.scenes[scene].entries()){
          const n=Score.timeAt(score,k,position)
          if(n===null)continue
          for(const hit of Score.playEvents(score,scene,k,n,n+1))t.observeVoice(when+hit.offset/192,when-.07)
        }
        t.previewNext(score,grid.steps[i+1])
      }
      assert.equal(t.canRead(due,due-.3,score,target),reserve)
      const read=due-(reserve?.3:.15)
      assert.ok(t.canRead(due,read,score,target))
      t.observeStep(due,read)
      const elapsed=n=>n/192
      const frame={...target,when:due,edit:StudioMix.editWindow(score,score.scenes[target.scene],elapsed,2)}
      const mixer=Object.create(StudioMix.prototype),heard=[]
      mixer.ctx={state:'running',currentTime:due-lead/1000}
      mixer.hit=(_p,i,_event,at)=>heard.push([i,at])
      const n=target.position
      const lane=score.scenes[target.scene][0]
      assert.equal(Score.playEvents(score,target.scene,0,n,n+1).length,0)
      lane.steps[n].note=score.scenes[target.scene][0].steps[0].note
      const result=mixer.editQueued(score,[frame],target.scene,0,n,true,'0:0:'+n)
      assert.equal(result,lead<=6?'late':'queued')
      assert.deepEqual(heard,lead<=6?[]:[[0,due]])
    }
  })
}
