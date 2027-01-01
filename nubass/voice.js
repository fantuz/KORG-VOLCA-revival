// Original bass model. Band-limited main oscillator, saturated sub-octave,
// resonant low-pass filter and independent filter and level envelopes.
'use strict'
globalThis.NuVoice=(()=>{
  const defaults={pitch:50,saturation:42,sub:54,cutoff:38,peak:47,attack:1,decay:42,amount:48,
    accent:54,rate:36,depth:0,wave:'Saw',glide:8,drive:24,level:68}
  const labels={pitch:'VTO pitch',saturation:'Saturation',sub:'Sub level',amount:'EG intensity',glide:'Slide',level:'Volume'}
  const menus={wave:['Saw','Square']}
  const mapping=Object.fromEntries(Object.keys(defaults).slice(0,11).map((key,i)=>[40+i,key]))
  const patches={'Warm circuit':{},'Velvet square':{wave:'Square',sub:74,drive:14,amount:21,cutoff:29,decay:78},
    'Green acid':{peak:81,cutoff:26,glide:19,amount:65,decay:29,saturation:64,drive:47},
    'Slow bloom':{depth:22,rate:30,attack:47,decay:78,sub:82,drive:34}}
  function validate(p){
    if(!p||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
      Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(p[k]):
      !Number.isInteger(p[k])||p[k]<0||p[k]>100)))throw Error('Invalid NuBass patch.')
    return {...p}
  }
  function read(file){
    if(file?.format!=='volca-nubass-voice/1'||Object.keys(file).length!==2)throw Error('Choose a NuBass Solo patch.')
    return validate(file.patch)
  }
  const factory=typeof module==='object'?require('../monotribe/solo_keys'):globalThis.SoloKeys
  const keys=(emit,hit,control)=>factory(emit,hit,control,{mapping,drums:false})
  class Engine{
    constructor(rate,p=defaults){this.r=rate;this.command({patch:p,panic:true})}
    command(m){
      if(m.patch){
        const p=this.p=m.patch
        this.ratio=2**((p.pitch-50)/50)
        this.lfo=.06*350**(p.rate/100)/this.r
        this.slide=1-Math.exp(-1/(this.r*(.0001+.25*(p.glide/100)**2)))
        this.up=1/(this.r*(.0007+.38*(p.attack/100)**2))
        this.down=Math.exp(-1/(this.r*(.015+.82*(p.decay/100)**2)))
      }
      if(m.panic){
        this.a=this.b=this.l=this.band=this.lp=this.amp=this.env=this.velocity=0
        this.freq=this.to=55;this.gate=this.rising=false
      }
      if(m.off)this.gate=false
      if(Number.isFinite(m.note)){
        this.to=440*2**((m.note-69)/12)
        if(!this.gate)this.freq=this.to
        if(m.trigger||!this.gate){this.rising=true;this.env=0}
        this.gate=true;this.velocity=m.velocity/127
      }
    }
    edge(t,d){
      if(t<d){const x=t/d;return x+x-x*x-1}
      if(t>1-d){const x=(t-1)/d;return x*x+x+x+1}
      return 0
    }
    render(out){
      const p=this.p,r=this.r
      if(!this.gate&&this.amp<.00001){out.fill(0);return}
      for(let i=0;i<out.length;i++){
        this.freq+=(this.to-this.freq)*this.slide
        const d=Math.min(.38,this.freq*this.ratio/r)
        this.a=(this.a+d)%1;this.b=(this.b+d*.5)%1;this.l=(this.l+this.lfo)%1
        const saw=2*this.a-1-this.edge(this.a,d)
        const wave=p.wave==='Saw'?saw:(this.a<.5?1:-1)+this.edge(this.a,d)-this.edge((this.a+.5)%1,d)
        const sub=Math.tanh(Math.sin(6.2831853*this.b)*(1+p.saturation*.075))
        this.amp+=((this.gate?1:0)-this.amp)*(this.gate?440:70)/r
        if(this.rising){this.env=Math.min(1,this.env+this.up);if(this.env>=1)this.rising=false}
        else this.env*=this.down
        const accent=p.accent*.01*this.velocity
        const oct=p.cutoff*.076+this.env*.056*p.amount+Math.sin(6.2831853*this.l)*p.depth*.034+accent*.55
        const g=Math.tan(Math.PI*Math.min(.36,34*2**oct/r)),q=1.82-p.peak*.017
        const x=Math.tanh(.72*wave+sub*p.sub*.009)
        const bp=(this.band+g*(x-this.lp))/(1+g*(q+g)),lp=this.lp+g*bp
        this.band=2*bp-this.band;this.lp=2*lp-this.lp
        out[i]=Math.tanh(lp*(1+p.drive*.05))*this.amp*(.55+.45*accent)*p.level*.005
      }
    }
  }
  const worklet=()=>`
    ${Engine}
    class Nu extends AudioWorkletProcessor{
      constructor(o){super();this.voice=new Engine(sampleRate,o.processorOptions);this.port.onmessage=e=>this.voice.command(e.data)}
      process(inputs,outputs){this.voice.render(outputs[0][0]);return true}
    }
    registerProcessor('nubass-voice',Nu)`
  return {Engine,worklet,defaults,patches,labels,menus,mapping,keys,read,validate}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.NuVoice
