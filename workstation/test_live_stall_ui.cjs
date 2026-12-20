// Opt in with: node workstation/test_live_stall_ui.cjs 2.15.html 2.16.html
// One synthetic JSON row per local bundle, in argument order. Keep these
// deliberately delayed runs out of the ordinary timing study and its totals.
'use strict'
const {pathToFileURL}=require('node:url')

function intelPlan(){
  const archived=require('./mac-browser-2.15.json').find(r=>
    r.edition==='2.15'&&r.arch==='x64'&&r.launch==='window'&&r.report.mode==='live')
  const events=archived.report.late.filter(e=>e.step===175&&e.source==='roll')
  if(events.length!==2||events.some(e=>e.offsetTicks!==0))throw Error('Unexpected Intel roll evidence')
  // For a zero-offset voice, entry lead minus remaining lead gives elapsed
  // setup from step entry. These are cumulative targets, never two sleeps.
  const floors=events.map(e=>({voice:e.voice,track:e.track,intelNote:e.note,
    elapsedMs:+(e.stepMs-e.marginMs).toFixed(3)}))
  // Place a hypothetical earlier warning in the 56-step test. The archive
  // gives the wake at step 175, not a sequence of earlier wake intervals.
  return {intelStep:175,intelWakeMs:events[0].wakeMs,delayAfterStep:49,delayMs:210,rollStep:56,floors}
}

// Runs inside a fresh page. Only the Live pass gets the two disturbances.
async function experiment(plan){
  const initial=JSON.stringify(p)
  const T=StudioTiming.prototype,M=StudioMix.prototype
  const {observeStep,previewNext,wake}=T,{hit}=M
  const ms=seconds=>+(1000*seconds).toFixed(3)
  const injection={blockedMs:null,wake:null,roll:null,voices:[]}
  let origin=null,voice=0
  if(plan.scenario)injection.warnings=[]
  T.previewNext=function(...args){
    previewNext.apply(this,args)
    if(this.mode!=='live')return
    if(plan.scenario==='pair'?[48,51].includes(this.steps):plan.delayMs>0&&this.steps===plan.delayAfterStep){
      const start=performance.now()
      while(performance.now()-start<plan.delayMs){}
      injection.blockedMs=+(performance.now()-start).toFixed(3)
    }
    if(this.steps===plan.rollStep)origin=null
  }
  T.wake=function(stamp,due,now,...args){
    if(this.mode==='live'&&plan.scenario&&this.previousWake!==null&&stamp-this.previousWake>=96)
      injection.warnings.push({step:this.steps+1,gapMs:+(stamp-this.previousWake).toFixed(3)})
    if(this.mode!=='live'||injection.blockedMs===null||injection.wake)
      return wake.call(this,stamp,due,now,...args)
    // The current pump can schedule more than one step. Record which one
    // was actually pending at the next wake instead of assuming step 50.
    const gap=stamp-this.previousWake,before=ms(this.horizon)
    wake.call(this,stamp,due,now,...args)
    injection.wake={gapMs:+gap.toFixed(3),nextStep:due===null?null:this.steps+1,
      marginMs:due===null?null:ms(due-now),beforeMs:before,afterMs:ms(this.horizon)}
  }
  T.observeStep=function(due,now){
    if(this.mode==='live'&&this.steps+1===plan.rollStep){
      origin=now
      injection.roll={windowMs:ms(this.horizon),extended:this.sustained===true,entryMs:ms(due-now)}
    }
    return observeStep.call(this,due,now)
  }
  M.hit=function(song,track,event,when,...args){
    if(origin===null||!(this.ctx instanceof AudioContext)||song.mix[0].voice!=='nubass')
      return hit.call(this,song,track,event,when,...args)
    voice++
    const floor=plan.floors[injection.voices.length]
    if(voice!==floor?.voice)return hit.call(this,song,track,event,when,...args)
    if(track+1!==floor.track||event.offset!==0)throw Error('Roll voice order changed')
    // The short test ends on scene B. The Kick has a different pitch from
    // scene A at Intel step 175. Keep the benchmark score intact.
    const deadline=performance.now()+1500
    while((this.ctx.currentTime-origin)*1000<floor.elapsedMs)
      if(performance.now()>deadline)throw Error('Audio clock did not advance during setup')
    const start=hit.call(this,song,track,event,when,...args)
    const ready=this.ctx.currentTime
    injection.voices.push({voice,track:track+1,note:event.note,elapsedMs:ms(ready-origin),
      marginMs:ms(when-ready),shiftMs:ms((start??when)-when)})
    return start
  }
  try{
    const {live,balanced}=await StudioBenchmark.run({sustained:true,first:'balanced'})
    const unchanged=initial===JSON.stringify(p)&&!ctx&&!playing&&!ports.access&&!window.midiRequests
    return {injection,live,balanced,unchanged}
  }finally{
    T.previewNext=previewNext;T.observeStep=observeStep;T.wake=wake;M.hit=hit
  }
}

