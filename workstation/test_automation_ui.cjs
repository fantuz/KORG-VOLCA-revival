// A muted browser and synthetic MIDI only. No device or port permissions.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')

function fake(){
  const input={id:'in',state:'connected',async open(){return this}}
  const output={id:'out',state:'connected',async open(){return this},
    send(bytes,time){wire.sent.push({bytes,time})},clear(){wire.clears++}}
  const access={inputs:new Map([['in',input]]),outputs:new Map([['out',output]])}
  window.wire={input,output,access,requests:0,clears:0,sent:[],
    receive(data,timeStamp){input.onmidimessage({data,timeStamp})}}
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
    page.setDefaultTimeout(10000)
    await page.addInitScript(fake)
    const file=process.argv[2]||path.join(__dirname,'../studio.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const click=id=>page.locator('#'+id).click()
    const read=fn=>page.evaluate(fn)
    await click('midi');await click('toAutomation')
    assert.equal(await read(()=>wire.requests),0)
    assert.ok(await page.isDisabled('#ccArm'))
    assert.ok(await page.isDisabled('#ccSend'))
    assert.equal(await read(()=>$('io').scrollWidth<=$('io').clientWidth+1),true)
    await page.locator('#ccPlot').click({position:{x:85,y:60}})
    await page.locator('#ccPlot').press('ArrowUp')
    assert.equal(await read(()=>p.automation[0].points[0][1]),83)
    await page.fill('#ccTick','12.375');await page.fill('#ccValue','73')
    await click('ccMove')
    assert.deepEqual(await read(()=>p.automation[0].points),[[12375,73]])
    await click('ccDelete')
    assert.equal(await read(()=>p.automation),undefined)
    await click('toLive');await click('grant')
    await page.selectOption('#midiIn','in');await page.selectOption('#inputChannel','16')
    await page.selectOption('#midiOut','out')
    await page.check('#sendNotes');await page.check('#sendCC')
    await page.locator('details').filter({has:page.locator('#channelMap')}).locator('summary').click()
    await page.selectOption('#route1','16')
    await click('connect')
    await page.waitForFunction(()=>ports.input&&ports.controls)
    await click('toAutomation')
    await page.selectOption('#ccNumber','1')
    await click('ccArm')
    const before=await read(()=>undo.length)
    await click('ccPlay')
    await page.waitForFunction(()=>wire.sent.some(e=>e.bytes[0]===0x9f))
    const recorded=await read(()=>{
      const start=wire.sent.find(e=>e.bytes[0]===0x9f).time
      const send=(ch,cc,v,t)=>wire.receive([ch,cc,v],start+t)
      send(0xb0,1,19,10);send(0xbf,7,59,12);send(0xbf,1,10,-8)
      send(0xbf,1,1,25);send(0xbf,1,91,75);send(0xbf,1,92,75)
      return [p.automation,undo.length,wire.sent.some(e=>e.bytes[0]===0xbf&&e.bytes[1]===1)]
    })
    assert.deepEqual(recorded,[[{channel:1,cc:1,points:[[4800,1],[14400,92]]}],before+1,false])
    await click('ccStop')
    assert.deepEqual(await read(()=>JSON.parse(localStorage.getItem(storageKey)).automation),recorded[0])
    assert.equal(await read(()=>StudioAutomation.armed),false)
    await read(()=>{wire.sent.length=0})
    await click('ccSend');await click('ccPlay')
    await page.waitForFunction(()=>wire.sent.some(e=>e.bytes[0]===0x9f))
    const played=await read(()=>{
      const start=wire.sent.find(e=>e.bytes[0]===0x9f).time
      return wire.sent.filter(e=>e.bytes[0]===0xbf&&e.bytes[1]===1)
        .slice(0,2).map(e=>[e.bytes[2],Math.round(e.time-start)])
    })
    assert.deepEqual(played,[[1,25],[92,75]])
    await click('ccStop')
    assert.ok(await read(()=>wire.clears>=2&&!StudioAutomation.armed))
    await click('ccArm')
    await read(()=>{wire.input.state='disconnected';wire.access.onstatechange({port:wire.input})})
    assert.ok(await read(()=>!StudioAutomation.armed&&!ports.input&&$('ccArm').disabled))
    await page.keyboard.press('Escape')
    await click('undo')
    assert.equal(await read(()=>p.automation),undefined)
    await click('redo')
    assert.deepEqual(await read(()=>p.automation),recorded[0])
    assert.deepEqual(errors,[])
    console.log('Mobile editing, mapped CC timestamp capture, no echo, draft, undo, playback, Stop and unplug passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
