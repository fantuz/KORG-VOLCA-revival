// Compare requested buffers on the current system output. No input stream,
// device label or identifier. Audio time must be measured independently.
'use strict'
globalThis.StudioOutput=(()=>{
  const hints=['interactive','balanced','playback']
  let current='interactive'
  const ms=seconds=>Number.isFinite(seconds)&&seconds>=0?Math.round(seconds*1e6)/1000:null
  function apply(hint){
    if(!hints.includes(hint))throw Error('Choose a valid buffer.')
    current=hint
  }
  function summarize(rows){
    if(rows.length!==6||rows.some((r,i)=>r.hint!==hints[Math.min(i,5-i)]||
      !Number.isFinite(r.audioMs)||!Number.isFinite(r.elapsedMs)||r.audioMs<0||r.elapsedMs<1900))
      throw Error('Incomplete buffer comparison.')
    const groups=hints.map(hint=>{
      const samples=rows.filter(r=>r.hint===hint)
      const speeds=samples.map(r=>100*r.audioMs/r.elapsedMs)
      const error=Math.max(...speeds.map(s=>Math.abs(s-100)))
      return {hint,samples,speeds,error}
    })
    // Favor the shortest request that stayed close on BOTH passes.
    // Round-off differences alone never justify a larger buffer.
    const candidate=groups.find(g=>g.error<=3)
    return {groups,suggestion:candidate?.hint??null}
  }
  async function measure(hint,signal){
    let timer,tick,abort,context,tone,interrupted=false
    const check=()=>{if(context.state!=='running')interrupted=true}
    try{
      const timeout=new Promise((_,reject)=>{
        abort=()=>reject(Error('Buffer comparison cancelled.'))
        timer=setTimeout(()=>reject(Error('Output did not respond. Check your audio device.')),6500)
        signal.addEventListener('abort',abort,{once:true})
      })
      context=new AudioContext({latencyHint:hint})
      const zero=context.createGain()
      tone=context.createOscillator()
      zero.gain.value=0
      tone.connect(zero).connect(context.destination)
      tone.start()
      await Promise.race([context.resume(),timeout])
      const wait=t=>new Promise(resolve=>{tick=setTimeout(resolve,t)})
      await Promise.race([wait(350),timeout])
      if(context.state!=='running')throw Error('Output did not start.')
      context.addEventListener('statechange',check)
      const begin=performance.now(),audio=context.currentTime
      await Promise.race([wait(2000),timeout])
      const elapsedMs=performance.now()-begin,audioMs=ms(context.currentTime-audio)
      if(interrupted||context.state!=='running'||elapsedMs>2750||audioMs==null)
        throw Error('Clock check interrupted. Keep Studio in front and retry.')
      return {hint,elapsedMs:ms(elapsedMs/1000),audioMs,rate:context.sampleRate,
        baseMs:ms(context.baseLatency),outputMs:ms(context.outputLatency)}
    }finally{
      clearTimeout(timer);clearTimeout(tick)
      signal.removeEventListener('abort',abort)
      context?.removeEventListener('statechange',check)
      try{tone?.stop()}catch{}
      try{tone?.disconnect()}catch{}
      if(context&&context.state!=='closed'){
        let limit
        try{
          await Promise.race([context.close(),new Promise((_,reject)=>{
            limit=setTimeout(()=>reject(Error('Could not close the test output.')),2000)
          })])
        }finally{clearTimeout(limit)}
      }
    }
  }
  async function compare(signal,progress,sample=measure){
    const rows=[]
    for(const hint of [...hints,...hints.slice().reverse()]){
      if(signal.aborted)throw Error('Buffer comparison cancelled.')
      progress(hint,rows.length+1)
      rows.push(await sample(hint,signal))
    }
    if(signal.aborted)throw Error('Buffer comparison cancelled.')
    return {format:'studio-output/1',rows,...summarize(rows)}
  }
  return Object.freeze({get current(){return current},apply,compare,summarize})
})()
