// Run against source, the desktop bundle, or Pages. Never expose real MIDI ports.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

function mockMidi(){
  const access={inputs:new Map(),outputs:new Map()}
  window.wire={calls:0,opened:[],closed:[],sent:[],cleared:[],
    unplug(id){
      const port=access.outputs.get(id)
      port.state='disconnected'
      access.outputs.delete(id)
      access.onstatechange({port})
    }}
  for(const id of ['a','b'])access.outputs.set(id,{
    id,type:'output',name:'Studio Bus '+id.toUpperCase(),state:'connected',connection:'closed',
    async open(){wire.opened.push(id);this.connection='open';return this},
    async close(){wire.closed.push(id);this.connection='closed';return this},
    clear(){wire.cleared.push(id)},
    send(bytes,time){
      if(this.connection!=='open'||this.state!=='connected')throw Error('Output unavailable')
      wire.sent.push({id,bytes:[...bytes],time})
    }
  })
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
    if(options?.sysex!==false)throw Error('Unexpected SysEx request')
    wire.calls++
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
    await page.addInitScript(mockMidi)
    const file=process.argv[2]||path.join(__dirname,'../studio.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const click=id=>page.locator(id).click(),select=(id,value)=>page.selectOption(id,String(value))
    const read=fn=>page.evaluate(fn)
    const rows=page.locator('#extraOutputs .extraOut')
    const sample=rows.nth(0),synth=rows.nth(1)
    async function check(set){
      await click(set?'#checkSet':'#checkSong')
      await page.waitForFunction(()=>$('cancelScan').hidden)
      const status=await page.innerText('#rigStatus')
      assert.match(status,set?/3 songs · 23 bars · 549 notes/:/1 song · 1 bar · /)
      return status
    }
    async function mobile(){
      const overflow=await read(()=>[document.documentElement,...document.querySelectorAll(
        '#io,#routes,.routeGrid,#extraOutputs,.extraOut,.extraFields,#rigResults')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]))
      assert.deepEqual(overflow,[],'MIDI layout exceeds the 360px viewport '+JSON.stringify(overflow))
    }
    await click('#openSets')
    await click('#setDemo')
    assert.equal(await page.locator('#setRows li').count(),3)
    await page.fill('#setQuery','Cloud')
    assert.equal(await page.locator('#setRows li').count(),1)
    await click('#sets .close')
    await click('#midi')
    await click('#toLive')
    await select('#device','fm2')
    await select('#outTrack',3)
    await select('#outChannel',4)
    await page.check('#sendNotes')
    await select('#sync','send')
    await click('#addOutput')
    await sample.locator('.profile').selectOption('sample2-single')
    await sample.locator('.channel').selectOption('10')
    await sample.locator('.clockOut').check()
    await click('#addOutput')
    await synth.locator('.profile').selectOption('synth')
    await synth.locator('.sourcePart').selectOption('8')
    await synth.locator('.channel').selectOption('16')
    await check(false)
    await check(true)
    assert.deepEqual(await page.locator('#rigResults .routeIssue').allTextContents(),
      [1,2,3].map(n=>'Output '+n+' needs a port.'))
    const details=await page.innerText('#rigResults')
    for(const line of ['Song 1 · 8 bars · 170 notes','Song 2 · 3 bars · 60 notes','Song 3 · 12 bars · 319 notes'])
      assert.ok(details.includes(line),details)
    assert.deepEqual(await read(()=>[wire.calls,wire.opened,wire.sent]),[0,[],[]])
    await mobile()

    await click('#grant')
    await select('#midiOut','a')
    await sample.locator('.port').selectOption('a')
    await sample.locator('.channel').selectOption('4')
    await synth.locator('.port').selectOption('a')
    await check(true)
    assert.match(await page.innerText('#rigResults'),/Outputs 1 and 2 share Ch 4 and clock/)
    await click('#connect')
    assert.match(await page.innerText('#portInfo'),/share Ch 4 and clock/)
    await sample.locator('.port').selectOption('b')
    await sample.locator('.channel').selectOption('10')
    await select('#sync','follow')
    await check(true)
    assert.match(await page.innerText('#rigResults'),/Switch to internal timing/)
    await select('#sync','send')
    assert.match(await check(true),/No output conflicts/)
    assert.equal(await page.locator('#rigResults .routeIssue').count(),0)
    assert.deepEqual(await read(()=>[wire.calls,wire.opened,wire.sent]),[1,[],[]])
    await mobile()
    if(process.env.STUDIO_RIG_SCREEN){
      await page.setViewportSize({width:1140,height:1000})
      await read(()=>$('extraOutputs').scrollIntoView({block:'start'}))
      await page.locator('#io').screenshot({path:process.env.STUDIO_RIG_SCREEN})
      await page.setViewportSize({width:360,height:780})
    }

    // Double Keys on channel 16 so both rows on bus A play from the editor.
    await synth.locator('.sourcePart').selectOption('3')
    assert.ok(await page.isHidden('#rigResults'))
    await click('#connect')
    await page.waitForFunction(()=>ports.buses.length===2)
    assert.deepEqual(await read(()=>wire.opened.sort()),['a','b'])
    await click('#io .close')
    await click('#play')
    await page.waitForFunction(()=>[0x93,0x99,0x9f,0xf8].every(n=>wire.sent.some(m=>m.bytes[0]===n)))
    const sent=await read(()=>wire.sent)
    const notes=id=>[...new Set(sent.filter(e=>e.id===id&&(e.bytes[0]&0xf0)===0x90).map(e=>e.bytes[0]))].sort()
    const times=(id,byte)=>sent.filter(e=>e.id===id&&e.bytes[0]===byte).map(e=>e.time)
    assert.deepEqual(notes('a'),[0x93,0x9f])
    assert.deepEqual(notes('b'),[0x99])
    assert.equal(times('a',0xfa).length,1)
    assert.deepEqual(times('a',0xfa),times('b',0xfa))
    assert.ok([...times('a',0xfa),...times('a',0xf8)].every(Number.isFinite))
    assert.ok(times('a',0xf8).length>0)
    assert.equal(times('a',0xf8).length%6,0)
    assert.deepEqual(times('a',0xf8),times('b',0xf8))

    await click('#midi')
    await click('#checkSong')
    assert.match(await page.innerText('#rigStatus'),/Stop playback/)
    await click('#io .close')
    await read(()=>wire.unplug('b'))
    await page.waitForFunction(()=>!ports.output&&!ports.notes&&!ports.buses.length)
    assert.deepEqual(await read(()=>wire.closed.sort()),['a','b'])
    assert.deepEqual(await read(()=>[...new Set(wire.cleared)].sort()),['a','b'])
    assert.ok(await read(()=>wire.sent.some(e=>e.id==='a'&&e.bytes[0]===0xfc)))
    assert.ok(!await read(()=>$('midi').classList.contains('connected')))
    await click('#stop')
    await click('#midi')
    assert.equal(await sample.locator('.port').inputValue(),'')
    await sample.locator('.removeOut').click()
    assert.equal(await rows.count(),1)
    assert.equal(await rows.locator('legend').innerText(),'Output 2')
    assert.deepEqual(await read(()=>wire.opened.sort()),['a','b'])
    assert.deepEqual(errors,[])
    console.log('Multi-output UI passed at 360px · filtered set, routing conflicts, two synthetic clocks, unplug and disarm')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
