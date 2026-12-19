// Synthetic project and output only. Never connect to a real MIDI device.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    await page.addInitScript(()=>{
      window.wire={sent:[],requests:0}
      const output={id:'test-output',name:'Synthetic',state:'connected',async open(){return this},
        send(bytes){wire.sent.push(bytes)},clear(){}}
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{
        wire.requests++
        return {inputs:new Map(),outputs:new Map([[output.id,output]])}
      }})
    })
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const read=fn=>page.evaluate(fn)
    const limit=n=>page.fill('#ccThinLimit',String(n))
    const view=v=>page.selectOption('#ccView',String(v))
    const status=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
    const info=s=>status('ccThinInfo',s)
    const state=()=>read(()=>JSON.stringify([p,undo,redo,localStorage.getItem(storageKey)]))
    await click('midi');await click('toAutomation')
    assert.ok(await page.isDisabled('#ccThin'))
    await read(()=>{
      change(()=>{
        p.chain='AB';p.chaining=true
        for(const [t,v] of [[0,0],[24000,0],[48000,1],[72000,2],[96000,1],[120000,0],
          [144123,100],[384000,100],[920000,5]])CCAutomation.put(p,1,74,t,v)
        CCAutomation.put(p,4,71,12000,76)
      })
    })
    await click('toAutomation')
    await view(1)
    const before=await state()
    await click('ccThin')
    await info('7 → 6 points in view · 1 removed · peak error 0')
    assert.ok(await page.isHidden('#ccPointTools'))
    assert.ok(await page.isHidden('#ccAudition'))
    for(const id of ['ccChannel','ccNumber','ccImport','ccLanes'])assert.ok(await page.isDisabled('#'+id))
    for(const v of ['',-1,1.5,128]){
      await limit(v)
      await info('whole number')
      assert.ok(await page.isDisabled('#ccThinKeep'))
      assert.ok(await page.isDisabled('#ccThinListen'))
    }
    await limit(1)
    await info('7 → 3 points')
    await info('peak error 1 at tick 72 (original 2, preview 1)')
    await page.locator('#ccPlot').press('Delete')
    await page.locator('#ccPlot').click()
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:850})
      assert.ok(await read(()=>['io','ccEditor','ccThinPanel'].every(id=>$(id).scrollWidth<=$(id).clientWidth+1)))
    }
    await view(2)
    await info('at least three')
    assert.ok(await page.isDisabled('#ccThinKeep'))
    await view(1)
    await info('7 → 3 points')
    await click('ccThinCancel')
    assert.equal(await state(),before)
    assert.deepEqual(await read(()=>[wire.requests,wire.sent]),[0,[]])
    await click('toLive');await click('grant')
    await page.selectOption('#midiOut','test-output')
    await page.check('#sendNotes');await page.check('#sendCC')
    await click('connect')
    await page.waitForFunction(()=>ports.output&&ports.controls)
    await click('toAutomation')
    await view(1)
    await click('ccSend')
    assert.ok(await page.isDisabled('#ccThin'))
    await click('ccSend')
    const baseline=await state()
    const edits=await read(()=>undo.length)
    const original=await read(()=>p.automation)
    await click('ccThin')
    assert.equal(await page.inputValue('#ccThinLimit'),'0')
    await limit(1)
    for(const button of ['ccThinOriginal','ccThinListen']){
      await click(button)
      await status('ccTakeInfo','Playing local')
      for(const id of ['ccThinLimit','ccView','ccThinKeep','ccThinCancel'])
        assert.ok(await page.isDisabled('#'+id),id)
      await click('ccThinStop')
      assert.equal(await state(),baseline)
    }
    await click('ccThinKeep')
    await status('ccInfo','Removed 4 points')
    const result=await read(()=>p.automation)
    assert.deepEqual(result[0].points,[[0,0],[48000,1],[144123,100],[384000,100],[920000,5]])
    assert.deepEqual(result[1],original[1])
    assert.deepEqual(await read(()=>[undo.length,StudioAutomation.armed,wire.sent]),[edits+1,false,[]])
    await page.keyboard.press('Escape')
    await click('undo')
    assert.deepEqual(await read(()=>p.automation),original)
    await click('redo')
    assert.deepEqual(await read(()=>p.automation),result)
    await click('midi');await click('toAutomation')
    const restored=await state()
    await click('ccThin')
    await info('No change')
    assert.ok(await page.isDisabled('#ccThinKeep'))
    await limit(127)
    await click('ccThinListen')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!StudioAutomation.armed)
    await click('midi');await click('toAutomation')
    assert.ok(await page.isHidden('#ccThinPanel'))
    assert.ok(await page.isVisible('#ccPointTools'))
    assert.equal(await state(),restored)
    await click('ccThin')
    await limit(127)
    await read(()=>CCAutomation.put(p,1,74,0,73))
    await click('ccThinKeep')
    await status('ccTakeInfo','destination changed')
    assert.equal(await read(()=>p.automation[0].points[0][1]),73)
    assert.deepEqual(await read(()=>wire.sent),[])
    assert.deepEqual(errors,[])
    console.log('CC thinning passed for bar limits, peak error, local listening, stale edits, undo, redo, close, four widths and no output')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
