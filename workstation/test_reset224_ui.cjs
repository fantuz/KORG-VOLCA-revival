'use strict'
// Synthetic events only. All data stays in an isolated, muted browser.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const file=pathToFileURL(process.argv[2]||'studio.html').href
async function one(browser,reason,prepared,run){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  try{
    await page.goto(file)
    await page.evaluate(()=>{
      project(StudioBenchmark.denseFixture())
      setTimingMode('live')
      window.original=JSON.stringify(p)
      window.accesses=0
      const url=URL.createObjectURL.bind(URL)
      URL.createObjectURL=blob=>{
        const href=url(blob)
        window.saved={blob,href}
        return href
      }
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.accesses++;throw Error('Unexpected access')}})
      $('rec').addEventListener('click',()=>window.clicked=performance.now(),{capture:true,once:true})
    })
    const prepare=async()=>{
      await page.evaluate(()=>$('prepareTake').click())
      await page.waitForFunction(()=>!$('prepareTake').disabled)
      return page.textContent('#prepareStatus')
    }
    if(reason==='writer'){
      await page.evaluate(async()=>{
        await audio()
        const aw=ctx.audioWorklet
        const load=aw.addModule.bind(aw)
        aw.addModule=async(...args)=>{
          aw.addModule=load
          throw Error('Simulated writer failure')
        }
      })
      assert.match(await prepare(),/Simulated writer failure/)
      assert.equal(await page.evaluate(()=>!recorder.module&&!recorder.active&&!recorder.node),true)
    }else{
      assert.match(await prepare(),/^Prepared in/)
      await page.evaluate(reason=>{
        window.prior=ctx
        if(reason==='device'){
          navigator.mediaDevices.dispatchEvent(new Event('devicechange'))
          if($('deviceNotice').hidden||!$('prepareStatus').textContent.includes('Device list changed'))throw Error('Notice missing')
          $('resetDevice').click()
        }else{
          document.dispatchEvent(new Event('freeze'))
          document.dispatchEvent(new Event('resume'))
        }
        if(ctx||$('audioRecovery').hidden)throw Error('Expected suspended audio')
        $('restoreAudio').click()
      },reason)
      await page.waitForFunction(()=>$('audioRecovery').hidden&&ctx!==window.prior&&ctx?.state==='running')
    }
    let prepMs=null
    if(prepared){
      const ready=await prepare()
      assert.match(ready,/^Prepared in/)
      prepMs=Number(ready.match(/\d+/)[0])
    }
    assert.equal(await page.evaluate(()=>playing||!!takeURL||!!recorder.node||!!recorder.active),false)
    await page.click('#rec')
    await page.waitForFunction(()=>playing&&recorder.firstSignal)
    await page.click('#stop')
    await page.waitForSelector('#take:visible')
    const r=await page.evaluate(async()=>{
      if(saved.href!==$('wav').href)throw Error('Missing WAV')
      const bytes=await saved.blob.arrayBuffer()
      const samples=new Int16Array(bytes,44)
      const first=Math.floor(samples.findIndex(s=>Math.abs(s)>=66)/2)
      return {onset:TakeRecorder.firstMs(recorder.firstSignal,ctx.sampleRate),sample:recorder.firstSignal.sample,
        first,lead:timing.startLead,target:timing.lastStartup.targetMs,trace:timing.gateTrace,
        label:!$('takeWait').hidden&&$('takeWait').textContent.includes('First positive'),
        unchanged:JSON.stringify(p)===original&&accesses===0}
    })
    assert.equal(r.first,r.sample)
    assert.ok(r.onset>0&&r.first>=128&&r.label&&r.unchanged)
    assert.equal(r.lead,.044)
    assert.equal(r.target,40)
    assert.deepEqual(errors,[])
    console.log('Record reset '+JSON.stringify({reason,run,prepared,prepMs,...r}))
  }finally{await page.close()}
}
async function mutex(browser){
  const page=await browser.newPage({offline:true,serviceWorkers:'block'})
  try{
    await page.goto(file)
    await page.evaluate(async()=>{
      const prepare=$('prepareTake')
      const load=AudioWorklet.prototype.addModule
      AudioWorklet.prototype.addModule=async function(...args){
        await new Promise(res=>window.release=res)
        return load.apply(this,args)
      }
      prepare.click()
      if(!preparingTake)throw Error('Expected pending preparation')
      for(const id of ['tcLongRun','runTiming','checkOutput'])$(id).click()
      if($('runTiming').disabled||!$('tcLongCancel').hidden||!$('cancelTiming').hidden)
        throw Error('Started a timing check during preparation')
      $('cancelPrepare').click()
      window.release()
    })
    await page.waitForFunction(()=>!preparingTake)
    await page.evaluate(()=>{
      $('tcLongRun').click()
      if(!$('runTiming').disabled)throw Error('Missing lock')
      $('prepareTake').click()
      if(preparingTake||!$('prepareStatus').textContent.includes('active timing check'))throw Error('Expected refusal')
      $('tcLongCancel').click()
    })
    await page.waitForFunction(()=>!$('runTiming').disabled)
  }finally{await page.close()}
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    await mutex(browser)
    for(let run=0;run<(process.argv.includes('--study')?8:2);run++)
      for(const reason of ['device','writer','freeze'])await one(browser,reason,'01101001'[run]==='1',run+1)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
