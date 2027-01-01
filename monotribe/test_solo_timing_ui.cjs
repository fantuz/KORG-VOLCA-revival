// Measure a repeated isolated note through the real Solo MIDI handler. The
// test-only processor observes rendered samples before a silent destination.
'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {tapSource,setup,runWake}=require('../desktop/solo_wake.cjs')
async function run(){
  const arg=process.argv[2]||'docs/solo.html'
  const engine=process.argv[3]||'chromium'
  const browser=engine==='firefox'?await firefox.launch():await chromium.launch({channel:engine==='msedge'?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    page.setDefaultTimeout(7000)
    await page.addInitScript(setup)
    await page.goto(arg.startsWith('https://')?arg:pathToFileURL(arg).href)
    // Isolate attacks from intentional long Keys release and delay tails.
    // The separate render tests exercise echoes and normal releases.
    if(arg.includes('keys-solo.html'))await page.evaluate(()=>{
      for(const id of ['feedback','decay','attack']){
        const el=document.getElementById(id);el.value=0;el.dispatchEvent(new Event('input'))
      }
    })
    await page.click('#enable');await page.selectOption('#input','in')
    await page.waitForFunction(()=>document.getElementById('power').textContent==='AUDIO ON'&&
      document.getElementById('input').value==='in'&&
      document.getElementById('status').textContent.includes('MIDI ready')).catch(async err=>{
      console.error(await page.locator('#power,#status,#enable').allTextContents())
      throw err
    })
    await page.evaluate(s=>prepare(s),'('+tapSource.toString()+')()')
    const report=await page.evaluate(runWake,process.argv.includes('--wake'))
    console.log(JSON.stringify({engine,instrument:arg.includes('keys-solo.html')?'keys':arg.includes('bass.html')?'bass':'monotribe',browser:browser.version(),...(arg.includes('keys-solo.html')?{probe:'short dry gate'}:{}),...report}))
    assert.ok(report.inputs[0][0]>0,'MIDI was enabled before the first render block')
    if(process.argv.includes('--wake')){
      assert.equal(report.replacement.trial,9)
      assert.ok(report.resumeMs.concat(report.movingMs).every(n=>Number.isFinite(n)&&n>=0))
    }
    if(process.argv.includes('--observe'))return
    assert.equal(report.signals.length,32)
    report.signals.forEach(([type,frame],i)=>{
      assert.equal(type,i%2?'off':'on')
      assert.ok(frame>=report.inputs[i>>1][i%2])
      if(i)assert.ok(frame>report.signals[i-1][1])
    })
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