function totals(take){
  const {status,reason,rate,steps,voices,leadMs,loadVoices,loadPeak,attacks,referenceAttacks,
    late,lateVoices,restarts,sustainedGuards,maxGapMs,longestWake,minMarginMs,worstMs,
    maxResidualMs,traceCheck,unmatchedMarkers}=take
  return {status,reason,rate,steps,voices,leadMs,loadVoices,loadPeak,attacks,referenceAttacks,
    lateSteps:late,lateVoices,restarts,sustainedGuards,maxGapMs,longestWake,minMarginMs,worstMs,
    maxResidualMs,trace:traceCheck?.state,unmatchedMarkers,roll:take.rollTrace?.at(-1)}
}

function failures(plan,{injection,live,balanced,unchanged}){
  const errors=[]
  if(!unchanged)errors.push('Unexpected Studio session changes or MIDI request')
  if(plan.delayMs&&!(injection.blockedMs>=plan.delayMs&&injection.wake?.gapMs>=plan.delayMs))
    errors.push('Did not observe the delayed wake')
  if(!injection.roll||plan.floors.some((target,i)=>{
    const observed=injection.voices[i]
    return observed?.voice!==target.voice||!(observed.elapsedMs>=target.elapsedMs)
  }))errors.push('Final roll setup floors not reached')
  for(const [mode,take] of Object.entries({live,balanced})){
    if(take.status==='unavailable'){errors.push(mode+' unavailable');continue}
    const roll=take.rollTrace?.at(-1)
    if(take.steps!==56||take.voices!==688||take.loadVoices!==668||!(take.loadPeak>0)||
       roll?.step!==plan.rollStep||roll.voices!==23)errors.push(mode+' sustained workload changed')
    if(take.status==='ok'&&(take.attacks!==20||take.referenceAttacks!==20))
      errors.push(mode+' unexpected attack count')
  }
  // Incomplete captures, restarts and late voices are measurements. Never
  // assume a particular browser received the warning in time to help.
  return errors
}

async function main(files){
  const {chromium}=require('playwright')
  const plan=intelPlan()
  const flag=files.find(v=>v.startsWith('--scenario='))
  if(flag){
    plan.scenario=flag.split('=')[1]
    if(!['pair','none'].includes(plan.scenario))throw Error('Choose pair or none.')
    plan.delayMs=plan.scenario==='pair'?100:0
    plan.delayAfterStep=plan.scenario==='pair'?[48,51]:null
    files=files.filter(f=>f!==flag)
  }
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const [i,file] of files.entries()){
      const row={format:'studio-live-stall/1',trial:i+1,chromium:browser.version(),
        platform:process.platform,arch:process.arch,plan,errors:[]}
      let page
      try{
        page=await browser.newPage({serviceWorkers:'block'})
        page.on('pageerror',e=>row.errors.push(e.message))
        await page.route(/^https?:/,route=>route.abort())
        await page.addInitScript(()=>{
          window.midiRequests=0
          Object.defineProperty(navigator,'requestMIDIAccess',{value(){
            window.midiRequests++;throw Error('Unexpected MIDI request')
          }})
        })
        await page.goto(pathToFileURL(file).href).catch(()=>{throw Error('Cannot open local bundle')})
        row.edition=(await page.title()).match(/Studio (\d+\.\d+)/)?.[1]
        if(!row.edition)throw Error('Cannot identify Studio release')
        const data=await page.evaluate(experiment,plan)
        row.injection=data.injection
        row.live=totals(data.live)
        row.balanced=totals(data.balanced)
        row.errors.push(...failures(plan,data))
      }catch(error){row.errors.push(error.message)}
      finally{await page?.close().catch(()=>row.errors.push('Page did not close'))}
      row.status=row.errors.length?'error':[row.live,row.balanced].every(t=>t.status==='ok')?'ok':'incomplete'
      console.log(JSON.stringify(row))
      if(row.errors.length)process.exitCode=1
    }
  }finally{await browser.close()}
}
module.exports={intelPlan,experiment,totals,failures}
if(require.main===module)main(process.argv.length>2?process.argv.slice(2):['studio.html'])
  .catch(e=>{console.error(e);process.exitCode=1})
