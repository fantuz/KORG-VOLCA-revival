// Independent monophonic voice. No sequencer, project, firmware or MIDI port dependency.
'use strict'
globalThis.TribeVoice=(()=>{
  const defaults={wave:'saw',octave:16,noise:0,cutoff:66,peak:38,drive:22,env:'gate',
    mod:'triangle',mode:'slow',target:'filter',rate:39,depth:16,glide:0,level:57,drums:55,ribbon:'key',warmth:0}
  const menus={wave:['saw','triangle','square'],octave:[64,32,16,8,4,2],env:['decay','gate','attack'],
    mod:['saw','triangle','square','hold'],mode:['slow','fast','1shot'],target:['pitch','filter','both'],
    ribbon:['key','narrow','wide']}
  const patches={
    'Amber bass':{warmth:47},
    'Rubber lead':{warmth:64,wave:'square',octave:8,cutoff:54,peak:68,glide:36,target:'pitch',depth:5,rate:65},
    'Glass pluck':{warmth:25,wave:'triangle',env:'decay',octave:4,mode:'1shot',mod:'saw',depth:67,rate:53,peak:54},
    'Sample & hold':{warmth:35,mod:'hold',rate:81,depth:65,cutoff:53,peak:80,noise:14},
    'Slow drift':{warmth:57,wave:'triangle',env:'attack',noise:24,target:'both',glide:50,depth:15,rate:20,ribbon:'narrow'},
    'Metal sweep':{warmth:72,wave:'square',mode:'fast',rate:60,depth:56,target:'both',env:'decay',ribbon:'wide'}
  }
  const mapping={1:'depth',5:'glide',7:'level',11:'level',16:'rate',71:'peak',74:'cutoff',76:'rate'}
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
        Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(p[k]):
          !Number.isInteger(p[k])||p[k]<0||p[k]>100)))throw Error('Invalid voice patch.')
    return {...p}
  }
  function read(data){
    if(data?.format==='monotribe-voice/1'&&Object.keys(data).length===2&&data.patch&&
        !Object.hasOwn(data.patch,'warmth'))return validate({...data.patch,warmth:0})
    if(data?.format!=='monotribe-voice/2'||Object.keys(data).length!==2)throw Error('Choose a MONOTRIBE voice patch.')
    return validate(data.patch)
  }
  function pitchAt(x,p){
    x=Math.max(0,Math.min(1,x))
    if(p.ribbon==='wide')return 12+102*x
    const n=21+12*Math.log2(64/p.octave)+17*x
    return p.ribbon==='key'?Math.round(n):n
  }
  const keyFactory=typeof module==='object'?require('./solo_keys'):globalThis.SoloKeys
  const keys=(emit,hit,control)=>keyFactory(emit,hit,control,{mapping})
  const patchFile=p=>({format:'monotribe-voice/2',patch:p})
  // This class is also the exact DSP used in the AudioWorklet. The two-pole
  // state-variable filter models the response, not the component circuit.
  class Engine{
    constructor(rate,p){
      this.rate=rate;this.p=p;this.seed=193
      this.phase=this.lfo=this.held=this.band=this.low=this.amp=this.velocity=this.gate=0
      this.pitch=this.target=48;this.age=0;this.cut=p.cutoff;this.vol=p.level
      this.color=p.warmth/100
      this.driftPhase=0;this.dc=this.outputMean=0
    }
    command(e){
      if(e.patch)this.p=e.patch
      else if(e.panic){this.gate=this.amp=this.band=this.low=this.dc=this.outputMean=0;this.velocity=0}
      else if(e.off)this.gate=0
      else if(Number.isFinite(e.note)){
        this.target=e.note
        if(!this.gate)this.pitch=e.note
        this.velocity=e.velocity/127
        this.gate=1
        if(e.trigger){
          this.age=0
          if(this.p.mode!=='slow'){this.lfo=0;this.held=this.random()}
        }
      }
    }
    random(){
      this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
      return this.seed/2147483648-1
    }
    blep(t,dt){
      if(t<dt){const x=t/dt;return 2*x-x*x-1}
      if(t>1-dt){const x=(t-1)/dt;return x*x+2*x+1}
      return 0
    }
    render(out){
      const p=this.p,sr=this.rate
      const speed=(p.mode==='fast'?5000**(p.rate/100):.05*360**(p.rate/100))/sr
      const glide=1-Math.exp(-1/(sr*(.0004+.32*(p.glide/100)**2)))
      const smooth=1-Math.exp(-1/(sr*.006)),edge=1-Math.exp(-1/(sr*.0018))
      const dcRate=1-Math.exp(-2*Math.PI*12/sr)
      const damp=2-.1-1.855*(p.peak/100)**.65,depth=(p.depth/100)**1.5
      if(!this.gate&&this.amp<1e-6&&p.mode!=='slow'){out.fill(0);return}
      for(let i=0;i<out.length;i++){
        const u=this.lfo
        const l=p.mode==='1shot'&&u>=.5?0:p.mod==='hold'?this.held:
          p.mod==='triangle'?1-4*Math.abs(u-.5):p.mod==='square'?(u<.5?1:-1):1-2*u
        this.lfo+=speed
        if(this.lfo>=1){
          if(p.mode==='1shot')this.lfo=1
          else {this.lfo-=1;this.held=this.random()}
        }
        if(!this.gate&&this.amp<1e-6){out[i]=0;continue}
        this.pitch+=glide*(this.target-this.pitch)
        // Bounded, slow beating under two cents. Use a separate phase so
        // changing the tone never changes the noise or sample-and-hold seed.
        this.color+=smooth*(p.warmth/100-this.color)
        const color=this.color
        this.driftPhase=(this.driftPhase+1/sr)%100
        const drift=color*(.012*Math.sin(2*Math.PI*.37*this.driftPhase)+
          .006*Math.sin(2*Math.PI*.91*this.driftPhase))
        const pitch=this.pitch+(p.target==='filter'?0:l*12*depth)+drift
        const dt=Math.min(.45,440*2**((pitch-69)/12)/sr),t=this.phase
        const osc=p.wave==='triangle'?1-4*Math.abs(t-.5):p.wave==='saw'?2*t-1-this.blep(t,dt):
          (t<.5?1:-1)+this.blep(t,dt)-this.blep((t+.5)%1,dt)
        this.phase=(t+dt)%1
        // Asymmetric input saturation adds even harmonics. Keep the old
        // signal path exactly at zero. A slow DC servo removes the bias.
        const signal=(osc+this.random()*p.noise/100)*(.78+p.drive*.028)
        const bias=color*.24
        const clean=Math.tanh(signal)
        const shaped=color?Math.tanh(signal*(1+color*.46)+bias):clean
        this.dc+=(shaped-clean-this.dc)*dcRate
        const x=shaped-this.dc
        this.cut+=smooth*(p.cutoff-this.cut)
        const hz=35*2**(this.cut*.085+(p.target==='pitch'?0:l*3*depth))
        const g=Math.tan(Math.PI*Math.min(.42,hz/sr))
        // Extra feedback damping only at higher internal levels rounds
        // resonant transients without clipping the signal at the output.
        const loss=damp+color*.32*Math.min(1,this.band*this.band)
        const v=(this.band+g*(x-this.low))/(1+g*(g+loss))
        const low=this.low+g*v
        this.band=2*v-this.band
        this.low=2*low-this.low
        const age=this.age++/sr
        const env=p.env==='gate'?1:p.env==='attack'?1-Math.exp(-age*6):Math.exp(-age*4.2)
        this.amp+=(this.gate*this.velocity*env-this.amp)*(this.gate?edge:smooth)
        this.vol+=smooth*(p.level-this.vol)
        // The final saturator can reintroduce a small offset. Remove
        // it before the VCA. Preserve the exact dry response at zero.
        const saturated=Math.tanh(low*1.6)
        this.outputMean+=(saturated-this.outputMean)*dcRate
        const coupled=saturated-Math.min(1,color*20)*this.outputMean
        out[i]=Math.min(1,Math.max(-1,coupled))*this.amp*this.vol*.006
      }
    }
  }
  // Keep a dry twin in phase. Estimate loudness over the same blocks, then
  // crossfade to a bounded RMS match. The comparison never edits the patch.
  class MatchedVoice{
    constructor(rate,p){
      this.warm=new Engine(rate,p)
      this.dry=new Engine(rate,{...p,warmth:0})
      this.buf=new Float32Array(128)
      this.rate=rate;this.target=this.mix=this.a=this.b=0;this.gain=1
    }
    command(e){
      if(typeof e.bypass==='boolean'){this.target=+e.bypass;return}
      this.warm.command(e)
      this.dry.command(e.patch?{patch:{...e.patch,warmth:0}}:e)
      if(e.panic){this.a=this.b=0;this.gain=1}
    }
    render(out){
      if(this.buf.length!==out.length)this.buf=new Float32Array(out.length)
      const dry=this.buf
      this.warm.render(out);this.dry.render(dry)
      let a=0,b=0
      for(let i=0;i<out.length;i++){a+=out[i]*out[i];b+=dry[i]*dry[i]}
      const smooth=1-Math.exp(-out.length/(this.rate*.2))
      this.a+=smooth*(a/out.length-this.a);this.b+=smooth*(b/out.length-this.b)
      const gain=this.b>1e-7&&this.a>1e-7?Math.min(2,Math.max(.5,Math.sqrt(this.a/this.b))):1
      const ramp=1/(this.rate*.015),trim=1/(this.rate*.03)
      for(let i=0;i<out.length;i++){
        this.mix+=Math.max(-ramp,Math.min(ramp,this.target-this.mix))
        this.gain+=trim*(gain-this.gain)
        if(this.mix)out[i]+=this.mix*(Math.max(-.95,Math.min(.95,dry[i]*this.gain))-out[i])
      }
    }
  }
  function worklet(){
    return Engine.toString()+'\n'+MatchedVoice.toString()+`
      class Voice extends AudioWorkletProcessor {
        constructor(options){
          super()
          this.engine=new MatchedVoice(sampleRate,options.processorOptions)
          this.port.onmessage=e=>this.engine.command(e.data)
        }
        process(inputs,outputs){this.engine.render(outputs[0][0]);return true}
      }
      registerProcessor('tribe-voice',Voice)`
  }
  return {defaults,menus,patches,mapping,validate,read,pitchAt,keys,Engine,MatchedVoice,worklet,patchFile}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeVoice
