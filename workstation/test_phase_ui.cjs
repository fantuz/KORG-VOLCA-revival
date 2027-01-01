// node workstation/test_phase_ui.cjs previous.html studio.html
// Append --step172 to replay the later 2.20 Intel schedule observation.
// Muted local replay. The real transport renders a 32-bar marker score.
// The audio clock during setup is modeled. Rendering uses the original clock.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const runs=require('./rehearsals-2.19.json')
const saved=host=>runs.find(r=>r.host===host&&r.report.restarts)

async function replay(plan){
  const ms=s=>+(s*1000).toFixed(3)
  const rate=plan.rate
  const marker=StudioBenchmark.fixture(true)
  p=StudioLongRehearsal.session('live',8).repeat(marker)
  const snapshot=JSON.stringify(p),map=Score.timeline(p)
  setTimingMode('live')
  clock=Score.cursor(p)
  let now=0,wall=0,settled=null
  ctx=new OfflineAudioContext(2,rate*61,rate)
  const offline=ctx
  Object.defineProperty(ctx,'currentTime',{configurable:true,get:()=>now})
  graph=new StudioMix(ctx,p,true)
  graph.output.connect(ctx.destination)
  voices=graph.voices
  health={check:()=>true}
  const wake=timing.wake.bind(timing),hit=graph.hit.bind(graph)
  timing.wake=(_,due,audio,...args)=>wake(wall,due,audio,...args)
  const trace=[]
  graph.hit=(score,i,event,due,...args)=>{
    if(timing.steps===plan.step&&plan.setupMs)now=due+plan.setupMs/1000
    const start=hit(score,i,event,due,...args)
    trace.push({step:timing.steps,dueMs:ms(due),shiftMs:ms(start-due)})
    return start
  }
  const lead=timing.begin(ctx,p,clock,ports,false)
  playing=true
  when=lead
  for(let i=0;i<map.steps.length;){
    const late=i+1===plan.step
    now=late?when+plan.lateMs/1000:now+.008
    wall+=late?plan.wakeMs:8
    if(now>61)throw Error('Score did not finish')
    if(i+1>plan.step&&!settled&&Math.abs(when-lead-map.secondsAt(i*24))<1e-9)settled=i+1
    schedule()
    if(timing.steps>i+4)throw Error('Exceeded scheduler budget')
    i=timing.steps
  }
  playing=false
  delete ctx.currentTime
  const buffer=await offline.startRendering()
  const pcm=new Int16Array(buffer.length*2)
  for(let ch=0;ch<2;ch++){
    const values=buffer.getChannelData(ch)
    for(let i=0;i<values.length;i++)pcm[2*i+ch]=Math.round(32767*Math.max(-1,Math.min(1,values[i])))
  }
  const pass=await StudioBenchmark.measure(TakeRecorder.wav(rate,[pcm]),trace)
  const ref=await StudioBenchmark.measure(await StudioMix.render(marker,-1,1,4))
  const reference={attacks:Array.from({length:8},(_,b)=>ref.attacks.map(a=>({...a,ms:a.ms+b*7500}))).flat()}
  const result=StudioBenchmark.compare(pass,reference,true,8)
  return {edition:document.title,plan,settled,steps:timing.steps,restarts:timing.restarts,
    ...(plan.details&&timing.restartLog?{restartLog:timing.restartLog()}:{}),
    lateSteps:timing.late,lateVoices:timing.lateVoices,firstLate:trace.find(r=>r.shiftMs>0)??null,
    attacks:result.attacks,trace:result.traceCheck.state,blockPeaksMs:result.blockPeaksMs,
    endShiftMs:ms(when-lead-map.seconds),finalResidualMs:
      +(result.attackMs.at(-1)-result.referenceMs.at(-1)-result.medianOffsetMs).toFixed(3),
    ...(plan.step===172?{changeFromOpeningMs:+((result.attackMs.at(-1)-result.attackMs[0])-
      (result.referenceMs.at(-1)-result.referenceMs[0])).toFixed(3)}:{}),
    untouched:!ports.access&&snapshot===JSON.stringify(p)}
}

async function main(){
  const arm=saved('Apple silicon'),intel=saved('Intel Mac Electron')
  const probe=arm.report.late.find(e=>e.source==='probe')
  // Intel preserves the block and peak only. Model a marker at its start.
  const plans=[
    {job:arm.job,step:probe.step,lateMs:-probe.stepMs,setupMs:probe.shiftMs,
      wakeMs:probe.wakeMs,rate:arm.report.rate,placement:'recorded'},
    {job:intel.job,step:281,lateMs:+(intel.report.maxResidualMs-12).toFixed(3),setupMs:0,
      wakeMs:intel.report.maxGapMs,rate:intel.report.rate,placement:'modeled'}
  ]
  const files=process.argv.slice(2)
  const flag=files.find(x=>['--studio221','--studio222','--studio223','--studio224','--studio225','--studio226','--studio227','--studio228','--studio229','--studio230','--studio231','--studio232','--studio233','--studio234','--studio235','--studio236','--studio237','--studio238','--studio239','--studio240','--studio241','--studio242','--studio243','--studio244','--studio245','--studio246','--studio247','--studio248','--studio249','--studio250','--studio251'].includes(x))
  const candidate=flag?'2.'+flag.slice(-2):'2.20'
  if(flag)files.splice(files.indexOf(flag),1)
  if(files.at(-1)==='--step172'){
    files.pop()
    const {job,report}=require('./rehearsals-2.20.json').find(t=>
      t.host==='Intel Mac Electron'&&t.report.mode==='live')
    const e=report.late[0]
    assert.equal(e.step,172)
    assert.ok(report.late.every(r=>r.step===e.step&&r.stepMs===e.stepMs&&r.wakeMs===e.wakeMs))
    // All six late voices were ordinary notes. Apply only the measured
    // scheduler interruption to the marker track, without synthesizing late voices.
    plans.splice(0,plans.length,{job,step:e.step,lateMs:-e.stepMs,setupMs:0,
      wakeMs:e.wakeMs,rate:report.rate,placement:'recorded'})
  }
  assert.equal(files.length,2)
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const [version,file] of files.entries())for(const plan of plans){
      const page=await browser.newPage({offline:true,serviceWorkers:'block'})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(pathToFileURL(file).href)
      const row=await page.evaluate(replay,plan)
      await page.close()
      console.log(JSON.stringify(row))
      assert.deepEqual(errors,[])
      assert.equal(row.edition,'Volca Revival Studio '+(version?candidate:'2.19'))
      assert.deepEqual([row.steps,row.restarts,row.lateSteps,row.lateVoices,row.attacks,row.trace,row.untouched],
        [448,1,1,plan.setupMs?1:0,160,'aligned',true])
      assert.equal(row.endShiftMs,version?0:plan.lateMs+12)
      if(plan.step===172){
        // Most markers follow the early stall. Centering on the median
        // can hide a permanent shift, so compare to the opening marker.
        assert.ok(Math.abs(row.changeFromOpeningMs-row.endShiftMs)<1)
        if(version)assert.ok(row.blockPeaksMs.slice(4).every(x=>x<1))
      }else{
        assert.ok(Math.abs(row.finalResidualMs-row.endShiftMs)<1)
        assert.ok(Math.abs(Math.max(...row.blockPeaksMs)-(plan.lateMs+12+plan.setupMs))<1)
      }
      if(version)assert.ok(row.settled>plan.step&&row.settled<448)
      else assert.equal(row.settled,null)
    }
  }finally{await browser.close()}
}
module.exports={replay}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
