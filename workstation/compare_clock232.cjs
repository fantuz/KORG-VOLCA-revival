// Controlled internal-clock gaps with the original rehearsal rig. No device I/O.
'use strict'
const {chromium}=require('playwright')
const {strict:assert}=require('node:assert')
const fs=require('node:fs')
const path=require('node:path')
const {instrument}=require('../monotribe/test_rehearsal_ui.cjs')
const model=require('../monotribe/performance.js')
const source=fs.readFileSync(path.resolve(__dirname,'../docs/monotribe.html'),'utf8')
const token='liveClock&&overdub&&cancellable?50:25'
assert.equal(source.split(token).length,2)
async function trial(browser,lead,pause,pair){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
    // Match the shipping build exactly except for the control's single constant.
    const url='https://studio.invalid/monotribe.html'
    await page.route(url,route=>route.fulfill({contentType:'text/html',
      body:lead===50?source:source.replace(token,token.replace('?50','?25'))}))
    await page.addInitScript(instrument)
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const ref=JSON.parse(await page.textContent('#reference')).project
    ref.mode='link'
    ref.bpm=192
    const original=model.modern(model.read(ref))
    const [choose]=await Promise.all([page.waitForEvent('filechooser'),click('open')])
    await choose.setFiles({name:'clock.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(original))})
    await page.locator('#status').filter({hasText:/Project opened/}).waitFor()
    await page.click('#ports > summary')
    await click('notesConnect')
    await page.selectOption('#notesInput','rehearsal-in')
    await page.check('#inCC')
    await click('outConnect')
    await page.selectOption('#notesOutput','rehearsal-out')
    await page.check('#outClock')
    await page.evaluate(async gap=>{
      const grant=await navigator.requestMIDIAccess()
      const port=grant.outputs.get('rehearsal-out'),send=port.send.bind(port)
      let count=0,queued=0
      port.send=(data,at)=>{
        send(data,at)
        if(data[0]===248&&Number.isFinite(at)){
          if(window.pauseTrace&&window.pauseTrace.nextClockMs===null){
            window.pauseTrace.nextClockMs=+(performance.now()-window.pauseTrace.at).toFixed(3)
            window.pauseTrace.intervalMs=+(at-queued).toFixed(3)
          }
          queued=at
        }
        // Block *after* a clock scheduling pass, once per trial.
        if(data[0]===248&&++count===113)queueMicrotask(()=>{
          const start=performance.now()
          window.pauseTrace={at:start,queuedMs:+(queued-start).toFixed(3),nextClockMs:null,intervalMs:null}
          while(performance.now()-start<gap){}
          window.elapsed=performance.now()-start
        })
      }
      rehearse.begin({tempos:[192,192],mode:'master',load:false})
    },pause)
    await page.waitForFunction(()=>rehearse.done,null,{timeout:14000})
    const report=await page.evaluate(()=>{
      const data=rehearse.finish()
      document.getElementById('readClockHistory').click()
      const {queuedMs,nextClockMs,intervalMs}=window.pauseTrace
      return {queuedMs,nextClockMs,intervalMs,elapsedMs:+window.elapsed.toFixed(3),history:document.getElementById('clockHistory').textContent,
        transport:data.transport,clocks:data.clock.length,missedSamples:data.missed,
        maxIntervalMs:+Math.max(...data.clock.slice(1).map((e,i)=>e.when-data.clock[i].when)).toFixed(3)}
    })
    assert.deepEqual(errors,[])
    assert.ok(report.elapsedMs>=pause&&report.history.startsWith(lead+' ms queue target'))
    assert.equal(report.transport[0],250)
    assert.equal(report.transport.at(-1),252)
    console.log(JSON.stringify({pair,version:browser.version(),lead,pause,...report}))
  }finally{await page.close()}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    for(const [pair,delay] of [52,52,45,45,85,85].entries())
      for(const lead of pair%2?[50,25]:[25,50])await trial(browser,lead,delay,pair)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
