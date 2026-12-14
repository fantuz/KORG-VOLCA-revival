// Isolated, muted Edge. Replace Web MIDI before any Studio script can see real ports.
// node workstation/test_live_ui.cjs studio.html  (or an HTTPS URL)
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

function mockMidi(){
  const port=(type,id)=>({
    id,type,name:'Synthetic private '+type+' '+id,state:'connected',connection:'closed',
    async open(){wire.opened.push(id);this.connection='open';return this},
    async close(){wire.closed.push(id);this.connection='closed';return this}
  })
  const input=port('input','test-in-16'),output=port('output','test-out-16')
  const access={inputs:new Map([[input.id,input]]),outputs:new Map([[output.id,output]])}
  window.wire={input,output,access,calls:0,opened:[],closed:[],sent:[],clears:0,
    rx(...bytes){input.onmidimessage({data:Uint8Array.from(bytes),timeStamp:performance.now()})},
    unplug(){
      input.state='disconnected'
      access.inputs.delete(input.id)
      access.onstatechange({port:input})
    }}
  output.send=(bytes,time)=>{
    if(output.connection!=='open')throw Error('Port not opened')
    wire.sent.push({bytes:[...bytes],time})
  }
  output.clear=()=>wire.clears++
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
    async function download(id){
      const [result]=await Promise.all([page.waitForEvent('download'),click(id)])
      return fs.readFileSync(await result.path())
    }
    async function mobile(){
      const overflow=await read(()=>[document.documentElement,...document.querySelectorAll('#io,#routes,.routeGrid')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]))
      assert.deepEqual(overflow,[],'MIDI layout exceeds the 360px viewport '+JSON.stringify(overflow))
    }
    const original=await download('#save')
    await click('#midi')
    const midi=await download('#saveMidi')
    await click('#toLive')
    await select('#device','drum')
    assert.match(await page.innerText('#preflight'),/9 notes → Ch 1, 2, 5, 6/)
    await select('#device','fm2')
    await select('#outTrack',3)
    await select('#outChannel',16)
    await page.fill('#outShift','12')
    await page.fill('#outVelocity','73')
    await page.locator('#outVelocity').blur()
    assert.match(await page.innerText('#preflight'),/12 notes → Ch 16 · Pitch 68–82/)
    assert.ok(await page.isDisabled('#sendCC'))
    assert.deepEqual(await read(()=>[wire.calls,wire.opened,wire.sent]),[0,[],[]])
    await mobile()
    if(process.env.STUDIO_LIVE_SCREEN){
      await page.setViewportSize({width:1140,height:830})
      await select('#map','bridge')
      await click('#toLive')
      await page.evaluate(()=>$('io').scrollTop=0)
      await page.locator('#io').screenshot({path:process.env.STUDIO_LIVE_SCREEN})
      await select('#map','selected')
      await page.setViewportSize({width:360,height:780})
    }

    await click('#grant')
    assert.deepEqual(await read(()=>[wire.calls,wire.opened,wire.sent]),[1,[],[]])
    await select('#midiIn','test-in-16')
    await select('#inputChannel',16)
    await select('#midiOut','test-out-16')
    await page.check('#sendNotes')
    await page.check('#receiveCC')
    await click('#connect')
    await page.waitForFunction(()=>ports.device?.id==='fm2'&&ports.input&&ports.output)
    assert.deepEqual(await read(()=>wire.opened),['test-in-16','test-out-16'])
    await click('#learnPanel summary')
    await select('#learnTarget','decay')
    await click('#learn')
    await read(()=>{wire.rx(0xb0,22,71);wire.rx(0xbf,21,71)})
    assert.match(await page.innerText('#assignment'),/Channel 16 · CC21 .*decay/)
    await mobile()
    await click('#io .close')
    await click('#write')
    const updates=await read(()=>{
      const before=undo.length
      for(let v=0;v<=90;v++)wire.rx(0xbf,21,v)
      return [lane().locks[selected].decay,undo.length-before,knobRows.size]
    })
    assert.deepEqual(updates,[90,1,1])
    await page.waitForFunction(()=>knobTimer===null)
    assert.equal(await read(()=>JSON.parse(localStorage.getItem(storageKey)).scenes[scene][part].locks[selected].decay),90)
    await click('#write')
    await click('#undo')
    // Channel 16 works outside Studio's default 14-channel grouping. Sustain delays release.
    const voices=await read(()=>{
      wire.rx(0x90,60,75)
      const wrong=inputVoices.size
      wire.rx(0x9f,60,75)
      const held=inputVoices.size
      wire.rx(0xbf,64,127);wire.rx(0x8f,60,0)
      const sustained=inputVoices.size
      wire.rx(0xbf,64,0)
      return [wrong,held,sustained,inputVoices.size,wire.sent.length]
    })
    assert.deepEqual(voices,[0,1,1,0,0])
    await click('#play')
    await page.waitForFunction(()=>wire.sent.filter(e=>e.bytes[0]===0x9f).length>=3)
    await click('#stop')
    const events=await read(()=>wire.sent)
    const attacks=events.filter(e=>e.bytes[0]===0x9f)
    assert.ok(events.every(e=>[0x9f,0x8f].includes(e.bytes[0])),'Unexpected channel, clock or controller')
    assert.ok(attacks.every(e=>e.bytes[2]===73&&Number.isFinite(e.time)))
    assert.deepEqual(attacks.slice(0,3).map(e=>e.bytes[1]),[72,75,79])
    for(const on of attacks)assert.ok(events.some(off=>off.bytes[0]===0x8f&&off.bytes[1]===on.bytes[1]&&off.time>on.time))
    assert.ok(await read(()=>wire.clears>0))

    await click('#midi')
    await select('#map','bridge')
    await select('#bridgeVoice',3)
    await click('#connect')
    await page.waitForFunction(()=>ports.player?.options.mode==='bridge')
    assert.equal(await read(()=>!!ports.player.knob),false,'Previous knob assignment survived a route change')
    assert.deepEqual(await read(()=>wire.opened),['test-in-16','test-out-16'],'Already-open ports should stay open')
    await mobile()
    await click('#io .close')
    const bridge=await read(()=>{
      wire.rx(0xb0,7,100);wire.rx(0xb0,18,42)
      const wrong=!!bridgeSound
      wire.rx(0xb1,18,42)
      const silent=!!bridgeSound
      wire.rx(0xb1,7,100)
      const live=!!bridgeSound
      wire.rx(0xb1,7,0)
      const released=!!bridgeSound
      wire.rx(0xb1,7,65)
      return [wrong,silent,live,released,!!bridgeSound,wire.sent.length]
    })
    assert.deepEqual(bridge,[false,false,true,false,true,events.length])
    await click('#midi')
    await click('#panic')
    assert.ok(await read(()=>!bridgeSound&&!playing&&!inputVoices.size))
    assert.ok((await download('#saveMidi')).equals(midi),'Live settings changed Project MIDI')
    await click('#io .close')
    assert.ok((await download('#save')).equals(original),'Live settings changed the project')
    await read(()=>{wire.rx(0xb1,7,100);wire.rx(0xb1,18,42)})
    assert.ok(await read(()=>!!bridgeSound))
    await read(()=>wire.unplug())
    assert.ok(await read(()=>!bridgeSound&&!ports.input&&!ports.output&&!ports.device&&!wire.input.onmidimessage))
    assert.deepEqual(await read(()=>wire.closed.sort()),['test-in-16','test-out-16'])
    assert.equal(await read(()=>wire.calls),1)
    assert.deepEqual(errors,[])
    console.log('Permission-free preview, mobile MIDI, channel 16, knob learning, sustain, FM2, Bridge, Panic, unplug and file privacy passed')
  }finally{await browser.close()}
}

main().catch(error=>{console.error(error);process.exitCode=1})
