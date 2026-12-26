'use strict'
// Muted, no hardware ports. Exercise the real timing dialog on a narrow screen.
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const errors=[]
  try{
    const target=process.argv[2]||'studio.html',remote=target.startsWith('https://')
    const page=await browser.newPage({offline:!remote,serviceWorkers:'block',viewport:{width:390,height:844}})
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.attempts=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.attempts++;throw Error('Unexpected MIDI')}})
    })
    await page.goto(remote?target:pathToFileURL(target).href)
    const setup=()=>page.evaluate(()=>{
      window.confirm=()=>true
      if(!project(StudioBenchmark.denseFixture()))throw Error('Missing fixture')
      setTimingMode('live')
      window.beforeWarm=JSON.stringify(p)
      window.loads=0
      const load=AudioWorklet.prototype.addModule
      AudioWorklet.prototype.addModule=function(...args){window.loads++;return load.apply(this,args)}
    })
    await setup()
    const open=async()=>{
      await page.click('#midi')
      await page.click('#toTest')
      if(!await page.locator('#playPrep').evaluate(e=>e.open))await page.click('#playPrep summary')
    }
    const warm=async()=>{
      await page.click('#warmPlay')
      await page.waitForFunction(()=>playWarm?.ready)
      assert.match(await page.innerText('#warmStatus'),/^Ready in \d+ ms.+First positive clock reading/)
      assert.equal(await page.evaluate(()=>!!voices.reserve),true)
      assert.ok(await page.evaluate(()=>recorder.bus===monitorBus&&monitorBus.gain.value===1&&
        meter instanceof AnalyserNode&&meter!==monitorBus))
      assert.deepEqual(await page.evaluate(()=>[ctx.currentTime>=.060,!!recorder.node,playing,!!takeURL,loads,attempts,JSON.stringify(p)===beforeWarm,!!timing.openingStep]),[true,false,false,false,0,0,true,false])
    }
    await open()
    assert.equal(await page.evaluate(()=>!!ctx),false)
    for(const key of ['write','opening','timing']){
      await page.evaluate(key=>{
        if(key==='write')write=true
        if(key==='opening')ports.opening=true
        if(key==='timing')$('runTiming').disabled=true
        $('warmPlay').click()
        write=ports.opening=$('runTiming').disabled=false
      },key)
      assert.match(await page.innerText('#warmStatus'),/Overdub/)
      assert.equal(await page.evaluate(()=>!!ctx),false)
    }
    // Cancel in the very same task while resume is pending.
    await page.evaluate(()=>{$('warmPlay').click();window.abandoned=ctx;$('releasePlay').click()})
    await page.waitForFunction(()=>abandoned.state==='closed')
    assert.equal(await page.evaluate(()=>!!ctx||!!health||!!playWarm||!$('audioRecovery').hidden),false)
    await warm()
    await page.evaluate(()=>window.firstWarm=ctx)
    await page.click('#releasePlay')
    await page.waitForFunction(()=>firstWarm.state==='closed')
    assert.equal(await page.evaluate(()=>!!ctx||!!playWarm||!!health||!$('audioRecovery').hidden),false)
    await warm()
    await page.evaluate(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
    assert.equal(await page.evaluate(()=>!!ctx||!!playWarm||!$('audioRecovery').hidden),false)
    assert.match(await page.innerText('#warmStatus'),/Device list changed/)
    await warm()
    // A last-minute mute changes density without releasing the warmed output.
    await page.evaluate(()=>{for(const lane of p.mix.slice(1))lane.mute=true;applyMix()})
    await page.keyboard.press('Escape')
    await page.click('#play')
    await page.waitForFunction(()=>playing&&timing.openingStep)
    assert.equal(await page.evaluate(()=>timing.startLead),.024)
    await page.click('#stop')
    await page.reload()
    await setup()
    await open()
    await warm()
    await page.evaluate(()=>window.accepted=ctx)
    await page.keyboard.press('Escape')
    await page.click('#play')
    await page.waitForFunction(()=>playing&&timing.openingStep)
    assert.deepEqual(await page.evaluate(()=>{
      $('releasePlay').click()
      return [ctx===accepted,playWarm===null,timing.lastStartup.policy,timing.startLead===(timing.quickChord ? .036 : .044),timing.lastStartup.targetMs,!!recorder.active,loads,attempts]
    }),[true,true,'warm',true,60,false,0,0])
    await page.click('#stop')
    await open()
    await page.click('#warmPlay')
    assert.match(await page.innerText('#warmStatus'),/already open/)
    await page.evaluate(()=>suspendStudio('test interruption'))
    await page.click('#warmPlay')
    assert.match(await page.innerText('#warmStatus'),/Restore audio/)
    assert.equal(await page.evaluate(()=>!!ctx||!!playWarm||$('audioRecovery').hidden),false)
    assert.deepEqual(errors,[])
    console.log('Warm Play passed. Guarded activation, cancellation, release, device change, Play handoff, interruption, no MIDI, writer or project change.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
