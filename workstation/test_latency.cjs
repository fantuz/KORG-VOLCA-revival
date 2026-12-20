'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./latency.js')
require('./project.js')
require('./mix.js')
require('./benchmark.js')

function driftSample(mode='balanced',speed=.6){
  const t=new StudioTiming()
  t.select(mode);t.begin({})
  t.observeStep(1,.96)
  for(let now=0;now<=2000;now+=10)t.wake(now,3,now*speed/1000)
  return t
}

test('repeated drift widens busy local steps only, then releases after one steady sample',()=>{
  const song=StudioBenchmark.denseFixture(true), {steps}=Score.timeline(song)
  for(const mode of ['live','balanced','stage'])for(const speed of [.6,1.35]){
    const t=driftSample(mode,speed)
    assert.match(t.report(),/Persistent clock drift/)
    t.previewNext(song,steps[2])
    assert.equal(t.horizon,t.settings.ahead)
    t.previewNext(song,steps[4])
    assert.equal(t.horizon,mode==='live'?.208:.400)
    t.observeStep(3,2.99)
    assert.equal(t.clockGuards,mode==='stage'?0:1)
    t.previewNext(song,steps[4])
    for(let i=10;i<=1000;i+=10)t.wake(2000+i,4,2*speed+i/1000)
    assert.equal(t.horizon,t.settings.ahead)
    assert.doesNotMatch(t.report(),/Persistent clock drift/)
  }
})

test('the clock comparison rejects disjoint samples, MIDI and note entry',()=>{
  const song=StudioBenchmark.denseFixture(true),{steps}=Score.timeline(song)
  for(const [ports,writing] of [[null,true],[{mode:'internal',buses:[{}]},false],
    [{mode:'internal',input:{}},false],[{mode:'send'},false]]){
    const t=driftSample()
    t.previewNext(song,steps[4])
    t.wake(2010,3,1.21,ports,writing)
    assert.equal(t.horizon,.075)
    assert.equal(t.clockRatio,null)
  }
  for(const ratio of [0,.9,1,1.1]){
    const t=driftSample('balanced',ratio)
    t.previewNext(song,steps[4])
    assert.equal(t.horizon,.075)
  }
  const t=driftSample()
  t.wake(2020,3,.2)
  assert.equal(t.clockRatio,null)
  t.wake(6000,3,.6)
  assert.equal(t.clockRatio,null)
  for(let i=10;i<=1000;i+=10)t.wake(6000+i,3,.6+i/2000)
  assert.equal(t.clockRun,-1)
  for(let i=10;i<=1000;i+=10)t.wake(7000+i,3,1.1+i*.0015)
  assert.equal(t.clockRun,1)
  t.begin({})
  assert.equal(t.clockRun,0)
})

test('a long gap or low setup margin widens Live and Balanced for four timely steps',()=>{
  for(const mode of ['balanced','live']){
    const t=new StudioTiming()
    t.select(mode)
    const clock={}
    const first=t.begin(clock)
    t.wake(0);t.wake(49)
    assert.equal(t.horizon,.075)
    t.wake(99)
    assert.equal(t.horizon,.112)
    assert.equal(t.pressureGuards,1)
    assert.equal(t.startLead,first)
    for(let i=0;i<3;i++)t.observeStep(1,.999)
    assert.equal(t.horizon,.112)
    t.observeStep(1,.999)
    assert.equal(t.horizon,.075)
    t.observeVoice(1,.992)
    assert.equal(t.horizon,.075)
    t.observeVoice(1,.996)
    assert.equal(t.horizon,.112)
    assert.equal(t.pressureGuards,2)
    t.observeVoice(1,1.001)
    assert.equal(t.lateVoices,1)
    assert.equal(t.pressureGuards,2,'multiple voices count as one extension')
    assert.match(t.report(),/112 ms lookahead \(temporary\)/)
    t.reset()
    assert.equal(t.horizon,.112,'resetting statistics does not discard protection')
    assert.equal(t.begin(clock),mode==='live'?.012:.035)
    assert.equal(t.horizon,t.settings.ahead)
    assert.equal(t.pressureGuards,0)
  }
})

