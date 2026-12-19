'use strict'
// Compare the real Play and Record controls, including versions without an
// onset reporter. No physical ports, mic, speaker output or saved profile.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
async function trial(browser,file,dense,record,warm){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1040,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}})
    window.confirm=()=>true
  })
  try{
    await page.goto(file.startsWith('https://')?file:pathToFileURL(file).href)
    await page.evaluate(async ({dense,record,warm})=>{
      project(dense?StudioBenchmark.denseFixture():StudioBenchmark.fixture())
      setTimingMode('balanced')
      function observer(){
        class Signal extends AudioWorkletProcessor{
          process([input]){
            this.first??=currentFrame
            for(let i=0;i<(input[0]?.length??0);i++){
              if(input.some(ch=>Math.abs(Math.round(ch[i]*32767))>=66)){
                this.port.postMessage({frame:currentFrame+i,first:this.first})
                return false
              }
            }
            return true
          }
        }
        registerProcessor('signal',Signal)
      }
      // Observe a parallel, silent branch on both releases. Load during the
      // normal warm-up. Require at least a silent quantum before first audio.
      let action,armed,frame
      const setup=audio
      let attached
      audio=async function(){
        await setup()
        attached??=(async()=>{
          await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+
            encodeURIComponent('('+observer.toString()+')()'))
          const tap=new AudioWorkletNode(ctx,'signal')
          tap.port.onmessage=({data})=>{
            const notice=performance.now()-action
            window.firstFrame=data.frame
            const round=x=>Math.round(x*1000)/1000
            window.result={format:'studio-action/1',edition:document.title,button:record?'Record':'Play',
              chord:dense?'dense':'sparse',context:warm?'warm':'cold',rate:ctx.sampleRate,
              armMs:round(armed-action),leadMs:round(timing.startLead*1000),
              initialSilence:data.frame-data.first,
              audioMs:round(armed-action+1000*(data.frame-frame)/ctx.sampleRate),noticeMs:round(notice)}
          }
          meter.connect(tap).connect(ctx.destination)
          window.tap=tap
        })()
      }
      if(warm){
        await audio()
        await attached
        while(ctx.currentTime<.55)await new Promise(r=>setTimeout(r,12))
      }
      const begin=timing.begin.bind(timing)
      timing.begin=(...args)=>{
        const lead=begin(...args)
        frame=ctx.currentTime*ctx.sampleRate
        armed=performance.now()
        return lead
      }
      document.getElementById(record?'rec':'play').addEventListener('click',()=>{action=performance.now()},{capture:true,once:true})
    },{dense,record,warm})
    await page.click(record?'#rec':'#play')
    await page.waitForFunction(()=>window.result?.noticeMs>0,null,{timeout:7500})
    await page.click('#stop')
    const result=await page.evaluate(()=>window.result)
    assert.ok(result.initialSilence>=128&&result.audioMs>=result.armMs&&result.armMs>=0,JSON.stringify(result))
    assert.equal(result.leadMs,dense?128:35)
    if(record){
      await page.waitForSelector('#take:visible')
      if(await page.locator('#takeLatency').count()){
        await page.waitForSelector('#takeLatency:visible')
        const own=await page.evaluate(()=>({raw:recorder.firstSignal,rate:ctx.sampleRate,
          estimated:TakeRecorder.firstMs(recorder.firstSignal,ctx.sampleRate),
          ui:document.getElementById('takeLatency').textContent}))
        assert.equal(own.raw.frame,await page.evaluate(()=>window.firstFrame))
        assert.ok(own.ui.includes(Math.round(own.estimated)+' ms'))
        result.recordEstimateMs=own.estimated
      }
    }
    assert.deepEqual(errors,[])
    assert.equal(await page.evaluate(()=>!!ports.access),false)
    console.log(JSON.stringify({browser:browser.version(),...result}))
  }finally{await page.close()}
}
async function main(){
  const files=process.argv.slice(2)
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const file of files.length?files:['studio.html']){
      for(const warm of [false,true])for(const dense of [false,true])await trial(browser,file,dense,false,warm)
      await trial(browser,file,true,true,false)
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
