// node workstation/test_intel224_ui.cjs [previous.html] studio.html
// Silent offline model of three exceptions, then read the original reports.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
const {chromium}=require('playwright')
const {intel,apple,offset}=require('./test_intel224.cjs')

async function model({scenario,take,job}){
  const B=StudioBenchmark,long=scenario==='clock jump',rate=take.rate
  const song=B.fixture(long),map=Score.timeline(song,1,long?4:1)
  const offline=new OfflineAudioContext(2,rate*(long?8:2),rate)
  const graph=new StudioMix(offline,song,true)
  graph.output.connect(offline.destination)
  const timing=new StudioTiming(),trace=[]
  timing.select(long?'live':'balanced')
  timing.begin()
  const lead=take.leadMs/1000,byStep=new Map(take.markerTrace.map(m=>[m.step,m]))
  for(const [j,step] of map.steps.entries()){
    const due=lead+map.secondsAt(j*24),row=byStep.get(j+1)
    if(timing.observeStep(due,due-(row?.stepMs??24)/1000))throw Error('Unexpected restart')
    if(!row)continue
    const lane=song.scenes[step.scene][0],mix=Score.params(song,step.scene,0,step.position)
    const events=Score.events(lane,0,step.position,map.steps.length-j+step.position,{linked:song.linked})
    const ready=due-row.readyMs/1000
    timing.observeVoice(due,ready)
    // Bound the late setup by a model that holds the voice until ready.
    // The historical trace does not specify when the first oscillator ran.
    graph.hit(song,0,events[0],Math.max(due,ready),mix,k=>map.secondsAt(24*j+k)-map.secondsAt(24*j))
    trace.push({step:row.step,dueMs:row.dueMs,shiftMs:row.shiftMs})
  }
  const rendered=await offline.startRendering()
  const pcm=new Int16Array(rendered.length*2)
  for(let c=0;c<2;c++){
    const source=rendered.getChannelData(c)
    for(let i=0;i<source.length;i++)pcm[2*i+c]=Math.round(32767*Math.max(-1,Math.min(1,source[i])))
  }
  // For the sustained model replay only the initial clock discontinuity.
  // Preserve the scheduled windows, recorded samples and offline reference.
  const firstFrame=take.continuity.firstFrame
  const {armFrame}=take.firstSignal
  const drift=long?armFrame-firstFrame:0
  const clock={frames:rendered.length,firstFrame,jumps:long?1:0,driftFrames:drift,jumpFrames:Math.abs(drift),
    frameChanges:long?[take.continuity.frameChanges[0]]:[]}
  const live=await B.measure(TakeRecorder.wav(rate,[pcm]),trace,clock)
  const ref=await B.measure(await StudioMix.render(song,-1,1,long?4:1))
  const t=B.compare(live,ref,long)
  const sample=Math.round(t.attackMs[0]*rate/1000)
  // Explicit synthetic anchor for the offline model only.
  t.firstSignal={armFrame,sample,frame:firstFrame+sample+drift}
  return {scenario,edition:document.title,sourceJob:job,model:true,rate,attacks:t.attacks,
    lateVoices:timing.lateVoices,restarts:timing.restarts,peakMs:t.maxResidualMs,trace:t.traceCheck,
    opening:B.openingClocks?.(t),untouched:!playing&&!ctx&&!ports.access}
}

async function inspect(page){
  const before=()=>page.evaluate(()=>JSON.stringify([p,playing,ports.access,!!ctx,localStorage,sessionStorage]))
  const initial=await before()
  for(const key of ['midi','toTest','tcPanel summary'])await page.click('#'+key)
  const data=[intel,apple,offset]
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.click('#tcOpenA')])
  await picker.setFiles({name:'three.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  // Opening <details> dispatches toggle asynchronously. Wait for both
  // the file and this render so neither can reset the selection later.
  await page.evaluate(()=>{
    window.startsOpened=new Promise(resolve=>$('tcStarts').addEventListener('toggle',()=>resolve(true),{once:true}))
  })
  await page.click('#tcStarts summary')
  await page.evaluate(()=>window.startsOpened)
  await page.waitForFunction(()=>$('tcStartTake').options.length===6)
  const choose=value=>page.selectOption('#tcStartFilter',value)
  const count=()=>page.locator('#tcStartTake option').count()
  const text=()=>page.textContent('#tcStartDetail')
  await choose('deadlines')
  assert.equal(await count(),2)
  assert.match(await text(),/Probe 1 deadlinelate during setup.*Probe 1 before \/ setup0 \/ 40\.635/)
  await page.selectOption('#tcStartTake','1')
  assert.match(await text(),/Probe 2 deadlinelate entry/)
  await choose('uncertain')
  assert.equal(await count(),1)
  assert.match(await text(),/Arm \/ first worklet frame5632 \/ 256.*WAV sample128.*frames\)\+5376.*20 \/ 20/)
  assert.match(await text(),/Median gap on WAV\+115\.511.*On worklet clock-6\.394.*Step deviations withheld/)
  for(const width of [320,390,820,1140]){
    await page.setViewportSize({width,height:810})
    assert.ok(await page.evaluate(()=>['tcPanel','tcStarts','tcStartDetail'].every(id=>{
      const node=document.getElementById(id)
      return node.scrollWidth<=node.clientWidth+1
    })),'Overflow at '+width)
  }
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#tcStartCsv')])
  const csv=await readFile(await file.path(),'utf8')
  assert.equal(csv,StudioTimingCompare.startsCsv(StudioTimingCompare.review(data)))
  assert.equal(await before(),initial)
}

async function main(){
  const files=process.argv.slice(2)
  if(!files.length)files.push('studio.html')
  assert.ok(files.length<=2)
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const file of files){
      const current=file===files.at(-1)
      const page=await browser.newPage({offline:true,serviceWorkers:'block'})
      page.setDefaultTimeout(12000)
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',
        {value(){throw Error('Unexpected hardware request')}}))
      await page.goto(pathToFileURL(file).href)
      for(const [scenario,pair] of [['late setup',intel],['late entry',apple],['clock jump',offset]]){
        const long=pair===offset,take=long?pair.live:pair.balanced
        const row=await page.evaluate(model,{scenario,take,job:pair.job})
        console.log(JSON.stringify(row))
        assert.equal(row.edition,'Volca Revival Studio '+(current?'2.24':'2.23'))
        assert.deepEqual([row.attacks,row.lateVoices,row.restarts,row.untouched],[long?20:6,long?0:1,0,true])
        assert.equal(row.trace.state,long?'offset':'aligned')
        assert.ok(Math.abs(row.peakMs-take.maxResidualMs)<1)
        if(long)assert.ok(Math.abs(row.trace.mappedGapMs+6.394)<1&&row.trace.unmatched===20)
        if(current){
          assert.equal(row.opening.state,'consistent')
          assert.equal(row.opening.priorDriftFrames,long?5376:0)
          assert.equal(row.opening.equalDrift,row.attacks)
        }
      }
      if(current)await inspect(page)
      assert.deepEqual(errors,[])
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
