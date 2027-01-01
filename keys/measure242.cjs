// Isolated dry notes. Report the control glide and separately measure RMS
// at the rendered output so the two domains cannot be confused.
'use strict'
const B=require('../bass/voice'),T=require('../monotribe/voice')
function slide(rate,from,to,overlap){
  const sound=new B.Engine(rate,{...B.defaults,glide:46,depth:0})
  sound.command({note:from,velocity:100,trigger:true})
  sound.render(new Float32Array(rate/4))
  if(!overlap)sound.command({off:true})
  sound.command({note:to,velocity:100,trigger:true})
  const frame=new Float32Array(1)
  let elapsed=0
  while(Math.abs(sound.pitch-to)>Math.abs(to-from)*.1&&elapsed<rate){
    sound.render(frame);elapsed++
  }
  return {from,to,overlap,to90Ms:+(1000*elapsed/rate).toFixed(3)}
}
function level(rate,warmth){
  const patch={...T.defaults,wave:'triangle',cutoff:100,peak:20,depth:0,drive:35,warmth}
  const voice=new T.MatchedVoice(rate,patch)
  voice.command({note:69,velocity:100,trigger:true})
  const block=new Float32Array(128)
  function rms(){
    let sum=0,n=0
    for(let i=0;i<Math.ceil(rate/128);i++){
      voice.render(block)
      for(const v of block){sum+=v*v;n++}
    }
    return Math.sqrt(sum/n)
  }
  rms()
  const wet=rms()
  voice.command({bypass:true})
  rms()
  const dry=rms()
  return {warmth,wet:+wet.toFixed(6),matched:+dry.toFixed(6),deltaDb:+(20*Math.log10(dry/wet)).toFixed(4)}
}
function measure(){
  return [44100,48000,96000].map(rate=>({rate,
    slides:[[36,48],[48,55],[72,60],[81,83]].flatMap(([a,b])=>[true,false].map(legato=>slide(rate,a,b,legato))),
    comparisons:[47,100].map(w=>level(rate,w))}))
}
module.exports={measure}
if(require.main===module)console.log(JSON.stringify(measure()))
