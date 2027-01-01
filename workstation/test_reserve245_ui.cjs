'use strict'
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const {tapSource}=require('../desktop/solo_wake.cjs')
;(async()=>{
 const browser=await chromium.launch({args:['--mute-audio','--autoplay-policy=no-user-gesture-required']})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
  const rows=await page.evaluate(async source=>{
    const owner=new AudioContext(),wait=ms=>new Promise(r=>setTimeout(r,ms))
    const stall=ms=>{const end=performance.now()+ms;while(performance.now()<end){}}
    await owner.resume()
    await owner.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
    const tap=new AudioWorkletNode(owner,'solo-test-tap'),onsets=[]
    tap.port.onmessage=e=>{if(e.data[0]==='on')onsets.push(e.data[1])}
    tap.connect(owner.destination)
    const zero=owner.createConstantSource();zero.offset.value=0;zero.connect(tap);zero.start()
    await wait(250)
    // Timestamp a simulated input before blocking the main thread.
    // Dispatch the pending event on return, without opening a hardware port.
    const log=[],input=new EventTarget()
    let arrival
    input.addEventListener('midimessage',e=>{arrival={inputMs:e.timeStamp,handlerMs:performance.now(),handlerAudio:owner.currentTime}})
    for(const enabled of [false,true,true,false]){
      const score=Score.make(),t=new StudioTiming(),next={scene:0,step:2,position:2}
      for(let i=12;i<=21;i++)score.scenes[0][i].steps[2].velocity=100
      t.begin({},score);t.steps=t.sinceRestart=40
      const setups=[]
      for(let step=0;step<2;step++){
        const began=performance.now(),clock=owner.currentTime
        t.observeStep(clock+.200,clock)
        for(let i=0;i<12;i++)t.observeVoice(clock+.200,clock+.005)
        stall(45)
        t.previewNext(score,next)
        setups.push({wall:performance.now()-began,audioMs:1000*(owner.currentTime-clock)})
      }
      if(!enabled)t.busyBatch=null
      const at=Math.round((owner.currentTime+.550)*owner.sampleRate),target=at/owner.sampleRate
      const early=t.canRead(target,owner.currentTime,score,next)
      const signal=()=>{
        const pulse=owner.createConstantSource(),time=Math.max(owner.currentTime,target)
        pulse.connect(tap);pulse.start(time);pulse.stop(time+.016)
      }
      const before=onsets.length
      if(early)signal()
      const event=new Event("midimessage"),start=performance.now(),audio=owner.currentTime
      stall(675)
      const gap=performance.now()-start
      input.dispatchEvent(event)
      if(!early)signal()
      await wait(240)
      const count=onsets.length-before,frame=count===1?onsets.at(-1):null
      log.push({enabled,early,reads:t.batchReads,setups,at,frame,count,gapMs:gap,
        audioMs:1000*(arrival.handlerAudio-audio),...arrival,
        offsetMs:frame==null?null:(frame-at)*1000/owner.sampleRate})
    }
    tap.disconnect();await owner.close()
    return log
  },'('+tapSource.toString()+')()')
  console.log(JSON.stringify({format:'studio-reserve/1',engine:browser.version(),rows}))
  if(rows.some(r=>r.enabled!==r.early||r.reads!==+r.enabled))throw Error('Unexpected scheduler decision')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
