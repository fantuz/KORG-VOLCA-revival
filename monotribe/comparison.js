// Compare short, dry test signals in memory. No capture, playback, upload or persistent state.
'use strict'
globalThis.SoloComparison=(()=>{
  const V=typeof module==='object'?require('./voice'):TribeVoice
  const configurations={
    rise:{env:'attack',wave:'triangle',cutoff:100,peak:0},
    slide:{glide:36,wave:'triangle',cutoff:100,peak:0},
    peak:{noise:100,cutoff:51,peak:90,wave:'triangle'}
  }
  function reference(mode,rate=48000){
    const sound={...V.defaults,depth:0,drive:0,warmth:47,...configurations[mode]}
    const engine=new V.Engine(rate,sound),data=new Float32Array(rate*2)
    engine.command({note:mode==='peak'?33:57,velocity:110,trigger:true})
    engine.render(data.subarray(0,rate/2))
    if(mode==='slide')engine.command({note:69,velocity:110,trigger:false})
    engine.render(data.subarray(rate/2))
    return data
  }
  function measure(mode,x,rate){
    if(!Number.isInteger(rate)||rate<16000||rate>192000||x.length<rate*1.4||x.length>rate*6)
      throw Error('Use a 1.4–6 second recording at 16–192 kHz.')
    let peak=0,clipped=0
    for(const value of x){
      if(!Number.isFinite(value))throw Error('Invalid audio samples.')
      peak=Math.max(peak,Math.abs(value))
      if(Math.abs(value)>.999)clipped++
    }
    if(peak<.0001||clipped>rate/500)throw Error('Check the level. Use a clear signal without clipping.')
    const round=n=>Math.round(n*10)/10
    if(mode==='rise'){
      // Windowed RMS reduces the dependence on oscillator phase.
      const step=Math.round(rate*.01),levels=[]
      for(let i=0;i+step<=rate*1.35;i+=step){
        let power=0
        for(let j=0;j<step;j++)power+=x[i+j]**2
        levels.push(Math.sqrt(power/step))
      }
      const top=Math.max(...levels)
      const a=levels.findIndex(n=>n>=top*.1),b=levels.findIndex(n=>n>=top*.9)
      if(top<.0001||a<0||b<=a||b-a<3||levels.slice(-10).some(n=>n<top*.6))
        throw Error('Use a gradually rising, sustained note with the Attack envelope.')
      return round((b-a)*step*1000/rate)
    }
    if(mode==='slide'){
      const crossings=[]
      let armed=false
      for(let i=0;i<rate*1.35;i++){
        if(x[i]<-peak*.16)armed=true
        if(armed&&x[i]>=0){crossings.push(i);armed=false}
      }
      const pitch=(from,to)=>{
        const samples=crossings.filter(i=>i>=from*rate&&i<to*rate)
        return rate*(samples.length-1)/(samples.at(-1)-samples[0])
      }
      const low=pitch(.18,.46),high=pitch(1.04,1.34)
      if(!(low>209&&low<231&&high>418&&high<462))
        throw Error('Use a clean triangle slide from 220 to 440 Hz at 0.5 s.')
      const target=low*(high/low)**.9
      const index=crossings.findIndex((n,i)=>n>=rate*.5&&i>=4&&4*rate/(n-crossings[i-4])>=target)
      if(index<0)throw Error('The slide did not reach the expected pitch.')
      return round(1000*crossings[index]/rate-500)
    }
    if(mode!=='peak')throw Error('Choose a measurement.')
    // Compare resonant noise energy with the same bandwidth on either side.
    // The 55 Hz oscillator fundamental is below the search band.
    const n=Math.round(rate/15),bins=[]
    for(let hz=300;hz<=1800;hz+=15){
      const c=2*Math.cos(2*Math.PI*hz/rate)
      let total=0
      for(let w=0;w<12;w++){
        const start=Math.round(rate*.4)+w*n
        let a=0,b=0
        for(let i=0;i<n;i++){
          const y=x[start+i]+c*a-b
          b=a;a=y
        }
        total+=a*a+b*b-c*a*b
      }
      bins.push(total)
    }
    const band=bins.slice(1,-1).map((x,i)=>x+bins[i]+bins[i+2])
    const best=Math.max(...band),i=band.indexOf(best)
    if(!best||i===0||i===band.length-1||best<2*band.reduce((a,b)=>a+b,0)/band.length)
      throw Error('No distinct noise peak in range. Check the source and resonance.')
    return 315+15*i
  }
  function compare(mode,a,b,rate=48000){
    return [a,b,reference(mode,rate)].map(samples=>measure(mode,samples,rate))
  }
  return {reference,measure,compare}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloComparison
else (()=>{
  const $=id=>document.getElementById(id)
  const mode=$('compareMode'),out=$('compareResult'),files=[$('unitA'),$('unitB')]
  let generation=0
  function clear(){generation++;out.textContent=''}
  for(const field of [mode,...files])field.onchange=clear
  $('forgetTakes').onclick=()=>{for(const field of files)field.value='';clear()}
  $('compareTakes').onclick=async()=>{
    const ticket=++generation,kind=mode.value
    out.textContent='Measuring locally…'
    try{
      const takes=files.map(f=>f.files[0])
      if(takes.some(f=>!f||f.size>8*1024*1024))throw Error('Choose two short PCM WAV files of up to 8 MiB each.')
      const data=await Promise.all(takes.map(async f=>{
        const buffer=await f.arrayBuffer(),header=new DataView(buffer)
        if(buffer.byteLength<44||header.getUint32(0)!==0x52494646||header.getUint32(8)!==0x57415645||
           header.getUint32(12)!==0x666d7420||header.getUint16(20,true)!==1)
          throw Error('Use standard uncompressed PCM WAV files.')
        const audio=await new OfflineAudioContext(1,1,48000).decodeAudioData(buffer)
        return audio.getChannelData(0)
      }))
      if(generation!==ticket)return
      const [a,b,ref]=SoloComparison.compare(kind,...data)
      const unit=kind==='peak'?' Hz':' ms'
      out.textContent='A  '+a+unit+'   ·   B  '+b+unit+'   ·   Solo  '+ref+unit+
        '   ·   B minus A  '+Math.round((b-a)*10)/10+unit
    }catch(e){if(ticket===generation)out.textContent=e.message||'Could not read these recordings.'}
  }
})()
