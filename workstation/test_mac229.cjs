'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
for(const f of ['project','latency','mix','benchmark'])require('./'+f)
const dense=StudioBenchmark.denseFixture(),sparse=StudioBenchmark.fixture()
const steps=Score.timeline(dense).steps,markers=Score.timeline(sparse)
const local={mode:'internal',buses:[]}
const routes=[{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},null]
const apple=require('./timing-2.28.json').jobs.find(j=>j.short[0].host==='Apple silicon').incidents[0]
const intel=require('./intel-2.28.json').restarts.find(r=>r.runtime==='chromium').restartLog
const round=x=>Math.round(x*1000)/1000

// Only the final gap, step margin, worst voice margin and 112 ms window
// were recorded in the old short probe. Model a steady audio clock, one
// earlier 54 ms wake and a shared setup cost for step four. Use every
// offset in the actual backing score, including the off-grid ninth hit.
function replay(phase,legacy=false){
  const t=new StudioTiming()
  const lead=t.begin({},dense,steps[0])
  if(legacy)t.earlyScene=null
  const due=i=>lead+markers.secondsAt(i*24)
  const end=due(3)*1000-apple.longestWake.marginMs
  const prior=end-apple.maxGapMs,cost=apple.longestWake.marginMs-apple.minMarginMs
  let i=0
  function pump(ms){
    const now=ms/1000
    t.wake(ms,due(i),now)
    for(let budget=4;budget--&&i<=3&&t.canRead(due(i),now,dense,steps[i]);i++){
      assert.equal(t.observeStep(due(i),now),false)
      const {scene,position}=steps[i]
      for(const [k,lane] of dense.scenes[scene].entries()){
        const n=Score.timeAt(dense,k,position)
        if(n===null)continue
        for(const hit of Score.playEvents(dense,scene,k,n,n+1))
          t.observeVoice(lead+markers.secondsAt(i*24+hit.offset),now+(i===3?cost/1000:0))
      }
      t.previewNext(dense,steps[i+1])
    }
  }
  pump(0);pump(54)
  for(let ms=74+phase;ms<prior;ms+=20)pump(ms)
  pump(prior);pump(end)
  assert.equal(i,4)
  return t
}

test('2.28 step four replay covers all eight late backing attacks over twenty poll phases',()=>{
  assert.deepEqual([apple.mode,apple.longestWake.nextStep,apple.maxGapMs,apple.minMarginMs],
    ['balanced',4,166.7,-37.167])
  for(let phase=0;phase<20;phase++){
    const old=replay(phase,true),current=replay(phase)
    assert.deepEqual(old.longestWake,apple.longestWake)
    assert.deepEqual([old.lateVoices,round(old.minMarginMs),old.restarts],[8,-37.167,0])
    const [miss]=old.lateHistory
    assert.deepEqual([miss.step,miss.voices,miss.minimumMs,miss.wakes.length],[4,8,-37.167,4])
    assert.equal(miss.wakes.at(-1).marginMs,-26.5)
    assert.deepEqual([current.earlyChordSteps,current.lateVoices,current.restarts],[1,0,0])
    assert.equal(current.voices,old.voices)
    assert.ok(current.minMarginMs>0)
  }
})

test('only busy steps two through five of a cold local Balanced opening share the reserve',()=>{
  const start=()=>{
    const t=new StudioTiming()
    t.begin({},dense,steps[0])
    t.observeStep(.128,0)
    return t
  }
  const t=start()
  for(const i of [1,2,3,4,5]){
    t.previewNext(dense,steps[i])
    assert.equal(t.earlyChord,i===3||i===4)
    assert.equal(t.horizon,i<=2?.075:.208)
    t.observeStep(i,i-.1)
  }
  assert.equal(t.earlyChordSteps,2)
  for(const flags of routes){
    const s=start()
    s.previewNext(dense,steps[3])
    assert.equal(s.horizon,.208)
    s.wake(10,2,1,{...local,...flags},!flags)
    assert.equal(s.horizon,.075)
  }
  for(const extra of [{queued:1},{scene:1},{step:0},{resumeBars:[1]}]){
    const s=start()
    s.previewNext(dense,{...steps[3],...extra})
    assert.equal(s.earlyChord,false)
  }
  const muted=Score.clone(dense)
  muted.mix[0].solo=true
  const s=start()
  s.previewNext(muted,steps[3])
  assert.equal(s.horizon,.075)
  s.reset()
  s.previewNext(dense,steps[3])
  assert.equal(s.earlyChord,false)
})

