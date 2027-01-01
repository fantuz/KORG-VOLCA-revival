'use strict'
// Compare the real Play and Record controls, including versions without an
// onset reporter. No physical ports, mic, speaker output or saved profile.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const live=process.argv.includes('--live')
const warmSeries=process.argv.includes('--warm-series')
const coldSeries=process.argv.includes('--cold-series')
const current=process.argv.includes('--study220')
const paired=process.argv.includes('--cold-record')
const rotation=process.env.STUDIO_COLD_ROTATION
const factors=process.argv.includes('--factors')
const cueSeries=process.argv.includes('--cue-series')
const candidate=process.argv.includes('--studio247')?'2.47':process.argv.includes('--studio246')?'2.46':process.argv.includes('--studio245')?'2.45':process.argv.includes('--studio244')?'2.44':process.argv.includes('--studio243')?'2.43':process.argv.includes('--studio242')?'2.42':process.argv.includes('--studio241')?'2.41':process.argv.includes('--studio240')?'2.40':process.argv.includes('--studio239')?'2.39':process.argv.includes('--studio238')?'2.38':process.argv.includes('--studio237')?'2.37':process.argv.includes('--studio236')?'2.36':process.argv.includes('--studio235')?'2.35':process.argv.includes('--studio234')?'2.34':process.argv.includes('--studio233')?'2.33':process.argv.includes('--studio232')?'2.32':process.argv.includes('--studio231')?'2.31':process.argv.includes('--studio230')?'2.30':process.argv.includes('--studio229')?'2.29':process.argv.includes('--studio228')?'2.28':process.argv.includes('--studio227')?'2.27':process.argv.includes('--studio226')?'2.26':'2.25'
const studio225=candidate!=='2.25'||process.argv.includes('--studio225')
const studio224=process.argv.includes('--studio224')
const studio223=process.argv.includes('--studio223')
const prepSeries=process.argv.includes('--prepared')
const study=current||paired||process.argv.includes('--study219')
const series=warmSeries||coldSeries
const sounding=process.argv.includes('--sounding')
async function trial(browser,file,dense,record,warm,disabled=false,variant=null,schedule=null){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1040,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}})
    window.confirm=()=>true
  })
  try{
    await page.goto(file.startsWith('https://')?file:pathToFileURL(file).href)
    await page.evaluate(async ({dense,record,warm,live,series,sounding,disabled,paired,variant,cueSeries,prepSeries,schedule})=>{
      project(dense?StudioBenchmark.denseFixture():StudioBenchmark.fixture())
      setTimingMode(live?'live':'balanced')
      function observer(){
        class Signal extends AudioWorkletProcessor{
          process([input]){
            this.count??=0
            for(let i=0;i<(input[0]?.length??0);i++){
              if(input.some(ch=>Math.abs(Math.round(ch[i]*32767))>=66)){
                this.port.postMessage({frame:currentFrame+i,sample:this.count+i})
                return false
              }
            }
            this.count+=input[0]?.length??globalThis.renderQuantumSize??128
            return true
          }
        }
        registerProcessor('signal',Signal)
      }
      // Observe a parallel, silent branch on both releases. Load during the
      // normal warm-up. Require at least a silent quantum before first audio.
      let action,armed,frame,contextMs=0,resumeMs=0,setupMs=0,recordMs=0,firstProgressMs=null
      const round=x=>Math.round(x*1000)/1000
      if(!warm){
        const Original=window.AudioContext
        window.AudioContext=class extends Original{
          constructor(...args){
            const start=performance.now()
            super(...args)
            contextMs=performance.now()-start
            // Independent observation with the same polling on older editors.
            const observe=()=>{
              if(this.currentTime>0)firstProgressMs=performance.now()-action
              else if(performance.now()-action<4000)setTimeout(observe,8)
            }
            observe()
          }
          async resume(){
            const start=performance.now()
            await super.resume()
            resumeMs+=performance.now()-start
          }
        }
      }
      const recordStart=TakeRecorder.prototype.start
      if(paired){
        const createURL=URL.createObjectURL.bind(URL)
        URL.createObjectURL=blob=>{
          const href=createURL(blob)
          window.latestBlob={href,blob}
          return href
        }
        const load=TakeRecorder.prototype.prepare
        TakeRecorder.prototype.prepare=function(...args){
          const first=!this.module
          const task=load.apply(this,args)
          if(first){
            window.writer={requestedMs:round(performance.now()-action),duringSetup:!graphReady}
            task.then(()=>{window.writer.readyMs=round(performance.now()-action)},()=>{})
          }
          return task
        }
      }
      TakeRecorder.prototype.start=async function(...args){
        const start=performance.now()
        await recordStart.apply(this,args)
        recordMs=performance.now()-start
      }
      // Log the two clocks at the existing startup polls. No extra timers.
      if(paired){
        const originalCue=TakeRecorder.prototype.openingCue
        if(cueSeries){
          // Record the timer installed by Studio itself. Do not add another
          // callback to the clock race. Timer deadlines are nominal.
          const wait=timing.startupPoll.bind(timing)
          window.cueTimers=[]
          timing.startupPoll=(...args)=>{
            const later=window.setTimeout
            const row={dueMs:null,firedMs:null}
            window.cueTimers.push(row)
            window.setTimeout=function(fn,ms,...params){
              window.setTimeout=later
              row.dueMs=round(performance.now()-action+ms)
              return later.call(window,(...values)=>{
                row.firedMs=round(performance.now()-action)
                fn(...values)
              },ms,...params)
            }
            try{return wait(...args)}finally{window.setTimeout=later}
          }
        }
        if(originalCue)TakeRecorder.prototype.openingCue=function(target){
          if(cueSeries&&disabled)return null
          const cue=originalCue.call(this,target)
          if(cue){
            window.cue={targetMs:round(target*1000),endedMs:null}
            cue.addEventListener('ended',e=>{
              window.cue.endedMs=round(performance.now()-action)
              if(cueSeries)Object.assign(window.cue,{createdMs:round(e.timeStamp-action),
                audioMs:round(ctx.currentTime*1000),pending:typeof cue.onended==='function',
                timerDueMs:window.cueTimers.at(-1)?.dueMs??null})
            })
          }
          return cue
        }
        const makeGate=timing.startupGate.bind(timing)
        timing.startupGate=(...args)=>{
          const check=makeGate(...args)
          window.clockPolls=[]
          return (...params)=>{
            const result=check(...params)
            window.clockPolls.push([round(performance.now()-action),round(ctx.currentTime*1000)])
            return result
          }
        }
      }
      if(schedule){
        // Same bytes, same cue, same clock threshold and lead. Only the
        // return value that controls the shorter timer changes.
        const poll=timing.recordPoll.bind(timing)
        const wait=timing.startupPoll.bind(timing)
        window.delays=[]
        timing.recordPoll=(...args)=>{
          const ms=poll(...args)
          return schedule==='fixed'?timing.settings.poll:ms
        }
        timing.startupPoll=(stock,cue,delay)=>{
          window.delays.push(delay)
          return wait(stock,cue,delay)
        }
      }
      const setup=audio
      let attached,graphReady=false
      // In the cold control only, leave the clock wait, lead and score unchanged.
      if(disabled&&!cueSeries)Voices.prototype.prepareOpening=function(){}
      const prepare=Voices.prototype.prepareOpening
      if(prepare)Voices.prototype.prepareOpening=function(...args){
        const stamp=performance.now(),before=this.ctx.currentTime
        const result=prepare.apply(this,args)
        window.preparation={phase:action==null?'before-play':graphReady?'clock-wait':'setup',
          durationMs:round(performance.now()-stamp),beforeMs:round(before*1000),afterMs:round(this.ctx.currentTime*1000)}
        return result
      }
      audio=async function(...args){
        const stamp=performance.now()
        if(variant!==null){
          // 2.21 uses its second audio argument to defer the reserve and
          // the third to request the writer during graph construction.
          // The real readyToPlay still prepares the writer after setup.
          const earlyVoices=!!(variant&2),earlyWriter=!!(variant&1)
          if(earlyVoices){
            const wait=timing.startupPoll.bind(timing)
            timing.startupPoll=()=>wait(null)
          }
          await setup(args[0],!earlyVoices,earlyWriter)
        }else await setup(...args)
        graphReady=true
        if(action!=null)setupMs=performance.now()-stamp
        attached??=(async()=>{
          await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+
            encodeURIComponent('('+observer.toString()+')()'))
          const tap=new AudioWorkletNode(ctx,'signal')
          tap.port.onmessage=({data})=>{
            const notice=performance.now()-action
            window.firstFrame=data.frame
            window.result={format:'studio-action/1',edition:document.title,button:record?'Record':'Play',
              chord:dense?'dense':'sparse',context:warm?'warm':'cold',rate:ctx.sampleRate,
              armMs:round(armed-action),leadMs:round(timing.startLead*1000),
              initialSilence:data.sample,contextMs:round(contextMs),
              mixerAndSetupMs:round(setupMs-contextMs-resumeMs),resumeMs:round(resumeMs),
              firstProgressMs:firstProgressMs===null?null:round(firstProgressMs),
              recordMs:round(recordMs),remainingMs:round(armed-action-setupMs-recordMs),
              clock:timing.lastStartup??null,
              audioMs:round(armed-action+1000*(data.frame-frame)/ctx.sampleRate),noticeMs:round(notice)}
          }
          meter.connect(tap).connect(ctx.destination)
          window.tap=tap
        })()
      }
      const instrumented=audio
      if(sounding){
        // Exercise the local preview path before connecting the onset tap.
        // Require actual output and let its tail fall silent before Play.
        audio=setup
        await preview(0,0)
        const pcm=new Float32Array(meter.fftSize)
        const limit=performance.now()+6000
        let peak=0,quiet=null
        for(;;){
          meter.getFloatTimeDomainData(pcm)
          const level=pcm.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
          peak=Math.max(peak,level)
          if(level>=.0002)quiet=null
          else if(peak>=.002)quiet??=ctx.currentTime
          if(quiet!==null&&ctx.currentTime-quiet>=.25)break
          if(performance.now()>limit)throw Error('Preview not detected or never settled.')
          await new Promise(r=>setTimeout(r,8))
        }
        window.previewPeak=round(peak)
        audio=instrumented
      }
      if(prepSeries&&warm){
        // Exercise the same button as a performer. Include module load in
        // preparation, then start a separate stopwatch on the Record click.
        window.beforePrep=JSON.stringify(p)
        $('prepareTake').addEventListener('click',()=>{action=performance.now()},{once:true,capture:true})
        window.checkPreparation=async()=>{
          await attached
          if(recorder.active||recorder.node||playing||takeURL||JSON.stringify(p)!==window.beforePrep)
            throw Error('Preparation changed the take or project')
          action=null
        }
      }else if(warm){
        await audio()
        await attached
        while(ctx.currentTime<.55)await new Promise(r=>setTimeout(r,12))
      }
      if(dense){
        // Observe once, right after the whole first step has been scheduled.
        const scheduleStep=scheduleOne
        scheduleOne=function(...args){
          const duration=scheduleStep(...args)
          window.opening??={voices:timing.voices,late:timing.lateVoices,minimumMs:round(timing.minMarginMs)}
          return duration
        }
      }
      const begin=timing.begin.bind(timing)
      timing.begin=(...args)=>{
        const lead=begin(...args)
        frame=ctx.currentTime*ctx.sampleRate
        armed=performance.now()
        return lead
      }
      document.getElementById(record?'rec':'play').addEventListener('click',()=>{action=performance.now()},{capture:true,once:true})
    },{dense,record,warm,live,series,sounding,disabled,paired,variant,cueSeries,prepSeries,schedule})
    let prepMs
    if(prepSeries&&warm){
      await page.click('#midi')
      await page.click('#toTest')
      await page.click('#takePrep summary')
      await page.click('#prepareTake')
      await page.waitForFunction(()=>!$('prepareTake').disabled)
      const message=await page.textContent('#prepareStatus')
      assert.match(message,/^Prepared in \d+ ms/,message)
      prepMs=Number(message.match(/\d+/)[0])
      await page.evaluate(()=>window.checkPreparation())
      await page.keyboard.press('Escape')
    }
    await page.click(record?'#rec':'#play')
    await page.waitForFunction(()=>window.result?.noticeMs>0,null,{timeout:7500})
    await page.click('#stop')
    const result=await page.evaluate(()=>({...window.result,firstMarginMs:timing.firstMarginMs}))
    const minor=Number(/ 2\.(\d+)$/.exec(result.edition)?.[1])
    if(prepSeries&&warm)result.prepMs=prepMs
    if(paired){
      if(minor>=24){
        result.gateTrace=await page.evaluate(()=>timing.gateTrace)
        const {firstMs,afterFirstMs,maxPollMs,flatMs}=result.gateTrace
        assert.equal(firstMs,result.clock.firstProgressMs)
        assert.ok(Math.abs(result.clock.waitMs-firstMs-afterFirstMs)<.002&&maxPollMs>=0&&flatMs>=0)
      }
      if(schedule){
        result.samples=await page.evaluate(()=>timing.gateSamples)
        result.delays=await page.evaluate(()=>window.delays)
        const label=await page.textContent('#takeWait')
        assert.ok(label.includes(result.samples.sampledFlatMs+' ms'))
        if(result.samples.longIntervals)assert.ok(label.includes('Clock movement between those checks is unknown.'))
      }
      result.polls=await page.evaluate(()=>window.clockPolls)
      result.cue=await page.evaluate(()=>window.cue??null)
      if(result.cue){
        if(record)assert.ok(minor>=22&&result.cue.targetMs===40)
        else assert.ok(minor>=29&&live&&!warm&&result.cue.targetMs===(dense?40:60))
      }
      if(cueSeries){
        result.schedule=await page.evaluate(()=>window.cueTimers)
        assert.equal(result.schedule.length,result.polls.length-1)
        assert.ok(result.schedule.every(t=>Number.isFinite(t.dueMs)))
        if(disabled)assert.equal(result.cue,null)
      }
      assert.ok(result.polls.length&&result.polls.at(-1)[1]>=(result.clock.policy==='prepared'?24:result.clock.targetMs))
    }
    const witnessed=result.initialSilence>=128&&result.audioMs>=result.armMs&&result.armMs>=0
    if(!study)assert.ok(witnessed,JSON.stringify(result))
    if(dense){
      result.opening=await page.evaluate(()=>window.opening)
      result.previewPeak=await page.evaluate(()=>window.previewPeak??null)
      result.prepared=await page.evaluate(()=>!!voices.reserve)
      result.preparation=await page.evaluate(()=>window.preparation??null)
      if(await page.evaluate(()=>!!timing.openingStep)){
        const {step,voices,late,minimumMs}=await page.evaluate(()=>timing.openingStep)
        if(paired||current&&result.edition.endsWith('2.20')){
          result.margins=await page.evaluate(()=>{
            const {firstMs,lastMs}=timing.openingStep
            return {firstMs:+firstMs.toFixed(3),lastMs:+lastMs.toFixed(3)}
          })
          assert.equal(result.margins.firstMs,+result.firstMarginMs.toFixed(3))
          assert.ok(result.margins.lastMs>=result.opening.minimumMs)
        }
        assert.equal(step,1)
        assert.deepEqual({voices,late,minimumMs:+minimumMs.toFixed(3)},result.opening)
      }
      if(sounding)assert.ok(result.previewPeak>=.002)
      if(result.edition.endsWith('2.17'))assert.equal(result.prepared,true)
      if(/ 2\.(?:1[89]|20)$/.test(result.edition)){
        const skipped=!warm&&!record&&result.clock.policy==='warm'
        assert.equal(result.prepared,!skipped&&!disabled)
        assert.equal(result.preparation?.phase,skipped?undefined:warm?'before-play':record?'setup':'clock-wait')
      }
      assert.equal(result.opening.voices,12)
      assert.ok(result.opening.minimumMs<=result.firstMarginMs+.001)
      assert.equal(result.opening.minimumMs<0,result.opening.late>0)
    }
    if(live){
      result.mode='live'
      assert.equal(result.leadMs,dense&&await page.evaluate(warm=>typeof timing.openingLead==='function'&&!(warm&&timing.preopened),warm&&!record)?44:24)
      assert.equal(result.clock.targetMs,84-result.leadMs)
    }else assert.equal(result.leadMs,dense?128:35)
    if(result.edition==='Volca Revival Studio 2.10')assert.ok(result.clock)
    if(result.clock){
      assert.ok((live?['warm','fixed','prepared']:['steady','warm','fallback']).includes(result.clock.policy))
      if(warm)assert.equal(result.clock.policy,'warm')
      if(result.clock.policy==='prepared')assert.ok(!record&&!warm&&dense&&live&&result.clock.steady>=2&&result.clock.clockAgeMs>=24)
      if(result.clock.policy==='steady')assert.ok(result.clock.steady>=3&&result.clock.clockAgeMs>=100)
    }
    if(result.clock&&!record&&!warm&&!paired){
      await page.click('#play')
      await page.waitForFunction(()=>playing)
      const replay=await page.evaluate(()=>({lead:timing.startLead,target:timing.lastStartup.targetMs}))
      assert.deepEqual(replay,live?{lead:.012,target:60}:{lead:.035,target:0})
      await page.click('#stop')
    }
    if(record){
      await page.waitForSelector('#take:visible')
      if(await page.locator('#takeLatency').count()){
        await page.waitForSelector('#takeLatency:visible')
        const own=await page.evaluate(()=>({raw:recorder.firstSignal,rate:ctx.sampleRate,
          estimated:TakeRecorder.firstMs(recorder.firstSignal,ctx.sampleRate),
          ui:document.getElementById('takeLatency').textContent}))
        if(own.raw.sample>=128&&own.estimated!=null)assert.ok(own.ui.includes(Math.round(own.estimated)+' ms'))
        else assert.ok(paired&&own.ui.includes('Audio present'))
        if(!paired)assert.equal(own.raw.frame,await page.evaluate(()=>window.firstFrame))
        result.recordEstimateMs=own.estimated
        if(paired){
          const data=await page.evaluate(async()=>{
            if(window.latestBlob.href!==document.getElementById('wav').href)throw Error('Missing take')
            const wav=await window.latestBlob.blob.arrayBuffer()
            const samples=new Int16Array(wav,44)
            const signal=samples.findIndex(v=>Math.abs(v)>=66)
            return {writer:window.writer,frames:samples.length/2,first:Math.floor(signal/2),
              deltaFrames:recorder.firstSignal.frame-window.firstFrame}
          })
          assert.equal(data.first,own.raw.sample)
          assert.equal(data.writer.duringSetup,variant===null?minor>=21:!!(variant&1))
          assert.ok(data.writer.readyMs>=data.writer.requestedMs)
          result.wav=data
        }
      }
    }
    assert.deepEqual(errors,[])
    assert.equal(await page.evaluate(()=>!!ports.access),false)
    const verified=witnessed&&(!paired||!record||result.wav.first>=128&&result.wav.deltaFrames===0)
    if(study)return {...result,browser:browser.version(),status:verified?'observed':'unverified-onset'}
    console.log(JSON.stringify({browser:browser.version(),...result}))
  }finally{await page.close()}
}
async function main(){
  const files=process.argv.slice(2).filter(f=>!['--prepared','--studio246','--studio245','--studio244','--studio243','--studio242','--studio241','--studio240','--studio239','--studio238','--studio237','--studio236','--studio235','--studio234','--studio233','--studio232','--studio231','--studio230','--studio229','--studio228','--studio227','--studio226','--studio225','--polls','--studio224','--studio223','--cue-series','--studio222','--factors','--cold-record','--smoke','--study219','--study220','--live','--warm-series','--cold-series','--sounding'].includes(f))
  assert.ok(!(warmSeries&&coldSeries),'Choose one series')
  if(sounding)assert.ok(warmSeries,'--sounding requires --warm-series')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    if(process.argv.includes('--polls')){
      assert.ok(paired&&live&&files.length===1&&!series&&!cueSeries&&!prepSeries&&studio225)
      const {orders,validate}=require('./polls225.cjs')
      const block=Number(process.env.STUDIO_POLL_BLOCK??0)
      const seed=Number(process.env.STUDIO_POLL_SEED??require('node:crypto').randomInt(1,0x100000000))
      const smoke=process.argv.includes('--smoke')
      const plan=orders(seed,smoke?2:20)
      const rows=[]
      for(const [index,schedule] of plan.entries()){
        const measurement=await trial(browser,files[0],true,true,false,false,null,schedule)
        const row={block,seed,index,schedule,measurement}
        console.log('Poll pair '+JSON.stringify(row))
        rows.push(row)
      }
      validate(rows,smoke,candidate)
      return
    }
    if(prepSeries){
      assert.ok(paired&&live&&files.length===1&&!series&&!cueSeries)
      const count=[0,0],smoke=process.argv.includes('--smoke')
      for(let i=0;i<(smoke?4:40);i++){
        const prepared=Number('01101001'[i%8])
        const measurement=await trial(browser,files[0],true,true,!!prepared)
        assert.equal(measurement.edition,'Volca Revival Studio '+(studio225?candidate:studio224?'2.24':'2.23'))
        if(measurement.status==='observed')count[prepared]++
        console.log('Prepared take '+JSON.stringify({run:i+1,prepared,measurement}))
      }
      assert.ok(count.every(v=>v>=(smoke?1:15)))
      return
    }
    if(cueSeries){
      assert.ok(paired&&live&&files.length===1&&!series)
      assert.match(rotation??'',/^[0-3]$/)
      const count=[0,0],smoke=process.argv.includes('--smoke')
      for(let i=0;i<(smoke?4:40);i++){
        const enabled=Number('01101001'[(i+Number(rotation)*2)%8])
        const measurement=await trial(browser,files[0],true,true,false,!enabled)
        assert.equal(measurement.edition,'Volca Revival Studio '+(studio223?'2.23':'2.22'))
        if(measurement.status==='observed')count[enabled]++
        console.log('Cue comparison '+JSON.stringify({rotation,run:i+1,enabled,measurement}))
      }
      assert.ok(count.every(v=>v>=(smoke?1:15)))
      return
    }
    if(factors){
      assert.ok(paired&&live&&files.length===1&&!series)
      assert.match(rotation??'',/^[0-3]$/)
      const count=[0,0,0,0]
      const smoke=process.argv.includes('--smoke')
      for(let i=0;i<(smoke?16:80);i++){
        const arm=(Number('0010203112132233'[i%16])+Number(rotation))%4
        const m=await trial(browser,files[0],true,true,false,false,arm)
        assert.equal(m.edition,'Volca Revival Studio 2.21')
        if(arm&2)assert.equal(m.preparation?.phase,'setup')
        else if(m.preparation)assert.equal(m.preparation.phase,'clock-wait')
        if(m.status==='observed')count[arm]++
        console.log('Record factors '+JSON.stringify({rotation,run:i+1,arm,measurement:m}))
      }
      assert.ok(count.every(v=>v>=(smoke?1:15)))
      return
    }
    if(paired){
      assert.ok(live&&files.length===2&&!series)
      const n=process.argv.includes('--smoke')?(rotation===undefined?1:2):10
      const count=[0,0,0,0]
      // The original test alternates then reverses. The follow-up cycles
      // through all 16 ordered pairs (including repeats) and rotates the
      // four labels across fresh browsers. Never count a wrap between browsers.
      if(rotation!==undefined)assert.match(rotation,/^[0-3]$/)
      const order=rotation===undefined?'03122130':'0010203112132233'
      for(let i=0;i<n*8;i++){
        const arm=(Number(order[i%order.length])+Number(rotation??0))%4,edition=studio225?(arm%2?candidate:'2.24'):studio224?(arm%2?'2.24':'2.23'):studio223?(arm%2?'2.23':'2.22'):process.argv.includes('--studio222')?(arm%2?'2.22':'2.21'):(arm%2?'2.21':'2.20')
        const measurement=await trial(browser,files[arm%2],true,arm>=2,false)
        assert.equal(measurement.edition,'Volca Revival Studio '+edition)
        if(measurement.status==='observed')count[arm]++
        console.log('Cold click '+JSON.stringify({run:i+1,arm,edition,rotation,measurement}))
      }
      assert.ok(count.every(v=>v>=(n<=2?1:15)),'Too few verified starts')
      return
    }
    if(study){
      assert.ok(series&&live&&files.length===2)
      // Rotate all three cold conditions, then reverse, to vary startup order.
      const sequence=coldSeries?[0,1,2,2,1,0,1,2,0,0,2,1]:[0,1,1,0,1,0,0,1]
      const totals=[0,0,...(coldSeries?[0]:[])]
      for(let run=0;run<5*sequence.length;run++){
        const arm=sequence[run%sequence.length]
        const edition=current?(arm?'2.20':'2.19'):(arm?'2.19':'2.18')
        const meta={run:run+1,arm,edition,condition:sounding?'preview':warmSeries?'silent':'cold'}
        let row
        try{row=await trial(browser,files[Number(arm>0)],true,false,warmSeries,arm===2)}
        catch(e){
          if(!sounding||!e.message.includes('Preview not detected or never settled.'))throw e
          row={status:'unconfirmed-preview'}
        }
        if(row.edition)assert.equal(row.edition,'Volca Revival Studio '+edition)
        if(row.status==='observed')totals[arm]++
        console.log('Start comparison '+JSON.stringify({...meta,measurement:row}))
      }
      assert.ok(totals.every(n=>n>=15),'Too few witnessed onsets in one condition')
      return
    }
    if(series){
      assert.ok(live&&files.length===2,'Use --live with --cold-series or --warm-series and two builds')
      // Five blocks of ABBA BAAB. One real Play per page, never reuse the transport.
      for(let block=0;block<5;block++)
        for(const index of [0,1,1,0,1,0,0,1])await trial(browser,files[index],true,false,warmSeries)
      return
    }
    for(const file of files.length?files:['studio.html']){
      for(const warm of [false,true])for(const dense of [false,true])await trial(browser,file,dense,false,warm)
      await trial(browser,file,true,true,false)
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
