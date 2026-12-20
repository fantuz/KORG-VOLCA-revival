// node workstation/test_sparse_probe218_ui.cjs previous.html studio.html
// Synthetic offline controls for the sparse Live opening in job 156338723168.
// No original samples, real-time worklet, device, or inferred cause.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

// Times in the archived marker trace are relative to the recorder origin.
// 12.390 - (-237.224) = 249.614 ms elapsed inside the first mixer call.
const source={job:156338723168,dueMs:24,entryMs:12.390,readyMs:-237.224,
  shiftMs:237.224,secondDueMs:423.224,frames:92928,rate:44100}

async function replay({source,delay,control}){
  const {rate,frames}=source,pad=20480,origin=pad/rate
  const ms=x=>+(x*1000).toFixed(3)
  const details={retries:0,discards:0,stops:0}
  const initial=JSON.stringify(p)
  let capture,live,renderError

  // Exercise the editor's actual benchmark pump, including its budget,
  // restart, voice stop, score clock, envelope, retry and attack detector.
  // Only the scheduling clock is simulated. Render the connected graph
  // once, continuously, with the real offline clock after scheduling.
  window.AudioContext=class{
    constructor(){
      const audio=new OfflineAudioContext(2,pad+frames,rate)
      const take=capture={audio,now:origin}
      Object.defineProperties(audio,{
        currentTime:{configurable:true,get:()=>take.now},
        state:{configurable:true,value:'running'}
      })
      audio.close=async()=>{}
      // A pre-render analyser would return fabricated silence. Read the
      // analyser only when the offline graph has reached the first window.
      const analyser=audio.createAnalyser.bind(audio)
      audio.createAnalyser=()=>{
        const meter=analyser()
        meter.getFloatTimeDomainData=undefined
        return meter
      }
      const oscillator=audio.createOscillator.bind(audio)
      audio.createOscillator=()=>{
        if(take.inFirst&&delay==='during'&&!take.injected){
          take.injected=true
          take.now=origin+(source.dueMs-source.readyMs)/1000
        }
        return oscillator()
      }
      return audio
    }
  }
  const interval=window.setInterval.bind(window)
  window.setInterval=(fn,period,...args)=>{
    const take=capture
    if(!take||fn.name!=='pump')return interval(fn,period,...args)
    return interval(()=>{take.now+=period/1000;fn()},1)
  }
  window.TakeRecorder=class extends TakeRecorder{
    prepare(){}
    async start(){this.began=origin;this.active=true}
    stop(){
      this.active=false
      const {ctx:audio,bus:meter}=this
      delete audio.currentTime
      delete audio.state
      delete meter.getFloatTimeDomainData
      meter.connect(audio.destination) // offline buffer only
      const render=async()=>{
        let monitor
        if(audio===live?.audio){
          const read=StudioBenchmark.observeOpening(meter,rate)
          const row={due:live.firstAt,shiftMs:0}
          monitor=audio.suspend(row.due+.080).then(async()=>{
            try{read([row],audio.currentTime);details.monitor=row.monitor??null}
            finally{await audio.resume()}
          })
        }
        const [buffer]=await Promise.all([audio.startRendering(),monitor])
        const pcm=new Int16Array(frames*2)
        for(let ch=0;ch<2;ch++){
          const values=buffer.getChannelData(ch).subarray(pad)
          for(let i=0;i<frames;i++)
            pcm[2*i+ch]=Math.round(32767*Math.max(-1,Math.min(1,values[i])))
        }
        this.finish(TakeRecorder.wav(rate,[pcm]))
      }
      render().catch(error=>{renderError=error;this.finish(null)})
    }
  }
  const step=StudioTiming.prototype.observeStep,voice=StudioTiming.prototype.observeVoice
  StudioTiming.prototype.observeStep=function(due,now){
    const restart=step.call(this,due,now)
    if(this.mode==='live'&&this.steps===1){
      live=capture
      live.now=origin+(source.dueMs-source.entryMs)/1000
    }
    if(this.mode==='live'&&this.steps===2)
      details.step2={dueMs:ms(due-origin),lateMs:ms(now-due),restart}
    return restart
  }
  StudioTiming.prototype.observeVoice=function(due,ready){
    voice.call(this,due,ready)
    // Keep the same entry, start and ready readings. Vary only what the
    // subsequent scheduling pass sees when deciding whether to stop.
    if(this.mode==='live'&&this.steps===1&&control==='advance')live.now+=128/rate
  }
  const hit=StudioMix.prototype.hit,build=Voices.prototype.hit
  const stop=Voices.prototype.stop,discard=Voices.prototype.discard
  StudioMix.prototype.hit=function(...args){
    if(this.ctx!==live?.audio||live.firstAt!=null)return hit.apply(this,args)
    live.inFirst=true
    // After the mixer entry reading, before Voices.hit selects its time.
    if(delay==='before')live.now=origin+(source.dueMs-source.readyMs)/1000
    live.firstAt=hit.apply(this,args)
    live.inFirst=false
    return live.firstAt
  }
  Voices.prototype.hit=function(...args){
    if(this.ctx===live?.audio&&live.inFirst&&args[7]===false)details.retries++
    return build.apply(this,args)
  }
  Voices.prototype.stop=function(at,...args){
    if(this.ctx===live?.audio){
      details.stops++
      details.stopMinusStartMs=ms(at-live.firstAt)
      // Counterfactual only. Preserve the scheduler restart and deadlines.
      if(control==='retain')return
    }
    return stop.call(this,at,...args)
  }
  Voices.prototype.discard=function(note,at){
    if(this.ctx===live?.audio&&note.t===live.firstAt)details.discards++
    return discard.call(this,note,at)
  }
  const report=await StudioBenchmark.run({first:'balanced'})
  if(renderError)throw renderError
  if(report.balanced.status!=='ok')throw Error('Clean Balanced take failed: '+report.balanced.reason)
  const r=report.live
  if(!r.markerTrace)throw Error(r.reason||'No Live trace')
  if(ctx||playing||ports.access||JSON.stringify(p)!==initial)throw Error('Unexpected editor activity')
  return {edition:document.title,delay,control,...details,restarts:r.restarts,attacks:r.attacks,
    unmatched:r.unmatchedMarkers,status:r.status,first:r.markerTrace[0],second:r.markerTrace[1],
    openingRestart:r.openingRestart}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const files=process.argv.slice(2)
    for(const file of files.length?files:['studio.html']){
      const page=await browser.newPage({serviceWorkers:'block',offline:true})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
        value(){throw Error('Unexpected MIDI request')}
      }))
      for(const delay of ['none','before','during']){
        for(const control of delay==='none'?['normal']:['normal','retain','advance']){
          await page.goto(pathToFileURL(file).href)
          const row=await page.evaluate(replay,{source,delay,control})
          console.log(JSON.stringify({test:'synthetic sparse opening',browser:browser.version(),...row}))
          const old=/ 2\.(17|18)$/.test(row.edition)
          const stalled=delay!=='none',missing=old&&stalled&&control==='normal'
          assert.deepEqual(errors,[])
          assert.equal(row.retries,Number(delay==='during'))
          assert.equal(row.restarts,Number(stalled))
          assert.equal(row.stops,Number(stalled))
          assert.equal(row.discards,Number(missing))
          assert.equal(row.first.windowComplete,true)
          assert.equal(row.first.entryMs,source.entryMs)
          assert.equal(row.first.dueMs,source.dueMs)
          assert.equal(row.first.readyMs,stalled?source.readyMs:source.entryMs)
          assert.equal(row.first.shiftMs,stalled?source.shiftMs:0)
          assert.equal(row.step2.restart,stalled)
          if(stalled){
            const advance=control==='advance'?128000/source.rate:0
            assert.equal(row.stopMinusStartMs,+advance.toFixed(3))
            assert.equal(row.second.dueMs,+(source.secondDueMs+advance).toFixed(3))
            if(!old&&control!=='retain'){
              const startMs=20480000/source.rate+source.dueMs+source.shiftMs
              assert.deepEqual(row.openingRestart,{startMs:+startMs.toFixed(3),
                stopMs:+(startMs+advance).toFixed(3),action:advance?'started':'kept'})
            }
          }
          assert.equal(row.status,missing?'incomplete':'ok')
          assert.equal(row.attacks,missing?5:6)
          assert.deepEqual(row.unmatched,missing?[1]:[])
          if(missing)assert.equal(row.first.peak,0)
          else assert.ok(row.first.peak>=.002)
          assert.ok(row.second.peak>=.002&&row.second.attackMs!==null)
        }
      }
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