function beforeRest(){
  const t=new StudioTiming()
  t.select('live');t.begin({},sparse,markers.steps[0])
  for(let n=0;n<10;n++)t.observeStep(markers.secondsAt(n*24),markers.secondsAt(n*24))
  t.wake(0);t.wake(25)
  assert.equal(t.horizon,.075)
  return t
}
test('a warned Live scheduler prepares Intel rest 11 without advancing the following attack',()=>{
  const due=i=>markers.secondsAt(i*24)
  for(const legacy of [true,false]){
    const t=beforeRest()
    let wall=25,i=10
    for(const row of intel.wakes[0]){
      const now=due(10)-row.marginMs/1000
      wall+=row.gapMs
      t.wake(wall,due(i),now)
      while(i<=11&&t.canRead(due(i),now,sparse,markers.steps[i],null,false,legacy)){
        if(t.observeStep(due(i),now))t.restartAt(due(i),now)
        if(i===11){
          assert.equal(round(1000*(due(i)-now)),26.313)
          t.observeVoice(due(i),now+.026)
        }
        i++
      }
    }
    if(legacy){
      assert.equal(t.restarts,1)
      assert.equal(t.restartLog().endOffsetMs,intel.endOffsetMs)
    }else{
      assert.equal(i,12)
      assert.deepEqual([t.restCoverSteps,t.restarts,t.lateVoices,t.voices],[1,0,0,1])
    }
  }
})

test('rest checks respect immediate edits, MIDI, overdubs, launch boundaries and clicks',()=>{
  const t=beforeRest(),song=Score.clone(sparse)
  const read=(extra={},flags={},blocked=false)=>t.canRead(1,.904,song,{...markers.steps[10],...extra},
    {...local,...flags},!flags,blocked)
  for(const flags of routes)assert.equal(read({},flags),false)
  for(const extra of [{step:0},{position:0},{queued:1},{resumeBars:[{}]}])assert.equal(read(extra),false)
  assert.equal(read({}, {},true),false)
  song.scenes[0][0].steps[10].note=47
  assert.equal(read(),false)
  song.scenes[0][0].steps[10].note=null
  assert.equal(read(),true)
  assert.equal(t.restCoverSteps,1)
  t.guard=0
  assert.equal(read(),false)
})

test('late history groups voices, bounds snapshots and clears across transports',()=>{
  const t=new StudioTiming()
  for(let i=0;i<12;i++){
    t.wake(i*100,i,i-.01)
    t.observeStep(i,i-.01)
    for(const ms of [1,7,3])t.observeVoice(i,i+ms/1000)
  }
  assert.equal(t.lateVoices,36)
  assert.equal(t.lateHistory.length,8)
  for(const [i,h] of t.lateHistory.entries()){
    assert.deepEqual(Object.keys(h),['step','voices','minimumMs','wakes'])
    assert.deepEqual([h.step,h.voices,h.minimumMs,h.wakes.length,h.wakes.at(-1).nextStep],
      [i+1,3,-7,Math.min(4,i+1),i+1])
  }
  assert.match(t.report(),/First late voices at step 1/)
  t.begin({})
  assert.deepEqual(t.lateHistory,[])
})

test('Live Play can wake at either cold audio threshold and still requires actual clock progress',async()=>{
  for(const [score,dense,target] of [[denseFixture(),true,.04],[sparse,false,.06]]){
    const ctx={currentTime:0,state:'running'},t=new StudioTiming()
    assert.equal(t.playTarget(ctx,local,false,dense),null)
    t.select('live')
    for(const flags of routes)assert.equal(t.playTarget(ctx,{...local,...flags},!flags,dense),null)
    assert.equal(t.playTarget(ctx,local,false,dense),target)
    const first=Score.timeline(score).steps[0],gate=t.startupGate(ctx,score,first,local)
    const cue={}
    const poll=t.startupPoll(null,cue)
    cue.onended()
    await poll
    assert.equal(gate(),null)
    ctx.currentTime=target-.009
    assert.equal(t.recordPoll(ctx,1,target),4)
    assert.equal(t.recordPoll(ctx,0,target),8)
    ctx.currentTime=target
    assert.equal(gate().targetMs,target*1000)
    const lead=t.begin(ctx,score,first,local)
    assert.equal(round((ctx.currentTime+lead)*1000),84)
    assert.equal(t.playTarget(ctx,local,false,dense),null)
  }
  function denseFixture(){return StudioBenchmark.denseFixture()}
})
