'use strict'
// Muted, offline. Hold the actual writer registration to exercise cancellation.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:390,height:844}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    await page.evaluate(()=>{
      project(StudioBenchmark.denseFixture())
      setTimingMode('live')
      window.beforePrep=JSON.stringify(p)
      window.loads=window.midiAccesses=window.takeStarts=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.midiAccesses++;throw Error('Unexpected MIDI access')}})
      const original=AudioWorklet.prototype.addModule
      AudioWorklet.prototype.addModule=async function(url,...args){
        if(decodeURIComponent(url).includes('set-writer')){
          if(++window.loads===1)await new Promise(resolve=>window.releaseWriter=resolve)
        }
        return original.call(this,url,...args)
      }
      const arm=TakeRecorder.prototype.start
      TakeRecorder.prototype.start=function(...args){window.takeStarts++;return arm.apply(this,args)}
    })
    const open=async()=>{
      await page.click('#midi')
      await page.click('#toTest')
      if(!await page.locator('#takePrep').evaluate(e=>e.open))await page.click('#takePrep summary')
    }
    const check=async pattern=>{
      await page.waitForFunction(()=>!$('prepareTake').disabled)
      assert.match(await page.textContent('#prepareStatus'),pattern)
    }
    await open()
    await page.evaluate(()=>{write=true})
    await page.click('#prepareTake')
    await check(/Overdub/)
    assert.equal(await page.evaluate(()=>!!ctx),false)
    await page.evaluate(()=>{write=false})
    await page.click('#prepareTake')
    await page.waitForFunction(()=>window.releaseWriter)
    await page.click('#cancelPrepare')
    await check(/canceled/)
    await page.evaluate(()=>{window.releaseWriter()})
    await page.click('#prepareTake')
    await check(/^Prepared in \d+ ms/)
    assert.deepEqual(await page.evaluate(()=>[ctx.state,!!recorder.node,!!takeURL,playing,JSON.stringify(p)===beforePrep,loads,takeStarts,midiAccesses]),
      ['running',false,false,false,true,1,0,0])
    await page.keyboard.press('Escape')
    await page.click('#rec')
    await page.waitForFunction(()=>playing&&recorder.active&&timing.openingStep)
    assert.deepEqual(await page.evaluate(()=>[timing.lastStartup.targetMs,timing.startLead,loads,takeStarts]),[40,.044,1,1])
    await page.waitForTimeout(260)
    await page.click('#stop')
    await page.waitForSelector('#take:visible')
    await page.evaluate(()=>{window.kept=takeURL})
    await open()
    await page.click('#prepareTake')
    await check(/^Prepared in \d+ ms/)
    assert.deepEqual(await page.evaluate(()=>[takeURL===kept,!!recorder.active,playing,loads,takeStarts,midiAccesses]),[true,false,false,1,1,0])
    await page.evaluate(()=>suspendStudio('test interruption'))
    assert.match(await page.textContent('#prepareStatus'),/restoring audio/)
    assert.deepEqual(errors,[])
    console.log('Prepare recording passed. Refused Overdub, canceled and retried writer load, retained an existing WAV and invalidated readiness after interruption.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
