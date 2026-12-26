// node monotribe/test_scene_stalls_ui.cjs [URL or local monotribe.html]
// Deliberately hold the page across a launch or the end of an immutable
// 2.28 take. The audio renderer and timestamped MIDI queue can run ahead.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {setup}=require('./test_scenes_ui.cjs')
const round=ms=>+ms.toFixed(3)

async function trial(page,mode,blockMs,atPulse){
  await page.evaluate(opts=>{
    const original=sceneProbe
    window.sceneProbe=(run,pulse,...args)=>{
      original(run,pulse,...args)
      if(pulse<opts.atPulse||run.triggerPulse!==undefined)return
      window.sceneProbe=original
      run.triggerPulse=pulse
      const start=performance.now()
      while(performance.now()-start<opts.blockMs){}
      run.blocked=performance.now()-start
    }
    rehearse.begin({mode:opts.mode,tempos:[192,192],action:'replayScenes'})
  },{mode,blockMs,atPulse})
  await page.waitForFunction(()=>rehearse.done)
  await page.waitForSelector('#play.running',{state:'detached'})
  const data=await page.evaluate(()=>rehearse.finish())
  const master=mode==='master', end=data.anchors.at(-1)+120/192
  const lost=!master&&atPulse===228
  const expected=[57,69,76,81,57,76,81,76].slice(0,lost?5:8)
  const deviation=(actual,due)=>round((actual-due)*1000)
  const launch=data.starts.find(e=>e.at>data.anchors[5]-.05)
  const report={mode,pauseMs:round(data.blocked),triggerPulse:data.triggerPulse,
    attacks:data.attacks.length,releases:data.releases.length,
    wrongPitch:data.hz.slice(0,expected.length).filter((hz,i)=>Math.abs(hz-440*2**((expected[i]-69)/12))>65).length,
    missedFrames:data.missed,clockEchoes:data.echoes,transport:data.transport,
    audioLaunchMs:launch?deviation(launch.at,data.anchors[5]):null,
    midiLaunchMs:deviation(data.attacks[5]?.time,data.anchors[5]),
    audioEndMs:round(data.endMs),midiEndMs:deviation(data.releases.at(-1)?.time,end)}
  if(lost){
    const pulse=data.clock[atPulse].time
    report.audioAfterPulseMs=round(data.endMs+1000*(end-pulse))
    report.releaseAfterPulseMs=deviation(data.releases.at(-1)?.time,pulse)
    delete report.audioEndMs
    delete report.midiEndMs
  }
  console.log(JSON.stringify(report))
  ok(data.triggerPulse>=atPulse&&data.triggerPulse<atPulse+6)
  eq(data.missed,0)
  eq(data.echoes,0)
  if(master)eq(data.clears,0) // let the final releases drain
  else ok(data.clears>1)
  eq(data.transport,master?[250,252]:[])
  eq(data.attacks.map(e=>e.note),expected)
  eq(data.releases.map(e=>e.note),expected)
  eq(report.wrongPitch,0)
  if(master){
    eq(data.clock.length,64*6)
    ok(launch&&Math.abs(report.audioLaunchMs)<1)
  }
  if(!master)ok((await page.locator('#midiState').textContent()).includes('Clock lost'))
  if(lost){
    // No pulse confirmed the last requested jump. Audio closes at the
    // watchdog. The output already owns a matching emergency release.
    ok(Math.abs(report.audioAfterPulseMs-250)<40)
    ok(Math.abs(report.releaseAfterPulseMs-250)<40)
    return
  }
  ok(Math.abs(report.midiLaunchMs)<45)
  ok(Math.abs(report.audioEndMs)<(master?3:40))
  ok(Math.abs(report.midiEndMs)<40)
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const {page,set,errors,$,click}=await setup(browser,process.argv[2])
    const take={format:'monotribe-scenes/1',set,clock:'internal',steps:64,end:'stop',
      launches:[{at:16,grid:8,slot:1},{at:32,grid:32,slot:2},{at:40,grid:8,slot:1}]}
    await $('file').setInputFiles({name:'scene.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(take))})
    await page.waitForSelector('#replayScenes')
    // Launch at pulse 240. End before pulse 384. Do not inject any
    // helper callbacks in the transport or alter its audio clock.
    for(const [ms,at] of [[250,234],[500,228],[500,372]])await trial(page,'master',ms,at)
    await page.locator('#sync > summary').click()
    await click('midiConnect')
    await $('midiInput').selectOption('rehearsal-in')
    await trial(page,'follower',500,372)
    await trial(page,'follower',500,228)
    eq(errors,[])
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
