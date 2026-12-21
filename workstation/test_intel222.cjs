// Reproduce the scheduling budget of Intel 2.21 with independent wall and
// audio clocks. Prior polls and the cost of unreported voices are modeled.
'use strict'
const assert=require('node:assert/strict')
for(const name of ['project','latency','benchmark','long_rehearsal'])require('./'+name)
const minutes=require('./rehearsals-2.21.json')
const restarts=require('./clock-restarts-2.21.json')
const {trials}=require('./intel-probes-2.21.json')
const gap=trials.find(t=>t.edition==='Studio 2.21'&&t.live?.maxGapMs===307).live
const missed=r=>({step:r.late[0].step,mode:r.mode,rate:r.rate,wakeMs:r.late[0].wakeMs,
  stepMs:r.late[0].stepMs,late:r.late})
const cases=[
  ...restarts.filter(t=>t.host==='macos-15-intel'&&t.edition==='2.21'&&t.report?.lateVoices)
    .map(t=>missed(t.report)),
  {step:gap.longestWake.nextStep,mode:'live',rate:gap.rate,wakeMs:gap.maxGapMs,
    stepMs:gap.longestWake.marginMs,late:[]},
  ...minutes.filter(t=>t.host.includes('Intel')&&t.report.lateVoices)
    .map(t=>missed(t.report)).sort((a,b)=>a.step-b.step)
]

