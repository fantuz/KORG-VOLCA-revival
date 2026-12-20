// Characterize Studio 2.18's scene deadline. All clock readings and the
// 25 ms setup cost are synthetic. Real editor, buttons and offline graph.
// node workstation/test_scene_deadline218_ui.cjs [studio.html]
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

async function replay({costMs,replaceLeadMs}){
  p=Score.make()
  p.bpm=40 // A sixteenth lasts 375 ms.
  // Eight attacks on A's last step and on the two possible downbeats.
  // Distinct Bass pitches identify what actually reaches the audio graph.
  for(const [s,root] of [36,41,43].entries()){
    const cell=i=>p.scenes[s][i].steps[s===0?15:0]
    cell(0).note=root;cell(1).note=root+7;cell(2).note=root+12
    Object.assign(cell(3),{note:root+24,chord:'Major',gate:8})
    cell(12).velocity=cell(13).velocity=90
  }
  Score.validate(p)
  if(!setTimingMode('live'))throw Error('Live mode unavailable')
  const offline=new OfflineAudioContext(2,44100*13,44100)
  let now=0
  Object.defineProperty(offline,'currentTime',{get:()=>now/1000,configurable:true})
  ctx=offline
  graph=new StudioMix(ctx,p,true)
  graph.output.connect(ctx.destination)
  voices=graph.voices
  health={check:()=>true}
  clock=Score.cursor(p)
  when=timing.begin(ctx,p,clock,ports,false)
  const dueMs=Math.round((when+16*Score.duration(p))*1000)
  const requests=[[dueMs-750,1],[dueMs-replaceLeadMs,2]]
  const reads=[],previews=[]
  const hit=graph.hit.bind(graph),wake=timing.wake.bind(timing),preview=timing.previewNext.bind(timing)
  // Preserve the scheduler's advance, preview and queue decisions. Charge
  // setup only when it builds the final snare on A, never on B or C.
  timing.wake=(_, ...args)=>wake(now,...args)
  graph.hit=(song,i,event,start,...rest)=>{
    const voice=hit(song,i,event,start,...rest)
    if(i===0)reads.push({note:event.note,leadMs:Math.round(start*1000-now)})
    if(i===13&&clock.bar===0)now+=costMs
    return voice
  }
  timing.previewNext=(song,next,...rest)=>{
    preview(song,next,...rest)
    if(next.bar===1&&next.step===0)previews.push({scene:Score.letters[next.scene],
      queued:next.queued,voices:timing.stepVoices,horizonMs:Math.round(timing.horizon*1000)})
  }
  playing=true
  for(let poll=0;poll<13000&&timing.steps<33;poll=Math.max(now,poll+timing.settings.poll)){
    while(requests.length&&requests[0][0]<=poll){
      const [at,s]=requests.shift()
      if(at<now)throw Error('Request fell inside the simulated setup')
      now=at
      bank[s].click()
      if(clock.queued!==s)throw Error('Scene was not queued')
    }
    now=poll
    schedule()
  }
  playing=false
  delete offline.currentTime
  const audio=await offline.startRendering()
  if(ports.access||!audio.getChannelData(0).some(v=>Math.abs(v)>.002))throw Error('Expected isolated audio')
  return {costMs,replaceLeadMs,dueMs,previews,reads,
    bars:frames.filter(f=>!f.step).map(f=>Score.letters[f.scene]).join(''),
    setupGuards:timing.setupGuards,restarts:timing.restarts,late:timing.lateVoices}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected MIDI request')}
    }))
    // Before A's final read, between the two B deadlines, and after both.
    for(const costMs of [0,25])for(const replaceLeadMs of [420,360,10]){
      await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
      const row=await page.evaluate(replay,{costMs,replaceLeadMs})
      console.log(JSON.stringify(row))
      const bRead=replaceLeadMs===10||costMs===25&&replaceLeadMs===360
      assert.deepEqual(errors,[])
      assert.equal(row.dueMs,6024)
      assert.equal(row.late+row.restarts,0)
      assert.equal(row.setupGuards,costMs?1:0)
      assert.deepEqual(row.previews,[{scene:replaceLeadMs===420?'C':'B',
        queued:null,voices:8,horizonMs:costMs?400:36}])
      assert.equal(row.bars,bRead?'ABC':'ACC')
      assert.deepEqual(row.reads.map(r=>r.note),[36,bRead?41:43,43])
      assert.equal(row.reads[1].leadMs,costMs?383:32)
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
