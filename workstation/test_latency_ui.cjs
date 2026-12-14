// Isolated, muted Edge. No real MIDI discovery or external audio.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')

async function main(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER==='chromium'?undefined:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const file=process.argv[2]||path.join(__dirname,'index.html')
    const page=await browser.newPage()
    const errors=[]
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.portRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{portRequests++;throw Error('Unexpected MIDI discovery')}})
    })
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    assert.equal(await page.evaluate(()=>timing.mode),'balanced')

    // Stop must invalidate pending audio initialization and a pending recording.
    for(const button of ['play','rec']){
      await page.evaluate(id=>{$(id).click();$('stop').click()},button)
      await page.waitForFunction(()=>!recordPending&&!$('play').disabled&&!$('rec').disabled)
      assert.ok(await page.evaluate(()=>!playing&&!recorder.active&&!frames.length&&clock===null))
    }
    await page.click('#midi')
    const mode=page.locator('#latencyMode')
    await mode.selectOption('live')
    assert.equal(await page.evaluate(()=>timing.mode),'live')
    await page.click('#io .close')
    await page.evaluate(()=>{
      window.sent=[]
      const port={id:'probe',state:'connected',send:(data,time)=>sent.push([data[0],time]),clear:()=>{}}
      ports.access={inputs:new Map(),outputs:new Map([[port.id,port]])}
      ports.connect('',port.id,'send',true)
      p=Score.make();p.scenes[0][0].steps[0].note=48
      p.scenes[0][1].steps[0].note=43
      render()
    })
    await page.click('#play')
    await page.waitForFunction(()=>playing&&shown!==null)
    const log=await page.evaluate(()=>sent)
    const start=log.find(([cmd])=>cmd===0xfa)[1]
    for(const cmd of [0xf8,0x90,0x91])assert.equal(log.find(([status])=>status===cmd)[1],start)
    assert.equal(await page.evaluate(()=>setTimingMode('balanced')),false)
    assert.equal(await page.evaluate(()=>timing.mode),'live')
    // Simulate a delayed callback without putting a busy loop on the host.
    const after=await page.evaluate(()=>{
      clearInterval(timer)
      const before=timing.restarts
      sent.length=0
      when=ctx.currentTime-1
      schedule()
      return [timing.restarts-before,timing.horizon,sent.filter(([cmd])=>cmd===0xf8).length]
    })
    assert.deepEqual([after[0],after[2]],[1,6])
    assert.ok([.075,.112].includes(after[1]))
    await page.click('#stop')
    assert.ok(await page.evaluate(()=>!playing&&!frames.length&&!ports.sent.size&&sent.some(([cmd])=>cmd===0xfc)))
    await page.click('#midi')
    await page.waitForFunction(()=>$('timingStatus').textContent.includes('late steps'))
    await mode.selectOption('stage')
    assert.equal(await page.evaluate(()=>timing.mode),'stage')
    await page.click('#io .close')
    // Pause before the first scheduled note. Queued MIDI should be cleared,
    // and resume should cue the unheard first step instead of skipping it.
    const stage=await page.evaluate(()=>{
      const out=ports.access.outputs.get('probe')
      let clears=0
      out.clear=()=>{clears++}
      sent.length=0
      start()
      const queued=frames.length,lead=timing.startLead
      const at=sent.find(([cmd])=>cmd===0xfa)[1]
      const sync=[0xf8,0x90,0x91].every(cmd=>sent.find(([s])=>s===cmd)?.[1]===at)
      const future=sent.some(([cmd,t])=>cmd===0xf8&&t>at+150)
      halt(false)
      const paused=[clock.step,frames.length,ports.sent.size,clears]
      start()
      const resumed=[frames[0].step,timing.startLead]
      halt(true)
      return {queued,lead,sync,future,paused,resumed,clears,
        clean:!playing&&!clock&&!frames.length&&!ports.sent.size&&sent.at(-1)[0]===0xfc}
    })
    assert.ok(stage.queued>=3&&stage.queued<=4&&stage.sync&&stage.future&&stage.clean)
    assert.equal(stage.lead,.1)
    assert.ok(stage.paused[3]>0&&stage.clears>stage.paused[3])
    assert.deepEqual(stage.paused.slice(0,3),[0,0,0])
    assert.deepEqual(stage.resumed,[0,.1])
    await page.click('#midi')
    await mode.selectOption('balanced')
    assert.equal(await page.evaluate(()=>timing.mode),'balanced')
    assert.equal(await page.evaluate(()=>portRequests),0)
    assert.deepEqual(errors,[])
    console.log('Pending stop, timing profiles, shared MIDI timestamps, scheduler stall and transport release passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
