'use strict'
// Synthetic ports only, with the real editor, audio context and dialog.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const target=process.argv[2]||'studio.html'
async function main(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER==='msedge'?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:790}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(11000)
    await page.addInitScript(()=>{
      const log=window.log=[]
      const port=window.port=(type,id,name)=>({type,id,name,manufacturer:'Synthetic',state:'connected',connection:'closed',
        async open(){this.connection='open';log.push('open '+id);return this},
        async close(){this.connection='closed';log.push('close '+id)},
        clear(){},send(bytes){log.push('sent '+bytes[0])}})
      const access=window.mock={inputs:new Map([['a',port('input','a','Keys')]]),
        outputs:new Map([['b',port('output','b','Bass')],['c',port('output','c','Drums')]])}
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>access})
      Object.defineProperty(navigator,'mediaDevices',{value:new EventTarget()})
    })
    await page.goto(target.startsWith('https:')?target:pathToFileURL(target).href)
    const read=fn=>page.evaluate(fn),click=id=>page.click('#'+id),wait=fn=>page.waitForFunction(fn)
    const before=await read(()=>JSON.stringify(p))
    await click('midi');await click('toLive');await click('grant')
    await page.selectOption('#midiIn','a');await page.selectOption('#midiOut','b')
    await page.check('#sendNotes')
    await click('addOutput')
    await page.locator('#extraOutputs select.port').selectOption('c')
    await click('connect');await wait(()=>ports.buses.length===2&&ports.input)
    await read(()=>$('io').close())
    await click('write');await click('play')
    await wait(()=>playing&&!!shown)
    await read(()=>{mock.inputs.delete('a');mock.onstatechange()})
    assert.deepEqual(await read(()=>[playing,write,!!ports.input,ports.buses.length]),[true,false,false,0])
    await click('stop');await click('midi');await click('toLive')
    assert.ok(await page.isDisabled('#reviewPorts'))
    await read(()=>{
      log.length=0
      mock.inputs.set('z',port('input','z','Keys'))
      mock.inputs.set('a',port('input','a','Wrong device'))
      mock.onstatechange()
    })
    assert.ok(await page.isDisabled('#reviewPorts'))
    await read(()=>{mock.inputs.set('a',port('input','a','Keys'));mock.onstatechange()})
    await click('reviewPorts')
    assert.deepEqual(await read(()=>portFields().map(f=>f.value)),['a','b','c'])
    assert.deepEqual(await read(()=>log),[])
    await read(()=>{mock.outputs.set('b',port('output','b','Bass'));mock.onstatechange()})
    assert.deepEqual(await read(()=>portFields().map(f=>f.value)),['','',''])
    await click('connect')
    assert.deepEqual(await read(()=>log),[])
    // Delay the last open while the other two ports are already staged.
    // A disappeared device can come back with exactly the same object.
    for(const action of ['cancel','close','pulse','swap']){
      await read(()=>{
        log.length=0
        const c=window.waitingPort=mock.outputs.get('c'),open=c.open.bind(c)
        c.open=()=>new Promise(resolve=>{
          window.reply=()=>{c.open=open;resolve(open())}
        })
      })
      await click('reviewPorts');await click('connect')
      await wait(()=>!!window.reply&&ports.opening)
      assert.equal(await page.innerText('#connect'),'Cancel opening')
      assert.deepEqual(await read(()=>log),['open a','open b'])
      if(action==='cancel')await click('connect')
      if(action==='close')await read(()=>$('io').close())
      if(action==='pulse')await read(()=>{
        const b=mock.outputs.get('b')
        b.state='disconnected';mock.onstatechange()
        b.state='connected';mock.onstatechange()
      })
      if(action==='swap')await read(()=>{
        mock.outputs.set('c',port('output','c','Drums'))
        mock.onstatechange()
      })
      await page.waitForFunction(()=>!ports.opening,null,{timeout:2500})
      assert.deepEqual(await read(()=>[ports.input,ports.output,playing,write]),[null,null,false,false])
      assert.deepEqual(await read(()=>portFields().map(f=>f.value)),['','',''])
      assert.deepEqual(await read(()=>log.slice(2)),['close a','close b','close c'])
      await read(()=>{reply();delete window.reply})
      await wait(()=>waitingPort.connection==='closed')
      assert.deepEqual(await read(()=>log.slice(5)),['open c','close c'])
      if(action==='close'){await click('midi');await click('toLive')}
      assert.ok(await page.isVisible('#reviewPorts'))
      const n=await read(()=>log.length)
      await click('connect')
      assert.equal(await read(()=>log.length),n)
    }
    await read(()=>{log.length=0})
    await click('reviewPorts');await click('connect')
    await wait(()=>!!ports.input&&ports.buses.length===2)
    assert.deepEqual(await read(()=>log),['open a','open b','open c'])
    await page.selectOption('#sync','follow')
    await click('connect');await wait(()=>ports.mode==='follow')
    await read(()=>$('io').close())
    await click('write')
    await read(()=>{
      window.previousInput=ports.input.onmidimessage
      previousInput({data:[0xfa],timeStamp:performance.now()})
    })
    await wait(()=>playing&&write)
    await read(()=>{mock.outputs.get('c').manufacturer='Changed';mock.onstatechange()})
    assert.deepEqual(await read(()=>[playing,write,ports.input,ports.output]),[false,false,null,null])
    await click('midi');await click('toLive')
    assert.ok(await page.isDisabled('#reviewPorts'))
    await read(()=>{mock.outputs.get('c').manufacturer='Synthetic';mock.onstatechange()})
    await click('reviewPorts');await click('connect')
    await wait(()=>ports.mode==='follow')
    await read(()=>previousInput({data:[0xfb],timeStamp:performance.now()}))
    assert.deepEqual(await read(()=>[playing,write]),[false,false])
    await read(()=>$('io').close())
    await read(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
    await click('keepDevice')
    assert.ok(await read(()=>ctx?.state==='running'&&!!ports.input))
    await read(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
    await click('resetDevice');await wait(()=>!ctx&&!ports.input)
    await click('restoreAudio');await wait(()=>$('audioRecovery').hidden)
    await click('midi');await click('toLive')
    assert.ok(await page.isVisible('#reviewPorts'))
    await click('forgetPorts')
    assert.ok(await page.isHidden('#reconnect'))
    assert.deepEqual(await read(()=>[playing,write,!!ports.input,!!ports.output]),[false,false,false,false])
    assert.equal(await read(()=>JSON.stringify(p)),before)
    assert.deepEqual(errors,[])
    console.log('Three-port review, late replies, swaps, brief losses, stale clock, local continuity and audio reset passed.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
