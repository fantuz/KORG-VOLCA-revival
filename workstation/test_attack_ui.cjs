// Opt-in fault injection. Keep these receipts separate from real timing runs.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.route(/^https?:/,route=>route.abort())
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    const markers=[1,3,10]
    const pair=await page.evaluate(async markers=>{
      const hit=StudioMix.prototype.hit
      const counts=new WeakMap()
      StudioMix.prototype.hit=function(song,track,event,start,...args){
        // Leave the load graph, timer, audio clock and offline reference alone.
        if(song.chain==='ABAB'&&this.ctx instanceof AudioContext&&track===0){
          const at=(counts.get(this)??0)+1
          counts.set(this,at)
          if(markers.includes(at)){
            const timeout=performance.now()+500
            while(this.ctx.currentTime<start+.072)
              if(performance.now()>timeout)throw Error('Audio clock did not reach the test deadline.')
          }
        }
        return hit.call(this,song,track,event,start,...args)
      }
      try{return await StudioBenchmark.run({sustained:true,first:'live'})}
      finally{StudioMix.prototype.hit=hit}
    },markers)
    console.log(JSON.stringify({fault:'72 ms overdue source setup',markers,version:browser.version(),pair}))
    for(const mode of ['live','balanced']){
      const row=pair[mode]
      assert.equal(row.loadVoices,668,row.reason)
      assert.equal(row.voices,688)
      assert.equal(row.referenceAttacks,20)
      if(process.argv.includes('--observe'))continue
      assert.equal(row.status,'ok',row.reason)
      assert.equal(row.attacks,20)
      assert.ok(row.maxResidualMs>60,'Recovered attacks must still register as late.')
      for(const i of markers){
        const marker=row.markerTrace[i-1]
        assert.ok(marker.readyMs<=-72&&marker.shiftMs>=72)
        assert.ok(Number.isFinite(marker.attackMs))
      }
    }
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
