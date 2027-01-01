// Same opt-in, silent renderer probe in desktop packages and browsers.
// Everything is local to the trial, including the score, timing, mixer and recorder.
'use strict'
globalThis.StudioBenchmark=(()=>{
  const phrase=[[1,36,122],[3,48,73],[6,43,99],[9,51,60],[12,55,109],[14,39,86]]
  const scoreMs=[0,287.5,737.5,1125,1500,1750]
  // Omit the last probe in each repeated bar to leave room for the next
  // downbeat and the attack detector's 100 ms silence requirement.
  const longScoreMs=Array.from({length:4},(_,bar)=>scoreMs.slice(0,-1).map(ms=>ms+bar*1875)).flat()
  const round=x=>Number.isFinite(x)?Math.round(1000*x)/1000:null
  let busy=false

  // Markers and backing share deadlines, but a marker bar spans two
  // backing scenes. Test the same upcoming step that previewNext inspected.
  function canSchedule(timing,when,now,song,steps,load,loadSteps,j){
    return timing.canRead(when,now,load??song,loadSteps?.[j]??steps[j],null,false,false,!!load)
  }

  function fixture(sustained=false){
    const song=Score.make()
    song.chaining=true
    song.chain='AB'
    song.timing=[{bar:1,tick:0,meter:'7/8'},{bar:1,tick:12,us:600000},
      {bar:1,tick:132,us:500000},{bar:2,tick:0,meter:'5/8'}]
    song.mix[0].decay=0
    for(const [step,note,velocity] of phrase)
      Object.assign(song.scenes[0][0].steps[step-1],{note,velocity,gate:2})
    if(sustained){
      song.chain='ABAB'
      song.scenes[0][0].steps[13].note=null
      song.scenes[1]=Score.clone(song.scenes[0])
      song.timing=Array.from({length:4},(_,i)=>song.timing.slice(0,3).map(row=>({...row,bar:i+1}))).flat()
    }
    return song
  }

  // The dense band repeats every seven steps, but the marker score spans
  // fourteen. Keep the reference and the loaded timeline separate.
  function markerSteps(sustained){
    if(!sustained)return phrase.map(([step])=>step)
    return Array.from({length:4},(_,bar)=>phrase.slice(0,-1).map(([step])=>step+14*bar)).flat()
  }

  // Independent of the user's song, kit and MIDI settings. A second mixer
  // plays two seven-step scenes on the same audio clock as the markers.
  function denseFixture(sustained=false){
    const song=Score.make(true)
    song.chaining=true
    song.chain='AB'
    song.timing=[{bar:1,tick:0,meter:'7/16'},{bar:1,tick:12,us:600000},
      {bar:1,tick:132,us:500000}]
    if(sustained){
      song.chain='ABABABAB'
      song.timing=Array.from({length:4},(_,i)=>song.timing.map(row=>({...row,bar:2*i+1}))).flat()
    }
    song.mix[0].voice='nubass'
    for(const [i,voice,index] of [[1,'fm',0],[2,'modular',0],[3,'fm2',1]])
      Object.assign(song.mix[i],{voice,patch:StudioSynth.make(voice,index)})
    for(let i=14;i<=17;i++)song.mix[i].voice='drum'
    const pulse=Float32Array.from({length:2205},(_,i)=>Math.sin(i*.32)*Math.exp(-i/470))
    song.mix[18].sample=StudioSamples.slice(pulse,0,pulse.length,100)
    for(const parts of song.scenes.slice(0,2)){
      // Layer pairs of Beats lanes, with triplets on the last two steps.
      for(let i=12;i<=21;i++){
        for(const step of [(i-12)%5,5+i%2])
          Object.assign(parts[i].steps[step],{velocity:68,condition:'always',stutter:step<5?0:48})
      }
      parts[22].steps[6].roll='3/1'
    }
    return Score.validate(song)
  }

  // A short look back through the existing meter, independent of PCM
  // conversion, worklet messages and the WAV frame map. Read just twice,
  // after scheduling, and keep no samples. The end of the mono analyser
  // history is only approximately synchronous with currentTime.
  function observeOpening(meter,rate){
    if(!meter.getFloatTimeDomainData||!(rate>0))return
    const size=Math.min(32768,2**Math.ceil(Math.log2(rate*.25)))
    const quiet=Math.ceil(rate*.1),width=Math.round(rate*.06)
    if(size<quiet+width)return
    meter.fftSize=size
    const history=new Float32Array(size)
    let next=0
    return (markers,now)=>{
      while(next<2&&next<markers.length){
        const row=markers[next],age=now-row.due-row.shiftMs/1000
        if(age<.07)break
        next++
        const start=size-Math.round(age*rate)
        row.monitor=null
        if(start<quiet)continue // the scheduler woke after the history expired
        meter.getFloatTimeDomainData(history)
        let peak=0,attack=false,last=-Infinity
        for(let i=start-quiet;i<start+width;i++){
          const sample=Math.abs(history[i])
          if(i>=start)peak=Math.max(peak,sample)
          if(sample<.002)continue
          if(i>=start&&i-last>=quiet)attack=true
          last=i
        }
        row.monitor={peak:Math.round(peak*1e6)/1e6,attack}
      }
    }
  }

  // Detect attacks independently at each rate, following test_timing.cjs.
  async function measure(blob,markers=[],continuity=null){
    const view=new DataView(await blob.arrayBuffer())
    const rate=view.getUint32(24,true),frames=(view.byteLength-44)/4
    if(view.getUint32(0)!==0x52494646||view.getUint16(22,true)!==2||
      view.getUint16(34,true)!==16||view.getUint32(40,true)!==frames*4||!rate||!Number.isInteger(frames))
      throw Error('Expected a stereo 16-bit Studio WAV.')
    const sample=(i,ch)=>view.getInt16(44+i*4+ch*2,true)/32768
    const attacks=[]
    let last=-Infinity
    for(let i=0;i<frames;i++){
      if(Math.max(Math.abs(sample(i,0)),Math.abs(sample(i,1)))<.002)continue
      if(i-last>=rate*.1){
        const end=Math.min(frames,i+Math.round(rate*.12))
        let power=0
        for(let j=i;j<end;j++)power+=sample(j,0)**2+sample(j,1)**2
        attacks.push({ms:i*1000/rate,db:10*Math.log10(power/(2*(end-i)))})
      }
      last=i
    }
    // Look for signal even below the detector threshold. Windows begin at
    // the scheduled source time, including any overdue envelope correction.
    const trace=markers.map((row,index)=>{
      const start=Math.round((row.dueMs+row.shiftMs)*rate/1000)
      const end=start+Math.round(rate*.06)
      let peak=0,first=null
      for(let i=Math.max(0,start);i<Math.min(frames,end);i++){
        const value=Math.max(Math.abs(sample(i,0)),Math.abs(sample(i,1)))
        peak=Math.max(peak,value)
        if(first===null&&value>=.002)first=i
      }
      const marker={...row,peak:Math.round(peak*1e6)/1e6}
      if(index<2){
        // Report when a prior sample actually blocks a fresh detection.
        // An incomplete look-back can still prove a short gap, never a long one.
        marker.wavQuietMs=null
        marker.windowComplete=start>=0&&end<=frames
        if(marker.windowComplete&&first!==null){
          const quiet=Math.ceil(rate*.1)
          let i=first-1
          while(i>=0&&first-i<quiet&&Math.max(Math.abs(sample(i,0)),Math.abs(sample(i,1)))<.002)i--
          if(first-i>=quiet)marker.wavQuietMs=100
          else if(i>=0)marker.wavQuietMs=round((first-i)*1000/rate)
        }
      }
      return marker
    })
    return {rate,frames,attacks,trace,continuity}
  }

  // Offset is a diagnostic, never an alternative way to pass a capture.
  // Older timing files have counts without a trace or frame map.
  function traceReport(r,count){
    if(!Number.isInteger(r.attacks))return {state:'unavailable'}
    if(r.attacks<count)return {state:'missing'}
    if(r.attacks>count)return {state:'extra'}
    if(r.referenceAttacks!==count)return {state:'reference'}
    const clock=r.continuity
    if(clock&&clock.wavFrames!==clock.frames)return {state:'frame-loss'}
    if(r.markerTrace?.length!==count||r.attackMs?.length!==count||
       r.referenceMs?.length!==count)return {state:'unknown'}
    const gaps=r.markerTrace.map((m,i)=>m.dueMs+m.shiftMs-r.attackMs[i])
    const center=values=>{
      const sorted=values.slice().sort((a,b)=>a-b)
      const mid=Math.floor(sorted.length/2)
      return round((sorted[mid]+sorted[sorted.length-1-mid])/2)
    }
    // Match each attack to a marker only within its original window. A
    // common displacement is plausible only if *every* detection lies
    // outside those windows, in the same direction with little dispersion.
    const missed=r.unmatchedMarkers?.length
    const sameOffset=missed===count&&gaps.every(x=>Math.abs(x)>60)&&
      Math.max(...gaps)-Math.min(...gaps)<=4
    const result={state:sameOffset?'offset':missed?'unmatched':'aligned',
      unmatched:missed,dueMinusAttackMs:center(gaps)}
    // Compare the two clocks independently. Do not shift the audio,
    // marker assignments, measured residuals or original scheduled times.
    if(clock?.frameChanges&&clock.frameChanges.length===clock.jumps&&
       Number.isInteger(clock.firstFrame)&&r.rate>0){
      let j=0,drift=0
      const mapped=gaps.map((gap,i)=>{
        const sample=Math.round(r.attackMs[i]*r.rate/1000)
        while(j<clock.frameChanges.length&&clock.frameChanges[j][0]<=sample){
          const [written,frame]=clock.frameChanges[j++]
          drift=frame-clock.firstFrame-written
        }
        return gap-drift*1000/r.rate
      })
      result.mappedGapMs=center(mapped)
    }
    return result
  }

  function traceWarning(traces){
    const offset=traces.filter(t=>t?.state==='offset').length
    const loose=traces.filter(t=>t?.state==='unmatched').length
    const quantity=n=>n===1?'one take':n+' takes'
    return (offset?' · Trace misaligned in '+quantity(offset)+' with full attack counts':'')+
      (loose?' · Check marker alignment in '+quantity(loose)+' with full attack counts':'')
  }

  // A private timing tap saves one exact worklet onset plus a bounded map
  // from WAV frames to graph frames. Cross-check both before interpreting
  // an offset. Never rewrite the original windows or attribute missed notes.
  function openingClocks(r){
    const {firstSignal:p,continuity:c,rate,attackMs,markerTrace:trace}=r
    const frame=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10
    if(!p||!c||!frame(c.firstFrame)||!frame(c.frames)||c.frames!==c.wavFrames||
       ![p.sample,p.armFrame,p.frame].every(frame)||p.frame<p.armFrame||p.sample<128||
       !Number.isInteger(rate)||rate<8000||rate>768000||!Array.isArray(c.frameChanges)||
       c.jumps!==c.frameChanges.length||c.jumps>512||!Array.isArray(attackMs)||
       ![6,20].includes(attackMs.length)||attackMs.length!==trace?.length||
       attackMs.length!==r.attacks||attackMs.length!==r.referenceAttacks||
       r.status!=='ok'||!Array.isArray(r.unmatchedMarkers))return
    const samples=attackMs.map(ms=>Math.round(ms*rate/1000))
    if(!samples.every((n,i)=>frame(n)&&n<c.frames&&(!i||n>samples[i-1])))return
    let previous=0,drift=0,total=0,j=0
    const deltas=[]
    for(const pair of c.frameChanges){
      if(!Array.isArray(pair)||pair.length!==2||!pair.every(frame))return
      const [at,clock]=pair
      if(at<=previous||at>=c.frames)return
      while(j<samples.length&&samples[j]<at){deltas.push(drift);j++}
      const next=clock-c.firstFrame-at
      total+=Math.abs(next-drift)
      drift=next
      previous=at
    }
    if(total!==c.jumpFrames||drift!==c.driftFrames)return
    while(deltas.length<samples.length)deltas.push(drift)
    if(samples[0]!==p.sample||p.frame!==c.firstFrame+p.sample+deltas[0])
      return {state:'conflict'}
    const result={state:'consistent',firstFrame:c.firstFrame,armFrame:p.armFrame,
      firstJumpSample:c.frameChanges[0]?.[0]??null,
      onsetFrame:p.frame,wavSample:p.sample,priorDriftFrames:deltas[0],
      graphMs:round((p.frame-p.armFrame)*1000/rate),wavMs:round(p.sample*1000/rate)}
    // Count observed onsets at the same clock displacement, independently
    // of which (if any) marker was matched to each one.
    result.equalDrift=deltas.filter(d=>d===deltas[0]).length
    result.count=deltas.length
    return result
  }

  // The historical short-report validator also runs in offline worksheets.
  // Enrich its evidence for Studio without changing that shared validator.
  function timingEvidence(r){
    const evidence=probeEvidence(r),opening=openingClocks(r)
    if(opening)evidence.opening=opening
    evidence.deadlines=r.markerTrace?.slice(0,2).map(m=>{
      if(![m.entryMs,m.readyMs].every(Number.isFinite)||m.entryMs<m.readyMs||m.readyMs>=0)return null
      return m.entryMs<0?'late entry':'late during setup'
    })
    return evidence
  }

  // A shifted source is a setup observation. Inspect the second window
  // independently, without assigning a missing note to the next detection.
  function probeSpacing(evidence,shiftMs,state){
    const [a,b]=evidence?.probes??[]
    if(state!=='missing'||!b?.missing)return ''
    const first=Number.isFinite(shiftMs)&&shiftMs>0?'Probe 1 source shifted '+shiftMs+' ms later. ':''
    if(a.missing||evidence.frameDelta!==0||!(b.wavPeak>=.002)||b.quietMs==null)
      return first+'Probe 2 spacing is inconclusive.'
    if(b.quietMs>=100)return first+'Probe 2 met the 100 ms separation rule. Check alignment.'
    if(!b.monitor||b.monitor.peak<.002||b.monitor.attack)
      return first+'WAV separation below 100 ms. Meter evidence is inconclusive.'
    return first+'WAV separation below 100 ms. The preceding tail could mask probe 2.'
  }

  // Rebuild these observations for prior files too. A clock discontinuity
  // is neither a count of missing samples nor proof that a note was lost.
  function probeEvidence(r){
    const c=r.continuity
    const setup=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=b&&a-b<=1e7?round(a-b):null
    const probes=r.markerTrace?.slice(0,2).map((m,i)=>{
      const monitor=m.monitor
      return {missing:r.unmatchedMarkers?.includes(i+1),
        wavPeak:m.windowComplete!==false&&Number.isFinite(m.peak)&&m.peak>=0&&m.peak<=1?m.peak:null,
        quietMs:m.windowComplete===true&&Number.isFinite(m.wavQuietMs)&&m.wavQuietMs>=0&&m.wavQuietMs<=100?m.wavQuietMs:null,
        monitor:typeof monitor?.attack==='boolean'&&Number.isFinite(monitor.peak)&&monitor.peak>=0&&
          (!monitor.attack||monitor.peak>=.002)?
          {peak:monitor.peak,attack:monitor.attack}:null,
        beforeMs:setup(m.stepMs,m.entryMs),setupMs:setup(m.entryMs,m.readyMs)}
    })??[]
    return {probes,jumps:c?.jumps,frameDelta:c?c.wavFrames-c.frames:null}
  }
  function probeSummary(evidence){
    const {probes,jumps,frameDelta}=evidence
    const lines=[]
    probes.forEach(({missing,wavPeak,monitor,quietMs},i)=>{
      if(!missing)return
      const wav=wavPeak==null?'unknown':wavPeak>=.002?'signal':wavPeak?'below threshold':'zero'
      const signal=!monitor?'unavailable':monitor.attack?'separate onset':
        monitor.peak>=.002?'signal without a separate onset':'below threshold'
      const quiet=quietMs!=null&&quietMs<100?' · '+quietMs+' ms separation (100 ms required)':''
      lines.push('Probe '+(i+1)+' · WAV window '+wav+quiet+' · upstream meter '+signal)
    })
    if(frameDelta!=null)lines.push(jumps+' worklet clock jumps · '+
      (frameDelta?'WAV frame difference '+frameDelta:'WAV frame count matches recorder'))
    return lines.join(' · ')
  }

  function compare(take,reference,sustained=false,cycles=1){
    const live=take.attacks,offline=reference.attacks
    const expected=cycles===1?(sustained?longScoreMs:scoreMs):
      Array.from({length:cycles},(_,j)=>longScoreMs.map(ms=>ms+j*7500)).flat()
    const result={rate:take.rate,attacks:live.length,referenceAttacks:offline.length,
      attackMs:live.map(a=>round(a.ms)),referenceMs:offline.map(a=>round(a.ms)),firstAttackMs:round(live[0]?.ms)}
    // Attribute missing detections without sliding later markers into empty
    // slots. This trace never changes the measurements or their acceptance.
    if(take.trace?.length){
      const used=new Set()
      result.unmatchedMarkers=[]
      result.markerTrace=take.trace.map((row,i)=>{
        const onset=offline.length===expected.length?offline[i].ms-expected[i]:0
        const target=row.dueMs+row.shiftMs+onset
        let found=null
        for(const attack of live){
          const distance=Math.abs(attack.ms-target)
          if(!used.has(attack)&&distance<=60&&(!found||distance<Math.abs(found.ms-target)))found=attack
        }
        if(found)used.add(found)
        else result.unmatchedMarkers.push(i+1)
        return {...row,attackMs:round(found?.ms)}
      })
    }
    if(take.continuity)result.continuity={...take.continuity,wavFrames:take.frames}
    result.traceCheck=traceReport(result,expected.length)
    if(take.continuity){
      // currentFrame can advance unevenly even in a complete 20/20 take.
      // Keep that evidence separate from actual losses in the WAV transfer.
      if(take.frames!==take.continuity.frames)
        return {...result,status:'incomplete',reason:'Recorded frame count differs from the WAV length.'}
    }
    if(live.length!==expected.length||offline.length!==expected.length)
      return {...result,status:'incomplete',reason:'Expected '+expected.length+' attacks in each recording.'}
    const deviations=offline.map((a,i)=>a.ms-expected[i])
    if(Math.max(...deviations)-Math.min(...deviations)>4)
      return {...result,status:'incomplete',reason:'Offline reference drifted from the score.'}
    const offsets=live.map((a,i)=>a.ms-offline[i].ms)
    const ordered=offsets.slice().sort((a,b)=>a-b)
    const middle=ordered.length/2,median=(ordered[middle-1]+ordered[middle])/2
    const maxResidual=Math.max(...offsets.map(v=>Math.abs(v-median)))
    // Use the same unrounded median and offsets for both the whole take and
    // each four-bar block. A restart cannot be hidden by recentering a block.
    if(cycles>1)result.blockPeaksMs=Array.from({length:cycles},(_,i)=>
      round(Math.max(...offsets.slice(20*i,20*(i+1)).map(v=>Math.abs(v-median)))))
    return {...result,status:'ok',medianOffsetMs:round(median),maxResidualMs:round(maxResidual),
      maxLevelDifferenceDb:round(Math.max(...live.map((a,i)=>Math.abs(a.db-offline[i].db))))}
  }

  // A short trial can expire before the recorder hands back a WAV. Preserve
  // the scheduling state only. Counts below are queued work, never detections.
  const timeoutFields=['phase','elapsedMs','clockMs','steps','probes','voices','lateVoices','restarts','maxGapMs','firstReadyMs']
  function timeoutProgress(value,workload){
    if(!value||value.status!=='unavailable'||value.reason!=='Audio timed out. Keep Studio active and try again.')return
    const p=value.progress,long=workload==='sustained',steps=long?56:14,marks=markerSteps(long)
    const count=n=>Number.isSafeInteger(n)&&n>=0
    const ms=n=>Number.isFinite(n)&&n>=0&&n<=1e7
    if(!p||!['resume','clock','arm','schedule','flush','reference'].includes(p.phase)||
        !ms(p.elapsedMs)||!ms(p.clockMs)||!count(p.steps)||p.steps>steps||
        p.probes!==marks.filter(s=>s<=p.steps).length||!count(p.voices)||
        p.voices<p.probes||p.voices>p.probes+(workload==='reference'?0:long?668:167)||
        !count(p.lateVoices)||p.lateVoices>p.voices||!count(p.restarts)||p.restarts>p.steps||
        !(p.maxGapMs===null||ms(p.maxGapMs)&&p.maxGapMs<=p.elapsedMs+.01)||
        !(p.probes?Number.isFinite(p.firstReadyMs)&&ms(Math.abs(p.firstReadyMs)):p.firstReadyMs===null)||
        (['resume','clock','arm'].includes(p.phase)&&(p.steps||p.voices||p.maxGapMs!==null))||
        (['flush','reference'].includes(p.phase)&&p.steps!==steps))return
    return Object.fromEntries(timeoutFields.map(k=>[k,p[k]]))
  }
  function timeoutText(p){
    const stage={resume:'resuming audio',clock:'waiting for the clock',arm:'arming the recorder',
      schedule:'scheduling or waiting for the tail',flush:'finishing the WAV',reference:'rendering the reference'}
    return 'Timeout while '+stage[p.phase]+' · '+p.elapsedMs+' ms elapsed · '+p.clockMs+' ms audio clock · '+
      p.steps+' steps and '+p.probes+' probes queued · '+p.lateVoices+'/'+p.voices+' late voice setups · '+
      p.restarts+' restarts'+(p.maxGapMs==null?'':' · '+p.maxGapMs+' ms longest gap')+
      (p.firstReadyMs==null?'':' · '+p.firstReadyMs+' ms first probe margin')+' · No attack count.'
  }

  // Bound pending permissions, suspended audio clocks and worklet flushes.
  // No signal or recording is retained after this run.
  async function bounded(task,signal,ms){
    let timer,cancel
    const deadline=new Promise((_,reject)=>{
      cancel=()=>reject(Error('Timing check cancelled.'))
      if(signal?.aborted)return cancel()
      signal?.addEventListener('abort',cancel,{once:true})
      timer=setTimeout(()=>reject(Error('Audio timed out. Keep Studio active and try again.')),ms)
    })
    try{return await Promise.race([deadline,task])}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
  }

  // Bound the wait for Cancel, not the lifetime of the device. A slow close
  // must still finish before the next private timing context can open.
  let closing=null,interrupted=false,closedAt=null
  function release(ctx){
    const request=closing={ctx}
    request.done=(async()=>{
      try{await ctx.close()}
      catch{
        if(ctx.state!=='closed'){
          request.failed=true
          return
        }
      }
      if(request===closing){
        closedAt=performance.now()
        closing=null
      }
    })()
    return request.done
  }
  let liveWindow=[]
  async function take(song,mode,signal,load,sustained,session=null,onRestart,onRetry,requestedBuffer){
    // A cancellation can return control before the device releases its
    // clock. Join that exact close on an immediate retry, never open two.
    if(closing){
      if(session)interrupted=true
      await bounded(closing.failed?release(closing.ctx):closing.done,signal,300).catch(()=>{})
    }
    if(signal?.aborted)throw Error('Timing check cancelled.')
    if(closing)throw Error('Previous timing audio is still closing. Try again shortly. If this persists, save your project and reopen Studio.')
    if(session&&interrupted&&closedAt!==null){
      const delay=StudioLongRehearsal.retryDelay()
      if(delay)await StudioLongRehearsal.waitForRetry(closedAt+delay,signal,onRetry)
      if(signal?.aborted)throw Error('Timing check cancelled.')
    }
    const timing=new StudioTiming()
    timing.select(mode)
    const {poll}=timing.settings
    const {steps,secondsAt}=Score.timeline(song,1,session?song.chain.length:sustained?4:1)
    const started=performance.now()
    const buffer=requestedBuffer??globalThis.StudioOutput?.current??'interactive'
    const ctx=new AudioContext({latencyHint:buffer})
    const created=performance.now()
    let interval,recorder,monitor,cue,closed=false,phase='resume'
    const markers=[]
    const traceLive=!session&&sustained&&mode==='live'
    if(traceLive)liveWindow=[]
    const progress=()=>({phase,elapsedMs:round(performance.now()-started),clockMs:round(ctx.currentTime*1000),
      steps:timing.steps,probes:markers.length,voices:timing.voices,lateVoices:timing.lateVoices,
      restarts:timing.restarts,maxGapMs:round(timing.maxGapMs),firstReadyMs:markers[0]?.readyMs??null})
    async function capture(){
      const graph=new StudioMix(ctx,song)
      // Match Studio's pre-roll through the post-master meter. The monitoring
      // branch is always at zero gain. The parallel worklet only copies samples.
      const meter=ctx.createAnalyser(),silence=ctx.createGain()
      monitor=silence
      meter.fftSize=1024
      const observe=session?null:observeOpening(meter,ctx.sampleRate)
      silence.gain.value=0
      graph.output.connect(meter).connect(silence).connect(ctx.destination)
      let band,loadMeter,samples,loadSteps,loadVoices=0,loadPeak=0
      if(load){
        band=new StudioMix(ctx,load)
        loadSteps=Score.timeline(load).steps
        loadMeter=ctx.createAnalyser()
        loadMeter.fftSize=2048
        samples=new Float32Array(loadMeter.fftSize)
        // Keep only the markers in the recorder. The second mixer is
        // independently metered before both signals hit the silent monitor.
        band.output.connect(loadMeter).connect(silence)
      }
      const rollTrace=[]
      const setup=band&&session?.cycles===8?StudioLongRehearsal.setupTrace():null
      let wakeMs,stepMs
      function schedule(target,mixer,step,remaining,elapsed,roll){
        const {scene,position}=step
        for(const [i,part] of target.scenes[scene].entries()){
          const n=Score.timeAt(target,i,position)
          if(n===null)continue
          const hits=Score.events(part,i,n,remaining+n,{linked:target.linked})
          if(!hits.length)continue
          const mix=Score.params(target,scene,i,n)
          for(const hit of hits){
            const entry=target===song?ctx.currentTime:null
            const start=mixer.hit(target,i,hit,when,mix,elapsed,undefined,timing.openingTag)
            const due=when+elapsed(hit.offset),ready=ctx.currentTime
            if(setup)setup.voice(j,entry,ready)
            timing.observeVoice(due,ready)
            if(session)session.voice(j,timing.stepVoices,target===song?'probe':roll?'roll':'ordinary',
              i,hit,due,ready,start,stepMs,wakeMs)
            if(target===load){
              loadVoices++
              if(roll){
                roll.voices++
                roll.minMarginMs=Math.min(roll.minMarginMs,(due-ready)*1000)
                if(ready>due)roll.lateVoices++
              }
            }else markers.push({step:j+1,due,wakeMs,stepMs,entryMs:round((due-entry)*1000),
              readyMs:round((due-ready)*1000),shiftMs:round(((start??due)-due)*1000)})
          }
        }
      }
      let finish
      const done=new Promise(resolve=>{finish=resolve})
      recorder=new TakeRecorder(ctx,meter,finish)
      const connected=performance.now()
      if(ctx.state!=='running')await ctx.resume()
      if(closed)return
      const running=performance.now()
      phase='clock'
      recorder.prepare?.()
      const opening=[load??song,loadSteps?.[0]??steps[0]]
      let stock=band&&timing.prepareChord(ctx,...opening)?band.voices:
        !band&&!session?timing.bassStock(graph.voices,ctx,...opening):null
      let preparedBass=false
      const gate=timing.startupGate(ctx,...opening)
      const restart=session&&interrupted?StudioLongRehearsal.restartGate(ctx,running):null
      const target=!session&&timing.playTarget(ctx,null,false,!!band&&!!stock)
      let quick=target?3:0
      let startup
      while(!closed){
        const stamp=performance.now()
        startup=gate(stamp)
        const progress=restart?.(stamp,!!startup)
        if(startup&&(!restart||progress.ready)){
          if(restart)onRestart?.(progress)
          break
        }
        if(target&&cue===undefined)cue=recorder.openingCue?.(target)??null
        const delay=quick?timing.recordPoll(ctx,quick,target):poll
        if(delay<poll)quick--
        await timing.startupPoll(stock,cue,delay)
        if(!band&&stock)preparedBass=!!graph.voices.bassReserve
        stock=null
      }
      if(cue){cue.onended=null;cue.disconnect();cue=null}
      if(closed)return
      const ready=performance.now()
      phase='arm'
      await recorder.start({timing:true,actionAt:started})
      if(closed)return
      const armed=performance.now(),startupMs=round(armed-started)
      Object.assign(startup,{contextMs:round(created-started),graphMs:round(connected-created),
        resumeMs:round(running-connected),clockMs:round(ready-running),recorderMs:round(armed-ready)})
      phase='schedule'
      const lead=timing.begin(ctx,...opening)
      const startClock=ctx.currentTime
      let when=startClock+lead,j=0
      if(session){
        session.origin=when
        session.arm(startClock,armed,buffer)
      }
      await new Promise((resolve,reject)=>{
        function pump(){
          try{
            let now=ctx.currentTime,budget=4
            const stamp=performance.now()
            if(session)session.observeClock(now,stamp,!document.hidden,document.hasFocus())
            wakeMs=timing.previousWake===null?null:round(stamp-timing.previousWake)
            timing.wake(stamp,j<steps.length?when:null,now)
            while(j<steps.length&&budget--&&canSchedule(timing,when,now,song,steps,load,loadSteps,j)){
              stepMs=round((when-now)*1000)
              if(traceLive&&j>=48&&j<56)liveWindow.push({step:j+1,gapMs:wakeMs,marginMs:stepMs,
                depth:timing.futureSteps.length,queuedMs:round(Math.max(0,(timing.futureSteps.at(-1)??now)-now)*1000),
                clockMs:round(now*1000),wallMs:round(performance.now()-started),early:timing.liveEarlyReads})
              if(setup)setup.begin(j,now,stepMs,performance.now())
              const preview=timing.preview,restarted=timing.observeStep(when,now)
              if(restarted){
                // The marker sequence opens on step zero and its first
                // bar has 14 steps. The opening check only reads step 1.
                timing.stopForRestart(graph.voices,now,song,{...steps[j],step:j})
                if(band)band.voices.stop(now)
                when=timing.restartAt(when,now)
              }
              const base=secondsAt(j*24)
              const elapsed=timing.stepTime(t=>secondsAt(j*24+t)-base)
              if(band){
                if(j&&loadSteps[j].scene!==loadSteps[j-1].scene)band.voices.stop(when)
                // Only the silent load mix counts here. The full minute
                // adds two clock reads to bracket the meter work.
                const roll=loadSteps[j].position>=5?
                  {step:j+1,stepMs,preview,restarted,voices:0,lateVoices:0,minMarginMs:Infinity}:null
                schedule(load,band,loadSteps[j],7-loadSteps[j].position,elapsed,roll)
                if(roll){
                  roll.minMarginMs=round(roll.minMarginMs)
                  rollTrace.push(roll)
                }
                if(setup)setup.meterIn(j,ctx.currentTime)
                loadMeter.getFloatTimeDomainData(samples)
                for(let k=0;k<samples.length;k++)loadPeak=Math.max(loadPeak,Math.abs(samples[k]))
                if(setup)setup.meterOut(j,ctx.currentTime)
              }
              if(session)session.step(j,restarted,samples,when,now,ctx.sampleRate)
              schedule(song,graph,steps[j],steps.length-j,elapsed)
              if(setup)setup.end(j,performance.now())
              if(traceLive&&j>=48&&j<56){
                const sample=liveWindow.at(-1)
                sample.setupMs=round(performance.now()-started-sample.wallMs)
                sample.audioMs=round(ctx.currentTime*1000-sample.clockMs)
                sample.remainingMs=round(stepMs-sample.audioMs)
              }
              when+=elapsed(24)
              j++
              if(band)timing.previewNext(load,loadSteps[j])
              now=ctx.currentTime
            }
            observe?.(markers,now)
            if(j===steps.length&&now>=when+.08)resolve()
          }catch(e){reject(e)}
        }
        interval=setInterval(pump,poll)
        pump()
      })
      clearInterval(interval)
      if(session)session.elapsed(armed,performance.now(),startClock,ctx.currentTime)
      phase='flush'
      recorder.stop()
      const wav=await done
      if(traceLive&&liveWindow.length)Object.assign(liveWindow[0],{readyMs:round(ready-started),
        armedMs:startupMs,firstSignal:recorder.firstSignal??null,baseMs:round((ctx.baseLatency||0)*1000)})
      const continuity=recorder.continuity
      const origin=continuity?.firstFrame!=null?continuity.firstFrame/ctx.sampleRate:(recorder.began??0)
      const trace=markers.map(({due,...row})=>({...row,dueMs:round((due-origin)*1000)}))
      return {wav,trace,...(setup?{setup:setup.finish(timing)}:{}),
        ...(!session?{snapshot:progress(),rollCoverSteps:timing.rollCoverSteps,
        fillSteps:timing.fillSteps,tailSteps:timing.tailSteps,
        earlyChordSteps:timing.earlyChordSteps,restCoverSteps:timing.restCoverSteps,
        ...(timing.lateHistory.length?{lateHistory:timing.lateHistory}:{}),
        clockCoverSteps:timing.clockCoverSteps,extraRollSteps:timing.extraRollSteps,
        gapCoverSteps:timing.gapCoverSteps,fastLossSteps:timing.fastLossSteps}:{}),
        ...(!session&&!band&&mode!=='stage'?{preparedBass}:{}),
        firstSignal:recorder.firstSignal,...(band?{rollTrace}:{}),continuity,startupMs,startup,
        steps:timing.steps,late:timing.late,restarts:timing.restarts,
        ...(timing.restarts?{restartLog:timing.restartLog(true)}:{}),
        ...(session&&timing.lateHistory.length?{lateWakes:timing.lateHistory}:{}),
        openingRestart:timing.openingStep?.restart,
        sustainedGuards:timing.sustainedGuards,setupGuards:timing.setupGuards,pressureGuards:timing.pressureGuards,loadVoices,loadPeak:round(loadPeak),
        voices:timing.voices,lateVoices:timing.lateVoices,firstMarginMs:round(timing.firstMarginMs),
        minMarginMs:round(timing.minMarginMs),
        worstMs:round(timing.worstMs),maxGapMs:round(timing.maxGapMs),p95GapMs:round(timing.p95GapMs),
        denseGuards:timing.denseGuards,previewGuards:timing.previewGuards,
        burstGuards:timing.burstGuards,longestWake:timing.longestWake,
        wakeGuards:timing.wakeGuards,leadMs:round(lead*1000),baseMs:round(ctx.baseLatency*1000),
        outputMs:round(ctx.outputLatency*1000)}
    }
    try{return await bounded(capture(),signal,session?session.cycles*17000+14000:sustained?13000:6000)}
    catch(error){
      if(!session&&!signal?.aborted&&error.message?.startsWith('Audio timed out'))error.progress=progress()
      throw error
    }
    finally{
      closed=true
      clearInterval(interval)
      if(cue){cue.onended=null;cue.disconnect()}
      // Stop listening before close. A cancelled take has no use for an
      // asynchronous stop acknowledgement, final PCM chunks or a WAV.
      try{recorder?.discardProbe?.()}catch{} // already disconnected
      try{monitor?.disconnect()}catch{}
      await bounded(release(ctx),null,300).catch(()=>{})
    }
  }

  // Both build probes keep one renderer open and use a fresh AudioContext
  // per mode. Alternate order within each workload, including dense Stage.
  function matchedPlan(platform,arch){
    const sustainedRuns=platform==='darwin'&&arch==='x64'?4:1
    return [[4,false,'live'],[2,true,'live'],[2,true,'stage'],[sustainedRuns,true,'live',true]]
      .flatMap(([count,dense,alternate,sustained=false])=>Array.from({length:count},(_,i)=>({
        first:i%2?alternate:'balanced',dense,alternate,sustained
      })))
  }

  async function run({signal,first='balanced',dense=false,sustained=false,alternate='live'}={}){
    if(busy)throw Error('A timing check is already running.')
    if(!['live','stage'].includes(alternate))throw Error('Choose Live or Stage for comparison.')
    if(!['balanced',alternate].includes(first))throw Error('Choose which of the two modes to run first.')
    if(typeof dense!=='boolean'||typeof sustained!=='boolean')throw Error('Choose a reference, dense or sustained test.')
    busy=true
    liveWindow=[]
    const report={format:'studio-timing/1',first,workload:sustained?'sustained':dense?'dense':'reference'}
    try{
      const song=fixture(sustained),load=dense||sustained?denseFixture(sustained):null
      let reference
      for(const mode of first==='balanced'?['balanced',alternate]:[alternate,'balanced']){
        try{
          if(signal?.aborted)throw Error('Timing check cancelled.')
          if(typeof AudioContext==='undefined'||typeof OfflineAudioContext==='undefined'||typeof AudioWorkletNode==='undefined')
            throw Error('Timing requires Web Audio, offline rendering and AudioWorklet.')
          const {wav,trace,continuity,snapshot,...metrics}=await take(song,mode,signal,load,sustained)
          if(!reference){
            const at=performance.now()
            try{
              reference=await bounded(StudioMix.render(song,-1,1,sustained?4:1).then(measure),signal,sustained?3200:1600)
            }catch(error){
              if(!signal?.aborted&&error.message?.startsWith('Audio timed out'))error.progress={
                ...snapshot,phase:'reference',elapsedMs:round(snapshot.elapsedMs+performance.now()-at)}
              throw error
            }
          }
          report[mode]={...metrics,...compare(await measure(wav,trace,continuity),reference,sustained)}
          const result=report[mode],pulse=metrics.firstSignal
          if(pulse&&result.status==='ok'&&Math.round(result.firstAttackMs*result.rate/1000)===pulse.sample){
            result.actionToAudioMs=TakeRecorder.firstMs(pulse,result.rate)
            result.actionToNoticeMs=pulse.deliveryMs
          }
          if(load&&report[mode].status==='ok'&&!(metrics.loadVoices===(sustained?668:167)&&metrics.loadPeak>0))
            Object.assign(report[mode],{status:'incomplete',reason:'No signal detected from the dense mix.'})
        }catch(e){
          const result=report[mode]={status:'unavailable',reason:e.message}
          const progress=timeoutProgress({...result,progress:e.progress},report.workload)
          if(progress)result.progress=progress
        }
      }
      return report
    }finally{busy=false}
  }

  // One clock and one uninterrupted capture for the entire rehearsal.
  // The ordinary paired benchmark keeps its original score and receipt.
  async function rehearse({signal,mode='balanced',cycles=8,onProgress,onClock,onPartial,onRestart,onRetry,workload='dense',buffer}={}){
    if(buffer!==undefined&&!['interactive','balanced','playback'].includes(buffer))throw Error('Unknown rehearsal buffer.')
    if(busy)throw Error('A timing check is already running.')
    const session=StudioLongRehearsal.session(mode,cycles,onProgress,workload,onClock)
    if(signal?.aborted)throw Error('Rehearsal cancelled.')
    if(typeof AudioContext==='undefined'||typeof OfflineAudioContext==='undefined'||typeof AudioWorkletNode==='undefined')
      throw Error('Rehearsal requires Web Audio, offline rendering and AudioWorklet.')
    busy=true
    try{
      const song=session.repeat(fixture(true)),load=workload==='reference'?null:session.repeat(denseFixture(true))
      const {wav,trace,continuity,...metrics}=await take(song,mode,signal,load,true,session,onRestart,onRetry,buffer)
      interrupted=false
      // Reuse one offline four-bar reference. Compare all bars with a
      // single offset so a mid-song slip survives the block boundaries.
      const ref=await bounded(StudioMix.render(fixture(true),-1,1,4).then(measure),signal,6000)
      const reference={attacks:Array.from({length:cycles},(_,j)=>
        ref.attacks.map(a=>({...a,ms:a.ms+7500*j}))).flat()}
      const measured=await bounded(measure(wav,trace,continuity),signal,6000)
      return session.finish(metrics,compare(measured,reference,true,cycles))
    }catch(error){
      interrupted=true
      const reason=signal?.aborted?'cancelled':error.message?.startsWith('Audio timed out')?'timeout':
        error.message?.startsWith('Audio clock stopped')?'stopped':'interrupted'
      const partial=session.snapshot(reason)
      if(partial)onPartial?.(partial)
      throw error
    }finally{busy=false}
  }

  function describe(report){
    return ['balanced',report.stage?'stage':'live'].map(mode=>{
      const r=report[mode],label=mode[0].toUpperCase()+mode.slice(1)+
        (report.workload==='sustained'?' · Sustained':report.workload==='dense'?' · Dense':'')
      const counts=r.attacks==null?'':r.attacks+'/'+(report.workload==='sustained'?20:6)+' attacks'+traceWarning([r.traceCheck])+' · '
      if(r.status!=='ok'){
        const progress=timeoutProgress(r,report.workload)
        if(progress)return label+' · '+r.reason+' '+timeoutText(progress)
        const evidence=probeEvidence(r)
        return (label+' · '+counts+r.reason+
          (r.unmatchedMarkers?.length?' Unmatched markers '+r.unmatchedMarkers.join(', ')+'.':'')+
          ' '+[probeSummary(evidence),probeSpacing(evidence,r.markerTrace?.[0]?.shiftMs,r.traceCheck?.state)]
            .filter(Boolean).join(' · ')).trimEnd()
      }
      return label+' · '+r.rate+' Hz · '+counts+r.startupMs+' ms to arm · '+
        (r.startup?'Clock wait '+r.startup.waitMs+' ms ('+r.startup.policy+') · ':'')+
        (r.actionToAudioMs!=null?r.actionToAudioMs+' ms to first audio (estimated) · ':'')+
        (r.actionToNoticeMs!=null?r.actionToNoticeMs+' ms to notification · ':'')+
        (r.sustainedGuards?r.sustainedGuards+' sustained extensions · ':'')+
        (r.loadVoices?r.loadVoices+' extra voices · ':'')+
        (r.denseGuards?r.denseGuards+' dense extensions · ':'')+
        (r.burstGuards?r.burstGuards+' repeated-gap extensions · ':'')+
        (r.earlyChordSteps?r.earlyChordSteps+' opening chords protected · ':'')+
        (r.restCoverSteps?r.restCoverSteps+' rests read early · ':'')+
        (r.fillSteps?r.fillSteps+' dense fills protected · ':'')+
        (r.tailSteps?r.tailSteps+' steps protected after paired rolls · ':'')+
        (r.lateHistory?.length?'First late voice at step '+r.lateHistory[0].step+' · ':'')+
        r.leadMs+' ms start lead · '+
        r.medianOffsetMs+' ms median offset · '+r.maxResidualMs+' ms worst residual · '+
        r.lateVoices+'/'+r.voices+' late voice setups · '+r.minMarginMs+' ms minimum margin · '+
        r.late+'/'+r.steps+' late steps · '+r.restarts+' restarts · '+r.p95GapMs+' ms p95 wake gap'+
        (r.restartLog?' · '+r.restartLog.events.map(e=>'Step '+e.step+' shifted '+e.shiftMs+' ms').join(' · '):'')
    }).join('\n')
  }
  return Object.freeze({get liveWindow(){return liveWindow.slice()},run,matchedPlan,canSchedule,rehearse,describe,measure,compare,fixture,denseFixture,markerSteps,traceReport,traceWarning,
    observeOpening,timeoutFields:Object.freeze(timeoutFields),timeoutProgress,timeoutText,probeEvidence:timingEvidence,probeSummary,probeSpacing,openingClocks})
})()
