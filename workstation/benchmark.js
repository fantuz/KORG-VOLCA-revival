// Same opt-in, silent renderer probe in desktop packages and browsers.
// Everything is local to the trial, including the score, timing, mixer and recorder.
'use strict'
globalThis.StudioBenchmark=(()=>{
  const phrase=[[1,36,122],[3,48,73],[6,43,99],[9,51,60],[12,55,109],[14,39,86]]
  const scoreMs=[0,287.5,737.5,1125,1500,1750]
  const round=x=>Number.isFinite(x)?Math.round(1000*x)/1000:null
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  let busy=false

  function fixture(){
    const song=Score.make()
    song.chaining=true
    song.chain='AB'
    song.timing=[{bar:1,tick:0,meter:'7/8'},{bar:1,tick:12,us:600000},
      {bar:1,tick:132,us:500000},{bar:2,tick:0,meter:'5/8'}]
    song.mix[0].decay=0
    for(const [step,note,velocity] of phrase)
      Object.assign(song.scenes[0][0].steps[step-1],{note,velocity,gate:2})
    return song
  }

  // Detect attacks independently at each rate, following test_timing.cjs.
  async function measure(blob){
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
    return {rate,attacks}
  }

  function compare(take,reference){
    const live=take.attacks,offline=reference.attacks
    const result={rate:take.rate,attacks:live.length,referenceAttacks:offline.length,
      attackMs:live.map(a=>round(a.ms)),referenceMs:offline.map(a=>round(a.ms)),firstAttackMs:round(live[0]?.ms)}
    if(live.length!==phrase.length||offline.length!==phrase.length)
      return {...result,status:'incomplete',reason:'Expected six attacks in each recording.'}
    const deviations=offline.map((a,i)=>a.ms-scoreMs[i])
    if(Math.max(...deviations)-Math.min(...deviations)>4)
      return {...result,status:'incomplete',reason:'Offline reference drifted from the score.'}
    const offsets=live.map((a,i)=>a.ms-offline[i].ms).sort((a,b)=>a-b)
    const median=(offsets[2]+offsets[3])/2
    const maxResidual=Math.max(...offsets.map(v=>Math.abs(v-median)))
    return {...result,status:'ok',medianOffsetMs:round(median),maxResidualMs:round(maxResidual),
      maxLevelDifferenceDb:round(Math.max(...live.map((a,i)=>Math.abs(a.db-offline[i].db))))}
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

  async function take(song,mode,signal){
    const timing=new StudioTiming()
    timing.select(mode)
    const {warmup,poll}=timing.settings
    const {steps,secondsAt}=Score.timeline(song,1,1)
    const started=performance.now()
    const ctx=new AudioContext({latencyHint:'interactive'})
    let interval,recorder,closed=false
    async function capture(){
      const graph=new StudioMix(ctx,song)
      // Match Studio's pre-roll through the post-master meter. The monitoring
      // branch is always at zero gain. The parallel worklet only copies samples.
      const meter=ctx.createAnalyser(),silence=ctx.createGain()
      meter.fftSize=1024
      silence.gain.value=0
      graph.output.connect(meter).connect(silence).connect(ctx.destination)
      let finish
      const done=new Promise(resolve=>{finish=resolve})
      recorder=new TakeRecorder(ctx,meter,finish)
      if(ctx.state!=='running')await ctx.resume()
      while(!closed&&ctx.currentTime<warmup)await delay(poll)
      if(closed)return
      await recorder.start()
      if(closed)return
      const startupMs=round(performance.now()-started)
      const lead=timing.begin(ctx)
      let when=ctx.currentTime+lead,j=0
      await new Promise((resolve,reject)=>{
        function pump(){
          try{
            timing.wake()
            const now=ctx.currentTime
            while(j<steps.length&&when<now+timing.horizon){
              if(timing.observeStep(when,now)){
                graph.voices.stop(now)
                when=now+timing.settings.lead
              }
              const {scene,position}=steps[j]
              const base=secondsAt(j*24),elapsed=t=>secondsAt(j*24+t)-base
              for(const [i,part] of song.scenes[scene].entries()){
                const n=Score.timeAt(song,i,position)
                if(n===null)continue
                const mix=Score.params(song,scene,i,n)
                for(const hit of Score.events(part,i,n,steps.length-j+n,{linked:song.linked})){
                  graph.hit(song,i,hit,when,mix,elapsed)
                  timing.observeVoice(when+elapsed(hit.offset),ctx.currentTime)
                }
              }
              when+=elapsed(24)
              j++
            }
            if(j===steps.length&&now>=when+.08)resolve()
          }catch(e){reject(e)}
        }
        interval=setInterval(pump,poll)
        pump()
      })
      clearInterval(interval)
      recorder.stop()
      const wav=await done
      return {wav,startupMs,steps:timing.steps,late:timing.late,restarts:timing.restarts,
        voices:timing.voices,lateVoices:timing.lateVoices,firstMarginMs:round(timing.firstMarginMs),
        minMarginMs:round(timing.minMarginMs),
        worstMs:round(timing.worstMs),maxGapMs:round(timing.maxGapMs),p95GapMs:round(timing.p95GapMs),
        wakeGuards:timing.wakeGuards,leadMs:round(lead*1000),baseMs:round(ctx.baseLatency*1000),
        outputMs:round(ctx.outputLatency*1000)}
    }
    try{return await bounded(capture(),signal,6000)}
    finally{
      closed=true
      clearInterval(interval)
      if(recorder?.active)recorder.stop()
      await bounded(ctx.close(),null,300).catch(()=>{})
    }
  }

  async function run({signal,first='balanced'}={}){
    if(busy)throw Error('A timing check is already running.')
    if(!['balanced','live'].includes(first))throw Error('Choose Balanced or Live first.')
    busy=true
    const report={format:'studio-timing/1',first}
    try{
      const song=fixture()
      let reference
      for(const mode of first==='balanced'?['balanced','live']:['live','balanced']){
        try{
          if(signal?.aborted)throw Error('Timing check cancelled.')
          if(typeof AudioContext==='undefined'||typeof OfflineAudioContext==='undefined'||typeof AudioWorkletNode==='undefined')
            throw Error('Timing requires Web Audio, offline rendering and AudioWorklet.')
          const {wav,...metrics}=await take(song,mode,signal)
          reference??=await bounded(StudioMix.render(song,-1,1,1).then(measure),signal,1600)
          report[mode]={...metrics,...compare(await measure(wav),reference)}
        }catch(e){report[mode]={status:'unavailable',reason:e.message}}
      }
      return report
    }finally{busy=false}
  }

  function describe(report){
    return ['balanced','live'].map(mode=>{
      const r=report[mode],label=mode==='live'?'Live':'Balanced'
      if(r.status!=='ok')return label+' · '+r.reason
      return label+' · '+r.rate+' Hz · '+r.attacks+'/6 attacks · '+r.startupMs+' ms to arm · '+
        r.leadMs+' ms start lead · '+
        r.medianOffsetMs+' ms median offset · '+r.maxResidualMs+' ms worst residual · '+
        r.lateVoices+'/'+r.voices+' late voice setups · '+r.minMarginMs+' ms minimum margin · '+
        r.late+'/'+r.steps+' late steps · '+r.p95GapMs+' ms p95 wake gap'
    }).join('\n')
  }
  return Object.freeze({run,describe,measure,compare,fixture})
})()
