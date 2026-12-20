// node workstation/test_edit_latency_ui.cjs studio.html --runs=3
// node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
// A trusted mouse click edits a future note. Observe both Studio's queue
// and a separate tap of the master audio without changing either decision.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const modes=['live','balanced','stage']
const leads=[460,330,120,84,60,40,22]

async function trial(browser,file,mode,long,checkQueue=false){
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
    if(checkQueue){
      const result=await page.evaluate(async ()=>{
        const song=Score.make(),parts=song.scenes[0]
        parts[0].length=1
        parts[0].steps[0].note=48
        parts[3].steps[0].note=60
        Object.assign(parts[4].steps[0],{note:60,half:64})
        Object.assign(parts[12].steps[0],{velocity:100,stutter:48})
        Object.assign(parts[22].steps[0],{note:36,roll:'3/1'})
        await audio()
        const counts=[],restored=[]
        const sent=[]
        ports.hit=(i,event)=>sent.push([i,event.note])
        for(const mode of ['local','midi','write','follow']){
          // Exercise the actual scheduler. Only the MIDI destination is a spy.
          if(!project(Score.validate(structuredClone(song))))throw Error('Cannot start queue test.')
          ports.notes=mode==='midi'
          ports.mode=mode==='follow'?'follow':'internal'
          write=mode==='write'
          clock=Score.cursor(p)
          playing=true
          const start=ctx.currentTime+10
          const duration=scheduleOne(start,performance.now()+10000)
          scheduleOne(start+duration,performance.now()+10000+duration*1000)
          const sizes=[voices.live.size]
          for(const i of [0,3,4,12,22]){
            lines[i].pads[0].click()
            sizes.push(voices.live.size)
          }
          counts.push(sizes)
          const again=[]
          for(const i of [0,3,4,12,22]){
            lines[i].pads[0].click()
            again.push(voices.live.size)
          }
          restored.push(again)
          // One Monotribe note replaces the original note and half step.
          // A second off/on pair must replace rather than stack the Bass notes.
          lines[0].pads[0].click()
          lines[0].pads[0].click()
          if(voices.live.size!==again.at(-1)||frames.length!==2||clock.step!==2)
            throw Error('Duplicate voice or schedule advance.')
          write=false
          ports.mode='internal'
          halt(true)
          if(voices.live.size||window.midiRequests)throw Error('Unexpected active voices or MIDI access.')
        }
        return {counts,restored,sent:sent.length}
      })
      assert.deepEqual(errors,[])
      const off=[13,11,8,6,3,0],blocked=[0,0,0,0,0]
      assert.deepEqual(result,{counts:[off,[13,13,13,13,13,13],off,off],
        restored:[[2,5,6,9,12],[13,13,13,13,13],blocked,blocked],sent:13})
      return result
    }
    const points=await page.evaluate(async ({mode,leads,long})=>{
      const song=Score.make()
      song.bpm=60
      song.mix[0].decay=0
      for(let i=0;i<16;i+=2)Object.assign(song.scenes[0][0].steps[i],{note:i&&long?null:48,gate:2})
      if(!project(Score.validate(song))||!setTimingMode(mode))throw Error('Cannot start edit trial.')
      await audio()
      // Avoid cold-start measurements and leave Studio's Record button alone.
      while(ctx.currentTime<.55)await new Promise(r=>setTimeout(r,20))
      const steps=[],edits=[]
      let finish
      const wav=new Promise(resolve=>{finish=resolve})
      const tap=new TakeRecorder(ctx,meter,finish)
      await tap.start({timing:true})
      window.editCapture={steps,edits,wav,tap,leads,long}
      const observe=timing.observeStep.bind(timing),hit=graph.hit.bind(graph)
      timing.observeStep=(due,now)=>{
        steps.push({due,read:ctx.currentTime,horizon:timing.horizon})
        return observe(due,now)
      }
      graph.hit=(...args)=>{
        const start=hit(...args)
        if(Number.isFinite(start))steps.findLast(s=>s.due===args[3]).ready=ctx.currentTime
        return start
      }
      return leads.map((_,j)=>{
        const i=2*j+2,pad=lines[0].pads[i]
        pad.addEventListener('click',e=>{
          const k=edits.length,add=long&&k%14<7
          const bar=long?3*Math.floor(k/14)+(add?0:2):0
          const slot=bar*16+i
          if(!playing||!e.isTrusted||j!==k%7||Score.active(p.scenes[0][0].steps[i],0)===add)
            throw Error('Unexpected edit.')
          edits.push({slot,add,clock:ctx.currentTime,readBeforeClick:!!steps[slot],committed:steps[slot]?.ready!=null})
        },{capture:true})
        const box=pad.getBoundingClientRect()
        const x=box.x+box.width/2,y=box.y+box.height/2
        if(!pad.contains(document.elementFromPoint(x,y)))throw Error('Grid step hidden.')
        return {x,y}
      })
    },{mode,leads,long})
    await page.click('#play')
    const wait=ms=>page.waitForFunction(ms=>window.editCapture.steps.length&&
      (ctx.currentTime-window.editCapture.steps[0].due)*1000>=ms,ms,{polling:4,timeout:7000})
    const bars=long?30:2
    // Three-bar cycles add each note, let it play again, then remove it.
    for(let bar=0;bar<bars;bar++){
      if(bar%3===1)continue
      for(const [j,{x,y}] of points.entries()){
        await wait(4000*bar+500*(j+1)-leads[j])
        await page.mouse.click(x,y)
      }
    }
    await wait(bars*4000+150)
    await page.click('#stop')
    const report=await page.evaluate(async bars=>{
      const {steps,edits,wav,tap,leads,long}=window.editCapture
      tap.stop()
      const take=await StudioBenchmark.measure(await wav)
      const {firstFrame,frames,jumps,frameChanges,jumpFrames}=tap.continuity
      if(!Number.isSafeInteger(firstFrame)||frames!==take.frames||jumps!==frameChanges.length||
        !long&&jumpFrames>take.rate*.08||timing.restarts)
        throw Error(JSON.stringify({mode:timing.mode,frames,wav:take.frames,jumps,jumpFrames,restarts:timing.restarts}))
      if(window.midiRequests||ports.access||ports.buses.length||playing||steps.length<bars*16+1||
        edits.length!==(long?140:7))
        throw Error('Unexpected MIDI or transport state.')
      const ms=seconds=>Math.round(seconds*1e4)/10
      for(const [i,s] of steps.entries())if(ms(s.due-steps[0].due)!==250*i)
        throw Error('Unexpected tempo or transport change.')
      const onsets=new Map(),mapped=new Map()
      if(long){
        let before=firstFrame,jumpSum=0
        const byBlock=new Map()
        for(const [sample,frame] of frameChanges){
          const block=Math.floor(sample/take.rate/4)
          const jump=Math.abs(frame-sample-before)
          jumpSum+=jump
          byBlock.set(block,(byBlock.get(block)??0)+jump)
          before=frame-sample
        }
        if(jumpSum!==jumpFrames||Math.max(0,...byBlock.values())>take.rate*.08)
          throw Error('Unreliable clock map '+JSON.stringify({jumps,jumpFrames,jumpSum}))
      }
      for(const a of take.attacks){
        const at=firstFrame/take.rate+a.ms/1000
        // For short trials require agreement with raw WAV time as in 2.10.
        // Over two minutes jumps accumulate. Map every attack separately.
        const index=Math.round(a.ms*take.rate/1000)
        const drift=frameChanges.reduce((n,[sample,frame])=>sample<=index?frame-firstFrame-sample:n,0)
        const i=Math.round((at+(long?drift/take.rate:0)-steps[0].due)*4)
        if(!steps[i]||i%2||!long&&Math.abs(at-steps[i].due)>.08||
          Math.abs(at+drift/take.rate-steps[i].due)>.08||onsets.has(i))
          throw Error('Ambiguous attack '+JSON.stringify({i,jumps,jumpFrames,drift,
            firstFrame,firstDue:steps[0].due,attacks:take.attacks.map(x=>Math.round(x.ms)).slice(0,16)}))
        onsets.set(i,ms(at-steps[i].due))
        mapped.set(i,at+drift/take.rate)
      }
      for(let i=0;i<=bars*16;i+=16)if(!onsets.has(i))throw Error('Missing control note.')
      if(long){
        const rows=edits.map(({slot:i,add,clock,committed,readBeforeClick},j)=>{
          const s=steps[i]
          if(p.scenes[0][0].steps[i%16].note!==null||add&&!mapped.has(i+16))
            throw Error('Incorrect final score or missing repeat.')
          const attack=mapped.get(i)??(add?mapped.get(i+16):null)
          return {bar:1+Math.floor(i/16),step:1+i%16,add,targetMs:leads[j%7],
            clickMs:ms(s.due-clock),readMs:ms(s.due-s.read),committed,readBeforeClick,
            readyMs:s.ready==null?null:ms(s.due-s.ready),
            onsetMs:onsets.get(i)??null,clickToAttackMs:attack==null?null:ms(attack-clock)}
        })
        return {edition:document.title,mode:timing.mode,rate:take.rate,jumps,jumpFrames,
          seconds:bars*4,controls:bars+1,repeats:70,rows}
      }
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
    },bars)
    assert.deepEqual(errors,[])
    assert.equal(report.mode,mode)
    return report
  }finally{await page.close()}
}

async function main(){
  const args=process.argv.slice(2)
  const file=args.find(arg=>!arg.startsWith('--'))||path.join(__dirname,'../studio.html')
  const runs=Number(args.find(arg=>arg.startsWith('--runs='))?.slice(7)??1)
  const long=args.includes('--two-minutes')
  const selected=long?['live']:modes
  assert.ok(Number.isInteger(runs)&&runs>=1&&runs<=10,'Use --runs=1 through --runs=10.')
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    if(args.includes('--queue')){
      console.log(JSON.stringify(await trial(browser,file,null,false,true)))
      return
    }
    for(let run=1;run<=runs;run++)for(let j=0;j<selected.length;j++){
      const mode=selected[(j+run-1)%selected.length]
      let timer
      const timeout=new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Edit trial timed out.')),long?180000:25000)
      })
      try{
        const report=await Promise.race([trial(browser,file,mode,long),timeout])
        console.log(JSON.stringify({run,chromium:browser.version(),platform:process.platform,...report}))
      }catch(error){
        console.log(JSON.stringify({run,mode,error:error.message.split('\n')[0].slice(0,400)}))
        process.exitCode=1
      }finally{clearTimeout(timer)}
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
