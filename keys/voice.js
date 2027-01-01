// VOLCA Keys Solo. Three oscillators share one low-pass filter and envelope.
'use strict'
globalThis.KeysVoice=(()=>{
  const defaults={voice:'poly',octave:16,detune:12,glide:0,vcoEG:0,cutoff:58,peak:31,amount:37,
    drive:25,mod:'triangle',sync:'off',rate:29,depth:0,filterLfo:9,attack:3,decay:30,sustain:72,
    time:42,feedback:24,level:62,ribbon:'key'}
  const menus={voice:['poly','unison','octave','fifth','unison ring','poly ring'],octave:[64,32,16,8,4,2],
    mod:['triangle','saw','square'],sync:['off','on'],ribbon:['key','narrow','wide']}
  const patches={
    'Sunlit brass':{},
    'Satin strings':{detune:24,glide:10,attack:31,decay:52,cutoff:47,peak:16,feedback:38,filterLfo:18,depth:5},
    'Three in one':{voice:'unison',detune:38,cutoff:42,peak:65,glide:36,sustain:43,time:24,feedback:0},
    'Octave bell':{voice:'octave',vcoEG:15,amount:52,cutoff:35,sustain:0,decay:55,time:60,feedback:36},
    'Fifth current':{voice:'fifth',glide:20,detune:19,mod:'saw',sync:'on',filterLfo:45,rate:61},
    'Radio metal':{voice:'unison ring',detune:57,vcoEG:23,cutoff:76,peak:47,sustain:25,decay:36,time:32,feedback:17},
    'Silver bells':{voice:'poly ring',cutoff:65,drive:12,amount:15,attack:1,sustain:16,decay:57,time:47,feedback:47}
  }
  const mapping={5:'glide',11:'level',40:'voice',41:'octave',42:'detune',43:'vcoEG',44:'cutoff',45:'amount',
    46:'rate',47:'depth',48:'filterLfo',49:'attack',50:'decay',51:'sustain',52:'time',53:'feedback',
    1:'depth',7:'level',71:'peak',74:'cutoff'}
  const labels={level:'Volume',glide:'Porta',amount:'VCF EG',vcoEG:'VCO EG',detune:'Detune',depth:'Pitch',
    filterLfo:'Filter',decay:'Decay / rel',attack:'Attack',sustain:'Sustain',time:'Time',feedback:'Feedback'}
  const convert=(key,v)=>menus[key]?menus[key][Math.floor(v*menus[key].length/128)]:Math.round(v*100/127)
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
      Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(p[k]):
      !Number.isInteger(p[k])||p[k]<0||p[k]>100)))throw Error('Invalid VOLCA Keys patch.')
    return {...p}
  }
  function read(file){
    if(file?.format!=='volca-keys-voice/1'||Object.keys(file).length!==2)throw Error('Choose a VOLCA Keys patch.')
    return validate(file.patch)
  }
  const patchFile=patch=>({format:'volca-keys-voice/1',patch})
  const keyFactory=typeof module==='object'?require('../monotribe/solo_keys'):globalThis.SoloKeys
  const keys=(emit,hit,control,patch=()=>defaults)=>keyFactory(emit,hit,control,{mapping,convert,drums:false,poly:true,
    transpose:()=>12*Math.log2(16/patch().octave)})
  function pitchAt(x,p){
    x=Math.min(1,Math.max(0,x))
    if(p.ribbon==='wide')return 12+102*x
    const n=21+12*Math.log2(64/p.octave)+17*x
    return p.ribbon==='key'?Math.round(n):n
  }
  class Engine{
    constructor(rate,p){
      this.rate=rate;this.p={...p}
      this.voices=[0,1,2].map(i=>({id:null,phase:i*.207,target:48,pitch:48,amp:0,gain:0}))
      this.notes=[];this.gate=this.rising=false
      this.cut=p.cutoff;this.vol=p.level;this.tune=p.detune
      this.delay=new Float32Array(Math.ceil(rate*.72)+2)
      this.distance=rate*(.025+.665*(p.time/100)**2)
      this.wet=p.feedback/100
      this.index=this.echo=this.env=this.lfo=this.low=this.band=this.dc=this.drift=0
      this.tail=0
    }
    assign(notes,trigger){
      const p=this.p,last=notes.at(-1),multi=p.voice.startsWith('poly')
      this.notes=notes
      if(multi){
        // Preserve the oscillator and phase of each surviving key.
        for(const v of this.voices)if(!notes.some(n=>n.id===v.id)){v.id=null;v.gain=0}
        for(const n of notes){
          const v=this.voices.find(x=>x.id===n.id)||this.voices.find(x=>x.id===null)
          if(v.id===null&&(!this.gate||!p.glide))v.pitch=n.note
          v.target=n.note;v.id=n.id;v.gain=n.velocity/127
        }
      }else for(const [i,v] of this.voices.entries()){
        const offset=i!==2?0:p.voice==='octave'?12:p.voice==='fifth'?7:0
        v.target=last.note+offset
        if(!this.gate)v.pitch=v.target
        v.id=last.id;v.gain=last.velocity/127
      }
      if(!this.gate||trigger){
        this.rising=true
        if(p.sync==='on')this.lfo=0
      }
      this.gate=true
    }
    command(e){
      if(e.panic){
        this.gate=this.rising=false;this.notes=[]
        this.env=this.band=this.low=this.dc=this.echo=this.tail=0
        for(const v of this.voices){v.id=null;v.amp=v.gain=0}
        this.delay.fill(0)
      }else if(e.patch){
        const change=this.p.voice!==e.patch.voice
        this.p={...e.patch}
        if(change&&this.gate){
          for(const v of this.voices){v.id=null;v.gain=0}
          this.assign(this.notes,false)
        }
      }else if(e.off){this.gate=this.rising=false;this.notes=[]}
      else if(e.notes?.length)this.assign(e.notes.slice(-3),e.trigger)
    }
    blep(t,dt){
      if(t<dt){const x=t/dt;return x+x-x*x-1}
      if(t>1-dt){const x=(t-1)/dt;return x*x+x+x+1}
      return 0
    }
    render(out){
      const p=this.p,sr=this.rate
      if(!this.gate&&this.env<1e-6&&this.tail<=0){out.fill(0);return}
      const slew=t=>1-Math.exp(-1/(sr*t)),smooth=slew(.005),edge=slew(.0015)
      const glide=slew(.00025+.24*(p.glide/100)**2),speed=.05*800**(p.rate/100)/sr
      const attack=1/(sr*(.001+1.6*(p.attack/100)**2)),decay=slew(.009+1.35*(p.decay/100)**2)
      const depth=(p.depth/100)**2*12,sweep=(p.filterLfo/100)**1.5*3
      const echoTime=sr*(.025+.665*(p.time/100)**2),echoTone=slew(.000085)
      const damping=1.95-1.83*(p.peak/100)**.72,ring=p.voice.endsWith('ring'),dcRate=slew(.012)
      const size=this.delay.length
      for(let i=0;i<out.length;i++){
        if(this.rising){
          this.env=Math.min(1,this.env+attack)
          if(this.env>=1)this.rising=false
        }else this.env+=decay*((this.gate?p.sustain/100:0)-this.env)
        const l=p.mod==='triangle'?1-4*Math.abs(this.lfo-.5):p.mod==='saw'?2*this.lfo-1:this.lfo<.5?1:-1
        this.lfo=(this.lfo+speed)%1
        this.tune+=smooth*(p.detune-this.tune)
        this.drift=(this.drift+1/sr)%100
        const pitch=l*depth+this.env*24*(p.vcoEG/100)**2
        let sum=0,product=1,weight=0
        for(let j=0;j<3;j++){
          const v=this.voices[j]
          v.amp+=edge*(v.gain-v.amp)
          if(v.amp<1e-6)continue
          v.pitch+=glide*(v.target-v.pitch)
          const wander=.008*Math.sin(6.283185307*((.19+j*.08)*this.drift+j*.33))
          const spread=(j-1)*.48*(this.tune/100)**2
          const dt=Math.min(.44,440*2**((v.pitch-69+pitch+spread+wander)/12)/sr)
          const t=v.phase
          v.phase=(t+dt)%1
          if(ring){
            const square=(t<.5?1:-1)+this.blep(t,dt)-this.blep((t+.5)%1,dt)
            product*=1+Math.min(1,2*v.amp)*(square-1)
            weight=Math.max(weight,v.amp)
          }else sum+=v.amp*(2*t-1-this.blep(t,dt))
        }
        const mix=ring?product*weight:sum*.56
        this.dc+=dcRate*(mix-this.dc)
        this.cut+=smooth*(p.cutoff-this.cut)
        const freq=35*2**(this.cut*.085+this.env*p.amount*.042+l*sweep)
        const g=Math.tan(Math.PI*Math.min(.42,freq/sr)),x=Math.tanh((mix-this.dc)*(.83+p.drive*.018))
        const loss=damping+.18*Math.min(1,this.band*this.band)
        const b=(this.band+g*(x-this.low))/(1+g*(g+loss)),low=this.low+g*b
        this.band=2*b-this.band;this.low=2*low-this.low
        const dry=Math.tanh(low*1.45)*this.env
        this.distance+=smooth*(echoTime-this.distance)
        this.wet+=smooth*(p.feedback/100-this.wet)
        const pos=(size+this.index-this.distance)%size,at=Math.floor(pos)
        const tap=this.delay[at]+(pos-at)*(this.delay[(at+1)%size]-this.delay[at])
        this.echo+=echoTone*(tap-this.echo)
        this.delay[this.index]=Math.tanh(dry+this.echo*this.wet*.87)
        this.index=(this.index+1)%size
        if(Math.abs(dry)>.000001||Math.abs(this.echo*this.wet)>.000001)this.tail=size
        else this.tail--
        this.vol+=smooth*(p.level-this.vol)
        out[i]=Math.tanh(dry+this.echo*this.wet*.82)*this.vol*.0075
      }
    }
  }
  // Run both patches from the same note events. A is frozen until the
  // musician explicitly replaces it. B always follows the live controls.
  class Compare{
    constructor(rate,p){
      this.live=new Engine(rate,p);this.rate=rate;this.ref=null
      this.mix=this.target=this.a=this.b=0;this.gain=1
      this.buffer=new Float32Array(128)
    }
    command(e){
      if(e.reference){
        this.ref=new Engine(this.rate,e.reference)
        if(this.live.gate)this.ref.command({notes:this.live.notes,trigger:true})
        this.mix=this.target=this.a=this.b=0;this.gain=1
        return
      }
      if(typeof e.compare==='boolean'){this.target=+(e.compare&&!!this.ref);return}
      this.live.command(e)
      if(this.ref&&!e.patch)this.ref.command(e)
      if(e.panic){this.a=this.b=0;this.gain=1}
    }
    render(out){
      this.live.render(out)
      if(!this.ref)return
      if(this.buffer.length!==out.length)this.buffer=new Float32Array(out.length)
      const ref=this.buffer
      this.ref.render(ref)
      let a=0,b=0
      for(let i=0;i<out.length;i++){a+=ref[i]**2;b+=out[i]**2}
      const smooth=1-Math.exp(-out.length/(this.rate*.18))
      this.a+=smooth*(a/out.length-this.a);this.b+=smooth*(b/out.length-this.b)
      const gain=this.a>1e-7&&this.b>1e-7?Math.min(2,Math.max(.5,Math.sqrt(this.b/this.a))):1
      const ramp=1/(this.rate*.015),trim=1/(this.rate*.03)
      for(let i=0;i<out.length;i++){
        this.mix+=Math.max(-ramp,Math.min(ramp,this.target-this.mix))
        this.gain+=trim*(gain-this.gain)
        if(this.mix)out[i]+=this.mix*(Math.min(.95,Math.max(-.95,ref[i]*this.gain))-out[i])
      }
    }
  }
  function worklet(){
    return Engine.toString()+'\n'+Compare.toString()+`
      class Keys extends AudioWorkletProcessor {
        constructor(opts){
          super()
          this.engine=new Compare(sampleRate,opts.processorOptions)
          this.port.onmessage=({data})=>{
            if(data.checkClock!==undefined){
              this.check=data.checkClock;this.wait=2
              return
            }
            // A sleeping audio thread can deliver a complete gesture before
            // its next render. Give the attack one block before releasing it.
            // Panic and a subsequent chord always supersede this short hold.
            if(data.panic||data.notes){
              this.pendingOff=false
              this.unheard=!data.panic&&(this.unheard||data.trigger||!this.engine.live.gate)
            }
            if(data.off&&this.unheard){this.pendingOff=true;return}
            this.engine.command(data)
          }
        }
        process(inputs,outputs){
          this.engine.render(outputs[0][0])
          this.unheard=false
          if(this.pendingOff){this.engine.command({off:true});this.pendingOff=false}
          if(this.wait&&!--this.wait)this.port.postMessage({rendered:this.check,frame:currentFrame})
          return true
        }
      }
      registerProcessor('keys-voice',Keys)`
  }
  return {defaults,menus,labels,patches,mapping,convert,keys,validate,read,patchFile,pitchAt,Engine,Compare,worklet}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.KeysVoice
