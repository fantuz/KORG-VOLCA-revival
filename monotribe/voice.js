// Independent monophonic voice. No sequencer, project, firmware or MIDI port dependency.
'use strict'
globalThis.TribeVoice=(()=>{
  const defaults={wave:'saw',octave:16,noise:0,cutoff:66,peak:38,drive:22,env:'gate',
    mod:'triangle',mode:'slow',target:'filter',rate:39,depth:16,glide:0,level:57,drums:55,ribbon:'key'}
  const menus={wave:['saw','triangle','square'],octave:[64,32,16,8,4,2],env:['decay','gate','attack'],
    mod:['saw','triangle','square','hold'],mode:['slow','fast','1shot'],target:['pitch','filter','both'],
    ribbon:['key','narrow','wide']}
  const patches={
    'Amber bass':{},
    'Rubber lead':{wave:'square',octave:8,cutoff:54,peak:68,glide:36,target:'pitch',depth:5,rate:65},
    'Glass pluck':{wave:'triangle',env:'decay',octave:4,mode:'1shot',mod:'saw',depth:67,rate:53,peak:54},
    'Sample & hold':{mod:'hold',rate:81,depth:65,cutoff:53,peak:80,noise:14},
    'Slow drift':{wave:'triangle',env:'attack',noise:24,target:'both',glide:50,depth:15,rate:20,ribbon:'narrow'},
    'Metal sweep':{wave:'square',mode:'fast',rate:60,depth:56,target:'both',env:'decay',ribbon:'wide'}
  }
  const mapping={1:'depth',5:'glide',7:'level',71:'peak',74:'cutoff',76:'rate'}
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
        Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(p[k]):
          !Number.isInteger(p[k])||p[k]<0||p[k]>100)))throw Error('Invalid voice patch.')
    return {...p}
  }
  function read(data){
    if(data?.format!=='monotribe-voice/1'||Object.keys(data).length!==2)throw Error('Choose a MONOTRIBE voice patch.')
    return validate(data.patch)
  }
  function pitchAt(x,p){
    x=Math.max(0,Math.min(1,x))
    if(p.ribbon==='wide')return 12+102*x
    const n=21+12*Math.log2(64/p.octave)+17*x
    return p.ribbon==='key'?Math.round(n):n
  }
  // Most recently pressed wins. Moving a ribbon or releasing to a held key
  // preserves the envelope. Note-off and damper messages own only MIDI keys.
  function keys(emit,hit,control){
    const stack=new Map()
    let pedal=false,bend=0
    const current=()=>Array.from(stack.values()).at(-1)
    const sound=(trigger=false)=>{
      const row=current()
      emit(row?{note:row.pitch+(row.midi?bend:0),velocity:row.velocity,trigger}:{off:true})
    }
    function down(id,pitch,velocity=100,midi=false){
      stack.delete(id)
      stack.set(id,{pitch,velocity,midi,pressed:true})
      sound(true)
    }
    function up(id){
      const old=stack.get(id)
      if(!old)return
      if(pedal&&old.midi){old.pressed=false;return}
      const active=old===current()
      stack.delete(id)
      if(active)sound()
    }
    function move(id,pitch){
      const item=stack.get(id)
      if(item){item.pitch=pitch;if(item===current())sound()}
    }
    function clear(){
      stack.clear();pedal=false;bend=0;emit({panic:true})
    }
    function midi(data,channel){
      if(data.length===1&&data[0]===255)return clear()
      if(data.length!==3)return
      const [status,key,value]=data,ch=(status&15)+1,type=status>>4,id='m'+key
      if(key>127||value>127)return
      if(ch===10){
        const part={36:'kick',38:'snare',42:'hat'}[key]
        if(part&&type===9&&value)hit(part,value)
        if(type===11&&[120,123].includes(key))clear()
        return
      }
      if(ch!==channel)return
      if(type===9&&value)down(id,key,value,true)
      else if(type===8||type===9)up(id)
      else if(type===14){bend=2*((value*128+key)-8192)/8192;if(current()?.midi)sound()}
      else if(type===11){
        if(key===120||key===123)return clear()
        if(key===64||key===121){
          pedal=key===64&&value>=64
          if(key===121)bend=0
          if(!pedal){
            for(const [k,n] of stack)if(!n.pressed)stack.delete(k)
            sound()
          }
        }else if(mapping[key])control(mapping[key],Math.round(value*100/127))
      }
    }
    return {down,move,up,midi,clear}
  }
  // This class is also the exact DSP used in the AudioWorklet. The two-pole
  // state-variable filter models the response, not the component circuit.
  class Engine{
    constructor(rate,p){
      this.rate=rate;this.p=p;this.seed=193
      this.phase=this.lfo=this.held=this.band=this.low=this.amp=this.velocity=this.gate=0
      this.pitch=this.target=48;this.age=0;this.cut=p.cutoff;this.vol=p.level
    }
    command(e){
      if(e.patch)this.p=e.patch
      else if(e.panic){this.gate=this.amp=this.band=this.low=0;this.velocity=0}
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
        const pitch=this.pitch+(p.target==='filter'?0:l*12*depth)
        const dt=Math.min(.45,440*2**((pitch-69)/12)/sr),t=this.phase
        const osc=p.wave==='triangle'?1-4*Math.abs(t-.5):p.wave==='saw'?2*t-1-this.blep(t,dt):
          (t<.5?1:-1)+this.blep(t,dt)-this.blep((t+.5)%1,dt)
        this.phase=(t+dt)%1
        const x=Math.tanh((osc+this.random()*p.noise/100)*(.78+p.drive*.028))
        this.cut+=smooth*(p.cutoff-this.cut)
        const hz=35*2**(this.cut*.085+(p.target==='pitch'?0:l*3*depth))
        const g=Math.tan(Math.PI*Math.min(.42,hz/sr))
        const v=(this.band+g*(x-this.low))/(1+g*(g+damp))
        const low=this.low+g*v
        this.band=2*v-this.band
        this.low=2*low-this.low
        const age=this.age++/sr
        const env=p.env==='gate'?1:p.env==='attack'?1-Math.exp(-age*6):Math.exp(-age*4.2)
        this.amp+=(this.gate*this.velocity*env-this.amp)*(this.gate?edge:smooth)
        this.vol+=smooth*(p.level-this.vol)
        out[i]=Math.tanh(low*1.6)*this.amp*this.vol*.006
      }
    }
  }
  function worklet(){
    return Engine.toString()+`
      class Voice extends AudioWorkletProcessor {
        constructor(options){
          super()
          this.engine=new Engine(sampleRate,options.processorOptions)
          this.port.onmessage=e=>this.engine.command(e.data)
        }
        process(inputs,outputs){this.engine.render(outputs[0][0]);return true}
      }
      registerProcessor('tribe-voice',Voice)`
  }
  return {defaults,menus,patches,mapping,validate,read,pitchAt,keys,Engine,worklet}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeVoice
