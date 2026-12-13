// Muted software-only control and audio routing checks in a new browser profile.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function run(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:850},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    page.setDefaultTimeout(9000)
    const file=process.argv[2]||path.join(__dirname,'index.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    await page.evaluate(()=>{
      window.padNotes=[]
      window.midiAttempts=0
      navigator.requestMIDIAccess=()=>{window.midiAttempts++;throw Error('MIDI unexpected')}
      ports.hit=()=>window.midiAttempts++
      const hit=Voices.prototype.hit
      Voices.prototype.hit=function(...args){
        hit.apply(this,args)
        if(args[2]===60)window.padNotes.push(this)
      }
      $('xyPad').addEventListener('pointerdown',e=>window.padPointer=e.pointerId)
    })
    const click=id=>page.click('#'+id)
    const key=page.keyboard
    const active=async()=>assert.equal(await page.getAttribute('#xyPad','aria-pressed'),'true')
    const quiet=async reason=>{
      assert.equal(await page.getAttribute('#xyPad','aria-pressed'),'false',reason)
      await page.waitForFunction(()=>window.padNotes.every(v=>v.live.size===0))
    }
    await click('new')
    await page.evaluate(()=>{ports.notes=true}) // exercise the transmit guard without a device
    await click('write')
    const before=await page.evaluate(()=>p)
    await click('openPad')
    assert.equal(await page.locator('#xyPart option').count(),6)
    assert.equal(await page.isChecked('#xyMix'),false)
    await key.down('Space')
    await key.press('ArrowRight')
    await key.press('ArrowUp')
    await active()
    await page.waitForFunction(()=>window.padNotes.length===1)
    assert.equal(await page.textContent('.xyReadout strong'),'D2 · 70%')
    await key.up('Space')
    await quiet()
    await page.selectOption('#xyPart','4')
    await page.selectOption('#xyMode','Glide')
    const box=await page.locator('#xyPad').boundingBox()
    const move=(x,y)=>page.mouse.move(box.x+x*box.width,box.y+y*box.height)
    await move(.25,.7)
    await page.mouse.down()
    await move(.55,.2)
    await active()
    assert.match(await page.textContent('.xyReadout strong'),/¢ · 80%/)
    if(process.env.STUDIO_PAD_SCREEN)await page.locator('#expression').screenshot({path:process.env.STUDIO_PAD_SCREEN})
    await move(1.05,.8)
    assert.match(await page.textContent('.xyReadout strong'),/^C6 · 20%/)
    await page.evaluate(()=>$('xyPad').dispatchEvent(new PointerEvent('pointercancel',{pointerId:window.padPointer})))
    await quiet()
    await page.mouse.up()
    for(const event of ['blur','lostpointercapture','switch','close']){
      await move(.6,.3)
      await page.mouse.down()
      await move(.58,.33)
      await active()
      if(event==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
      if(event==='lostpointercapture')await page.evaluate(()=>$('xyPad').releasePointerCapture(window.padPointer))
      if(event==='switch')await page.selectOption('#xyPart','3')
      if(event==='close')await key.press('Escape')
      await move(.4,.2)
      await quiet(event)
      await page.mouse.up()
    }
    // A canceled gesture cannot resurrect a voice after audio startup.
    await click('openPad')
    await page.evaluate(async()=>{
      const original=audio,count=window.padNotes.length
      let resolve
      audio=()=>new Promise(done=>resolve=done)
      try{
        $('xyPad').dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
        $('xyPad').dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))
        resolve()
        await Promise.resolve()
        if(window.padNotes.length!==count)throw Error('Started stale note')
      }finally{audio=original}
    })
    await page.setViewportSize({width:360,height:750})
    assert.ok(await page.evaluate(()=>$('expression').scrollWidth<=$('expression').clientWidth))
    await page.tap('#xyPad')
    await quiet()
    await key.press('Escape')
    await page.setViewportSize({width:1280,height:850})

    // Two real post-master worklet captures over an empty project.
    const peaks=[]
    for(const send of [false,true]){
      await click('rec')
      await page.waitForFunction(()=>recorder?.active&&playing)
      await click('openPad')
      assert.equal(await page.isChecked('#xyMix'),false)
      await page.selectOption('#xyPart','3')
      if(send)await click('xyMix')
      assert.equal(await page.textContent('.xyReadout span'),send?'Mix':'Monitor')
      await page.focus('#xyPad')
      await key.down('Space')
      await active()
      await page.waitForFunction(()=>window.padNotes.at(-1).live.size===1)
      await page.waitForTimeout(240)
      await key.up('Space')
      await quiet()
      await key.press('Escape')
      const old=await page.evaluate(()=>takeURL||'')
      await click('stop')
      await page.waitForFunction(last=>takeURL&&takeURL!==last,old)
      const download=page.waitForEvent('download')
      await click('wav')
      const wav=require('node:fs').readFileSync(await (await download).path())
      let peak=0
      for(let i=44;i<wav.length;i+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(i)))
      peaks.push(peak)
    }
    assert.equal(peaks[0],0)
    assert.ok(peaks[1]>100)
    assert.deepEqual(await page.evaluate(()=>p),before)
    assert.equal(await page.evaluate(()=>window.midiAttempts),0)
    assert.deepEqual(errors,[])
    console.log('XY pad keyboard, mouse, touch, release, MIDI isolation and live WAV routing passed',peaks)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
