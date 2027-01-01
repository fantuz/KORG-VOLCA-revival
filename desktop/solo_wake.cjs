// Identical, muted MIDI gesture and sample observer in Playwright and packaged Electron.
// This module is only loaded by tests. It never requests access to a real port.
'use strict'
function tapSource(){
  class Tap extends AudioWorkletProcessor{
    process(inputs,outputs){
      const block=inputs[0][0]
      if(block)for(let i=0;i<block.length;i++){
        if(Math.abs(block[i])>.0001){
          if(!this.active)this.port.postMessage(['on',currentFrame+i])
          this.active=true;this.blank=0
        }else if(this.active&&++this.blank>=sampleRate*.015){
          this.active=false
          this.port.postMessage(['off',currentFrame+i])
        }
      }
      outputs[0][0].fill(0)
      return true
    }
  }
  registerProcessor('solo-test-tap',Tap)
}
function setup(){
  let input=Object.assign(new EventTarget(),{id:'in',name:'Synthetic',state:'connected',connection:'closed',
    async open(){this.connection='open'},async close(){this.connection='closed'}})
  const access=Object.assign(new EventTarget(),{inputs:new Map([['in',input]])})
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>access})
  const resume=AudioContext.prototype.resume
  AudioContext.prototype.resume=async function(...args){
    await resume.apply(this,args)
    window.resolvedAt=performance.now()
  }
  window.swapInput=()=>{
    const old=input
    old.state='disconnected'
    access.inputs.clear();access.dispatchEvent(new Event('statechange'))
    input=Object.assign(new EventTarget(),{id:'back',name:'Replacement',state:'connected',connection:'closed',
      async open(){this.connection='open'},async close(){this.connection='closed'}})
    access.inputs.set(input.id,input)
    access.dispatchEvent(new Event('statechange'))
    return ()=>old.dispatchEvent(Object.assign(new Event('midimessage'),{data:[144,66,113]}))
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...args){
    if(dest===this.context.destination){
      window.ctx=this.context
      window.output=this
      return dest
    }
    return connect.call(this,dest,...args)
  }
  window.prepare=async source=>{
    await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
    const tap=new AudioWorkletNode(ctx,'solo-test-tap')
    output.connect(tap)
    connect.call(tap,ctx.destination)
    window.signals=[]
    tap.port.onmessage=e=>signals.push(e.data)
  }
  window.cc=(id,v)=>input.dispatchEvent(Object.assign(new Event('midimessage'),{data:[176,id,v]}))
  window.sendProbe=velocity=>{
    const start=Math.round(ctx.currentTime*ctx.sampleRate)
    input.dispatchEvent(Object.assign(new Event('midimessage'),{data:[144,60,velocity]}))
    return start
  }
}
async function runWake(wake){
  const sleep=ms=>new Promise(r=>setTimeout(r,ms))
  const inputs=[],wakeMs=[],resumeMs=[],movingMs=[],inputStamps=[],button=document.getElementById('resumeAudio')
  async function waitFor(ready){
    const start=performance.now()
    while(!ready()){
      if(performance.now()-start>4000)throw Error('Wake state timed out')
      await sleep(5)
    }
  }
  let replacement=null
  for(let k=0;k<16;k++){
    if(wake){
      await ctx.suspend()
      await waitFor(()=>!button.hidden)
      sendProbe(99) // No matching release. A leak would hold through the next probe.
      const retired=k===8?swapInput():null
      const start=performance.now()
      button.click()
      await waitFor(()=>button.hidden)
      const ready=performance.now()
      wakeMs.push(Math.round(ready-start))
      resumeMs.push(Math.round(resolvedAt-start))
      movingMs.push(Math.round(ready-resolvedAt))
      if(retired){
        const select=document.getElementById('input')
        await waitFor(()=>Array.from(select.options).some(o=>o.value==='back'))
        if(select.value)throw Error('Port was selected automatically')
        select.value='back';select.dispatchEvent(new Event('change'))
        await waitFor(()=>document.getElementById('status').textContent.includes('MIDI ready'))
        replacement={trial:k+1,selectMs:Math.round(performance.now()-ready)}
        retired()
        await sleep(35)
      }
      for(let i=0;i<48;i++)cc(11,78+i)
    }
    const onStamp=performance.now(),on=sendProbe(96)
    if(wake)cc(64,127)
    await sleep(75)
    const offStamp=performance.now(),off=sendProbe(0)
    inputStamps.push([onStamp,offStamp])
    if(wake)cc(64,0)
    inputs.push([on,off])
    await sleep(155)
  }
  return {rate:ctx.sampleRate,inputs,signals,wakeMs,resumeMs,movingMs,inputStamps,replacement}
}
async function desktop(){
  const waitFor=async ready=>{
    const start=performance.now()
    while(!ready()){
      if(performance.now()-start>6000)throw Error('Audio or virtual input not ready')
      await new Promise(resolve=>setTimeout(resolve,10))
    }
  }
  setup()
  const el=id=>document.getElementById(id)
  for(const id of ['feedback','decay','attack']){
    const field=el(id)
    field.value=0
    field.dispatchEvent(new Event('input'))
  }
  el('enable').click()
  await waitFor(()=>!el('input').disabled&&el('input').options.length>1)
  el('input').value='in'
  el('input').dispatchEvent(new Event('change'))
  await waitFor(()=>el('status').textContent.includes('MIDI ready'))
  await prepare('('+tapSource.toString()+')()')
  return runWake(true)
}
function script(){
  return '(async()=>{'+[setup,tapSource,runWake,desktop].join('\n')+';return desktop()})()'
}
module.exports={setup,tapSource,runWake,script}
