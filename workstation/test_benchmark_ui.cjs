'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')

async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{window.midiRequests++;throw Error('Unexpected MIDI access')}})
    })
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https://')?file:pathToFileURL(file).href)
    const snapshot=()=>page.evaluate(()=>[JSON.stringify(p),!!ctx,!!ports.access,!!playing,window.midiRequests])
    const before=await snapshot()
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#runTiming')
    assert.ok(await page.isDisabled('#connect'))
    await page.click('#cancelTiming')
    await page.waitForSelector('#runTiming:enabled')
    assert.match(await page.textContent('#benchResult'),/cancelled/)
    assert.ok(await page.isHidden('#saveTiming'))
    await page.click('#runTiming')
    await page.waitForSelector('#runTiming:enabled')
    const summary=await page.textContent('#benchResult')
    assert.equal(summary.match(/6\/6 attacks/g)?.length,2,summary)
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#saveTiming')])
    assert.equal(download.suggestedFilename(),'Studio-timing.json')
    const report=JSON.parse(await readFile(await download.path(),'utf8'))
    assert.equal(report.format,'studio-timing/1')
    for(const mode of ['balanced','live']){
      assert.equal(report[mode].status,'ok')
      assert.equal(report[mode].steps,14)
      assert.equal(report[mode].leadMs,mode==='live'?24:35)
      assert.equal(report[mode].voices,6)
      assert.ok(Number.isFinite(report[mode].minMarginMs))
    }
    assert.deepEqual(await snapshot(),before)
    assert.deepEqual(errors,[])
    console.log('Timing cancellation, silent comparison, isolated project and saved JSON passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