// This function is also evaluated directly on both browser editions.
function replay({step,mode,rate,wakeMs,stepMs,late,quantum=50,phase=0}){
  const session=StudioLongRehearsal.session(mode,8)
  const band=session.repeat(StudioBenchmark.denseFixture(true))
  const markers=session.repeat(StudioBenchmark.fixture(true))
  const load=Score.timeline(band),map=Score.timeline(markers)
  const clock=new StudioTiming()
  clock.select(mode)
  const lead=clock.begin({},band,load.steps[0])
  const due=i=>lead+map.secondsAt(i*24)
  const ms=s=>+(s*1000).toFixed(3)
  const deadline=due(step-1),block=128/rate
  const end=step===2?64*block:deadline-stepMs/1000
  const start=step===2?quantum*block:end-wakeMs/1000
  const gapWall=start*1000+wakeMs
  const targets=new Map(late.map(e=>[e.voice,e]))
  let windowMs,entryMs,marginMs=Infinity,voices=0,matched=0
  function poll(audio,wall){
    clock.wake(wall,due(clock.steps),audio)
    for(let count=4;count--&&clock.steps<step&&due(clock.steps)<audio+clock.horizon;){
      const i=clock.steps,target=i+1===step,at=due(i)
      if(target){
        windowMs=ms(clock.horizon)
        entryMs=ms(at-audio)
      }
      if(clock.observeStep(at,audio))throw Error('Unexpected simulated restart')
      const entry=audio
      for(const [score,s] of [[band,load.steps[i]],[markers,map.steps[i]]]){
        for(const [k,part] of score.scenes[s.scene].entries()){
          const n=Score.timeAt(score,k,s.position)
          if(n===null)continue
          for(const hit of Score.events(part,k,n,n+1,{linked:score.linked})){
            const when=lead+map.secondsAt(24*i+hit.offset)
            if(target){
              const event=targets.get(++voices)
              if(event){
                if(event.track!==k+1||event.note!==hit.note||event.offsetTicks!==hit.offset||
                  event.dueMs!==ms(when-lead)||event.step!==step||event.stepMs!==stepMs||
                  event.wakeMs!==wakeMs||score!==band)throw Error('Unexpected source voice')
                matched++
                // The observed cost is relative to entry into this step.
                // Offset notes retain their own deadline. Earlier unsaved
                // voices use the last known timestamp, initially zero cost.
                audio=entry+(event.readyMs-ms(at-lead)+stepMs)/1000
              }
              marginMs=Math.min(marginMs,ms(when-audio))
            }
            clock.observeVoice(when,audio)
          }
        }
      }
      clock.previewNext(band,load.steps[clock.steps])
      // At step 187 the trace had 108.904 ms on entry. Model the old 112 ms
      // pressure window so setup costs, not a later poll, cause the miss.
      if(step===187&&clock.steps===186)clock.protect()
    }
  }
  if(step===2){
    for(let q=0;q<quantum;q+=2)poll(q*block,q*block*1000)
  }else{
    poll(0,0)
    for(let stamp=clock.settings.poll+phase;stamp<1000*start;stamp+=clock.settings.poll)
      poll(stamp/1000,stamp)
  }
  poll(start,start*1000)
  const before=clock.steps===step
  if(!before)poll(end,gapWall)
  if(clock.steps!==step||matched!==late.length)throw Error('Incomplete replay')
  return {step,mode,wakeMs,priorMs:ms(deadline-start),returnMs:ms(deadline-end),
    before,windowMs,entryMs,marginMs,voices,misses:clock.lateVoices,restarts:clock.restarts}
}
function verify(r,baseline){
  assert.equal(r.restarts,0)
  const expected=baseline?{2:3,30:0,89:9,187:3,277:9}[r.step]:0
  assert.equal(r.misses,expected)
  assert.equal(r.marginMs<0,expected>0)
  if(r.step===30){
    assert.equal(r.windowMs,288)
    assert.equal(r.entryMs,18.938)
  }else if(baseline){
    assert.equal(r.before,false)
    assert.equal(r.marginMs,({2:-4.26,89:-56.632,187:-53.636,277:-61.488})[r.step])
  }else{
    assert.equal(r.before,true)
    assert.equal(r.windowMs,r.step===2?75:208)
    assert.ok(r.marginMs>0)
  }
}
module.exports={cases,replay,verify}
if(require.main===module){
  const test=require('node:test')
  test('reported Intel gaps and setup durations retain every deadline across neighboring polls',()=>{
    assert.deepEqual(cases.map(c=>c.step),[2,2,30,89,187,277])
    for(const c of cases){
      assert.equal(c.rate,44100)
      if(c.step===2){
        for(const quantum of [49,50,51])verify(replay({...c,quantum}),false)
      }else for(let phase=0;phase<(c.mode==='live'?8:20);phase++)verify(replay({...c,phase}),false)
    }
  })
  const score=StudioBenchmark.denseFixture(true),steps=Score.timeline(score).steps
  function add(t,count){
    t.observeStep(1,.9)
    for(let i=0;i<count;i++)t.observeVoice(1,.9)
  }
  const routes=[null,{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'follow'},{mode:'send'}]
  function switchRoute(t,flags){
    t.wake(8,1,.9,{mode:'internal',buses:[],...flags},!flags)
  }
  test('only a dense local start gains a one-step minimum and routes release it immediately',()=>{
    function open(next=steps[1]){
      const t=new StudioTiming()
      t.select('live')
      assert.equal(t.begin({},score,steps[0]),.044)
      t.wake(0)
      add(t,12)
      t.previewNext(score,next)
      return t
    }
    const t=open()
    assert.equal(t.horizon,.075)
    add(t,3)
    t.previewNext(score,steps[2])
    assert.equal(t.horizon,.036)
    assert.equal(t.followGuards,1)
    for(const flags of routes){
      const s=open()
      switchRoute(s,flags)
      assert.equal(s.horizon,.036)
    }
    const priority=open()
    priority.protect()
    assert.equal(priority.horizon,.112)
    priority.restartAt(1,1.1)
    assert.equal(priority.followOpening,false)
    for(const next of [steps[8],{...steps[1],queued:3},{...steps[1],resumeBars:[{}]}])
      assert.equal(open(next).horizon,.036)
  })
  test('only early nine-attack clusters after a pair keep the 208 ms window',()=>{
    function pair(mode,following,chord){
      const t=new StudioTiming()
      t.select(mode)
      t.begin({})
      t.wake(0)
      add(t,20)
      t.previewNext(score,steps[6])
      add(t,23)
      for(let k=1;k<following;k++)add(t,3)
      t.previewNext(score,chord)
      return t
    }
    for(const mode of ['balanced','live']){
      for(const n of [4,5]){
        const active=pair(mode,n,steps[4])
        assert.equal(active.horizon,.208)
        add(active,9)
        assert.equal(active.chordGuards,1)
        // Step 4 has nine voices but one arrives at tick 12.
        assert.equal(pair(mode,n,steps[3]).horizon,active.settings.ahead)
        for(const flags of routes){
          const s=pair(mode,n,steps[4])
          switchRoute(s,flags)
          assert.equal(s.horizon,s.settings.ahead)
        }
      }
      const expired=pair(mode,6,steps[4])
      assert.equal(expired.horizon,expired.settings.ahead)
    }
  })
}
