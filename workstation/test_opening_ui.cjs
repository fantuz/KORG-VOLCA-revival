// Opt-in. Inject a fixed total setup cost on the audio clock, independent
// of scheduled start time. Never mix these results with normal measurements.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const file of process.argv.length>2?process.argv.slice(2):['studio.html']){
      const page=await browser.newPage({serviceWorkers:'block'})
      await page.route(/^https?:/,route=>route.abort())
      await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected port request')}}))
      await page.goto(pathToFileURL(file).href)
      const sample=await page.evaluate(async()=>{
        let origin=null,injected=0
        const T=StudioTiming.prototype,M=StudioMix.prototype
        const step=T.observeStep,hit=M.hit
        const initial=JSON.stringify(p)
        T.observeStep=function(due,now){
          if(this.mode==='balanced'&&this.steps===0)origin=now
          return step.call(this,due,now)
        }
        M.hit=function(song,track,event,start,...args){
          if(origin!==null&&this.ctx instanceof AudioContext&&song.mix[0].voice!=='nubass'&&!injected){
            // Let the real band set up first. Extend the elapsed cost to a
            // minimum of 116.1 ms only for the first Balanced probe.
            const until=performance.now()+600
            while(this.ctx.currentTime-origin<.1161){
              if(performance.now()>until)throw Error('Audio clock not advancing')
            }
            injected=this.ctx.currentTime-origin
          }
          return hit.call(this,song,track,event,start,...args)
        }
        try{
          const pair=await StudioBenchmark.run({dense:true,first:'balanced'})
          if(JSON.stringify(p)!==initial||ports.access||playing||ctx)throw Error('Unexpected session changes')
          return {guard:typeof T.opening==='function',injected,balanced:pair.balanced,live:pair.live}
        }finally{T.observeStep=step;M.hit=hit}
      })
      const {balanced:r,live,guard,injected}=sample
      assert.equal(r.status,'ok',r.reason)
      assert.equal(live.status,'ok',live.reason)
      const m=r.markerTrace[0]
      console.log(JSON.stringify({fault:'116.1 ms minimum cold first setup',version:browser.version(),
        guard,elapsedMs:+(1000*injected).toFixed(3),rate:r.rate,armMs:r.startupMs,leadMs:r.leadMs,
        actualShiftMs:m.shiftMs,firstReadyMs:m.readyMs,firstAttackMs:r.firstAttackMs,
        worstMs:r.maxResidualMs,attacks:r.attacks,lateVoices:r.lateVoices,loadVoices:r.loadVoices}))
      assert.ok(injected>=.1161)
      assert.equal(r.attacks,6)
      assert.equal(r.loadVoices,167)
      assert.equal(r.leadMs,guard?128:35)
      assert.equal(live.leadMs,24)
      if(!guard)assert.ok(m.shiftMs>=81)
      else if(m.readyMs>=0)assert.equal(m.shiftMs,0)
      else assert.ok(r.lateVoices>0,'An overrun must remain visible')
      // Exercise the real player once cold and once on its running clock.
      if(guard){
        await page.evaluate(()=>{
          p=StudioBenchmark.denseFixture()
          render()
        })
        for(const expected of [128,35]){
          await page.click('#play')
          await page.waitForFunction(()=>playing&&shown!==null&&timing.voices>0)
          const state=await page.evaluate(()=>[Math.round(1000*timing.startLead),timing.openingWindow,ports.access])
          assert.deepEqual(state,[expected,false,null])
          await page.click('#stop')
        }
      }
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
