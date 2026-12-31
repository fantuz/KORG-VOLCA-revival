// Paired launches with no artificial wait. Muted, separate processes and clean profiles.
'use strict'
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
async function trial(pair,prepare,headed){
  const browser=await chromium.launch({channel:'msedge',headless:!headed,args:['--mute-audio','--no-first-run']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    await page.goto(pathToFileURL('studio.html').href)
    const result=await page.evaluate(async prepare=>{
      const songs=StudioShow.fixture().slice(0,2)
      for(const song of songs)song.chain='AB'
      const before=JSON.stringify(songs),started=performance.now()
      let firstCallbackMs
      const show=StudioShow.session(songs,{prepare,lengths:[1,1],exercise:'edits',
        progress:e=>{if(e.id===1)firstCallbackMs=performance.now()-started}})
      const r=await show.run()
      if(ports.access||playing||JSON.stringify(songs)!==before)throw Error('Isolation failed')
      return {started,visible:!document.hidden,firstCallbackMs,...r}
    },prepare)
    console.log(JSON.stringify({pair,headed,browser:browser.version(),...result}))
    assert.ok(result.ordered&&result.expected===4&&result.signal&&result.changes===2&&
      result.boundaryEdits===4&&Number.isFinite(result.firstCallbackMs))
  }finally{await browser.close()}
}
async function main(){
  const headed=process.argv.includes('--headed')
  for(let pair=1;pair<=4;pair++)
    for(const prepare of pair%2?[false,true]:[true,false])await trial(pair,prepare,headed)
}
main().catch(e=>{console.error(e);process.exitCode=1})
