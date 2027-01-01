// Original tuned percussion voice. A decaying pitch sweep excites a sine body.
// The independent, short high-pass pulse goes through the same drive and tone.
'use strict'
globalThis.KickVoice=(()=>{
  const defaults={colour:52,pulse:44,attack:0,decay:52,drive:32,tone:68,pitch:50,bend:55,time:33,accent:38}
  const labels={colour:'Pulse colour',pulse:'Pulse level',attack:'Amp attack',decay:'Amp decay',drive:'Drive',tone:'Tone',
    pitch:'Res. pitch',bend:'Res. bend',time:'Res. time',accent:'Accent'}
  const mapping=Object.fromEntries(Object.keys(defaults).map((id,i)=>[40+i,id]))
  const patches={'Midnight':{},'Short circuit':{time:11,bend:78,pulse:74,decay:22,drive:54},
    'Long shadow':{time:18,bend:29,pulse:13,tone:47,decay:89,pitch:39},
    'Pitched wood':{pitch:86,attack:4,time:21,bend:42,decay:35,colour:82,pulse:65},
    'Low current':{pitch:44,attack:9,decay:75,drive:76,bend:15,pulse:4,tone:26}}
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==10||
      Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||!Number.isInteger(p[k])||p[k]<0||p[k]>100))
      throw Error('Invalid Kick controls.')
    return {...p}
  }
  function read(file){
    if(file?.format!=='volca-kick-voice/1'||Object.keys(file).length!==2)throw Error('Choose a Kick Solo patch.')
    return validate(file.patch)
  }
  class Engine{
    constructor(rate,p=defaults){
      this.rate=rate;this.seed=127;this.command({patch:p,panic:true})
    }
    command(m){
      if(m.panic){this.active=false;this.low=0;this.noise=0;this.phase=0}
      if(m.patch){
        const p=m.patch,r=this.rate
        this.tune=2**((p.pitch-50)/25)
        this.bend=4*p.bend/100
        this.sweep=Math.exp(-1/(r*(.002+.22*(p.time/100)**2)))
        this.attack=1/(r*(.0006+.15*(p.attack/100)**2))
        this.decay=Math.exp(-1/(r*(.018+.68*(p.decay/100)**2)))
        this.click=Math.exp(-1/(r*(.002+.012*(1-p.colour/100))))
        this.colour=1-Math.exp(-6.283*(350+6700*(p.colour/100)**2)/r)
        this.amount=p.pulse*.017
        this.drive=1+9*(p.drive/100)**2
        this.tone=1-Math.exp(-6.283*(90+12000*(p.tone/100)**3)/r)
        this.accent=p.accent/100
      }
      if(Number.isInteger(m.note)&&m.note>=0&&m.note<=127&&m.velocity>0){
        this.frequency=440*2**((m.note-69)/12)
        this.active=true;this.env=1;this.step=1;this.pulse=1;this.rise=0;this.phase=0
        this.level=.5*Math.min(1,m.velocity/127)*(.68+.65*this.accent)
      }
    }
    render(out){
      if(!this.active){out.fill(0);return}
      for(let i=0;i<out.length;i++){
        const hz=Math.min(this.rate*.38,this.frequency*this.tune*2**(this.bend*this.step))
        this.phase=(this.phase+hz/this.rate)%1
        this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
        const n=this.seed/2147483648-1
        this.noise+=(n-this.noise)*this.colour
        this.rise=Math.min(1,this.rise+this.attack)
        const source=Math.sin(this.phase*6.28318530718)+(n-this.noise)*this.pulse*this.amount
        this.low+=(Math.tanh(source*this.drive)*this.env*this.level*this.rise-this.low)*this.tone
        out[i]=this.low
        this.step*=this.sweep;this.pulse*=this.click
        if(this.rise===1)this.env*=this.decay
      }
      if(this.env<.00001)this.active=false
    }
  }
  const worklet=()=>`
    ${Engine}
    class Kick extends AudioWorkletProcessor{
      constructor(o){super();this.voice=new Engine(sampleRate,o.processorOptions);this.port.onmessage=e=>this.voice.command(e.data)}
      process(inputs,outputs){this.voice.render(outputs[0][0]);return true}
    }
    registerProcessor('kick-voice',Kick)`
  return {Engine,worklet,defaults,patches,labels,mapping,validate,read}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.KickVoice
