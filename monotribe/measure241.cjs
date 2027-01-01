// Compare isolated oscillator tones only. The recorded frame count fixes
// the spectral analysis width across sample rates.
'use strict'
const assert=require('node:assert/strict')
const V=require('./voice'),C=require('./comparison')
function tone(rate,warmth){
  const sound=V.validate({...V.defaults,wave:'triangle',cutoff:100,peak:20,noise:0,
    warmth,depth:0,drive:35,glide:0})
  const engine=new V.Engine(rate,sound)
  engine.command({note:69,velocity:100,trigger:true})
  engine.render(new Float32Array(rate/2))
  const samples=new Float32Array(rate)
  engine.render(samples)
  const rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)
  let peak=0
  for(const sample of samples)peak=Math.max(peak,Math.abs(sample))
  // Sum the energy in five bins around each partial to allow slow drift.
  function band(center){
    let power=0
    for(let hz=center-2;hz<=center+2;hz++){
      const c=2*Math.cos(2*Math.PI*hz/rate)
      let a=0,b=0
      for(const sample of samples){
        const x=sample+c*a-b
        b=a;a=x
      }
      power+=a*a+b*b-c*a*b
    }
    return power
  }
  const secondDb=10*Math.log10(Math.max(1e-12,band(880)/band(440)))
  const dc=samples.reduce((s,x)=>s+x,0)/rate
  assert.ok(peak<.6&&rms>.01&&Math.abs(dc)<.002)
  return {warmth,dc:+dc.toFixed(6),rms:+rms.toFixed(4),peak:+peak.toFixed(4),secondDb:+secondDb.toFixed(2)}
}
function measure(){
  return [44100,48000,96000].map(rate=>{
    const tones=[0,47,100].map(warmth=>tone(rate,warmth))
    assert.ok(tones[0].secondDb<tones[1].secondDb&&tones[1].secondDb<tones[2].secondDb)
    return {rate,tones,reference:Object.fromEntries(['rise','slide','peak'].map(key=>
      [key,C.measure(key,C.reference(key,rate),rate)]))}
  })
}
module.exports={measure}
if(require.main===module)console.log(JSON.stringify(measure()))
