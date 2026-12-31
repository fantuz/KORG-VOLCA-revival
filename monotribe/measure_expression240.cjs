// Inspect internal envelope, pitch and modulator trajectories one sample at
// a time. Never write a recording, contact a port or depend on the UI.
'use strict'
const assert=require('node:assert/strict')
const {Engine,defaults}=require('./voice')
function measure(){
  return [44100,48000,96000].map(rate=>{
    const sample=new Float32Array(1)
    const start=(patch={})=>{
      const e=new Engine(rate,{...defaults,...patch})
      e.command({note:48,velocity:127,trigger:true})
      return e
    }
    const until=(e,predicate)=>{
      for(let i=1;i<=rate*2;i++){
        e.render(sample)
        if(predicate(e))return i
      }
      throw Error('Voice did not reach its target')
    }
    const ms=n=>Math.round(100000*n/rate)/100
    const gate=start(),attack=start({env:'attack'}),decay=start({env:'decay'})
    const gate90=ms(until(gate,e=>e.amp>=.9))
    const attack90=ms(until(attack,e=>e.amp>=.9))
    const rise=until(decay,e=>e.amp>=.9)
    const decay10=ms(rise+until(decay,e=>e.amp<=.1))
    gate.render(new Float32Array(rate/10))
    const tenPercent=gate.amp/10
    gate.command({off:true})
    const release10=ms(until(gate,e=>e.amp<=tenPercent))
    const glide90=[0,36,100].map(glide=>{
      const e=start({glide})
      e.render(new Float32Array(128))
      e.command({note:60,velocity:127,trigger:false})
      return ms(until(e,voice=>voice.pitch>=58.8))
    })
    const shot=start({mode:'1shot',rate:50})
    const oneShot=ms(until(shot,e=>e.lfo>=.5))
    shot.render(new Float32Array(rate))
    assert.equal(shot.lfo,1)
    shot.command({note:60,velocity:127,trigger:false})
    assert.equal(shot.lfo,1)
    shot.command({note:60,velocity:127,trigger:true})
    assert.equal(shot.lfo,0)
    const slow=start({mode:'slow',mod:'hold',rate:50})
    const before=slow.held
    const holdPeriod=ms(until(slow,e=>e.held!==before))
    const phase=slow.lfo,value=slow.held
    slow.command({note:60,velocity:127,trigger:true})
    assert.equal(slow.lfo,phase)
    assert.equal(slow.held,value)
    assert.ok(phase>0&&phase<1)
    assert.ok(gate90<release10&&release10<attack90&&attack90<decay10)
    assert.ok(glide90[0]<glide90[1]&&glide90[1]<glide90[2])
    assert.ok(Math.abs(oneShot*2-holdPeriod)<.05)
    return {rate,gate90,attack90,decay10,release10,glide90,oneShot,holdPeriod}
  })
}
module.exports={measure}
if(require.main===module)console.log(JSON.stringify(measure()))
