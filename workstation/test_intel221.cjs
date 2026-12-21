// Node and browser share this controlled replay. The 2.20 desktop preserved
// step entry, the wake interval, and the elapsed times of four late voices.
// The preceding poll positions assume a one-to-one audio clock.
'use strict'
const assert=require('node:assert/strict')
for(const name of ['project','latency','benchmark','long_rehearsal'])require('./'+name)
const take=require('./intel-apps-2.20.json').desktop.find(row=>
  row.version==='2.20.0'&&row.report.late.some(hit=>hit.step===415))
const events=take.report.late.filter(hit=>hit.step===415)

function replay415({events,phase=0}){
  const rehearsal=StudioLongRehearsal.session('live',8)
  const band=rehearsal.repeat(StudioBenchmark.denseFixture(true))
  const markers=rehearsal.repeat(StudioBenchmark.fixture(true))
  const map=Score.timeline(markers),load=Score.timeline(band)
  const t=new StudioTiming()
  t.select('live')
  const lead=t.begin({},band,load.steps[0]),first=events[0]
  const deadline=lead+map.secondsAt((first.step-1)*24)
  const gapEnd=deadline-first.stepMs/1000
  const gapStart=gapEnd-first.wakeMs/1000
  const ms=s=>+(s*1000).toFixed(3)
  const setup=events.map(e=>+(e.readyMs-e.dueMs+e.stepMs).toFixed(3))
  let now=0,entryMs,windowMs,marginMs,voices=0,attacks=0,misses=0,protectedBeforeGap
  function poll(){
    const due=i=>lead+map.secondsAt(24*i)
    t.wake(now*1000,due(t.steps),now)
    for(let budget=4;budget--&&t.steps<map.steps.length&&due(t.steps)<now+t.horizon;){
      const i=t.steps,when=due(i),entry=now,target=i+1===first.step
      if(target){
        windowMs=ms(t.horizon)
        entryMs=ms(when-entry)
        protectedBeforeGap=entry<=gapStart
      }
      if(t.observeStep(when,now))throw Error('Unexpected restart in step 415 control')
      for(const [score,step] of [[band,load.steps[i]],[markers,map.steps[i]]]){
        for(const [k,part] of score.scenes[step.scene].entries()){
          const n=Score.timeAt(score,k,step.position)
          if(n===null)continue
          for(const hit of Score.events(part,k,n,n+1,{linked:score.linked})){
            if(target){
              const e=events[voices]
              if(e.voice!==voices+1||e.track!==k+1||hit.note!==e.note||hit.offset!==e.offsetTicks||
                (score===markers)!==(e.source==='probe'))throw Error('Archived voice order changed')
              now=entry+setup[voices++]/1000
              marginMs=ms(when-now)
              if(marginMs<0)misses++
            }
            if(score===markers)attacks++
            t.observeVoice(lead+map.secondsAt(i*24+hit.offset),now)
          }
        }
      }
      t.previewNext(band,load.steps[t.steps])
    }
  }
  let gap=false
  while(t.steps<map.steps.length){
    if(now>61)throw Error('Scheduling did not finish')
    poll()
    if(now===gapStart){now=gapEnd;gap=true}
    else now=Math.min(gap?Infinity:gapStart,now+(t.steps===1&&!now?8+phase:8)/1000)
  }
  return {phase,windowMs,entryMs,marginMs,protectedBeforeGap,voices,misses,attacks,
    total:t.voices,steps:t.steps,lateVoices:t.lateVoices,restarts:t.restarts,maxGapMs:+t.maxGapMs.toFixed(3)}
}

module.exports={replay415,events}
if(require.main===module){
  const test=require('node:test')
  test('a step 415 wake can be covered before the gap at eight simulated poll phases',()=>{
    assert.deepEqual([take.job,take.report.rate,events.length],[156425397761,44100,4])
    for(const e of events)assert.deepEqual([e.stepMs,e.wakeMs,e.dueMs],[-15.546,262.2,55500])
    for(let phase=0;phase<8;phase++){
      const r=replay415({events,phase})
      assert.deepEqual([r.windowMs,r.voices,r.misses,r.attacks,r.total,r.steps,r.lateVoices,
        r.restarts,r.maxGapMs],[288,4,0,160,5504,448,0,0,262.2])
      assert.ok(r.protectedBeforeGap&&r.marginMs>0)
    }
  })

  const song=StudioBenchmark.denseFixture(true),steps=Score.timeline(song).steps
  function chord(t,n=20){
    t.observeStep(1,.8)
    for(let i=0;i<n;i++)t.observeVoice(1,.8)
  }
  function arm(mode='live',n=20,score=song,next=steps[6],ports=null,writing=false){
    const t=new StudioTiming()
    t.select(mode);t.begin({});t.wake(0)
    chord(t,n);t.previewNext(score,next,ports,writing)
    return t
  }
  test('the second large local step and two following steps gain headroom only in Live',()=>{
    const t=arm()
    assert.equal(t.horizon,.288)
    chord(t,23);t.previewNext(song,steps[7])
    assert.equal(t.horizon,.288)
    chord(t,12);t.previewNext(song,steps[8])
    assert.equal(t.horizon,.288)
    chord(t,3);t.previewNext(song,steps[9])
    assert.equal(t.horizon,.208)
    assert.match(t.report(),/3 steps protected after paired rolls/)
    assert.equal(arm('live',15).horizon,.208)
    assert.equal(arm('balanced').horizon,.208)
    assert.equal(arm('stage').horizon,.4)
    const slow=arm()
    slow.wake(220,1,.8)
    assert.equal(slow.horizon,.4,'never shorten an existing warning')
    const silent=Score.clone(song)
    for(const mix of silent.mix)mix.level=0
    for(const [score,next] of [[silent,steps[6]],[song,steps[1]],[song,{...steps[6],queued:2}],
        [song,{...steps[6],resumeBars:[{}]}]])
      assert.equal(arm('live',20,score,next).horizon,.208)
    for(const flags of [null,{notes:true},{input:{}},{output:{}},{buses:[{}]},{mode:'follow'},{mode:'send'}]){
      const io={mode:'internal',buses:[],...flags}
      assert.equal(arm('live',20,song,steps[6],io,!flags).horizon,.208)
      const switched=arm()
      switched.wake(8,1,.8,io,!flags)
      assert.equal(switched.horizon,.208)
    }
    const start=arm()
    start.begin({})
    assert.equal(start.horizon,.036)
    const stall=arm()
    assert.equal(stall.observeStep(1,1.1),true)
    stall.restartAt(1,1.1)
    stall.previewNext(song,steps[8])
    assert.equal(stall.pairPreview,false)
  })
}
