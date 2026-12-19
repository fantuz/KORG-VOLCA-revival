// node workstation/test_edit_latency_ui.cjs studio.html --runs=3
// A trusted mouse click removes a future note. Observe both Studio's queue
// and a separate tap of the master audio without changing either decision.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const modes=['live','balanced','stage']
const leads=[460,330,120,84,60,40,22]

async function trial(browser,file,mode){
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1600,height:1100}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
    await page.route(/^https?:/,r=>r.abort())
    await page.addInitScript(()=>{
      window.confirm=()=>true
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    await page.goto(pathToFileURL(file).href)
    const points=await page.evaluate(async ({mode,leads})=>{
      const song=Score.make()
      song.bpm=60
      song.mix[0].decay=0
      for(let i=0;i<16;i+=2)Object.assign(song.scenes[0][0].steps[i],{note:48,gate:2})
      if(!project(Score.validate(song))||!setTimingMode(mode))throw Error('Cannot start edit trial.')
      await audio()
      // Avoid cold-start measurements and leave Studio's Record button alone.
      while(ctx.currentTime<.55)await new Promise(r=>setTimeout(r,20))
      const steps=[],edits=[]
      let finish
      const wav=new Promise(resolve=>{finish=resolve})
      const tap=new TakeRecorder(ctx,meter,finish)
      await tap.start({timing:true})
      window.editCapture={steps,edits,wav,tap,leads}
      const observe=timing.observeStep.bind(timing),hit=graph.hit.bind(graph)
      timing.observeStep=(due,now)=>{
        steps.push({due,read:ctx.currentTime,horizon:timing.horizon})
        return observe(due,now)
      }
      graph.hit=(...args)=>{
        const start=hit(...args)
        if(Number.isFinite(start))steps.at(-1).ready=ctx.currentTime
        return start
      }
      return leads.map((_,j)=>{
        const i=2*j+2,pad=lines[0].pads[i]
        pad.addEventListener('click',e=>{
          if(!playing||!e.isTrusted||!p.scenes[0][0].steps[i].note)throw Error('Unexpected edit.')
          edits[j]={clock:ctx.currentTime,committed:steps[i]?.ready!=null}
        },{capture:true,once:true})
        const box=pad.getBoundingClientRect()
        const x=box.x+box.width/2,y=box.y+box.height/2
        if(!pad.contains(document.elementFromPoint(x,y)))throw Error('Grid step hidden.')
        return {x,y}
      })
    },{mode,leads})
    await page.click('#play')
    const wait=ms=>page.waitForFunction(ms=>window.editCapture.steps.length&&
      (ctx.currentTime-window.editCapture.steps[0].due)*1000>=ms,ms,{polling:4,timeout:7000})
    for(const [j,{x,y}] of points.entries()){
      await wait(500*(j+1)-leads[j])
      await page.mouse.click(x,y)
    }
    await wait(8150)
    await page.click('#stop')
    const report=await page.evaluate(async ()=>{
      const {steps,edits,wav,tap,leads}=window.editCapture
      tap.stop()
      const take=await StudioBenchmark.measure(await wav)
      const {firstFrame,frames,jumps,frameChanges,jumpFrames}=tap.continuity
      if(!Number.isSafeInteger(firstFrame)||frames!==take.frames||jumps!==frameChanges.length||
        jumpFrames>take.rate*.08||timing.restarts)
        throw Error(JSON.stringify({mode:timing.mode,frames,wav:take.frames,jumps,jumpFrames,restarts:timing.restarts}))
      if(window.midiRequests||ports.access||ports.buses.length||playing||steps.length<33)
        throw Error('Unexpected MIDI or transport state.')
      const ms=seconds=>Math.round(seconds*1e4)/10
      for(const [i,s] of steps.entries())if(ms(s.due-steps[0].due)!==250*i)
        throw Error('Unexpected tempo or transport change.')
      const onsets=new Map()
      for(const a of take.attacks){
        const at=firstFrame/take.rate+a.ms/1000
        const i=Math.round((at-steps[0].due)*4)
        // Keep the original WAV time. Both the raw sample offset and the
        // recorded worklet clock must identify the same scheduled slot.
        const index=Math.round(a.ms*take.rate/1000)
        const drift=frameChanges.reduce((n,[sample,frame])=>sample<=index?frame-firstFrame-sample:n,0)
        if(!steps[i]||i%2||Math.abs(at-steps[i].due)>.08||
          Math.abs(at+drift/take.rate-steps[i].due)>.08||onsets.has(i))
          throw Error('Ambiguous attack '+JSON.stringify({i,jumps,jumpFrames,drift,
            firstFrame,firstDue:steps[0].due,attacks:take.attacks.map(x=>Math.round(x.ms)).slice(0,16)}))
        onsets.set(i,ms(at-steps[i].due))
      }
      if(![0,16,32].every(i=>onsets.has(i)))throw Error('Missing control note.')
      const rows=leads.map((targetMs,j)=>{
        const i=2*j+2,s=steps[i],e=edits[j]
        if(!e||p.scenes[0][0].steps[i].note!==null||steps[i+16].ready!=null||onsets.has(i+16))
          throw Error('Removal did not persist to the next pass.')
        return {step:i+1,targetMs,clickMs:ms(s.due-e.clock),windowMs:ms(s.horizon),
          readMs:ms(s.due-s.read),readyMs:s.ready==null?null:ms(s.due-s.ready),
          committed:e.committed,onsetMs:onsets.get(i)??null}
      })
      return {edition:document.title,mode:timing.mode,rate:take.rate,jumps,jumpFrames,
        controls:3,nextPassSilent:leads.length,rows}
    })
    assert.deepEqual(errors,[])
    assert.equal(report.mode,mode)
    return report
  }finally{await page.close()}
}

async function main(){
  const args=process.argv.slice(2)
  const file=args.find(arg=>!arg.startsWith('--'))||path.join(__dirname,'../studio.html')
  const runs=Number(args.find(arg=>arg.startsWith('--runs='))?.slice(7)??1)
  assert.ok(Number.isInteger(runs)&&runs>=1&&runs<=10,'Use --runs=1 through --runs=10.')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(let run=1;run<=runs;run++)for(let j=0;j<modes.length;j++){
      const mode=modes[(j+run-1)%modes.length]
      let timer
      const timeout=new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Edit trial timed out.')),25000)
      })
      try{
        const report=await Promise.race([trial(browser,file,mode),timeout])
        console.log(JSON.stringify({run,chromium:browser.version(),platform:process.platform,...report}))
      }catch(error){
        console.log(JSON.stringify({run,mode,error:error.message.split('\n')[0].slice(0,400)}))
        process.exitCode=1
      }finally{clearTimeout(timer)}
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