// Move the first delayed wake across every ordinary timer position between
// 0 and 1,600 ms. This test is deterministic and never stalls a real timer.
const {steps,secondsAt}=Score.timeline(StudioBenchmark.fixture(),1,1)

// Include every event in the two seven-step scenes plus the six markers.
// Model the reported 176.2 ms gap and the 85.333 ms miss at one possible
// position. Studio 1.9 did not record the actual adjacent callback times.
const band=StudioBenchmark.denseFixture(),markers=StudioBenchmark.fixture()
const workload=Score.timeline(band).steps.map(({position,scene},j)=>{
  const count=band.scenes[scene].reduce((n,part,i)=>
    n+Score.events(part,i,Score.timeAt(band,i,position),7).length,0)
  return count+Score.events(markers.scenes[0][0],0,j,14).length
})
function denseTrace(mode,start,gap,adaptive){
  const t=new StudioTiming()
  t.select(mode)
  const lead=t.begin({})
  let due=lead,j=0,wake=0,stalled=false,last=0
  while(j<steps.length){
    let now=wake/1000
    t.wake(wake,due,now)
    for(let budget=4;budget--&&j<steps.length&&due<now+t.horizon;j++){
      if(t.observeStep(due,now))due=now+t.settings.lead
      last=due
      now+=.002
      for(let i=0;i<workload[j];i++){
        if(!adaptive)t.stepVoices=0 // same events and prior guards, no dense extension
        t.observeVoice(due,now)
      }
      due+=secondsAt(24*(j+1))-secondsAt(24*j)
    }
    if(wake===start){wake+=gap;stalled=true}
    else wake=stalled?wake+t.settings.poll:Math.min(start,wake+t.settings.poll)
  }
  assert.equal(t.steps,14)
  assert.equal(t.voices,173)
  return {late:t.late,restarts:t.restarts,shift:Math.round(1e6*(last-lead-1.75))/1000,
    longest:t.longestWake,bursts:t.denseGuards}
}

test('the dense passage survives a modeled Apple silicon gap without moving the last attack',()=>{
  const old=denseTrace('live',933.133,176.2,false)
  assert.equal(old.longest.marginMs,-85.333)
  assert.equal(old.shift,97.333)
  assert.equal(old.restarts,1)
  const result=denseTrace('live',933.133,176.2,true)
  assert.deepEqual(result,{late:0,restarts:0,shift:0,bursts:2,
    longest:{windowMs:208,nextStep:9,marginMs:39.667}})
})

test('move the same 176.2 ms gap through 41 positions, including outside the dense steps',()=>{
  function totals(mode,adaptive){
    let late=0,restarts=0
    for(let start=0;start<=1600;start+=40){
      const trace=denseTrace(mode,start,176.2,adaptive)
      late+=trace.late
      restarts+=trace.restarts
    }
    return [late,restarts]
  }
  for(const [mode,before,after] of [
    ['live',[40,24],[28,16]],['balanced',[32,13],[21,8]],['stage',[0,0],[0,0]]
  ]){
    assert.deepEqual(totals(mode,false),before)
    assert.deepEqual(totals(mode,true),after)
  }
})

