// Shared real-time / offline stereo graph. No microphone or hardware access.
'use strict'
globalThis.StudioMix = class StudioMix {
  constructor(ctx,p,offline=false){
    this.ctx=ctx
    this.offline=offline
    this.voices=new Voices(ctx)
    this.master=ctx.createGain()
    this.delay=ctx.createDelay(2)
    this.feedback=ctx.createGain()
    this.wet=ctx.createGain()
    this.saturate=ctx.createWaveShaper()
    this.drive=ctx.createGain()
    this.clean=ctx.createGain()
    this.sum=ctx.createGain()
    this.saturate.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh((i/1024-1)*3)*.64)
    this.sum.connect(this.clean).connect(this.master)
    this.sum.connect(this.saturate).connect(this.drive).connect(this.master)
    this.delay.connect(this.feedback).connect(this.delay)
    this.delay.connect(this.wet).connect(this.sum)
    this.parts=p.mix.map(()=>{
      const input=ctx.createGain(),pan=ctx.createStereoPanner(),send=ctx.createGain()
      input.connect(pan).connect(this.sum)
      pan.connect(send).connect(this.delay)
      return {input,pan,send}
    })
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-6;limiter.knee.value=3;limiter.ratio.value=12
    limiter.attack.value=.002;limiter.release.value=.16
    this.master.connect(limiter)
    this.output=limiter
    this.update(p,true)
  }
  update(p,initial=false){
    const set=(a,x)=>{
      if(initial)a.value=x
      else a.setTargetAtTime(x,this.ctx.currentTime,.008)
    }
    const d=p.fx.drive/100
    set(this.clean.gain,1-d);set(this.drive.gain,d)
    set(this.wet.gain,p.fx.delay/100)
    set(this.feedback.gain,p.fx.feedback*.007)
    set(this.delay.delayTime,Score.duration(p)*3)
    set(this.master.gain,p.master/100)
    this.parts.forEach(({input,pan,send},i)=>{
      set(input.gain,Score.audible(p,i)?p.mix[i].level/100:0)
      set(pan.pan,p.mix[i].pan/100)
      set(send.gain,p.mix[i].send/100)
    })
  }
  hit(p,i,event,start,mix){
    const tick=Score.duration(p)/24
    this.voices.hit(this.parts[i].input,start+event.offset*tick,event.gate*tick,event.note,
      event.velocity,Score.tracks[i].type,{...mix,cutoff:event.cutoff??mix.cutoff,slideFrom:event.slideFrom??undefined})
  }
  static bars(p){return p.chaining?p.chain.length:1}
  // A shared transport from the beginning preserves independent loop phases,
  // conditional hits, and A/B handoffs when a range begins mid-arrangement.
  static timeline(p,from,to){
    Score.validate(p)
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>this.bars(p))
      throw Error('Choose a valid range within the arrangement.')
    const c=Score.cursor(p), steps=[]
    for(let n=0;n<to*16;n++){
      if(n>=(from-1)*16)steps.push({scene:c.scene,position:c.position})
      Score.advance(c,p)
    }
    // Only a change of scene cuts previous voices. A repeated bar keeps ringing.
    let cut=null
    for(let i=steps.length-1;i>=0;i--){
      if(i+1<steps.length && steps[i+1].scene!==steps[i].scene)cut=i+1
      steps[i].cut=cut
    }
    return steps
  }

  // Render the attacks in just one block. Effects, compressor and master are
  // deliberately absent, so stereo tails from different blocks can be added.
  static async dryBlock(p,steps,tracks,begin,end,frame,rate,signal){
    const pending=[],tick=Score.duration(p)/24
    // Align the offline render quantum to the full song. A fresh context
    // otherwise samples filter automation at a different phase after a cut.
    const pad=frame(begin)%128
    const origin=frame(begin)-pad
    let length=0
    for(let j=begin;j<end;j++){
      const {scene,position,cut}=steps[j]
      for(const i of tracks){
        if(!Score.audible(p,i)||!p.mix[i].level)continue
        const n=Score.timeAt(p,i,position)
        if(n===null)continue
        const part=p.scenes[scene][i]
        const events=Score.events(part,i,n,n+steps.length-j,{linked:p.linked})
        for(const e of events){
          const start=frame(j,e.offset)-origin
          const stop=cut===null?null:frame(cut)-origin
          // One second beyond the gate covers all existing voice envelopes,
          // including the pitched Kick. A long tie can span several blocks.
          const last=start+Math.ceil((e.gate*tick+1)*rate)
          length=Math.max(length,Math.min(last,stop??Infinity))
          pending.push({i,e,start,stop,mix:Score.params(p,scene,i,n)})
        }
      }
    }
    if(!pending.length)return null
    const ctx=new OfflineAudioContext(2,length,rate)
    const voices=new Voices(ctx), inputs=new Map()
    for(const [k,{i,e,start,stop,mix}] of pending.entries()){
      if(k && k%64===0){
        // Let transport timers and the Cancel control run during dense fills.
        await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
        if(signal?.aborted)throw new DOMException('Stem export cancelled.','AbortError')
      }
      if(!inputs.has(i)){
        const input=ctx.createGain(),pan=ctx.createStereoPanner()
        input.gain.value=mix.level/100
        pan.pan.value=mix.pan/100
        input.connect(pan).connect(ctx.destination)
        inputs.set(i,input)
      }
      // Keep floating division from rounding an exact attack up by one sample.
      voices.hit(inputs.get(i),Math.max(0,start-1e-5)/rate,e.gate*tick,e.note,e.velocity,Score.tracks[i].type,
        {...mix,cutoff:e.cutoff??mix.cutoff,slideFrom:e.slideFrom??undefined})
      if(stop!==null && stop!==pending[k+1]?.stop)voices.stop(stop/rate)
    }
    const audio=await ctx.startRendering()
    return {getChannelData:ch=>audio.getChannelData(ch).subarray(pad)}
  }
  static async render(p,group,from,to){
    Score.validate(p)
    const seconds=Score.duration(p),rate=44100
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>this.bars(p))
      throw Error('Choose a valid range within the arrangement.')
    const duration=seconds*16*(to-from+1)
    if(duration>120)throw Error('Render up to 120 seconds at a time. Shorten the bar range.')
    if(group!==-1&&!Score.groups[group])throw Error('Choose an instrument.')
    // Settle the dynamics compressor before the first attack. Trim the silent
    // lead from the returned PCM so time zero and the requested length stay put.
    const lead=128*128
    const ctx=new OfflineAudioContext(2,Math.ceil((duration+2)*rate)+lead,rate)
    const graph=new StudioMix(ctx,p,true)
    graph.output.connect(ctx.destination)
    const c=Score.cursor(p)
    let barScene,attacks=0
    for(let j=0;j<to*16;j++){
      if(j>=(from-1)*16){
        const when=lead/rate+(j-(from-1)*16)*seconds
        if(barScene!==undefined && barScene!==c.scene)graph.voices.stop(when)
        barScene=c.scene
        for(const [i,l] of p.scenes[c.scene].entries()){
          if((group!==-1&&Score.tracks[i].group!==group)||!Score.audible(p,i))continue
          const pos=Score.timeAt(p,i,c.position)
          if(pos===null)continue
          const m=Score.params(p,c.scene,i,pos)
          for(const hit of Score.events(l,i,pos,Infinity,{linked:p.linked})){
            if(++attacks>16000)throw Error('Too many voices in one render. Use a shorter range.')
            graph.hit(p,i,hit,when,m)
          }
        }
      }
      Score.advance(c,p)
    }
    graph.voices.stop(lead/rate+duration)
    const buffer=await ctx.startRendering()
    const pcm=new Int16Array((ctx.length-lead)*2)
    for(let ch=0;ch<2;ch++){
      const samples=buffer.getChannelData(ch).subarray(lead)
      for(let i=0;i<samples.length;i++)pcm[i*2+ch]=Math.round(32767*Math.max(-1,Math.min(1,samples[i])))
    }
    return TakeRecorder.wav(rate,[pcm])
  }
}
