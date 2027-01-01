'use strict'
// Real buttons, fresh profiles, muted app. The tap reads existing synthetic
// test signals and never writes files or publishes a project.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,_electron}=require('playwright')
const root=path.resolve('build')
const currentBundle='Volca Revival Studio.app'
const [study,local]=process.argv.slice(2)
// Pin the app and output file to the caller's release. Historical studies
// keep the single post-limiter tap and their original data format.
function probes(currentVersion,split=false,multi=false,deltas=false,detail=false){
const round=n=>+n.toFixed(3)
const destination=path.join(root,'mac-'+currentVersion.replace('.','')+'-'+study+'.jsonl')
function record(row){
  const data=JSON.stringify(row)
  console.log(data)
  fs.appendFileSync(destination,data+'\n')
}

async function launch(engine,run,version=currentVersion){
  const contents=path.join(root,version===currentVersion?currentBundle:'previous.app','Contents')
  const url=pathToFileURL(local||path.join(contents,'Resources/app/studio.html')).href
  const desktop=engine==='desktop'
  const at=performance.now()
  const client=desktop?await _electron.launch({
    executablePath:path.join(contents,'MacOS/Electron'),chromiumSandbox:true,timeout:60000,
    args:['--mute-audio','--user-data-dir='+fs.mkdtempSync(path.join(root,'fresh-'))]
  }):await chromium.launch({args:['--mute-audio']})
  try{
    const page=desktop?await client.firstWindow():await client.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(!desktop)await page.goto(url)
    await page.waitForURL(url+(desktop?'?desktop':''))
    await page.waitForFunction(()=>document.readyState==='complete'&&typeof StudioBenchmark==='object')
    const readyMs=round(performance.now()-at)
    if(desktop)assert.equal(await client.evaluate(({app})=>app.getVersion()),version+'.0')
    const engineVersion=desktop?await client.evaluate(()=>process.versions.electron):client.version()
    await page.evaluate(()=>{
      if(ctx||playing||ports.access)throw Error('Expected a fresh editor')
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}})
    })
    await run(page,{engine,engineVersion,readyMs,arch:process.arch})
    assert.deepEqual(errors,[])
  }finally{await client.close()}
}