test('a heavy step covers three timely steps without changing lead or Stage',()=>{
  for(const mode of ['live','balanced','stage']){
    const t=new StudioTiming()
    t.select(mode)
    const lead=t.begin({})
    t.observeStep(1,.98)
    for(let i=0;i<15;i++)t.observeVoice(1,.98)
    assert.equal(t.horizon,t.settings.ahead)
    t.observeVoice(1,.98)
    assert.equal(t.startLead,lead)
    assert.equal(t.denseGuards,mode==='stage'?0:1)
    const window=mode==='stage'?.400:.208
    for(let i=0;i<3;i++){
      assert.equal(t.horizon,window)
      t.observeStep(1,.98)
      t.observeVoice(1,.98)
    }
    assert.equal(t.horizon,t.settings.ahead)
    t.wake(0);t.wake(177)
    assert.deepEqual(t.longestWake,{windowMs:t.settings.ahead*1000,nextStep:null,marginMs:null})
    t.begin()
    assert.equal(t.longestWake,null)
    assert.equal(t.denseGuards,0)
    assert.equal(t.horizon,t.settings.ahead)
  }
})
function simulate(mode,gaps,adaptive){
  const t=new StudioTiming()
  t.select(mode)
  if(!adaptive)t.protect=()=>{} // same trace, 1.6 policy without the 112 ms window
  let misses=0,restarts=0,peakWindow=0
  for(let start=0;start<=1600;start+=t.settings.poll){
    t.reset()
    const lead=t.begin({})
    let time=0,next=0,n=0
    while(next<steps.length){
      t.wake(time)
      peakWindow=Math.max(peakWindow,t.horizon)
      while(next<steps.length&&secondsAt(next*24)+lead<time/1000+t.horizon){
        t.observeStep(secondsAt(next++*24)+lead,time/1000)
      }
      time+=time>=start&&n<gaps.length?gaps[n++]:t.settings.poll
    }
    misses+=t.late;restarts+=t.restarts
  }
  return [misses,restarts,peakWindow]
}
test('consecutive timer gaps miss fewer deadlines while healthy wakes keep their normal window',()=>{
  for(const [mode,normal,first,before,after] of [
    ['live',.036,74,42,26],['balanced',.075,7,9,0]
  ]){
    assert.deepEqual(simulate(mode,[],true),[0,0,normal])
    assert.equal(simulate(mode,[86],false)[0],first)
    assert.equal(simulate(mode,[86],true)[0],first,'a single surprise stall is not predictable')
    assert.deepEqual(simulate(mode,[55,86],false),[before,0,.075])
    assert.deepEqual(simulate(mode,[55,86],true),[after,0,.112])
  }
})

test('Stage keeps a fixed window under pressure and leaves other modes available',()=>{
  const t=new StudioTiming(),clock={}
  t.select('stage')
  assert.deepEqual(t.settings,{warmup:.400,coldLead:.100,lead:.100,ahead:.400,poll:20})
  assert.equal(t.begin(clock),.100)
  t.wake(0);t.wake(326.8)
  t.observeVoice(1,.999)
  t.observeStep(1,1.001)
  assert.equal(t.horizon,.400)
  assert.equal(t.wakeGuards,0)
  assert.equal(t.pressureGuards,0)
  assert.match(t.report(),/^Stage · 400 ms lookahead/)
  assert.match(t.report(),/100.0 ms start lead/)
  assert.doesNotMatch(t.report(),/temporary|extensions/)
  assert.equal(t.begin(clock),.100)
  t.select('live')
  assert.equal(t.begin(clock),.012)
  t.select('balanced')
  assert.equal(t.horizon,.075)
})

// Give all three modes exactly the same gap placements. A 40 ms stride is an
// integer multiple of both poll intervals. Model a 2 ms setup per step, one
// voice on its downbeat, four steps per callback, and real transport re-timing.
function stallSweep(mode,map,gap){
  const totals={late:0,restarts:0,lateVoices:0}
  for(let start=0;start<=1600;start+=40){
    const timing=new StudioTiming()
    timing.select(mode)
    let when=timing.begin({}),next=0
    for(let wake=0;next<32;wake+=wake===start?gap:timing.settings.poll){
      timing.wake(wake)
      let now=wake/1000
      for(let queued=0;queued<4&&next<32&&when<now+timing.horizon;queued++){
        if(timing.observeStep(when,now))when=now+timing.settings.lead
        now+=.002
        timing.observeVoice(when,now)
        when+=map.loopTime((next+1)*24)-map.loopTime(next*24)
        next++
      }
    }
    assert.equal(timing.steps,32)
    assert.ok(Math.abs(timing.maxGapMs-gap)<1e-8)
    for(const key of Object.keys(totals))totals[key]+=timing[key]
  }
  return totals
}

