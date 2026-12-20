// Opt-in, muted stress experiment with a real audio clock. Do not include
// deliberately delayed runs in ordinary browser or desktop timing totals.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function checkShortLoop(page){
  const result=await page.evaluate(async()=>{
    // Two one-step scenes at 240 BPM can fill a 400 ms window in a
    // fraction of a bar. Exercise the actual player and its callback cap.
    p=StudioBenchmark.denseFixture(true)
    p.chain='AB'
    p.bpm=240
    p.timing=[{bar:1,tick:0,meter:'1/16'}]
    render()
    await audio()
    clock=Score.cursor(p);lastScene=clock.scene
    timing.reset()
    const lead=timing.begin(ctx,p,clock,ports,false)
    const stamp=performance.now()
    timing.wake(stamp-120);timing.wake(stamp-60)
    playing=true;when=ctx.currentTime+lead
    schedule()
    const scenes=frames.map(f=>f.scene)
    const gaps=frames.slice(1).map((f,i)=>Math.round(1e6*(f.when-frames[i].when)))
    const protectedSteps=timing.sustainedGuards
    halt(false)
    const paused=[clock.scene,clock.step,frames.length]
    start()
    const resumed=[frames[0].scene,frames[0].step,timing.sustainedGuards]
    halt(true)
    return {scenes,gaps,protectedSteps,paused,resumed,stopped:!playing&&!clock&&!frames.length&&!ports.access}
  })
  assert.deepEqual(result,{scenes:[0,1,0,1],gaps:[62500,62500,62500],protectedSteps:3,
    paused:[0,0,0],resumed:[0,0,0],stopped:true})
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const file of process.argv.length>2?process.argv.slice(2):['studio.html']){
      const page=await browser.newPage({serviceWorkers:'block'})
      await page.route(/^https?:/,route=>route.abort())
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI request')}}))
      await page.goto(pathToFileURL(file).href)
      const data=await page.evaluate(async()=>{
        const T=StudioTiming.prototype,M=StudioMix.prototype
        const {observeStep,previewNext}=T,{hit}=M,initial=JSON.stringify(p)
        let origin=null,elapsed=null,voice=0,active=false
        const pauses=[]
        // The public Intel Mac report records step margins but not each
        // preceding callback. Model two slow callbacks before the last roll.
        T.previewNext=function(...args){
          previewNext.apply(this,args)
          if(this.mode==='balanced'&&(this.steps===49||this.steps===50)){
            const start=performance.now()
            while(performance.now()-start<60){}
            pauses.push(this.steps)
          }
        }
        T.observeStep=function(due,now){
          if(this.mode==='balanced'&&this.steps===55){
            origin=now
            active=this.sustained===true
          }
          return observeStep.call(this,due,now)
        }
        M.hit=function(song,...args){
          if(origin!==null&&this.ctx instanceof AudioContext&&song.mix[0].voice==='nubass'&&++voice===19){
            // Delay the final five of 23 voices. The original report gives
            // a lower bound on elapsed setup time, not exact per-voice costs.
            const limit=performance.now()+1200
            while(this.ctx.currentTime-origin<.319274){
              if(performance.now()>limit)throw Error('Audio clock not advancing')
            }
            elapsed=this.ctx.currentTime-origin
          }
          return hit.call(this,song,...args)
        }
        try{
          const pair=await StudioBenchmark.run({sustained:true,first:'balanced'})
          if(initial!==JSON.stringify(p)||ctx||playing||ports.access)throw Error('Unexpected session changes')
          return {liveOpening:typeof T.openingLead==='function',guard:'sustainedGuards' in new StudioTiming(),active,pauses,elapsed,...pair}
        }finally{T.observeStep=observeStep;T.previewNext=previewNext;M.hit=hit}
      })
      const {balanced:r,live,elapsed,active,guard,pauses}=data
      assert.equal(r.status,'ok',r.reason)
      assert.equal(live.status,'ok',live.reason)
      assert.deepEqual(pauses,[49,50])
      assert.ok(elapsed>=.319274)
      const roll=r.rollTrace.at(-1)
      console.log(JSON.stringify({fault:'Two 60 ms delays and at least 319.274 ms for final roll',
        version:browser.version(),rate:r.rate,guard,active,elapsedMs:+(elapsed*1000).toFixed(3),
        roll,attacks:r.attacks,loadVoices:r.loadVoices,lateVoices:r.lateVoices,
        leadMs:r.leadMs,protectedSteps:r.sustainedGuards??0,restarts:r.restarts}))
      assert.equal(roll.step,56)
      assert.equal(roll.voices,23)
      assert.equal(r.attacks,20)
      assert.equal(r.loadVoices,668)
      assert.equal(r.leadMs,128)
      assert.equal(live.leadMs,data.liveOpening?44:24)
      if(live.maxGapMs<208)assert.equal(live.sustainedGuards??0,0)
      if(!guard)assert.ok(roll.lateVoices>0)
      else{
        assert.ok(active,'The final roll must be protected in the two-gap experiment')
        // Other host stalls can still consume the full scheduling budget.
        assert.equal(roll.lateVoices===0,roll.minMarginMs>=0)
        await checkShortLoop(page)
      }
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