async function start(engine,pass,ordinal,warm,dense,version=currentVersion,trace=false,control=false,drum=null){
  const probe=deltas?require('./signal235.cjs').toString():multi&&!control?require('./signal234.cjs').toString():null
  await launch(engine,async(page,host)=>{
    await page.evaluate(({dense,warm,trace,split,probe,multi,control,deltas,detail,drum})=>{
      window.confirm=()=>true
      if(!project(dense?StudioBenchmark.denseFixture():StudioBenchmark.fixture()))throw Error('Missing fixture')
      setTimingMode('live')
      if(drum!==null){
        // Experiment only. Dispatch the same lanes and preserve their original
        // indices, events and timestamps. Both orders pay for the same hook.
        const lanes=p.scenes[0],order=Array.from(lanes.keys())
        if(drum==='early')order.unshift(order.splice(17,1)[0])
        Object.defineProperty(lanes,'forEach',{configurable:true,value(fn,self){
          if(timing.steps!==1)return Array.prototype.forEach.call(this,fn,self)
          for(const i of order)fn.call(self,this[i],i,this)
        }})
      }
      const before=JSON.stringify(p)
      const clock=()=>performance.now(),ms=x=>+x.toFixed(3)
      let action,prepared,requested,armed,armFrame,started,firstAdvance=null,contextMs,graphMs,tap
      let postArmAdvanceMs=null,postArmFrame=null
      let graphAt,connectedAt,contextAt,tapAt,firstBlockAt,firstBlockFrame
      const costs=[]
      const margins=new Float64Array(12)
      let seen=0
      if(trace){
        const voice=timing.observeVoice.bind(timing)
        timing.observeVoice=(when,now)=>{
          if(seen<margins.length&&timing.steps===timing.openingStep?.step)margins[seen++]=(when-now)*1000
          return voice(when,now)
        }
      }
      function observe(){
        class Signal extends AudioWorkletProcessor{
          process([input,dry]){
            this.silent??=0
            if(dry&&this.dryFrame===undefined){
              for(let i=0;i<(dry[0]?.length??0);i++){
                if(dry.some(s=>Math.abs(Math.round(s[i]*32767))>=66)){
                  this.dryFrame=currentFrame+i
                  break
                }
              }
            }
            for(let i=0;i<(input[0]?.length??0);i++){
              if(input.some(s=>Math.abs(Math.round(s[i]*32767))>=66)){
                const result={frame:currentFrame+i,silent:this.silent+i}
                if(dry)result.dryFrame=this.dryFrame
                this.port.postMessage(result)
                return false
              }
            }
            this.silent+=input[0]?.length??globalThis.renderQuantumSize??128
            return true
          }
        }
        registerProcessor('signal-231',Signal)
      }
      const fail=error=>window.result={error:error.message}
      const measure=({data})=>{
        if(detail&&data.firstBlockFrame!==undefined){
          firstBlockAt=clock()
          firstBlockFrame=data.firstBlockFrame
          return
        }
        if(data.paths){
          if(detail){
            const origin=warm?requested:action
            // The worklet's first frame is audio time. Main-thread setup
            // times use performance.now() and can overlap clock progress.
            data.setup={beforeContextMs:ms(contextAt-origin),graphAtMs:ms(graphAt-origin),
              connectedMs:ms(connectedAt-origin),tapAtMs:ms(tapAt-origin),
              firstBlockReceivedMs:ms(firstBlockAt-origin),firstBlockFrame,
              firstBlockAudioMs:ms(data.origin*1000/ctx.sampleRate),voices:costs.slice()}
          }
          if(window.result)Object.assign(window.result,data)
          else window.result={error:'The audible output never crossed the threshold',...data}
          return
        }
        const received=clock(),rate=ctx.sampleRate,armMs=ms(armed-action)
        const actionToAudioMs=ms(armed-action+(data.frame-armFrame)*1000/rate)
        const valid=data.silent>=128&&data.frame>=armFrame&&Number.isFinite(actionToAudioMs)&&
          (!split||Number.isFinite(data.dryFrame)&&data.dryFrame>=armFrame&&data.dryFrame<=data.frame)
        const breakdown=split?{postArmAdvanceMs,postArmFrame,quickChord:!!timing.quickChord,
          receiptFrame:Math.round(ctx.currentTime*rate),firstDueFrame:Math.round(timing.firstDue*rate),
          scheduleSlipMs:ms(1000*(timing.firstDue-timing.startLead-armFrame/rate)),
          dryMinusDueMs:valid?ms(1000*(data.dryFrame/rate-timing.firstDue)):null,
          dryLeadResidualMs:valid?ms((data.dryFrame-armFrame)*1000/rate-timing.startLead*1000):null,
          limiterMs:valid?ms((data.frame-data.dryFrame)*1000/rate):null,
          receiptMinusEstimateMs:ms(received-action-actionToAudioMs)}:{}
        const opening=timing.openingStep
        window.result={...(trace?{marginsMs:Array.from(margins.slice(0,seen),ms)}:{}),status:valid?'ok':'uncertain',rate,...data,armFrame,armMs,actionToAudioMs,
          contextMs,graphMs,firstProgressMs:firstAdvance,...(deltas?{gate:timing.gateTrace,samples:timing.gateSamples}:{}),clock:timing.lastStartup,leadMs:ms(timing.startLead*1000),
          prepMs:warm?ms(prepared-requested):0,firstVoices:opening.voices,firstLate:opening.late,
          firstMarginMs:ms(opening.minimumMs),restarts:timing.restarts,deliveryMs:ms(received-action),...breakdown}
      }
      // Register in parallel with setup, leaving the product's gate intact.
      // A late tap without a complete silent quantum is retained as uncertain.
      const BaseAudio=AudioContext,BaseMix=StudioMix
      window.AudioContext=class extends BaseAudio{
        constructor(...args){
          started=clock()
          contextAt=started
          super(...args)
          contextMs=ms(clock()-started)
          const poll=()=>{
            if(this.currentTime>0)firstAdvance=ms(clock()-started)
            else if(clock()-started<5000)setTimeout(poll,8)
          }
          poll()
          this.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+
            encodeURIComponent('('+(probe||observe.toString())+')()')).then(()=>{
              tap=new AudioWorkletNode(this,'signal-231',{numberOfInputs:probe&&!control?4:split?2:1,
                ...(detail?{processorOptions:{reportFirst:true}}:{})})
              if(split)graph.master.connect(tap,0,1)
              tap.port.onmessage=measure
              const output=multi&&typeof monitorBus!=='undefined'?monitorBus:meter
              if(probe&&!control){
                graph.output.connect(tap,0,2)
                meter.connect(tap,0,3)
              }
              output.connect(tap,0,0)
              tap.connect(this.destination)
              if(detail)tapAt=clock()
            }).catch(fail)
        }
      }
      window.StudioMix=class extends BaseMix{
        constructor(...args){
          const at=clock()
          super(...args)
          graphMs=ms(clock()-at)
          if(detail){graphAt=at;connectedAt=clock()}
        }
        hit(...args){
          if(!detail||timing.steps!==timing.openingStep?.step||costs.length===12)return super.hit(...args)
          const now=this.ctx.currentTime,at=clock()
          const result=super.hit(...args)
          costs.push({part:args[1],wallMs:ms(clock()-at),audioMs:ms((this.ctx.currentTime-now)*1000)})
          return result
        }
      }
      $('warmPlay').addEventListener('click',()=>{requested=clock()},{capture:true,once:true})
      const label=$('warmStatus')
      new MutationObserver(()=>{if(playWarm?.ready)prepared=clock()}).observe(label,{childList:true})
      $('play').addEventListener('click',()=>{action=clock()},{capture:true,once:true})
      const begin=timing.begin.bind(timing)
      timing.begin=(...args)=>{
        if(drum!==null)args[7]=false // Hold the prepared lead at 44 ms too.
        const lead=begin(...args)
        armFrame=Math.round(ctx.currentTime*ctx.sampleRate)
        armed=clock()
        if(split){
          // First positive sample is an upper bound. A suspended renderer
          // can deliver the worklet message before this timer gets to run.
          const check=()=>{
            const frame=Math.round(ctx.currentTime*ctx.sampleRate)
            if(frame>armFrame){
              postArmAdvanceMs=ms(clock()-armed)
              postArmFrame=frame
            }else if(clock()-armed<5000)setTimeout(check,4)
          }
          setTimeout(check,4)
        }
        return lead
      }
      window.isolated=()=>before===JSON.stringify(p)&&!ports.access&&!recorder.active&&!recorder.node&&!takeURL
    },{dense,warm,trace,split,probe,multi,control,deltas,detail,drum})
    if(warm){
      await page.click('#midi')
      await page.click('#toTest')
      await page.click('#playPrep summary')
      await page.click('#warmPlay')
      await page.waitForFunction(()=>playWarm?.ready,null,{timeout:8000})
      await page.keyboard.press('Escape')
    }
    await page.click('#play')
    try{
      await page.waitForFunction(paths=>window.result&&(!paths||window.result.error||window.result.paths),!!probe,{timeout:9000})
    }catch(error){
      if(!detail||error.name!=='TimeoutError')throw error
      await page.evaluate(()=>{window.result={...window.result,error:'No complete onset observation within nine seconds'}})
    }
    const row=await page.evaluate(()=>window.result)
    await page.click('#stop')
    record({...(multi?{format:detail?'studio-play-start/6':deltas?'studio-play-start/5':'studio-play-start/4',version,control}:trace?{format:split?'studio-play-start/3':'studio-play-start/2',version}:{format:'studio-play-start/1'}),...(drum===null?{}:{drum}),pass,ordinal,warm,dense,...host,...row})
    if(detail&&row.error){assert.ok(await page.evaluate(()=>window.isolated()));return}
    if(drum!==null){
      assert.equal(row.leadMs,44)
      assert.equal(row.setup.voices.findIndex(v=>v.part===17),drum==='early'?0:10)
    }
    assert.ok(!row.error,row.error)
    assert.ok(await page.evaluate(()=>window.isolated()))
    assert.equal(row.firstVoices,dense?12:1)
    if(detail){
      assert.equal(row.setup.voices.length,row.firstVoices)
      assert.equal(row.setup.firstBlockFrame,row.origin)
      assert.ok(row.setup.firstBlockReceivedMs>=row.setup.tapAtMs)
    }
    const extended=dense&&warm&&['2.32','2.33','2.34','2.35','2.36','2.37','2.38','2.39','2.40','2.41','2.42','2.43','2.44','2.45','2.46','2.47','2.48','2.49','2.50','2.51'].includes(version)
    if(row.quickChord)assert.ok(extended&&['2.33','2.34','2.35','2.36','2.37','2.38','2.39','2.40','2.41','2.42','2.43','2.44','2.45','2.46','2.47','2.48','2.49','2.50','2.51'].includes(version))
    assert.equal(row.leadMs,row.quickChord?36:extended||dense&&!warm?44:24)
    if(row.clock.policy==='prepared')assert.ok(!warm&&dense&&row.clock.clockAgeMs>=24&&row.clock.steady>=2)
    else assert.ok(row.clock.clockAgeMs+.001>=row.clock.targetMs)
    assert.equal(row.clock.targetMs+row.leadMs,row.quickChord?96:extended?104:84)
    if(split&&row.status==='ok'){
      assert.ok(Number.isFinite(row.dryLeadResidualMs)&&row.limiterMs>=0)
      if(row.postArmFrame!=null)assert.ok(row.postArmFrame>row.armFrame)
    }
    if(trace){
      assert.equal(row.marginsMs.length,row.firstVoices)
      assert.equal(Math.min(...row.marginsMs),row.firstMarginMs)
    }
    if(warm)assert.ok(row.prepMs>0&&row.clock.policy==='warm')
  },version)
}