test('Stage bridges the observed 326.8 ms gap across the tempo map and at 240 BPM',()=>{
  const fast=Score.make()
  fast.bpm=240
  for(const map of [Score.timeline(StudioBenchmark.fixture(),1,1),Score.timeline(fast)]){
    for(const mode of ['live','balanced']){
      assert.deepEqual(stallSweep(mode,map,326.8),{late:41,restarts:41,lateVoices:0})
    }
    assert.deepEqual(stallSweep('stage',map,326.8),{late:0,restarts:0,lateVoices:0})
    const longer=stallSweep('stage',map,500)
    assert.ok(longer.late>0&&longer.restarts>0)
  }
})

test('the first internal transport start is protected once per clock, even after recorder warm-up',()=>{
  const t=new StudioTiming(),a={currentTime:2},b={currentTime:0}
  t.select('live')
  t.begin(null) // external MIDI only
  assert.equal(t.begin(a),.024)
  assert.equal(t.startLead,.024)
  assert.equal(t.settings.lead,.012)
  assert.match(t.report(),/36 ms lookahead/)
  t.reset()
  assert.equal(t.begin(a),.012)
  assert.equal(t.begin(b),.024)
  assert.equal(t.begin(a),.012)
  t.select('balanced')
  assert.equal(t.begin(a),.035)
  assert.equal(t.begin(b),.035)
  const c={}
  assert.equal(t.begin(c),.035)
  t.select('live')
  assert.equal(t.begin(c),.012)
})

test('voice setup overrun is visible even when step scheduling met its deadline',()=>{
  const t=new StudioTiming()
  t.select('live')
  const lead=t.begin({})
  t.observeStep(1+lead,1)
  t.observeVoice(1+lead,1.032)
  t.observeVoice(1+lead+.06,1.036)
  t.observeVoice(1.2,1.2)
  t.observeVoice(NaN,1)
  t.observeVoice(1,Infinity)
  assert.equal(t.late,0)
  assert.equal(t.restarts,0)
  assert.equal(t.voices,3)
  assert.equal(t.lateVoices,1)
  assert.ok(Math.abs(t.firstMarginMs+8)<1e-6)
  assert.equal(t.minMarginMs,t.firstMarginMs)
  assert.match(t.report(),/24.0 ms start lead · 0\/1 late steps/)
  assert.match(t.report(),/1\/3 late voice setups · Minimum margin -8.0 ms/)
  t.reset()
  assert.equal(t.minMarginMs,null)
  assert.equal(t.firstMarginMs,null)
  assert.equal(t.lateVoices,0)
  assert.equal(t.voices,0)
  assert.doesNotMatch(t.report(),/margin|voice setups/)
})

test('slow timer callbacks widen Live scheduling before a missed note without changing lead',()=>{
  const t=new StudioTiming()
  t.select('live')
  for(const now of [100,108,116,140])t.wake(now)
  assert.equal(t.late,0)
  assert.equal(t.horizon,.075)
  assert.equal(t.wakeGuards,1)
  assert.equal(t.p95GapMs,24)
  assert.equal(t.settings.lead,.012)
  for(let n=0;n<8;n++)t.observeStep(1,.98)
  assert.equal(t.horizon,.036)
  t.wake(175)
  assert.equal(t.wakeGuards,2)
  for(let n=1;n<=130;n++)t.wake(175+n*8)
  assert.equal(t.p95GapMs,8)
  assert.equal(t.maxGapMs,35)
  t.begin()
  assert.equal(t.p95GapMs,null)
  t.select('balanced')
  t.wake(0);t.wake(31)
  assert.equal(t.wakeGuards,0)
})
test('live shortens first lead and edit lookahead while retaining positive scheduling margin',()=>{
  const t=new StudioTiming()
  assert.equal(t.mode,'balanced')
  const safe=t.settings
  assert.equal(safe.warmup,.4)
  assert.equal(safe.lead,.035)
  assert.equal(t.horizon,.075)
  t.select('live')
  const live=t.settings
  assert.ok(live.warmup<safe.warmup&&live.lead<safe.lead&&live.ahead<safe.ahead)
  assert.ok(live.ahead>live.lead&&live.ahead>live.poll*3/1000)
  assert.throws(()=>t.select('unknown'))
  assert.equal(t.mode,'live')
})

