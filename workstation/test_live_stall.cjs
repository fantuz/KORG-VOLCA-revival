// Deterministic checks only. No browser, recorder or operating-system audio.
'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {runInNewContext}=require('node:vm')
const {intelPlan,experiment,failures,totals}=require('./test_live_stall_ui.cjs')
for(const f of ['project','latency','benchmark'])require('./'+f)
const plan=intelPlan(),song=StudioBenchmark.denseFixture(true)
const {steps}=Score.timeline(song)
function voices(step){
  const {scene,position}=steps[(step-1)%steps.length]
  return song.scenes[scene].flatMap((lane,track)=>{
    const n=Score.timeAt(song,track,position)
    return n===null?[]:Score.events(lane,track,n,n+7-position).map(event=>({track,event}))
  })
}

test('replay the recorded Intel wake and two late attacks without moving their deadline',()=>{
  const {report}=require('./mac-browser-2.15.json').find(r=>
    r.edition==='2.15'&&r.host==='macos-15-intel'&&r.launch==='window')
  const late=report.late.filter(e=>e.step===175)
  assert.equal(late.length,2)
  assert.deepEqual(plan.floors.map(f=>[f.voice,f.track,f.elapsedMs]),[[18,22,206.077],[21,23,214.784]])
  assert.equal(plan.intelWakeMs,349.5)
  assert.equal(report.maxGapMs,587.8,'the maximum gap is a different observation')
  const t=new StudioTiming()
  t.select('live')
  t.wake(0)
  for(let i=1;i<175;i++)t.observeStep(i,i-.1)
  t.previewNext(song,steps[(175-1)%56])
  const {dueMs,stepMs,wakeMs}=late[0],entry=dueMs-stepMs
  t.wake(wakeMs,dueMs/1000,entry/1000)
  assert.equal(t.horizon,.4)
  assert.equal(t.observeStep(dueMs/1000,entry/1000),false)
  for(const [i,e] of late.entries()){
    const {track,event}=voices(175)[e.voice-1]
    assert.deepEqual([track+1,event.note,event.offset],[e.track,e.note,e.offsetTicks])
    assert.equal(+(entry+plan.floors[i].elapsedMs).toFixed(3),e.readyMs)
    t.observeVoice(e.dueMs/1000,e.readyMs/1000)
  }
  // A longer queue cannot retroactively repair already late voices.
  assert.equal(t.lateVoices,2)
  assert.equal(+t.minMarginMs.toFixed(3),-9.934)
  assert.equal(t.sustainedGuards,1)
})

test('synthetic warning and setup floors apply to Live only and preserve incomplete results',async()=>{
  // Advance virtual clocks on each read. Only the relevant scheduler calls
  // are needed to check the browser hooks and the distinct scene B pitches.
  let tick=0
  class Clock{get currentTime(){return ++tick/1000}}
  class Mixer{ctx=new Clock();hit(song,track,event,when){return when}}
  class Timing extends StudioTiming{}
  const original=[Timing.prototype.wake,Timing.prototype.previewNext,Timing.prototype.observeStep,Mixer.prototype.hit]
  const run=async()=>{
    const results={}
    for(const mode of ['balanced','live']){
      const t=new Timing(),m=new Mixer()
      t.select(mode);t.wake(0)
      t.steps=48;t.observeStep(.1,0)
      t.previewNext(song,steps[49])
      if(mode==='balanced')assert.equal(tick,0)
      t.wake(tick,.35,tick/1000)
      t.steps=55;t.previewNext(song,steps[55])
      const now=tick/1000
      t.observeStep(now+.2,now)
      for(const {track,event} of voices(56))m.hit(song,track,event,now+.2)
      if(mode==='balanced')assert.equal(tick,0)
      // A failed marker must remain visible even if the roll was covered.
      results[mode]={status:'incomplete',reason:'Missing probe',attacks:19,unmatchedMarkers:[2],
        steps:56,voices:688,loadVoices:668,loadPeak:.1,rollTrace:[{step:56,voices:23}]}
    }
    return results
  }
  const simulate=runInNewContext('('+experiment+')',{p:{},ports:{},playing:false,ctx:null,window:{},
    performance:{now:()=>++tick},StudioTiming:Timing,StudioMix:Mixer,AudioContext:Clock,StudioBenchmark:{run}})
  const data=await simulate(plan)
  assert.deepEqual(failures(plan,data),[])
  assert.equal(data.injection.roll.extended,true)
  const [a,b]=data.injection.voices
  assert.deepEqual([a.note,b.note],[49,39])
  assert.ok(b.elapsedMs<220,'the two targets are cumulative from step entry')
  assert.equal(totals(data.live).reason,'Missing probe')
  assert.deepEqual([Timing.prototype.wake,Timing.prototype.previewNext,Timing.prototype.observeStep,Mixer.prototype.hit],original)
  data.live.loadPeak=0
  assert.deepEqual(failures(plan,data),['live sustained workload changed'])
})
