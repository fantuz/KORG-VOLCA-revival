'use strict'
// node workstation/test_intel225_ui.cjs [build/editor224/studio.html] studio.html
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {intel,apple}=require('./test_intel225.cjs')

async function replay({take,protect}){
  const B=StudioBenchmark,rate=take.rate,ctx=new OfflineAudioContext(2,rate*2,rate)
  const score=B.fixture(),load=protect?B.denseFixture():score
  const timing=new StudioTiming(),map=Score.timeline(score),trace=[]
  timing.select('live')
  const start=Score.timeline(load).steps[0],gate=timing.warmup(ctx,load,start)
  const lead=timing.begin(ctx,load,start),mix=new StudioMix(ctx,score,true)
  mix.output.connect(ctx.destination)
  // Keep the reference instrumentation fixed in both renders. Only apply
  // the original measured setup duration to the first source.
  const delay=(take.leadMs-take.markerTrace[0].readyMs)/1000
  for(const [i,step] of map.steps.entries()){
    const due=lead+map.secondsAt(i*24),now=i?due-.024:0
    if(timing.observeStep(due,now))throw Error('Unexpected restart')
    const part=score.scenes[step.scene][0],params=Score.params(score,step.scene,0,step.position)
    for(const event of Score.events(part,0,step.position)){
      const ready=i?now:delay
      timing.observeVoice(due,ready)
      const when=Math.max(ready,due)
      mix.hit(score,0,event,when,params,t=>map.secondsAt(24*i+t)-map.secondsAt(24*i))
      trace.push({step:i+1,dueMs:due*1000,shiftMs:(when-due)*1000})
    }
  }
  const data=await ctx.startRendering(),pcm=new Int16Array(data.length*2)
  for(let channel=0;channel<2;channel++){
    const line=data.getChannelData(channel)
    for(let i=0;i<line.length;i++)pcm[2*i+channel]=Math.round(32767*Math.max(-1,Math.min(1,line[i])))
  }
  const wav=await B.measure(TakeRecorder.wav(rate,[pcm]),trace)
  const reference=await B.measure(await StudioMix.render(score,-1,1,1))
  const r=B.compare(wav,reference)
  return {model:true,editor:document.title,source:156781773242,rate,
    targetMs:Math.round(gate*1000),leadMs:Math.round(lead*1000),
    marginMs:+timing.firstMarginMs.toFixed(3),shiftMs:+trace[0].shiftMs.toFixed(3),
    late:timing.lateVoices,aligned:r.traceCheck.state,attacks:r.attacks,peakMs:r.maxResidualMs}
}

async function inspect(page){
  // Exercise the same renderer failure path used by Electron. The fake
  // clock returns a pending arm and shortens the deadline only for this test.
  const capture=await page.evaluate(async()=>{
    const original=TakeRecorder.prototype.start,timeout=window.setTimeout
    try{
      TakeRecorder.prototype.start=()=>new Promise(()=>{})
      window.setTimeout=(fn,d,...args)=>timeout(fn,d===6000?1600:d,...args)
      return await StudioBenchmark.run()
    }finally{
      TakeRecorder.prototype.start=original
      window.setTimeout=timeout
    }
  })
  for(const t of [capture.balanced,capture.live]){
    assert.equal(t.status,'unavailable')
    assert.equal(t.progress.phase,'arm')
    assert.equal(t.progress.probes,0)
    assert.equal(t.attacks,undefined)
  }
  const data=[intel,apple,capture]
  for(const key of ['midi','toTest','tcPanel summary'])await page.click('#'+key)
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.click('#tcOpenA')])
  await picker.setFiles({name:'intentional-timeouts.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(data))})
  await page.evaluate(()=>{
    window.panelShown=new Promise(resolve=>$('tcStarts').addEventListener('toggle',()=>resolve(true),{once:true}))
  })
  await page.click('#tcStarts summary')
  await page.evaluate(()=>window.panelShown)
  const select=value=>page.selectOption('#tcStartFilter',value)
  const text=()=>page.textContent('#tcStartDetail')
  await select('deadlines')
  assert.match(await text(),/24 ms lead · modeled margin[-−]10\.83.*44 ms lead · modeled margin\+9\.17/)
  for(const mode of ['deadlines','timeouts']){
    await select(mode)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:820})
      assert.ok(await page.evaluate(()=>['tcPanel','tcStartDetail'].every(id=>{
        const n=document.getElementById(id)
        return n.scrollWidth<=n.clientWidth+1
      })),'overflow on '+mode+' at '+width)
    }
  }
  assert.equal(await page.locator('#tcStartTake option').count(),2)
  assert.match(await text(),/Timeout while arming the recorder.*No attack count/)
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#tcStartCsv')])
  const actual=await readFile(await file.path(),'utf8')
  assert.equal(actual,StudioTimingCompare.startsCsv(StudioTimingCompare.review(data)))
  assert.match(actual,/timeout_phase.*timeout_probes/)
  assert.equal(await page.evaluate(()=>!ctx&&!ports.access&&!playing),true)
}
async function main(){
  const files=process.argv.slice(2)
  const candidate=files.at(-1)==='--studio251'?'2.51':files.at(-1)==='--studio250'?'2.50':files.at(-1)==='--studio249'?'2.49':files.at(-1)==='--studio248'?'2.48':files.at(-1)==='--studio247'?'2.47':files.at(-1)==='--studio246'?'2.46':files.at(-1)==='--studio245'?'2.45':files.at(-1)==='--studio244'?'2.44':files.at(-1)==='--studio243'?'2.43':files.at(-1)==='--studio242'?'2.42':files.at(-1)==='--studio241'?'2.41':files.at(-1)==='--studio240'?'2.40':files.at(-1)==='--studio239'?'2.39':files.at(-1)==='--studio238'?'2.38':files.at(-1)==='--studio237'?'2.37':files.at(-1)==='--studio236'?'2.36':files.at(-1)==='--studio235'?'2.35':files.at(-1)==='--studio234'?'2.34':files.at(-1)==='--studio233'?'2.33':files.at(-1)==='--studio232'?'2.32':files.at(-1)==='--studio231'?'2.31':files.at(-1)==='--studio230'?'2.30':files.at(-1)==='--studio229'?'2.29':files.at(-1)==='--studio228'?'2.28':files.at(-1)==='--studio227'?'2.27':files.at(-1)==='--studio226'?'2.26':'2.25'
  if(candidate!=='2.25')files.pop()
  assert.ok(files.length===1||files.length===2)
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const [i,file] of files.entries()){
      const current=i===files.length-1
      const page=await browser.newPage({serviceWorkers:'block',offline:true})
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',
        {value(){throw Error('Unexpected MIDI request')}}))
      await page.goto(pathToFileURL(file).href)
      for(const protect of [false,true]){
        const result=await page.evaluate(replay,{take:intel.live,protect})
        console.log('Intel replay '+JSON.stringify(result))
        assert.equal(result.editor,'Volca Revival Studio '+(current?candidate:'2.24'))
        assert.deepEqual([result.rate,result.aligned,result.attacks],[44100,'aligned',6])
        assert.deepEqual([result.targetMs,result.leadMs,result.marginMs,result.shiftMs,result.late],
          protect?[40,44,9.17,0,0]:[60,24,-10.83,10.83,1])
        assert.ok(protect?result.peakMs<1:Math.abs(result.peakMs-result.shiftMs)<1)
      }
      if(current)await inspect(page)
      await page.close()
      assert.deepEqual(errors,[])
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
