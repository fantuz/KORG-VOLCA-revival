// Muted Chromium. Simulate a single output and refuse real port discovery.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')

function fake(){
  const output={id:'out',name:'Test surface',state:'connected',async open(){return this},
    send(bytes,time){wire.sent.push({bytes,time})},clear(){wire.clears++}}
  const access={inputs:new Map(),outputs:new Map([['out',output]])}
  window.wire={output,access,requests:0,clears:0,sent:[]}
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
    if(options?.sysex!==false)throw Error('Unexpected SysEx')
    wire.requests++
    return access
  }})
}
async function main(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER==='chromium'?undefined:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(12000)
    await page.addInitScript(fake)
    const file=process.argv[2]||path.join(__dirname,'../studio.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const click=id=>page.locator('#'+id).click()
    const read=fn=>page.evaluate(fn)
    const stopped=()=>page.waitForFunction(()=>!StudioAutomation.armed)
    await click('midi');await click('toAutomation')
    for(const [tick,value] of [[0,20],[8,50],[96,70],[192,90]]){
      await page.fill('#ccTick',String(tick));await page.fill('#ccValue',String(value))
      await click('ccAdd')
    }
    const baseline=await read(()=>[p.automation,undo.length])
    await page.click('#ccAudition summary')
    // The browser dispatches the details toggle after the summary click.
    await page.waitForFunction(()=>document.getElementById('ccMeanings').textContent.length>0)
    assert.match(await page.textContent('#ccMeanings'),/Bass unassigned.*Keys unassigned/)
    await page.selectOption('#ccNumber','44')
    assert.match(await page.textContent('#ccMeanings'),/Bass VCO 2 pitch.*Keys Cutoff/)
    assert.equal(await page.inputValue('#ccTarget'),'44')
    await page.selectOption('#ccLanes','1-74')
    assert.equal(await page.inputValue('#ccTarget'),'')
    await page.fill('#ccFrom','8');await page.fill('#ccTo','8')
    assert.ok(await page.isDisabled('#ccListen'))
    await click('ccUseView')
    assert.equal(await page.inputValue('#ccFrom'),'0')
    await page.fill('#ccFrom','4');await page.fill('#ccTo','96')
    assert.match(await page.textContent('#ccRange'),/2 values including/)
    await page.selectOption('#ccProfile','keys')
    await page.selectOption('#ccTarget','44')
    assert.ok(await page.isDisabled('#ccArmRange'))
    assert.ok(await read(()=>$('io').scrollWidth<=$('io').clientWidth+1))
    await click('ccListen')
    await stopped()
    assert.match(await page.textContent('#ccRangeInfo'),/finished/)
    assert.deepEqual(await read(()=>[wire.requests,wire.sent.length]),[0,0])

    await page.setViewportSize({width:1280,height:850})
    await click('toLive');await click('grant')
    await page.selectOption('#midiOut','out')
    await page.check('#sendNotes');await page.check('#sendCC')
    await page.locator('details').filter({has:page.locator('#channelMap')}).locator('summary').click()
    await page.selectOption('#route1','16')
    await click('connect')
    await page.waitForFunction(()=>ports.controls)
    await click('toAutomation')
    assert.match(await page.textContent('#ccMapping'),/Ch 16 .*CC 44.*Cutoff.*Test surface/)
    await page.selectOption('#ccProfile','bass')
    assert.ok(await page.isDisabled('#ccArmRange'))
    await page.selectOption('#ccTarget','48')
    await click('ccArmRange')
    for(const id of ['ccPlay','ccNumber','ccTarget','ccImport','ccListen','ccSend','ccTo'])
      assert.ok(await page.isDisabled('#'+id),id+' should be locked')
    assert.deepEqual(await read(()=>wire.sent),[])
    await click('ccPlayRange')
    await stopped()
    const sent=await read(()=>wire.sent)
    assert.deepEqual(sent.map(e=>e.bytes),[[0xbf,48,20],[0xbf,48,50]])
    assert.ok(Math.abs(sent[1].time-sent[0].time-4*500/96)<1e-4)
    assert.ok(await page.isDisabled('#ccPlayRange'))
    await click('ccUseView')
    await page.fill('#ccFrom','4')
    await click('ccArmRange')
    await read(()=>{$('ccPlayRange').click();$('ccStopRange').click()})
    assert.deepEqual(await read(()=>[StudioAutomation.armed,wire.clears,wire.sent.length]),[false,1,4])
    await click('ccArmRange')
    await page.selectOption('#route1','15')
    assert.ok(await read(()=>!StudioAutomation.armed&&$('ccArmRange').disabled))
    await click('connect')
    await page.waitForFunction(()=>ports.channels[0]===15)
    await click('ccArmRange')
    await page.keyboard.press('Escape')
    await stopped()
    await click('midi');await click('toAutomation')
    await click('ccArmRange')
    await read(()=>{wire.output.state='disconnected';wire.access.onstatechange({port:wire.output})})
    assert.deepEqual(await read(()=>[StudioAutomation.armed,ports.output,wire.sent.length]),[false,null,4])
    assert.deepEqual(await read(()=>[p.automation,undo.length]),baseline)
    assert.deepEqual(errors,[])
    console.log('Bass and Keys chart preview, mobile reference tone, selected CC range, stop, route edit, close and unplug passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
