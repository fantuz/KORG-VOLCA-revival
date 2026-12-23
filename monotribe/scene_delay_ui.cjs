// Diagnostic, never a substitute for test_scene_take_ui.cjs.
// node monotribe/scene_delay_ui.cjs [URL or local path to monotribe.html]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {setup}=require('./test_scenes_ui.cjs')

async function trial(page,waitMs,beforePulses){
  await page.evaluate(({waitMs,beforePulses})=>{
    const original=window.sceneProbe
    window.sceneProbe=(run,pulse,...args)=>{
      original(run,pulse,...args)
      // The last launch starts at step 40, pulse 240, in a 64-step take.
      if(run.triggerPulse!==undefined||pulse<240-beforePulses)return
      window.sceneProbe=original
      run.triggerPulse=pulse
      const start=performance.now()
      while(performance.now()-start<waitMs){}
      run.elapsed=performance.now()-start
    }
    rehearse.begin({mode:'master',tempos:[192,192],action:'replayScenes'})
  },{waitMs,beforePulses})
  await page.waitForFunction(()=>rehearse.done)
  await page.waitForSelector('#play.running',{state:'detached'})
  const data=await page.evaluate(()=>rehearse.finish())
  const expected=[57,69,76,81,57,76,81,76]
  const anchor=data.anchors[5]
  const change=data.starts.find(v=>v.at>anchor-.05)
  const attack=data.attacks.find(v=>v.note===76&&v.time>anchor-.05)
  const ms=time=>time===undefined?null:+((time-anchor)*1000).toFixed(3)
  const report={targetPauseMs:waitMs,leadPulses:beforePulses,triggerPulse:data.triggerPulse,
    transport:data.transport,elapsedMs:+data.elapsed.toFixed(2),missedFrames:data.missed,audioScheduleMs:ms(change?.at),
    midiScheduleMs:ms(attack?.time),attacks:data.attacks.length,
    midpointMismatches:data.missed?null:data.hz.filter((hz,i)=>Math.abs(hz-440*2**((expected[i]-69)/12))>65).length,
    nearSilenceMs:data.missed?null:+data.gapMs.toFixed(3)}
  console.log(JSON.stringify(report))
  eq(data.echoes,0)
  // When the synthetic clock falls behind, the normal transport can
  // stop, send a song position and continue. Report all four cases.
  eq(data.transport[0],250)
  eq(data.transport.at(-1),252)
  if(!waitMs){
    eq(data.transport,[250,252])
    eq(report.midpointMismatches,0)
    ok(change&&attack)
    ok(Math.abs(report.audioScheduleMs)<1)
    ok(Math.abs(report.midiScheduleMs)<20)
  }
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const {page,set,errors}=await setup(browser,process.argv[2])
    const capture={format:'monotribe-scenes/1',set,clock:'internal',steps:64,end:'stop',
      launches:[{at:16,grid:8,slot:1},{at:32,grid:32,slot:2},{at:40,grid:8,slot:1}]}
    await page.locator('#file').setInputFiles({name:'fixture.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(capture))})
    await page.waitForSelector('#replayScenes')
    for(const [ms,pulses] of [[0,12],[250,6],[250,12],[500,12]])await trial(page,ms,pulses)
    eq(errors,[])
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
