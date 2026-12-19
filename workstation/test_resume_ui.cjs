// node workstation/test_resume_ui.cjs studio.html --runs=3 --idle-ms=5000
// Each row uses the same score, button and tab across three trusted starts.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
const {createHash}=require('node:crypto')

async function trial(browser,file,{dense,record},idleMs){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1040,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(9000)
  const wait=fn=>page.waitForFunction(fn)
  const click=id=>page.click('#'+id)
  try{
    await page.route(/^https?:/,route=>route.abort())
    await page.addInitScript(()=>{
      window.confirm=()=>true
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiRequests++
        throw Error('Unexpected MIDI access')
      }})
    })
    await page.goto(pathToFileURL(file).href)
    const edition=await page.evaluate(({dense,record})=>{
      if(!project(dense?StudioBenchmark.denseFixture():StudioBenchmark.fixture())||
        !setTimingMode('balanced')||ctx)throw Error('Expected a fresh local project.')
      const score=JSON.stringify(p)
      const round=x=>Math.round(x*1000)/1000
      // Same post-master stereo threshold as test_first_audio_ui.cjs.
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
      const probe=window.probe={id:0,score}
      let owner,tap,action,armed,frame
      async function attach(){
        tap?.disconnect()
        if(owner!==ctx){
          owner=ctx
          probe.id++
          await owner.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+
            encodeURIComponent('('+observer.toString()+')()'))
        }
        tap=new AudioWorkletNode(owner,'signal')
        tap.port.onmessage=({data})=>{
          const notice=performance.now()
          probe.frame=data.frame
          probe.result={context:probe.id,rate:owner.sampleRate,armMs:round(armed-action),
            clock:timing.lastStartup,leadMs:round(timing.startLead*1000),
            initialSilence:data.frame-data.first,
            audioMs:round(armed-action+(data.frame-frame)*1000/owner.sampleRate),
            noticeMs:round(notice-action)}
        }
        meter.connect(tap).connect(owner.destination)
      }
      // Load the observer during a fresh clock's normal preparation, never
      // await it on the application's startup path. Reuse the module on idle.
      const setup=audio
      audio=async function(...args){
        await setup(...args)
        if(ctx!==owner)attach().catch(e=>{probe.error=e.message})
      }
      probe.attach=attach
      const begin=timing.begin.bind(timing)
      timing.begin=(...args)=>{
        const lead=begin(...args)
        frame=ctx.currentTime*ctx.sampleRate
        armed=performance.now()
        return lead
      }
      $(record?'rec':'play').addEventListener('click',event=>{
        action=performance.now()
        if(!event.isTrusted||playing)throw Error('Unexpected transport start.')
        armed=frame=probe.result=probe.frame=null
        if(probe.stopAt!=null)probe.idleMs=round(action-probe.stopAt)
        if(probe.restoredAt!=null)probe.nextClickMs=round(action-probe.restoredAt)
      },{capture:true})
      $('stop').addEventListener('click',()=>{probe.stopAt=performance.now()},{capture:true,once:true})
      $('restoreAudio').addEventListener('click',event=>{
        if(!event.isTrusted||ctx||playing||clock)throw Error('Expected explicit recovery while stopped.')
        probe.stopAt=null
        const start=performance.now()
        const ready=new MutationObserver(()=>{
          if(!$('audioRecovery').hidden)return
          ready.disconnect()
          probe.restoredAt=performance.now()
          probe.restoreMs=round(probe.restoredAt-start)
        })
        ready.observe($('audioRecovery'),{attributes:true,attributeFilter:['hidden']})
      },{capture:true,once:true})
      return document.title
    },{dense,record})
    const start=async warm=>{
      await click(record?'rec':'play')
      await wait(()=>window.probe.error||window.probe.result)
      if(record)await wait(()=>recorder?.firstSignal&&recorder.chunks?.length>=3)
      const result=await page.evaluate(record=>{
        if(probe.error)throw Error(probe.error)
        if(!playing||ctx.state!=='running'||!!recorder.active!==record||
          window.midiRequests||ports.access||ports.buses.length||timing.restarts||JSON.stringify(p)!==probe.score)
          throw Error('Unexpected transport, recording or MIDI state.')
        if(record){
          if(recorder.firstSignal.frame!==probe.frame)throw Error('Recorder and observer disagree.')
          probe.result.recordEstimateMs=TakeRecorder.firstMs(recorder.firstSignal,ctx.sampleRate)
        }
        return probe.result
      },record)
      assert.ok(result.initialSilence>=128&&result.audioMs>=result.armMs&&result.armMs>=0&&
        result.noticeMs>0,JSON.stringify(result))
      assert.equal(result.leadMs,dense&&!warm?128:35)
      assert.equal(result.clock.targetMs,warm?0:dense?307:400)
      if(warm)assert.equal(result.clock.policy,'warm')
      if(record)assert.ok(Number.isFinite(result.recordEstimateMs))
      return result
    }
    const cold=await start(false)
    await click('stop')
    await wait(()=>!playing&&!clock&&!recordPending&&!recorder.active)
    if(record)await wait(()=>!$('take').hidden)
    await page.waitForTimeout(idleMs)
    await page.evaluate(()=>probe.attach())
    const idle=await start(true)
    await page.evaluate(()=>ctx.suspend())
    await wait(()=>!ctx&&!playing&&!clock&&!recordPending&&!$('audioRecovery').hidden)
    if(record)assert.match(await page.textContent('#takeKind'),/partial/)
    await click('restoreAudio')
    await wait(()=>probe.restoredAt&&ctx?.state==='running'&&$('audioRecovery').hidden)
    assert.deepEqual(await page.evaluate(()=>[playing,!!clock,!!recorder.active,!!ports.output]),[false,false,false,false])
    const restored=await start(false)
    await click('stop')
    await wait(()=>!playing&&!clock&&!recordPending&&!recorder.active)
    if(record)await wait(()=>$('takeKind').textContent==='Recorded set')
    const times=await page.evaluate(()=>({idleMs:probe.idleMs,restoreMs:probe.restoreMs,nextClickMs:probe.nextClickMs}))
    assert.ok(times.idleMs>=idleMs&&times.restoreMs>=0&&times.nextClickMs>=0)
    assert.deepEqual([cold.context,idle.context,restored.context],[1,1,2])
    assert.deepEqual(errors,[])
    return {edition,...times,cold,idle,restored}
  }finally{await page.close()}
}

