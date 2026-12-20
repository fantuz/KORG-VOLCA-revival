// Synthetic deadlines, real editor scheduler and offline audio graph.
// node workstation/test_intel_stalls_ui.cjs [previous.html] studio.html
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const archive=require('./rehearsals-2.17.json')

function plan(step){
  const mode=step===107?'balanced':'live'
  const report=archive.find(r=>r.host===(mode==='live'?'Intel Mac':'Intel Mac Electron')&&
    r.report.mode===mode&&r.report.late.some(e=>e.step===step)).report
  // Steps 14 and 15 share a wake. Never inject that delay twice.
  const targets=step===14?[14,15]:[step]
  const steps=targets.map(n=>{
    const events=report.late.filter(e=>e.step===n)
    const first=events[0]
    assert.equal(first.offsetTicks,0)
    const entry=first.dueMs-first.stepMs
    return {step:n,entryMs:first.stepMs,wakeMs:first.wakeMs,
      costs:events.map(e=>({voice:e.voice,track:e.track,probe:e.source==='probe',
        ticks:e.offsetTicks,elapsedMs:+(e.readyMs-entry).toFixed(3)}))}
  })
  return {mode,steps,priorLeadMs:step===110?35:200}
}

// Synthetic times apply only to this isolated page. Use the original
// seven-step load, tempo map, roll offsets and looped scene transitions.
async function replay({mode,steps,priorLeadMs,costMs,gapMs}){
  const first=steps[0].step,last=steps.at(-1).step
  const ms=v=>+(1000*v).toFixed(3)
  p=StudioBenchmark.denseFixture(true)
  setTimingMode(mode)
  clock=Score.cursor(p)
  for(let i=1;i<first-1;i++)Score.advance(clock,p)
  const offline=new OfflineAudioContext(2,44100*2,44100)
  let now=0,entry=0,index=first-2,calls=0
  // Model the audio clock seen during graph construction. Restore the
  // native getter before rendering. No real timer or main-thread sleeps.
  Object.defineProperty(offline,'currentTime',{get:()=>now,configurable:true})
  ctx=offline
  graph=new StudioMix(ctx,p,true)
  graph.output.connect(ctx.destination)
  voices=graph.voices
  health={check:()=>true}
  const markers=StudioBenchmark.fixture(true),probes=new StudioMix(ctx,markers,true)
  const result=[]
  const originalStep=timing.observeStep.bind(timing),originalWake=timing.wake.bind(timing)
  const originalSchedule=scheduleOne,hit=graph.hit.bind(graph)
  let target,reading
  timing.wake=(_,due,audio,...args)=>originalWake(now*1000,due,audio,...args)
  timing.observeStep=(due,at)=>{
    index++
    entry=at
    target=steps.find(t=>t.step===index)
    const windowMs=ms(timing.horizon)
    const restart=originalStep(due,at)
    if(target){
      reading={step:index,call:calls,entryMs:ms(due-at),windowMs,restart,late:0,applied:0}
      result.push(reading)
    }
    return restart
  }
  graph.hit=function(song,i,event,...rest){
    const item=target?.costs.find(e=>e.voice===timing.stepVoices+1&&!e.probe)
    if(item){
      if(item.track!==i+1||event.offset!==item.ticks)throw Error('Archived event order changed.')
      now=Math.max(now,entry+item.elapsedMs/1000)
      reading.applied++
    }
    return hit(song,i,event,...rest)
  }
  scheduleOne=function(due,...args){
    const before=timing.lateVoices
    const duration=originalSchedule(due,...args)
    if(index===first-1)now=entry+costMs/1000
    const probe=target?.costs.find(e=>e.probe)
    if(probe){
      if(probe.voice!==timing.stepVoices+1)throw Error('Archived probe position changed.')
      now=Math.max(now,entry+probe.elapsedMs/1000)
      const n=(index-1)%14
      const [event]=Score.events(markers.scenes[0][0],0,n,Infinity,{linked:markers.linked})
      probes.hit(markers,0,event,due,markers.mix[0],t=>duration*t/24)
      timing.observeVoice(due,now)
      reading.applied++
    }
    if(target){
      reading.late=timing.lateVoices-before
      reading.setupMs=ms(now-entry)
    }
    return duration
  }
  // Charge the last setup in the preceding chord, before previewNext().
  // Its cost is hypothetical. The archive records only late voices.
  const originalVoice=timing.observeVoice.bind(timing)
  const priorCount=p.scenes[clock.scene].reduce((sum,lane,i)=>
    sum+Score.events(lane,i,clock.position,clock.position+1,{linked:p.linked}).length,0)
  timing.observeVoice=(due,at)=>{
    if(index===first-1&&timing.stepVoices+1===priorCount)now=entry+costMs/1000
    originalVoice(due,Math.max(at,now))
  }
  timing.begin(ctx,p,clock,ports,false)
  when=priorLeadMs/1000
  playing=true
  do{
    calls++
    schedule()
    now=Math.max(now,calls===1?gapMs/1000:now+timing.settings.poll/1000)
  }while((index<last||calls<2)&&calls<100)
  playing=false
  delete offline.currentTime
  const buffer=await offline.startRendering()
  if(!buffer.getChannelData(0).some(v=>Math.abs(v)>.002)||ports.access)throw Error('Expected isolated audio.')
  return {edition:document.title,mode,priorLeadMs,costMs,gapMs,observedGapMs:timing.maxGapMs,
    setupGuards:timing.setupGuards??0,restarts:timing.restarts,targets:result}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const files=process.argv.slice(2)
    for(const file of files.length?files:['studio.html']){
      const page=await browser.newPage({serviceWorkers:'block',offline:true})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      for(const n of [7,14,107,110]){
        const test=plan(n)
        for(const costMs of [0,n===107?80:24])for(const gapMs of [0,test.steps[0].wakeMs]){
          await page.goto(pathToFileURL(file).href)
          const row=await page.evaluate(replay,{...test,costMs,gapMs})
          console.log(JSON.stringify(row))
          assert.deepEqual(row.targets.map(t=>[t.step,t.applied]),test.steps.map(t=>[t.step,t.costs.length]))
          assert.ok(row.observedGapMs+.001>=gapMs)
          assert.deepEqual(errors,[])
        }
      }
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
