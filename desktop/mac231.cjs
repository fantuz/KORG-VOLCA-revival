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
const currentVersion=require.main===module?'2.31':'2.32'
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

async function start(engine,pass,ordinal,warm,dense,version=currentVersion,trace=false){
  await launch(engine,async(page,host)=>{
    await page.evaluate(({dense,warm,trace})=>{
      window.confirm=()=>true
      if(!project(dense?StudioBenchmark.denseFixture():StudioBenchmark.fixture()))throw Error('Missing fixture')
      setTimingMode('live')
      const before=JSON.stringify(p)
      const clock=()=>performance.now(),ms=x=>+x.toFixed(3)
      let action,prepared,requested,armed,armFrame,started,firstAdvance=null,contextMs,graphMs,tap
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
          process([input]){
            this.silent??=0
            for(let i=0;i<(input[0]?.length??0);i++){
              if(input.some(s=>Math.abs(Math.round(s[i]*32767))>=66)){
                this.port.postMessage({frame:currentFrame+i,silent:this.silent+i})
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
        const rate=ctx.sampleRate,armMs=ms(armed-action)
        const actionToAudioMs=ms(armed-action+(data.frame-armFrame)*1000/rate)
        const valid=data.silent>=128&&data.frame>=armFrame&&Number.isFinite(actionToAudioMs)
        const opening=timing.openingStep
        window.result={...(trace?{marginsMs:Array.from(margins.slice(0,seen),ms)}:{}),status:valid?'ok':'uncertain',rate,...data,armFrame,armMs,actionToAudioMs,
          contextMs,graphMs,firstProgressMs:firstAdvance,clock:timing.lastStartup,leadMs:ms(timing.startLead*1000),
          prepMs:warm?ms(prepared-requested):0,firstVoices:opening.voices,firstLate:opening.late,
          firstMarginMs:ms(opening.minimumMs),restarts:timing.restarts,deliveryMs:ms(clock()-action)}
      }
      // Register in parallel with setup, leaving the product's gate intact.
      // A late tap without a complete silent quantum is retained as uncertain.
      const BaseAudio=AudioContext,BaseMix=StudioMix
      window.AudioContext=class extends BaseAudio{
        constructor(...args){
          started=clock()
          super(...args)
          contextMs=ms(clock()-started)
          const poll=()=>{
            if(this.currentTime>0)firstAdvance=ms(clock()-started)
            else if(clock()-started<5000)setTimeout(poll,8)
          }
          poll()
          this.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+
            encodeURIComponent('('+observe.toString()+')()')).then(()=>{
              tap=new AudioWorkletNode(this,'signal-231')
              tap.port.onmessage=measure
              meter.connect(tap).connect(this.destination)
            }).catch(fail)
        }
      }
      window.StudioMix=class extends BaseMix{
        constructor(...args){
          const at=clock()
          super(...args)
          graphMs=ms(clock()-at)
        }
      }
      $('warmPlay').addEventListener('click',()=>{requested=clock()},{capture:true,once:true})
      const label=$('warmStatus')
      new MutationObserver(()=>{if(playWarm?.ready)prepared=clock()}).observe(label,{childList:true})
      $('play').addEventListener('click',()=>{action=clock()},{capture:true,once:true})
      const begin=timing.begin.bind(timing)
      timing.begin=(...args)=>{
        const lead=begin(...args)
        armFrame=Math.round(ctx.currentTime*ctx.sampleRate)
        armed=clock()
        return lead
      }
      window.isolated=()=>before===JSON.stringify(p)&&!ports.access&&!recorder.active&&!recorder.node&&!takeURL
    },{dense,warm,trace})
    if(warm){
      await page.click('#midi')
      await page.click('#toTest')
      await page.click('#playPrep summary')
      await page.click('#warmPlay')
      await page.waitForFunction(()=>playWarm?.ready,null,{timeout:8000})
      await page.keyboard.press('Escape')
    }
    await page.click('#play')
    await page.waitForFunction(()=>window.result,null,{timeout:9000})
    const row=await page.evaluate(()=>window.result)
    await page.click('#stop')
    record({...(trace?{format:'studio-play-start/2',version}:{format:'studio-play-start/1'}),pass,ordinal,warm,dense,...host,...row})
    assert.ok(!row.error,row.error)
    assert.ok(await page.evaluate(()=>window.isolated()))
    assert.equal(row.firstVoices,dense?12:1)
    const extended=dense&&warm&&version==='2.32'
    assert.equal(row.leadMs,extended||dense&&!warm?44:24)
    assert.ok(row.clock.clockAgeMs+.001>=row.clock.targetMs&&row.clock.targetMs+row.leadMs===(extended?104:84))
    if(trace){
      assert.equal(row.marginsMs.length,row.firstVoices)
      assert.equal(Math.min(...row.marginsMs),row.firstMarginMs)
    }
    if(warm)assert.ok(row.prepMs>0&&row.clock.policy==='warm')
  },version)
}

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
module.exports={launch,start,record,destination}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
