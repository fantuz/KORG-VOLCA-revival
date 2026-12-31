// Isolate the first four bars on new local browser processes. All audio is
// muted. Never reuse a profile or open a physical device.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const file=process.argv[2]||'studio.html'
const engine=process.argv.includes('--chromium')?'chromium':'msedge'
async function trial(pair,settleMs){
  const browser=await chromium.launch({channel:engine==='msedge'?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.goto(pathToFileURL(file).href)
    if(settleMs)await page.waitForTimeout(settleMs)
    const report=await page.evaluate(async()=>{
      const song=StudioShow.fixture()[0]
      song.chain=song.chain.slice(0,4)
      const startMs=performance.now()
      const r=await StudioShow.session([song],{exercise:false}).run()
      if(ports.access||playing)throw Error('Unexpected transport')
      return {startMs,...r}
    })
    console.log(JSON.stringify({pair,engine,browser:browser.version(),settleMs,...report}))
    assert.ok(report.ordered&&report.signal&&report.markers.length===4)
  }finally{await browser.close()}
}
async function main(){
  for(let pair=1;pair<=4;pair++){
    for(const ms of pair%2?[0,1500]:[1500,0])await trial(pair,ms)
  }
}
main().catch(error=>{console.error(error);process.exitCode=1})
