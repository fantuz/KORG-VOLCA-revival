// Muted reference audio. The only available MIDI output is a synthetic port.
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
      const output={id:'test-output',name:'Synthetic',state:'connected',async open(){return this},
        send(bytes){wire.sent.push(bytes)},clear(){}}
      window.wire={sent:[],requests:0}
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{
        wire.requests++
        return {inputs:new Map(),outputs:new Map([[output.id,output]])}
      }})
    })
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const read=fn=>page.evaluate(fn)
    const fill=(id,v)=>page.fill('#cc'+id,String(v))
    const add=async(t,v)=>{await fill('Tick',t);await fill('Value',v);await click('ccAdd')}
    const windowTicks=async(a,b)=>{await fill('MergeFrom',a);await fill('MergeTo',b)}
    const wait=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
    const state=()=>read(()=>JSON.stringify([p,undo,redo,localStorage.getItem(storageKey)]))
    await click('midi');await click('toAutomation')
    await add(0,23);await add(96,65);await add(192,89)
    const before=await state()
    await click('ccCompare')
    await add(96,0);await add(120.123,106);await add(192,2)
    await click('ccTakeA')
    await add(0,33);await add(110,41)
    await click('ccTakeB')
    await click('ccMerge')
    assert.equal(await page.inputValue('#ccMergeTo'),'384')
    assert.ok(await page.isHidden('#ccPointTools'))
    await windowTicks(96,192)
    await wait('ccMergeInfo','1 added · 1 removed · 1 replaced')
    await windowTicks(100.001,122.002)
    await wait('ccMergeEdges','held 0 at tick 100.001')
    await wait('ccMergeEdges','value 41 at tick 122.002')
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:850})
      assert.ok(await read(()=>['io','ccMergePanel'].every(id=>$(id).scrollWidth<=$(id).clientWidth+1)))
    }
    await page.selectOption('#ccMergeBase','original')
    await wait('ccMergeEdges','value 65')
    await fill('MergeTo',100.001)
    assert.ok(await page.isDisabled('#ccMergeKeep'))
    assert.ok(await page.isDisabled('#ccMergeListen'))
    await click('ccMergeView')
    assert.equal(await page.inputValue('#ccMergeFrom'),'0')
    await windowTicks(10,20)
    await wait('ccMergeWarning','already matches')
    assert.ok(await page.isDisabled('#ccMergeKeep'))
    await click('ccMergeCancel')
    await wait('ccTakeDiff','3 changed')
    assert.equal(await state(),before)
    assert.deepEqual(await read(()=>[wire.requests,wire.sent]),[0,[]])
    await click('ccDiscardTakes')
    await click('toLive');await click('grant')
    await page.selectOption('#midiOut','test-output')
    await page.check('#sendNotes');await page.check('#sendCC')
    await click('connect')
    await page.waitForFunction(()=>ports.output&&ports.controls)
    await click('toAutomation')
    const baseline=await state()
    const edits=await read(()=>undo.length)
    await click('ccCompare')
    await add(96,0);await add(120.123,106);await add(192,2)
    await click('ccTakeA');await add(110,41);await add(0,33)
    await click('ccTakeB')
    await click('ccMerge')
    await windowTicks(100.001,122.002)
    await click('ccMergeListen')
    await wait('ccTakeInfo','Playing')
    for(const id of ['ccView','ccMergeKeep','ccMergeBase','ccMergeFrom','ccMergeCancel']){
      assert.ok(await page.isDisabled('#'+id),id)
    }
    await click('ccMergeStop')
    assert.equal(await state(),baseline)
    await click('ccMergeKeep')
    await wait('ccInfo','Kept B')
    assert.deepEqual(await read(()=>p.automation[0].points),
      [[0,33],[96000,65],[100001,0],[120123,106],[122002,41],[192000,89]])
    assert.deepEqual(await read(()=>[undo.length,StudioAutomation.armed,wire.sent]),[edits+1,false,[]])
    await page.keyboard.press('Escape')
    await click('undo')
    assert.deepEqual(await read(()=>p.automation[0].points),[[0,23],[96000,65],[192000,89]])
    await click('redo')
    assert.equal(await read(()=>p.automation[0].points.length),6)
    await click('midi');await click('toAutomation')
    const restored=await state()
    await click('ccCompare');await add(0,102);await click('ccMerge')
    await click('ccMergeListen')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!StudioAutomation.armed)
    await click('midi');await click('toAutomation')
    assert.ok(await page.isHidden('#ccPair'))
    assert.ok(await page.isVisible('#ccPointTools'))
    assert.equal(await state(),restored)
    assert.deepEqual(await read(()=>wire.sent),[])
    assert.deepEqual(errors,[])
    console.log('Take merging passed for range edges, conflicts, four widths, preview, cancel, undo, redo, close and no output')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
