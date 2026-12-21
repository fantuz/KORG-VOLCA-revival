// node workstation/test_record221_ui.cjs studio.html
// Hold the real writer module before registration. Stop before the worklet
// can arm, then retry against the same context. No hardware or microphone.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',dialog=>dialog.accept())
    page.setDefaultTimeout(12000)
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    await page.evaluate(()=>{
      project(StudioBenchmark.denseFixture())
      setTimingMode('live')
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        throw Error('Unexpected hardware access')
      }})
      const load=AudioWorklet.prototype.addModule
      AudioWorklet.prototype.addModule=async function(url,...args){
        if(decodeURIComponent(url).includes('set-writer')){
          window.loads++
          if(loads===1)await new Promise((resolve,reject)=>{
            window.finishLoad=fail=>fail?reject(Error('Delayed load failed')):resolve()
          })
        }
        return load.call(this,url,...args)
      }
      const start=TakeRecorder.prototype.start
      TakeRecorder.prototype.start=function(...args){
        window.arming=true
        return start.apply(this,args)
      }
      const send=MessagePort.prototype.postMessage
      MessagePort.prototype.postMessage=function(data,...args){
        if(['onset','record','stop'].includes(data))window.commands.push(data)
        return send.call(this,data,...args)
      }
    })
    for(const fail of [false,true]){
      if(fail){
        // Replace the audio context, preserving the first successful WAV.
        await page.evaluate(()=>suspendStudio('Test restart'))
        await page.click('#restoreAudio')
        await page.waitForFunction(()=>$('audioRecovery').hidden)
      }
      const prior=await page.evaluate(()=>{
        window.arming=false
        window.loads=0
        window.commands=[]
        window.finishLoad=null
        return $('wav').href
      })
      await page.click('#rec')
      await page.waitForFunction(()=>recordPending&&arming&&!!finishLoad)
      await page.click('#stop')
      await page.evaluate(fail=>finishLoad(fail),fail)
      await page.waitForFunction(()=>!recordPending&&!$('rec').disabled)
      const stopped=await page.evaluate(()=>({
        commands,loads,node:!!recorder?.node,active:!!recorder?.active,playing,
        interrupted:!$('audioRecovery').hidden,href:$('wav').href
      }))
      assert.deepEqual(stopped,{commands:[],loads:1,node:false,active:false,playing:false,
        interrupted:false,href:prior})
      await page.click('#rec')
      await page.waitForFunction(()=>playing&&recorder.active&&recorder.firstSignal&&recorder.chunks.length>=2)
      await page.click('#stop')
      await page.waitForFunction(()=>!recorder.active&&!$('take').hidden)
      const retry=await page.evaluate(()=>({commands,loads,href:$('wav').href,
        sample:recorder.firstSignal.sample,midi:!!ports.access}))
      assert.deepEqual(retry.commands,['onset','stop'])
      assert.equal(retry.loads,fail?2:1)
      assert.notEqual(retry.href,prior)
      assert.ok(retry.sample>=0&&!retry.midi)
    }
    assert.deepEqual(errors,[])
    console.log('Stop before delayed registration or rejection left the writer disconnected. Both retries recorded and retained the prior WAV until replacement.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
