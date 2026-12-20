// Reproduce a clipped first frame in an offline recording without hardware.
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
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    const rows=await page.evaluate(async()=>{
      const output=[]
      // Feed saveTake the same PCM, frame count and anchor a set writer produces.
      const urls=new Map(),create=URL.createObjectURL.bind(URL)
      URL.createObjectURL=blob=>{
        const href=create(blob)
        urls.set(href,blob)
        return href
      }
      ctx=new OfflineAudioContext(2,48000,48000)
      recorder={active:false,anchor:{frame:4800}}
      for(const n of [-1,0,127,128,240,300]){
        const partial=n===300
        const wave=new Int16Array(2048)
        if(n>=0)wave[2*n+1]=66
        const raw=TakeRecorder.wav(48000,[wave])
        recorder.firstSignal=n<0?null:{sample:n,frame:n===240?null:4800+n,armFrame:4800,armMs:20}
        saveTake(raw,partial)
        const saved=await urls.get($('wav').href).arrayBuffer()
        output.push({label:$('takeLatency').textContent.trim(),hidden:$('takeLatency').hidden,
          size:saved.byteLength,pulse:new Int16Array(saved,44).findIndex(x=>x===66)})
      }
      // Use the Record button's own actionAt decision and real recorder start.
      // Stub the audio node, hardware and transport to avoid opening a port.
      confirm=()=>true
      readyToPlay=async()=>true
      health={wait:task=>task}
      start=()=>{playing=true}
      for(const follow of [false,true]){
        playing=!follow
        ports.mode=follow?'follow':'internal'
        recorder=new TakeRecorder(ctx,null,saveTake)
        let command
        recorder.node={port:{postMessage:x=>{command=x}}}
        await $('rec').onclick()
        if(command!=='record'||recorder.anchor!==null)throw Error('Expected an unmonitored take')
        const wave=new Int16Array(2048)
        wave[123]=66
        saveTake(TakeRecorder.wav(48000,[wave]))
        const saved=await urls.get($('wav').href).arrayBuffer()
        output.push({label:$('takeLatency').textContent.trim(),hidden:$('takeLatency').hidden,
          size:saved.byteLength,pulse:new Int16Array(saved,44).findIndex(x=>x===66)})
      }
      return output
    })
    assert.deepEqual(rows.map(r=>r.label),['· No signal detected','· Audio present · onset unconfirmed',
      '· Audio present · onset unconfirmed','· First audio ≈ 23 ms','· Audio present · clock unavailable','','',''])
    assert.deepEqual(rows.map(r=>r.hidden),[false,false,false,false,false,true,true,true])
    assert.deepEqual(rows.map(r=>r.pulse),[-1,1,255,257,481,601,123,123])
    assert.ok(rows.every(r=>r.size===4140))
    assert.deepEqual(errors,[])
    console.log('Onset display and saved WAV agree for silence, active first frame, short lead, timed, unavailable, interrupted, ongoing playback and MIDI Follow cases.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
