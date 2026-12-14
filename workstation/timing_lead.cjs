// Lab only. Run two different initial leads through the existing timing probe.
// No changes to the production bundle, transport controls or saved projects.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(let pair=1;pair<=6;pair++){
      const page=await browser.newPage({serviceWorkers:'block'})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await page.route(/^https?:/,route=>route.abort())
      await page.addInitScript(()=>{
        window.requested=false
        Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{window.requested=true;throw Error('Unexpected MIDI')}})
      })
      await page.goto(pathToFileURL(path.resolve('studio.html')).href)
      const leads=pair%2?[12,24]:[24,12]
      const samples=await page.evaluate(async leads=>{
        const before=JSON.stringify(p)
        const select=StudioTiming.prototype.select,hit=StudioMix.prototype.hit
        const events=[]
        const seen=new WeakSet()
        // Both arms use Live's warm-up, poll interval and normal lookahead.
        // The first and second probe slots use the two experimental leads.
        StudioTiming.prototype.select=function(mode){
          select.call(this,'live')
          const lead=leads[mode==='balanced'?0:1]/1000
          this.settings=Object.freeze({...this.settings,lead,coldLead:lead})
        }
        StudioMix.prototype.hit=function(...args){
          const ctx=this.ctx
          if(!(ctx instanceof AudioContext)||seen.has(ctx))return hit.apply(this,args)
          seen.add(ctx)
          const start=ctx.currentTime
          const result=hit.apply(this,args)
          events.push({target:args[3],start,end:ctx.currentTime})
          return result
        }
        try{
          const pair=await StudioBenchmark.run()
          if(window.requested||ports.access||playing||ctx||before!==JSON.stringify(p))throw Error('Lab isolation failed')
          return [pair.balanced,pair.live].map((r,i)=>{
            if(r.status!=='ok')throw Error(r.reason)
            const event=events[i]
            const ms=v=>Math.round(v*1000)/1000
            return {lead:r.leadMs,rate:r.rate,late:r.late,attacks:r.attacks,
              residual:ms(r.attackMs[0]-r.referenceMs[0]-r.medianOffsetMs),
              worst:r.maxResidualMs,level:r.maxLevelDifferenceDb,
              beforeMs:ms((event.target-event.start)*1000),afterMs:ms((event.target-event.end)*1000)}
          })
        }finally{StudioTiming.prototype.select=select;StudioMix.prototype.hit=hit}
      },leads)
      assert.deepEqual(samples.map(t=>t.lead),leads)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({format:'studio-lead/1',version:browser.version(),platform:process.platform,pair,samples}))
      await page.close()
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
