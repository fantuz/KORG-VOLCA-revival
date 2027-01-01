// Independent digital percussion model. Each part stacks two oscillators
// into a shared short, damped delay line. No ROM, samples or preset dumps.
'use strict'
globalThis.DrumVoice=(()=>{
  const names=['Body','Snap','Tom','Rim','Metal','Air'],notes=[48,50,52,53,55,57]
  const base=['source','level','amount','rate','pitch','attack','release','send']
  const defaults={},labels={},mapping={},menus={},families=['Sine','Saw','Noise','Metal','Impact']
  const codes=[[14,15,16,17,18,19,20,103],[23,24,25,26,27,28,29,104],
    [46,47,48,49,50,51,52,105],[55,56,57,58,59,60,61,106],[80,81,82,83,84,85,86,107],
    [89,90,96,97,98,99,100,108]]
  const settings=[['Sine',88,72,83,12,0,56,6],['Impact',77,28,50,37,0,42,20],
    ['Saw',50,37,62,26,1,52,14],['Sine',73,9,95,55,0,19,30],
    ['Metal',39,12,93,71,0,24,20],['Noise',52,0,15,84,4,66,34]]
  for(let i=0;i<6;i++)base.forEach((k,j)=>{
    const id=k+(i+1)
    mapping[codes[i][j]]=id;defaults[id]=settings[i][j]
    labels[id]=names[i]+' '+k
    if(!j)menus[id]=families
  })
  Object.assign(mapping,{116:'model',117:'decay',118:'body',119:'tune'})
  Object.assign(defaults,{model:'Tube',decay:49,body:55,tune:40})
  menus.model=['Tube','String']
  // Optional split profile. Six channels select parts, note number is
  // immaterial. Translate combined-layer CCs to the internal single-CC desk.
  function split(data,channel){
    const [status,n,v]=data,part=status&15,op=status>>4
    if(status>=240)return data
    if(part>=6||data.length!==3)return null
    let target=n
    if(op===9||op===8)target=notes[part]
    else if(op===11){
      const i=[16,19,31,48,28,22,25,103].indexOf(n)
      if(i>=0)target=codes[part][i]
      else if(n<116||n===122)return null
    }else return null
    return [(op<<4)|(channel-1),target,v]
  }
  const patches={'Black glass':{},'Spring tank':{model:'String',decay:75,tune:57,send1:43,send2:64,send3:73,send4:90},
    'Soft clay':{source3:'Sine',amount1:33,attack2:8,level5:28,release6:26,body:30,tune:22},
    'Short steel':{source2:'Metal',source4:'Saw',release1:28,release2:25,release5:11,send4:71}}
  function validate(p){
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==Object.keys(defaults).length||
      Object.keys(defaults).some(k=>!Object.hasOwn(p,k)||(menus[k]?!menus[k].includes(p[k]):
        !Number.isInteger(p[k])||p[k]<0||p[k]>100)))throw Error('Invalid percussion kit.')
    return {...p}
  }
  function read(file){
    if(file?.format!=='volca-drum-voice/1'||Object.keys(file).length!==2)throw Error('Choose a Drum Solo patch.')
    return validate(file.patch)
  }
  class Engine{
    constructor(rate,p=defaults){
      this.r=rate;this.delay=new Float32Array(Math.ceil(rate*.05));this.seed=8007
      this.command({patch:p,panic:true})
    }
    command(m){
      if(m.panic){
        this.hits=Array(6).fill(null);this.at=0;this.damp=0;this.delay.fill(0)
      }
      if(m.patch){
        const p=this.p=m.patch
        this.size=Math.max(1,Math.round(this.r/(32*2**(p.tune/20))))
        this.feedback=.12+.84*p.decay/100
        this.tone=.04+.91*p.body/100
        this.sign=p.model==='Tube'?-1:1
        this.parts=Array.from({length:6},(_,i)=>{
          const get=k=>p[k+(i+1)]
          return {source:get('source'),level:get('level')*.0035,send:get('send')/100,
            attack:1/(this.r*(.0003+.18*(get('attack')/100)**2)),
            decay:Math.exp(-1/(this.r*(.006+.44*(get('release')/100)**2))),
            freq:29*2**(get('pitch')/15)/this.r,amount:get('amount')*.035,
            mod:Math.exp(-1/(this.r*(.002+.21*(1-get('rate')/100)**2)))}
        })
      }
      if(Number.isInteger(m.pad)&&m.pad>=0&&m.pad<6&&m.velocity>0)
        this.hits[m.pad]={a:0,b:0,rise:0,level:m.velocity/127,sweep:1,prev:0}
    }
    render(out){
      const d=this.delay
      for(let i=0;i<out.length;i++){
        let sum=0,send=0
        for(let j=0;j<6;j++){
          const h=this.hits[j]
          if(!h)continue
          const p=this.parts[j],freq=Math.min(.32,p.freq*2**(h.sweep*p.amount))
          h.a=(h.a+freq)%1;h.b=(h.b+freq*(p.source==='Metal'?2.71:1.507))%1
          this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
          const n=this.seed/2147483648-1,hi=n-h.prev
          h.prev=n
          const a=Math.sin(h.a*6.2831853),b=Math.sin(h.b*6.2831853)
          let x
          switch(p.source){
            case 'Noise':x=hi*.5+n*.15;break
            case 'Metal':x=(a*b+hi*.32);break
            case 'Impact':x=a*.53+n*.68;break
            case 'Saw':x=(h.a*2-1)*.7+b*.3;break
            default:x=a*.85+b*.15
          }
          h.sweep*=p.mod;h.rise=Math.min(1,h.rise+p.attack)
          x*=h.level*p.level*h.rise
          if(h.rise===1)h.level*=p.decay
          if(h.level<.00002)this.hits[j]=null
          sum+=x;send+=x*p.send
        }
        this.damp+=(d[(this.at+d.length-this.size)%d.length]-this.damp)*this.tone
        d[this.at]=Math.tanh(send+this.sign*this.feedback*this.damp);this.at=(this.at+1)%d.length
        out[i]=Math.tanh(sum+this.damp*.56)
      }
    }
  }
  const worklet=()=>`
    ${Engine}
    class Drum extends AudioWorkletProcessor{
      constructor(o){super();this.voice=new Engine(sampleRate,o.processorOptions);this.port.onmessage=e=>this.voice.command(e.data)}
      process(inputs,outputs){this.voice.render(outputs[0][0]);return true}
    }
    registerProcessor('drum-voice',Drum)`
  return {split,Engine,worklet,defaults,patches,labels,mapping,menus,notes,names,read,validate,
    pad:n=>notes.findIndex(k=>n%12===k%12)}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.DrumVoice
