// Measure a repeated isolated note through the real Solo MIDI handler. The
// test-only processor observes rendered samples before a silent destination.
'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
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
  const input=Object.assign(new EventTarget(),{id:'in',name:'Synthetic',state:'connected',connection:'closed',
    async open(){this.connection='open'},async close(){this.connection='closed'}})
  const access=Object.assign(new EventTarget(),{inputs:new Map([['in',input]])})
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>access})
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
  window.sendProbe=velocity=>{
    const start=Math.round(ctx.currentTime*ctx.sampleRate)
    input.dispatchEvent(Object.assign(new Event('midimessage'),{data:[144,60,velocity]}))
    return start
  }
}
async function run(){
  const arg=process.argv[2]||'docs/solo.html'
  const engine=process.argv[3]||'chromium'
  const browser=engine==='firefox'?await firefox.launch():await chromium.launch({channel:engine==='msedge'?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    page.setDefaultTimeout(7000)
    await page.addInitScript(setup)
    await page.goto(arg.startsWith('https://')?arg:pathToFileURL(arg).href)
    // Isolate attacks from intentional long Keys release and delay tails.
    // The separate render tests exercise echoes and normal releases.
    if(arg.includes('keys-solo.html'))await page.evaluate(()=>{
      for(const id of ['feedback','decay','attack']){
        const el=document.getElementById(id);el.value=0;el.dispatchEvent(new Event('input'))
      }
    })
    await page.click('#enable');await page.selectOption('#input','in')
    await page.waitForFunction(()=>document.getElementById('power').textContent==='AUDIO ON'&&
      document.getElementById('input').value==='in'&&
      document.getElementById('status').textContent.includes('MIDI ready')).catch(async err=>{
      console.error(await page.locator('#power,#status,#enable').allTextContents())
      throw err
    })
    await page.evaluate(s=>prepare(s),'('+tapSource.toString()+')()')
    const report=await page.evaluate(async()=>{
      const sleep=ms=>new Promise(r=>setTimeout(r,ms))
      const inputs=[]
      for(let k=0;k<16;k++){
        const on=sendProbe(96)
        await sleep(75)
        const off=sendProbe(0)
        inputs.push([on,off])
        await sleep(155)
      }
      return {rate:ctx.sampleRate,inputs,signals}
    })
    console.log(JSON.stringify({engine,instrument:arg.includes('keys-solo.html')?'keys':arg.includes('bass.html')?'bass':'monotribe',browser:browser.version(),...(arg.includes('keys-solo.html')?{probe:'short dry gate'}:{}),...report}))
    assert.ok(report.inputs[0][0]>0,'MIDI was enabled before the first render block')
    assert.equal(report.signals.length,32)
    report.signals.forEach(([type,frame],i)=>{
      assert.equal(type,i%2?'off':'on')
      assert.ok(frame>=report.inputs[i>>1][i%2])
      if(i)assert.ok(frame>report.signals[i-1][1])
    })
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
