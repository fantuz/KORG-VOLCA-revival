// Isolated A pitches, no score or audio files. Measure the actual software
// engine using the fundamental of its internal oscillator after settling.
'use strict'
const assert=require('node:assert/strict')
const V=require('./voice')
function probe(rate,note,cutoff,peak=0){
  const p=V.validate({...V.defaults,wave:'triangle',cutoff,peak,depth:0,drive:0,noise:0})
  const engine=new V.Engine(rate,p)
  engine.command({note,velocity:100,trigger:true})
  engine.render(new Float32Array(rate/2))
  const signal=new Float32Array(rate)
  engine.render(signal)
  const hz=440*2**((note-69)/12)
  let re=0,im=0,cycles=0
  for(let i=0;i<rate;i++){
    const phi=2*Math.PI*hz*i/rate
    re+=signal[i]*Math.cos(phi);im+=signal[i]*Math.sin(phi)
    if(signal[i]>=0&&signal[(i+rate-1)%rate]<0)cycles++
  }
  return {fundamental:2*Math.hypot(re,im)/rate,cycles}
}
function measure(){
  const db=(a,b)=>Math.round(2000*Math.log10(a/b))/100
  return [44100,48000,96000].map(rate=>{
    const pitches=[69,81,93].map(note=>{
      const ref=probe(rate,note,100),filtered=probe(rate,note,37)
      assert.equal(ref.cycles,440*2**((note-69)/12))
      assert.ok(filtered.fundamental>0&&filtered.fundamental<ref.fundamental)
      return {hz:ref.cycles,relativeDb:db(filtered.fundamental,ref.fundamental)}
    })
    const octaveDb=Math.round(100*(pitches[2].relativeDb-pitches[1].relativeDb))/100
    const boostDb=db(probe(rate,69,43,80).fundamental,probe(rate,69,43,0).fundamental)
    assert.ok(octaveDb < -9&&octaveDb > -14&&boostDb>0)
    return {rate,pitches,octaveDb,boostDb}
  })
}
if(require.main===module)console.log(JSON.stringify(measure()))
module.exports={measure}
