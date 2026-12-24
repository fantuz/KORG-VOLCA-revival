'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark'])require('./'+name)
test('Live reserves time only for a first, prepared dense local start on the same clock',()=>{
  const ctx={state:'running',currentTime:.061},score=StudioBenchmark.denseFixture(),next={scene:0,position:0}
  const ports={mode:'internal',buses:[]}
  const t=new StudioTiming()
  function start(owner,extra={},writing=false,s=score){
    if(!extra.alreadyStarted)t.startedClocks.delete(ctx)
    t.select('live')
    return t.begin(ctx,s,next,{...ports,...extra},writing,ctx,owner)
  }
  assert.equal(start(null),.024)
  assert.equal(start({...ctx}),.024)
  for(const p of [{notes:true},{buses:[{}]},{input:{}},{output:{}},{mode:'follow'}])
    assert.equal(start(ctx,p),.024)
  assert.equal(start(ctx,{},true),.024)
  assert.equal(start(ctx,{},false,StudioBenchmark.fixture()),.024)
  assert.equal(start(ctx),.044)
  t.startedClocks.add(ctx)
  assert.equal(start(ctx,{alreadyStarted:true}),.012)
})
test('Intel step 258 remains a single explicit restart after 1,495.2 ms',()=>{
  const {report}=Object.values(require('./reversed-2.31.json').jobs).flat().find(t=>t.report?.restarts)
  const [gap]=report.restartLog.events
  assert.deepEqual([gap.step,gap.gapMs,gap.lateMs],[258,1495.2,243.457])
  const t=new StudioTiming()
  t.firstDue=0
  t.steps=t.sinceRestart=257
  t.wakeGapMs=gap.gapMs
  const due=gap.originalMs/1000,now=due+gap.lateMs/1000
  assert.ok(t.observeStep(due,now))
  const next=t.restartAt(due,now)
  assert.ok(next>now)
  assert.deepEqual(t.restartLog(),{events:[gap],endOffsetMs:278.457})
  assert.ok(!t.observeStep(next+.125,now+.1))
  assert.equal(t.restarts,1)
})
test('rest warning cannot speculate across transport, routing, clock or scene boundaries',()=>{
  const t=new StudioTiming(),score=StudioBenchmark.fixture(true)
  t.sinceRestart=30
  t.wakeGapMs=54
  const pos={position:3,scene:0,step:3}
  const read=(next={},ports=null,writing=false,blocked=false,due=.25)=>
    t.canRead(due,0,score,{...pos,...next},ports,writing,blocked)
  for(const n of [{queued:0},{position:0},{step:0},{resumeBars:[1]}])assert.ok(!read(n))
  assert.ok(!read({},{mode:'internal',buses:[],notes:true}))
  assert.ok(!read({},null,true))
  assert.ok(!read({},null,false,true))
  assert.ok(!read({},null,false,false,.400))
  t.restScene=1
  assert.ok(!read())
  t.restScene=0
  assert.ok(read())
  t.observeVoice(.25,0)
  assert.ok(!read())
  t.restScene=0
  t.wakeGapMs=112
  assert.ok(!read())
})
