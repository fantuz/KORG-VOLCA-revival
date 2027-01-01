// Original, monophonic three-oscillator instrument. No sequencer or device I/O.
'use strict'
globalThis.BassVoice=(()=>{
  const defaults={wave1:'saw',wave2:'saw',wave3:'square',pitch1:0,pitch2:7,pitch3:-1200,
    octave:16,glide:24,cutoff:56,peak:42,amount:45,drive:25,attack:3,decay:43,
    sustain:'off',amp:'gate',mod:'triangle',target:'filter',rate:35,depth:0,level:58,ribbon:'key'}
  const waves=['saw','square','off']
  const menus={wave1:waves,wave2:waves,wave3:waves,octave:[64,32,16,8,4,2],
    sustain:['off','on'],amp:['gate','eg'],mod:['triangle','square'],
    target:['filter','pitch','amp','filter + pitch','filter + amp','pitch + amp','all'],
    ribbon:['key','narrow','wide']}
  const labels={level:'Volume',amount:'EG int',attack:'Attack',decay:'Decay / rel',glide:'Slide'}
  const bounds={pitch1:[-1200,1200],pitch2:[-1200,1200],pitch3:[-1200,1200]}
  const patches={
    'Copper stack':{},
    'Round sub':{wave1:'square',wave2:'off',pitch3:0,cutoff:39,peak:15,amp:'eg',sustain:'on',amount:12},
    'Acid slide':{wave2:'off',wave3:'off',cutoff:37,peak:86,amount:72,drive:59,glide:46,decay:37},
    'Open fifth':{pitch2:702,pitch3:-1200,cutoff:64,peak:24,attack:11,amp:'eg',sustain:'on'},
    'Pulse motor':{wave1:'square',wave2:'square',pitch2:-9,mod:'square',depth:58,rate:64,target:'filter + amp',peak:54},
    'Glass wire':{pitch2:1200,pitch3:4,amp:'eg',cutoff:46,attack:6,decay:38,peak:65,amount:62}
  }
  // CC49 is a sequencer gate length. Solo gates follow Note Off.
  const mapping={5:'glide',11:'level',40:'octave',41:'rate',42:'depth',43:'pitch1',44:'pitch2',45:'pitch3',
    46:'attack',47:'decay',48:'amount',1:'depth',7:'level',71:'peak',74:'cutoff'}
  function convert(key,v){
    if(key==='octave')return menus.octave[Math.floor(v*menus.octave.length/128)]
    if(Object.hasOwn(bounds,key)){
      const x=(v-64)/(v<64?64:63)
      return Math.round(1200*x*Math.abs(x))
    }
    return Math.round(v*100/127)
  }
  const keyFactory=typeof module==='object'?require('../monotribe/solo_keys'):globalThis.SoloKeys
  const keys=(emit,hit,control,patch=()=>defaults)=>keyFactory(emit,hit,control,{mapping,convert,drums:false,
    transpose:()=>12*Math.log2(16/patch().octave)})
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
      Object.keys(defaults).some(k=>{
        const v=p[k],[min,max]=bounds[k]??[0,100]
        return !Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(v):!Number.isInteger(v)||v<min||v>max)
      }))throw Error('Invalid VOLCA Bass patch.')
    return {...p}
  }
  function read(data){
    if(data?.format!=='volca-bass-voice/1'||Object.keys(data).length!==2)throw Error('Choose a VOLCA Bass patch.')
    return validate(data.patch)
  }
  const patchFile=patch=>({format:'volca-bass-voice/1',patch})
  // The common controller displays absolute keyboard pitch. MIDI notes
  // enter at concert pitch and are transposed by the panel octave relative to 16'.
  function pitchAt(x,p){
    x=Math.max(0,Math.min(1,x))
    const n=(p.ribbon==='wide'?12+102*x:21+12*Math.log2(64/p.octave)+17*x)
    return p.ribbon==='key'?Math.round(n):n
  }
  class Engine{
    constructor(rate,p){
      this.rate=rate;this.p=p
      this.phase=[0,.19,.43];this.tune=[p.pitch1,p.pitch2,p.pitch3]
      this.low=this.band=this.lfo=this.env=this.gate=this.amp=this.velocity=0
      this.cut=p.cutoff;this.vol=p.level;this.pitch=this.target=48;this.rising=false
      this.waves=[p.wave1,p.wave2,p.wave3]
      this.pitches=[...this.tune]
    }
    command(e){
      if(e.patch){
        this.p=e.patch
        this.waves=[this.p.wave1,this.p.wave2,this.p.wave3]
        this.pitches=[this.p.pitch1,this.p.pitch2,this.p.pitch3]
      }else if(e.panic){
        this.low=this.band=this.env=this.gate=this.amp=this.velocity=0
        this.rising=false
      }else if(e.off){this.gate=0;this.rising=false}
      else if(Number.isFinite(e.note)){
        const slide=this.gate&&this.p.glide>0
        if(!this.gate)this.pitch=e.note
        if(!this.gate||e.trigger&&!slide){this.lfo=0;this.rising=true}
        this.target=e.note;this.gate=1;this.velocity=e.velocity/127
      }
    }
    blep(t,dt){
      if(t<dt){const x=t/dt;return x+x-x*x-1}
      if(t>1-dt){const x=(t-1)/dt;return x*x+2*x+1}
      return 0
    }
    render(out){
      const p=this.p,sr=this.rate
      if(!this.gate&&this.amp<1e-6&&this.env<1e-6){out.fill(0);return}
      const modPitch=p.target==='all'||p.target.includes('pitch')
      const modCut=p.target==='all'||p.target.includes('filter')
      const modAmp=p.target==='all'||p.target.includes('amp')
      const speed=.05*800**(p.rate/100)/sr,depth=(p.depth/100)**1.6
      const slew=t=>1-Math.exp(-1/(sr*t))
      const glide=slew(.00035+.26*(p.glide/100)**2),edge=slew(.0016),smooth=slew(.005)
      const attack=1/(sr*(.001+1.45*(p.attack/100)**2)),fall=slew(.012+1.8*(p.decay/100)**2)
      const damping=1.92-1.84*(p.peak/100)**.7
      for(let i=0;i<out.length;i++){
        const l=(p.mod==='triangle'?1-4*Math.abs(this.lfo-.5):this.lfo<.5?1:-1)*depth
        this.lfo=(this.lfo+speed)%1
        this.pitch+=glide*(this.target-this.pitch)
        const hz=440*2**((this.pitch-69+(modPitch?l*12:0))/12)
        let sum=0
        for(let j=0;j<3;j++){
          this.tune[j]+=smooth*(this.pitches[j]-this.tune[j])
          const dt=Math.min(.44,hz*2**(this.tune[j]/1200)/sr),t=this.phase[j]
          this.phase[j]=(t+dt)%1
          if(this.waves[j]==='saw')sum+=2*t-1-this.blep(t,dt)
          if(this.waves[j]==='square')sum+=(t<.5?1:-1)+this.blep(t,dt)-this.blep((t+.5)%1,dt)
        }
        if(this.rising){
          this.env=Math.min(1,this.env+attack)
          if(this.env>=1)this.rising=false
        }else if(!this.gate||p.sustain==='off')this.env*=1-fall
        this.cut+=smooth*(p.cutoff-this.cut)
        const freq=35*2**(this.cut*.085+this.env*p.amount*.043+(modCut?l*3:0))
        const g=Math.tan(Math.PI*Math.min(.42,freq/sr)),x=Math.tanh(sum*(.31+p.drive*.006))
        const v=(this.band+g*(x-this.low))/(1+g*(g+damping))
        const low=this.low+g*v
        this.band=2*v-this.band;this.low=2*low-this.low
        const gain=(p.amp==='eg'?this.env:this.gate)*this.velocity*(modAmp?1+(l-depth)*.5:1)
        this.amp+=edge*(gain-this.amp)
        this.vol+=smooth*(p.level-this.vol)
        out[i]=Math.tanh(low*1.45)*this.amp*this.vol*.006
      }
    }
  }
  function worklet(){
    return Engine.toString()+`
      class Bass extends AudioWorkletProcessor{
        constructor(opts){
          super()
          this.engine=new Engine(sampleRate,opts.processorOptions)
          this.port.onmessage=e=>this.engine.command(e.data)
        }
        process(inputs,outputs){this.engine.render(outputs[0][0]);return true}
      }
      registerProcessor('bass-voice',Bass)`
  }
  return {defaults,menus,labels,bounds,patches,mapping,convert,validate,read,pitchAt,keys,Engine,worklet,patchFile}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.BassVoice