async function main(){
  const args=process.argv.slice(2)
  const file=args.find(arg=>!arg.startsWith('--'))||'studio.html'
  const runs=Number(args.find(arg=>arg.startsWith('--runs='))?.slice(7)??3)
  const idleMs=Number(args.find(arg=>arg.startsWith('--idle-ms='))?.slice(10)??5000)
  assert.ok(Number.isInteger(runs)&&runs>=1&&runs<=10)
  assert.ok(Number.isInteger(idleMs)&&idleMs>=1000&&idleMs<=60000)
  const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
  const browser=await chromium.launch({args:['--mute-audio']})
  const cases=[false,true].flatMap(dense=>[false,true].map(record=>({dense,record})))
  try{
    for(let run=1;run<=runs;run++)for(let j=0;j<cases.length;j++){
      const item=cases[(j+run-1)%cases.length]
      const info={run,chromium:browser.version(),platform:process.platform,sha256,
        button:item.record?'Record':'Play',chord:item.dense?'dense':'sparse',requestedIdleMs:idleMs}
      try{
        console.log(JSON.stringify({...info,...await trial(browser,file,item,idleMs)}))
      }catch(error){
        console.log(JSON.stringify({...info,error:error.message.split('\n')[0].slice(0,400)}))
        process.exitCode=1
      }
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
