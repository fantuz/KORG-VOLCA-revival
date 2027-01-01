// Six synthesized drum voices and four original, procedurally generated samples.
'use strict'
globalThis.BeatsVoice=(()=>{
  const notes=[36,38,43,50,42,46,39,75,67,49]
  const names=['Kick','Snare','Low tom','High tom','Closed hat','Open hat','Clap','Claves','Agogo','Crash']
  const levels=notes.map((_,i)=>'level'+i)
  const controls=[...levels,'clap','claves','agogo','crash','time','depth','tom','closed','open','grain']
  const defaults={kick:36,decay:54,click:42,snare:47,snap:64,snareDecay:44,low:36,high:62,tom:48,
    closed:28,open:56,grain:38,clap:50,claves:50,agogo:50,crash:50,time:43,depth:0,master:70,
    ...Object.fromEntries(levels.map((k,i)=>[k,[95,80,78,78,59,56,74,58,62,54][i]]))}
  const kits={'Carbon':{},'Deep room':{kick:19,decay:86,snare:32,grain:65,tom:76,crash:27},
    'Wire brush':{kick:54,decay:27,snap:94,snareDecay:22,grain:16,open:29,clap:64},
    'Echo chamber':{low:18,high:39,agogo:31,claves:29,clap:25,time:44,depth:68,master:60}}
  function read(file){
    const p=file?.kit
    if(file?.format!=='volca-beats-kit/1'||Object.keys(file).length!==2||!p||typeof p!=='object'||Array.isArray(p)||
      Object.keys(p).length!==Object.keys(defaults).length||Object.keys(defaults).some(k=>
        !Object.hasOwn(p,k)||!Number.isInteger(p[k])||p[k]<0||p[k]>100))throw Error('Choose a BEATS Solo kit.')
    return {...p}
  }
  function midi(data,channel){
    if(data.length===1&&data[0]===255)return {panic:true}
    const [status,k,v]=data
    if(data.length!==3||(status&15)+1!==channel||![k,v].every(x=>Number.isInteger(x)&&x>=0&&x<128))return
    if(status>>4===9&&v&&notes.includes(k))return {pad:notes.indexOf(k),velocity:v}
    if(status>>4===11){
      if(k===120||k===123)return {panic:true}
      if(controls[k-40])return {id:controls[k-40],value:Math.round(v*100/127)}
    }
  }
  // Deterministic 12 kHz source bank. No device ROM or external audio.
  function samples(){
    if(samples.bank)return samples.bank
    let seed=31
    const noise=()=>((seed=seed*16807%2147483647)/1073741824)-1
    return samples.bank=[.46,.25,.6,1.7].map((seconds,j)=>{
      const a=new Float32Array(12000*seconds)
      let last=0
      for(let i=0;i<a.length;i++){
        const t=i/12000,w=2*Math.PI*t,x=noise(),h=x-last;last=x
        const z=j===0?h*.55*(t<.04?Math.exp(-200*(t%.012)):Math.exp(-17*(t-.04))):
          j===1?Math.sin(2170*w)*Math.exp(-41*t):
          j===2?(.62*Math.sin(840*w)+.38*Math.sin(1570*w))*Math.exp(-11*t):
          (.32*h+.16*Math.sin(3041*w)*Math.sin(993*w)+.19*x)*Math.exp(-3.4*t)
        a[i]=Math.round(z*128)/128
      }
      return a
    })
  }
  class Engine{
    constructor(rate,p){
      this.rate=rate;this.p=p;this.samples=samples();this.seeds=Array.from({length:6},(_,i)=>73+17*i)
      this.voices=new Array(10).fill(null);this.muted=Array(10).fill(false)
    }
    command(e){
      if(e.panic){this.voices.fill(null);return}
      if(e.kit)this.p=e.kit
      if(e.muted){this.muted=e.muted;for(let i=0;i<10;i++)if(this.muted[i])this.voices[i]=null}
      const i=e.pad
      if(!Number.isInteger(i)||i<0||i>9||this.muted[i]||!e.velocity)return
      if(i===4||i===5)this.voices[9-i]=null
      const p=this.p
      const hz=[32+p.kick*.72,115+p.snare*2.5,62+p.low*1.45,98+p.high*2.4][i]
      const tail=i===0?.045+.004*p.decay:i===1?.025+p.snareDecay*.0019:
        i<=3?.032+p.tom*.0027:i===4?.007+p.closed*.00055:.028+p.open*.003
      this.voices[i]={age:0,a:1,phase:0,shaper:1,prior:0,grain:0,hz,
        left:Math.ceil(p.depth/20),repeat:Math.round((.038+.003*p.time)*this.rate),
        velocity:e.velocity/127,fade:Math.exp(-1/(tail*this.rate)),drop:Math.exp(-1/(.016*this.rate))}
    }
    render(out,lanes){
      out.fill(0)
      if(lanes)for(const a of lanes)a.fill(0)
      const p=this.p,sr=this.rate,tau=2*Math.PI
      for(let i=0;i<10;i++){
        const v=this.voices[i]
        if(!v)continue
        const pcm=this.samples[i-6],speed=pcm?12000/sr*2**((p[['clap','claves','agogo','crash'][i-6]]-50)/50):0
        const level=p['level'+i]*.01
        for(let k=0;k<out.length;k++){
          if(v.left&&v.age>=v.repeat){
            v.left--;v.velocity*=.38+.005*p.depth;v.age=v.phase=0;v.a=v.shaper=1
          }
          if(!v.left&&(pcm?v.phase>=pcm.length:v.a<.0003)){this.voices[i]=null;break}
          let sound=0
          if(pcm){
            const n=v.phase|0
            if(n<pcm.length)sound=pcm[n]+((pcm[n+1]||0)-pcm[n])*(v.phase-n)
            v.phase+=speed
          }else{
            const rand=((this.seeds[i]=this.seeds[i]*16807%2147483647)/1073741824)-1
            if(i<4){
              v.phase+=tau*v.hz*(1+v.shaper*(i===0?2.8:.29))/sr
              sound=Math.sin(v.phase)*v.a
              if(i===0)sound+=rand*p.click*.006*v.shaper**5
              if(i===1)sound=.55*sound+(rand-v.prior*.74)*p.snap*.009*v.a
              if(i>=2)sound+=.25*Math.sin(v.phase*1.56)*v.a**2
            }else{
              const t=v.age/sr
              const metal=Math.sign(Math.sin(t*2034)*Math.sin(t*3280)*Math.sin(t*5347))
              const raw=rand*.58+metal*.32
              v.grain+=(.1+.008*p.grain)*(raw-v.grain)
              sound=(raw-v.grain*.91)*v.a
            }
            v.a*=v.fade;v.shaper*=v.drop;v.prior=rand
          }
          const sample=sound*v.velocity*level
          if(lanes)lanes[i][k]=sample
          out[k]+=sample;v.age++
        }
      }
      // Split the shared saturator proportionally. At unity the dry parts
      // sum to the same signal as the Solo kit, including chokes and stutter.
      for(let k=0;k<out.length;k++){
        const x=out[k],y=Math.tanh(x*1.1)*p.master*.0074
        if(lanes){
          const scale=x?y/x:1.1*p.master*.0074
          for(let i=0;i<10;i++)lanes[i][k]*=scale
        }
        out[k]=y
      }
    }
  }
  function worklet(){
    return samples.toString()+'\n'+Engine.toString()+`
      class Beats extends AudioWorkletProcessor{
        constructor(o){super();this.kit=new Engine(sampleRate,o.processorOptions);this.port.onmessage=e=>this.kit.command(e.data)}
        process(_,outputs){this.kit.render(outputs[0][0]);return true}
      }
      registerProcessor('beats-solo',Beats)`
  }
  return {names,notes,levels,controls,defaults,kits,read,midi,Engine,samples,worklet}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.BeatsVoice