return {launch,start,record,destination}
}
const {launch,start,record,destination}=probes(require.main===module?'2.31':'2.32')

async function minute(pass,condition){
  await launch('chromium',async(page,host)=>{
    const {report,partial,error}=await page.evaluate(async condition=>{
      const before=JSON.stringify(p),workload=condition==='reference'?'reference':'dense'
      if(condition==='short')StudioTiming.prototype.denseReserve=false
      let partial
      try{
        const report=await StudioBenchmark.rehearse({
          mode:'balanced',cycles:8,workload,onPartial:r=>{partial=r}
        })
        StudioLongRehearsal.parse(JSON.stringify(report))
        if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Editor changed during rehearsal')
        return {report}
      }catch(e){return {error:e.message,partial}}
    },condition)
    record({format:'studio-clock-order/1',pass,condition,...host,report,partial,error})
    assert.ok(!error,error)
    assert.equal(report.referenceAttacks,160)
    assert.equal(report.workload,condition==='reference'?'reference':'dense')
    if(condition==='short')assert.deepEqual([report.setup.fillSteps,report.setup.tailSteps],[0,0])
  })
}

// Earlier and later editions share the same macOS host, engine and score.
// The second pair swaps edition order as well as the first timing mode.
async function versions(){
  const editions=process.env.VERSION_ORDER==='new-first'?['2.31','2.30','2.30','2.31']:['2.30','2.31','2.31','2.30']
  for(const [pass,version] of editions.entries()){
    const first=pass<2?'balanced':'live'
    const order=pass<2?['desktop','chromium']:['chromium','desktop']
    for(const engine of order){
      await launch(engine,async(page,host)=>{
        const tag={format:'studio-version-231/1',version,pass,...host}
        assert.equal(await page.title().then(t=>t.includes('Studio '+version)),true)
        for(const heavy of [false,true]){
          const pair=await page.evaluate(({first,heavy})=>StudioBenchmark.run({
            first,dense:heavy,sustained:heavy,alternate:'live'
          }),{first,heavy})
          for(const mode of ['live','balanced']){
            const r=pair[mode]
            const keys=['status','rate','attacks','referenceAttacks','actionToAudioMs','maxGapMs',
              'lateVoices','restarts','maxResidualMs','firstMarginMs','minMarginMs','reason']
            record({...tag,workload:pair.workload,first,mode,
              ...Object.fromEntries(keys.filter(k=>k in r).map(k=>[k,r[k]]))})
          }
        }
        const r=await page.evaluate(()=>StudioBenchmark.rehearse({mode:'balanced'}))
        record({...tag,workload:'minute',report:r})
        assert.ok(await page.evaluate(()=>!ctx&&!playing&&!ports.access))
      },version)
    }
  }
}

async function main(){
  assert.ok(['starts','clocks','versions'].includes(study))
  if(!local){
    assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted')
    if(study==='versions')assert.equal(process.platform,'darwin')
    else assert.equal(process.platform+'-'+process.arch,study==='starts'?'darwin-x64':'darwin-arm64')
  }
  fs.mkdirSync(root,{recursive:true})
  fs.writeFileSync(destination,'')
  if(study==='versions')return versions()
  if(study==='starts'){
    for(const [pass,warm] of [false,true,true,false].entries()){
      for(let ordinal=0;ordinal<(local?2:4);ordinal++){
        const order=local?['chromium']:(pass+ordinal)%2?['chromium','desktop']:['desktop','chromium']
        for(const engine of order)await start(engine,pass,ordinal,warm,!!(ordinal%2))
      }
    }
  }else{
    const conditions=['reference','short','reserve','reserve','short','reference']
    for(const [pass,c] of conditions.entries())await minute(pass,c)
  }
}
module.exports={probes,launch,start,record,destination}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