test('late work widens the live window for 32 steps, stalls re-anchor without catch-up bursts',()=>{
  const t=new StudioTiming()
  t.select('live')
  assert.equal(t.observeStep(1,1.001),false)
  assert.equal(t.horizon,.075)
  for(let i=0;i<31;i++)t.observeStep(2,1.99)
  assert.equal(t.horizon,.075)
  assert.match(t.report(),/temporary/)
  t.observeStep(2,1.99)
  assert.equal(t.horizon,.036)
  t.stamp(1,1,1200)
  assert.equal(t.observeStep(1,1.0625),true)
  assert.equal(t.origin,null)
  assert.match(t.report(),/2\/34 late steps · worst 62.5 ms/)
  assert.equal(t.restarts,1)
  t.begin()
  assert.equal(t.horizon,.036)
})

test('MIDI timestamps reject past deadlines, smooth clock quantization and rebase after suspension',()=>{
  const t=new StudioTiming()
  assert.equal(t.stamp(1.035,1,1500),1535)
  assert.equal(t.stamp(1.16,1.125,1628),1660.25)
  assert.equal(t.stamp(1.285,1.25,1747),1785)
  assert.equal(t.stamp(1.1,1.375,1875),1875)
  assert.equal(t.stamp(2.035,2,5000),5035)
  t.reset()
  assert.equal(t.origin,3000,'resetting diagnostics keeps active clock alignment')
  t.begin()
  assert.equal(t.origin,null)
})

test('MIDI event delivery samples are bounded, exclude incompatible clock origins and label absent estimates',()=>{
  const t=new StudioTiming()
  for(const value of [NaN,Infinity,undefined,-1,20000,10])t.observeInput(value,15000)
  assert.equal(t.delivery.length,0)
  for(let i=0;i<130;i++)t.observeInput(15000-i,15000)
  assert.equal(t.delivery.length,128)
  assert.match(t.report({sampleRate:48000,baseLatency:.003}),/48000 Hz · Browser base 3.0 ms · Output estimate n\/a/)
  assert.match(t.report(),/handler p95 123.0 ms \(128\)/)
  t.reset()
  assert.doesNotMatch(t.report(),/p95/)
})

test('a gain edit updates its own bus without rescheduling all 23 channel strips',()=>{
  const score=Score.make(true),writes=[]
  const param=()=>({setTargetAtTime(value){writes.push([this,value])}})
  const gain=()=>({gain:param()})
  const graph=Object.assign(Object.create(StudioMix.prototype),{
    ctx:{currentTime:1},targets:new Map(),master:gain(),clean:gain(),drive:gain(),
    feedback:gain(),wet:gain(),delay:{delayTime:param()},
    parts:score.mix.map(()=>({input:gain(),send:gain(),pan:{pan:param()}}))
  })
  graph.update(score,true)
  score.mix[1].level=42
  graph.update(score)
  const delay=[graph.delay.delayTime,Score.duration(score)*3]
  assert.deepEqual(writes,[delay,[graph.parts[1].input.gain,.42]])
  writes.length=0
  score.mix[1].mute=true
  graph.update(score)
  assert.deepEqual(writes,[delay,[graph.parts[1].input.gain,0]])
  writes.length=0
  graph.update(score)
  assert.deepEqual(writes,[delay])
})

