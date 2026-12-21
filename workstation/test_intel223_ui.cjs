// node workstation/test_intel223_ui.cjs previous.html studio.html
// Independent local browsers, modeled time during scheduling, rendered audio.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const {chromium}=require('playwright')
const {intel,modeled,simulate,receipt,checkEdit}=require('./test_intel223.cjs')
const {replay}=require('./test_phase_ui.cjs')

async function edit({routed,gap}){
  const song=Score.make()
  song.mix[0].decay=0
  for(const [scene,note] of [[0,43],[6,55]])Object.assign(song.scenes[scene][0].steps[0],{note,gate:1})
  if(!project(song)||!setTimingMode('live'))throw Error('Cannot open test fixture')
  let ms=0,packets=[]
  const out={id:'stub',state:'connected',clear(){packets=packets.filter(e=>e.at<=ms)},
    send([status,n],at){if([0x90,0xf8].includes(status))packets.push({status,n,at})}}
  if(routed){
    ports.access={inputs:new Map(),outputs:new Map([[out.id,out]])}
    ports.connect('',out.id,'send',true)
  }
  Object.defineProperty(performance,'now',{value:()=>ms})
  ctx=new OfflineAudioContext(2,48000*5,48000)
  Object.defineProperties(ctx,{
    currentTime:{configurable:true,get:()=>ms/1000},
    state:{configurable:true,value:'running'}
  })
  graph=new StudioMix(ctx,p,true)
  voices=graph.voices
  graph.parts[0].input.connect(ctx.destination)
  meter=ctx.createAnalyser()
  levels=new Float32Array(meter.fftSize)
  recorder=new TakeRecorder(ctx,meter,saveTake)
  health={check:()=>true}
  const paint=()=>{update();cancelAnimationFrame(paintFrame)}
  const label=()=>$('sceneLaunch').textContent
  start()
  clearInterval(timer)
  function advance(at){
    while(ms+8<at){ms+=8;schedule()}
    ms=at
    schedule()
    paint()
  }
  const original=timing.startLead*1000+2000
  advance(original-40)
  if(timing.steps!==16)throw Error('Unexpected steps before stall '+timing.steps)
  // Model both clocks advancing at the same speed. A long stall here
  // exceeds the 208 ms catch-up limit even for local playback.
  ms+=gap
  schedule()
  const shifted=ms+12
  advance(shifted+125-14.7)
  lines[0].pads[1].click()
  const decision=liveEdits.entries[0]?.text??null
  bank[6].click()
  const requested=label()
  advance(shifted+2040)
  const reached=label()
  const log=timing.restartLog?.(),summary=timing.report(ctx)
  playing=false
  delete ctx.currentTime
  delete ctx.state
  const buffer=await ctx.startRendering(),data=buffer.getChannelData(0),attacks=[]
  let last=-10000
  const round=x=>+x.toFixed(3)
  for(let i=0;i<data.length;i++)if(Math.abs(data[i])>.002){
    if(i-last>720)attacks.push(round(i/48))
    last=i
  }
  const notes=packets.filter(e=>e.status===0x90).map(e=>[e.n,round(e.at)])
  const ticks=packets.filter(e=>e.status===0xf8&&e.at>=shifted-.01).slice(0,6).map(e=>round(e.at))
  return {edition:document.title,routed,original,shifted:round(shifted),restarts:timing.restarts,
    gapMs:round(timing.maxGapMs),decision,requested,reached,attacks,notes,ticks,
    ...(log?{restartLog:log,reported:summary.includes('Last restart at step 17')}:{} )}
}

async function inspect(page){
  const r=receipt()
  await page.click('#midi')
  await page.click('#toTest')
  await page.click('#tcLong summary')
  const load=input=>page.setInputFiles('#tcLongFile',{name:'restart.json',mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify(input))})
  await load(r)
  await page.click('#tcLongShiftTitle')
  assert.match(await page.innerText('#tcLongShiftList'),/Step 281 · bar 21 · wake gap 394.4 ms · original 37500 ms .*shifted 128.662 ms to 37628.662 ms/)
  const save=async id=>{
    const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)])
    return fs.readFileSync(await file.path(),'utf8')
  }
  assert.deepEqual(JSON.parse(await save('#tcLongSave')),r)
  assert.equal(await save('#tcLongCsv'),StudioLongRehearsal.csv(r))
  const invalid=structuredClone(r)
  invalid.restartLog.events[0].originalMs++
  await load(invalid)
  await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Cannot open'))
  assert.deepEqual(JSON.parse(await save('#tcLongSave')),r)
  await load(intel.report)
  await page.waitForFunction(()=>$('tcLongShiftTitle').textContent.includes('unavailable'))
  assert.equal(await page.innerText('#tcLongShiftList'),'')
}

async function main(){
  const files=process.argv.slice(2)
  if(!files.length)files.push('studio.html')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.confirm=()=>true
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected hardware access')}})
    })
    for(const file of files){
      const current=file===files.at(-1),url=pathToFileURL(file).href
      await page.goto(url)
      const item=modeled()
      const plan={job:intel.job,step:item.step,lateMs:item.lateMs,wakeMs:item.gapMs,
        rate:intel.report.rate,setupMs:0,details:true,placement:'modeled'}
      const row=await page.evaluate(replay,plan)
      console.log(JSON.stringify({scenario:'markers',...row}))
      assert.equal(row.edition,'Volca Revival Studio '+(current?'2.23':'2.22'))
      assert.deepEqual([row.attacks,row.steps,row.trace,row.restarts,row.lateSteps,row.lateVoices,
        row.endShiftMs,row.untouched],[160,448,'aligned',1,1,0,0,true])
      assert.ok(Math.abs(row.finalResidualMs)<1)
      assert.ok(Math.abs(row.blockPeaksMs[5]-intel.report.maxResidualMs)<1)
      assert.equal(row.settled,simulate([item]).aligned)
      if(current)assert.deepEqual(row.restartLog,simulate([item]).restartLog)
      for(const routed of [false,true]){
        await page.goto(url)
        const trial=await page.evaluate(edit,{routed,gap:item.gapMs})
        console.log(JSON.stringify({scenario:'edit',...trial}))
        checkEdit(trial,current)
      }
      if(current){
        await page.goto(url)
        await inspect(page)
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
