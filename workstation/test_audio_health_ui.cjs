'use strict'
// Test the shared editor on muted Chromium. Only the private in-memory port exists.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
const target=process.argv[2]||'studio.html'
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:880,height:840}})
    const click=id=>page.click('#'+id),wait=fn=>page.waitForFunction(fn)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    page.setDefaultTimeout(11000)
    await page.addInitScript(()=>{
      const port={type:'output',id:'out',name:'Synthetic',state:'connected',connection:'closed',
        open(){this.connection='open';return Promise.resolve(this)},
        close(){this.connection='closed';return Promise.resolve(this)},
        send(bytes){wire.push([...bytes])},clear(){window.clears++}}
      window.wire=[];window.clears=0;window.outputPort=port
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({
        inputs:new Map(),outputs:new Map([['out',port]])})})
    })
    await page.goto(target.startsWith('https://')?target:pathToFileURL(target).href)
    const project=await page.evaluate(()=>JSON.stringify(p))
    const stopped=async()=>{
      await wait(()=>!ctx&&!playing&&!$('audioRecovery').hidden&&!recordPending)
      assert.deepEqual(await page.evaluate(()=>[!!clock,!!shown,write,ports.mode,!!ports.output,!!ports.input,frames.length]),[false,false,false,'internal',false,false,0])
      assert.equal(await page.evaluate(()=>JSON.stringify(p)),project)
    }
    const restore=async()=>{
      await click('restoreAudio')
      await wait(()=>$('audioRecovery').hidden&&ctx?.state==='running')
      assert.deepEqual(await page.evaluate(()=>[playing,!!ports.output,!!recorder.active]),[false,false,false])
    }
    await click('midi')
    await click('toLive')
    await click('grant')
    await page.selectOption('#midiOut','out')
    await page.check('#sendNotes')
    await page.selectOption('#sync','send')
    await click('connect')
    await wait(()=>!!ports.output)
    await page.evaluate(()=>$('io').close())
    await page.evaluate(()=>$('clickOn').click())
    await click('write')
    await click('play')
    await wait(()=>playing&&wire.some(m=>m[0]===250))
    await page.evaluate(()=>{
      ports.buses[0].sent.set(119,-500)
      document.dispatchEvent(new Event('freeze'))
    })
    assert.ok(await page.evaluate(()=>wire.some(m=>m[0]===128&&m[1]===119)))
    await page.evaluate(()=>{$('clickOn').click();$('clickOn').click()})
    await stopped()
    assert.ok(await page.evaluate(()=>wire.some(m=>m[0]===252)&&clears>0&&outputPort.connection==='closed'))
    const count=await page.evaluate(()=>wire.length)
    await click('play')
    await wait(()=>!$('play').disabled)
    await stopped()
    await restore()
    await click('rec')
    await wait(()=>playing&&recorder.chunks?.length>=3)
    await page.evaluate(()=>ctx.suspend())
    await stopped()
    assert.match(await page.textContent('#takeKind'),/partial/)
    const [file]=await Promise.all([page.waitForEvent('download'),click('wav')])
    const raw=await readFile(await file.path())
    assert.match(file.suggestedFilename(),/-partial\.wav$/)
    assert.ok(raw.length>44&&raw.readUInt32LE(40)===raw.length-44)
    const prior=await page.getAttribute('#wav','href')
    await restore()
    await click('play')
    await wait(()=>playing)
    await page.evaluate(()=>ctx.close())
    await stopped()
    await restore()
    await page.evaluate(()=>{
      recorder.prepare=()=>Promise.resolve()
      recorder.start=()=>new Promise(()=>{window.atArm=true})
      $('rec').click()
    })
    await wait(()=>recordPending&&window.atArm)
    await page.evaluate(()=>suspendStudio('System sleep interrupted Studio.'))
    await stopped()
    assert.equal(await page.getAttribute('#wav','href'),prior)
    await restore()
    await click('play')
    await wait(()=>playing)
    await page.evaluate(()=>health.check(performance.now()+6000))
    await stopped()
    await page.setViewportSize({width:360,height:780})
    assert.ok(await page.evaluate(()=>$('audioRecovery').scrollWidth<=$('audioRecovery').clientWidth+1))
    if(process.env.STUDIO_RECOVERY_SCREEN)await page.locator('#audioRecovery').screenshot({path:process.env.STUDIO_RECOVERY_SCREEN})
    await restore()
    await click('play')
    await wait(()=>playing&&shown)
    await click('stop')
    assert.equal(await page.evaluate(()=>wire.length),count)
    // On wake a key or Play can arrive before the periodic health poll.
    assert.equal(await page.evaluate(()=>{
      const before=ports.stats.rx
      health.lastUpdate-=6100
      ports.receive([0x90,70,110],performance.now())
      return ports.stats.rx-before
    }),0)
    await stopped()
    await restore()
    assert.equal(await page.evaluate(()=>{
      let sent=false
      ports.start=()=>{sent=true}
      health.lastUpdate-=6100
      start()
      return sent
    }),false)
    await stopped()
    assert.deepEqual(errors,[])
    console.log('Freeze, synthetic MIDI stop, explicit restore, partial WAV, closed device, cancelled recording start and stale clock passed.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