// One full 7.5-second sustained take, with two observed Mac gap lengths
// repeated on a synthetic cadence. Each step takes 2 ms to build. Assume
// every voice has the earliest possible deadline on its step.
const markerSong=StudioBenchmark.fixture(true),loadSong=StudioBenchmark.denseFixture(true)
const markerMap=Score.timeline(markerSong),loadMap=Score.timeline(loadSong)
const counts=loadMap.steps.map(({scene,position},j)=>{
  const background=loadSong.scenes[scene].reduce((n,part,i)=>
    n+Score.events(part,i,Score.timeAt(loadSong,i,position),7).length,0)
  const probe=markerMap.steps[j]
  return background+Score.events(markerSong.scenes[probe.scene][0],0,probe.position,14).length
})
function sustainedSweep(mode,protect){
  const sums={late:0,restarts:0,lateVoices:0,early:0}
  for(let start=0;start<600;start+=40){
    const t=new StudioTiming()
    t.select(mode)
    let due=t.begin({}),wake=0,j=0,stall=0
    while(j<counts.length){
      let now=wake/1000
      t.wake(wake,due,now)
      if(!protect)t.burstUntil=null // Studio 2.0 still uses the dense extension
      for(let budget=4;budget--&&j<counts.length&&due<now+t.horizon;j++){
        if(due-now>.112)sums.early++
        if(t.observeStep(due,now))due=now+t.settings.lead
        now+=.002
        for(let n=0;n<counts[j];n++)t.observeVoice(due,now)
        due+=markerMap.secondsAt(24*(j+1))-markerMap.secondsAt(24*j)
      }
      const next=stall<11?start+stall*600:Infinity
      if(wake===next)wake+=(stall++%2?176.2:123.5)
      else wake=Math.min(next,wake+t.settings.poll)
    }
    assert.equal(stall,11)
    assert.equal(t.voices,688)
    assert.equal(t.steps,56)
    for(const k of ['late','restarts','lateVoices'])sums[k]+=t[k]
  }
  return sums
}

test('sustained synthetic load over 15 phase offsets protects Live and Balanced, leaving Stage fixed',()=>{
  for(const [mode,prior,current] of [
    ['live',[27,4,297,395],[12,3,103,667]],
    ['balanced',[22,0,305,396],[7,0,79,667]],
    ['stage',[0,0,0,825],[0,0,0,825]]
  ]){
    const totals=([late,restarts,lateVoices,early])=>({late,restarts,lateVoices,early})
    assert.deepEqual(sustainedSweep(mode,false),totals(prior))
    assert.deepEqual(sustainedSweep(mode,true),totals(current))
  }
})

test('only recurring slow wakes extend the window, for one interval plus a poll up to one second',()=>{
  for(const mode of ['live','balanced']){
    const t=new StudioTiming()
    t.select(mode)
    const lead=t.begin({})
    t.wake(0)
    t.wake(80)
    t.wake(160)
    assert.equal(t.horizon,.112)
    t.wake(270)
    assert.equal(t.horizon,.208)
    assert.equal(t.burstGuards,1)
    assert.match(t.report(),/1 repeated-gap extension/)
    const end=380+t.settings.poll
    for(let time=280;time<end;time+=8)t.wake(time)
    assert.equal(t.horizon,.208)
    t.wake(end)
    assert.equal(t.horizon,.112)
    assert.equal(t.startLead,lead)
    t.wake(1800)
    assert.equal(t.horizon,.112,'previous delay too old')
    t.wake(2800)
    assert.equal(t.horizon,.208)
    assert.equal(t.burstUntil,3800)
    t.wake(2900)
    assert.equal(t.burstUntil,3800,'a shorter interval does not end existing protection')
    t.reset()
    assert.equal(t.burstGuards,0)
    assert.equal(t.horizon,.208)
    t.begin()
    assert.equal(t.horizon,t.settings.ahead)
    t.wake(3000);t.wake(3110)
    assert.equal(t.horizon,.112,'a new transport does not reuse old gaps')
  }
  const stage=new StudioTiming()
  stage.select('stage')
  for(const time of [0,50,146,400])stage.wake(time)
  assert.equal(stage.burstGuards,0)
  assert.equal(stage.horizon,.4)
})
