'use strict'
// Muted Chromium only. There is no real USB, MIDI or sleep access.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

function simulatedAccess(){
  const m=window.mock={requests:0,log:[]}
  m.port=id=>({
    id,name:{a:'Keyboard',b:'Bass',c:'Rhythm'}[id],manufacturer:'Simulated',
    type:id==='a'?'input':'output',state:'connected',connection:'closed',
    async open(){this.connection='open';m.log.push('open '+id);return this},
    async close(){this.connection='closed';m.log.push('close '+id)},
    clear(){},send(){m.log.push('sent')}
  })
  m.add=(list,id)=>{
    const port=m.port(id)
    ;(id==='a'?list.inputs:list.outputs).set(id,port)
    list.onstatechange?.({port})
    return port
  }
  m.inventory=(ids='abc')=>{
    const list={inputs:new Map(),outputs:new Map()}
    for(const id of ids)m.add(list,id)
    return list
  }
  m.delay=id=>{
    const port=m.delayed=id==='a'?m.current.inputs.get(id):m.current.outputs.get(id)
    const run=port.open.bind(port)
    port.open=()=>new Promise(resolve=>{
      m.finish=()=>{port.open=run;m.finish=null;resolve(run())}
    })
  }
  m.current=m.inventory()
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
    if(options.sysex!==false)throw Error('Unexpected SysEx')
    m.requests++
    if(m.hold){
      m.hold=false
      return new Promise(resolve=>{m.finishAccess=()=>resolve(m.inventory())})
    }
    return m.current
  }})
}

async function main(){
  const file=process.argv[2]||'studio.html'
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:830}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(10000)
    await page.addInitScript(simulatedAccess)
    if(!file.startsWith('https:'))await page.route(/^https?:/,r=>r.abort())
    await page.goto(file.startsWith('https:')?file:pathToFileURL(file).href)
    const read=fn=>page.evaluate(fn),click=id=>page.click('#'+id),wait=fn=>page.waitForFunction(fn)
    const live=async()=>{await click('midi');await click('toLive')}
    const close=()=>read(()=>$('io').close())
    const restore=async()=>{
      await close();await click('restoreAudio')
      await wait(()=>ctx?.state==='running'&&$('audioRecovery').hidden)
      await live()
      assert.ok(await page.isDisabled('#reviewPorts'))
      assert.ok(await page.isEnabled('#refreshPorts'))
    }
    const off=async()=>{
      await wait(()=>!ports.opening&&!ports.request)
      assert.deepEqual(await read(()=>[playing,write,!!ports.input,ports.buses.length,ports.mode,!!recorder?.active]),
        [false,false,false,0,'internal',false])
      assert.deepEqual(await read(()=>portFields().map(f=>f.value)),['','',''])
    }
    const refresh=async()=>{
      await click('refreshPorts')
      await wait(()=>!previousRoute.refreshing&&!previousRoute.needsRefresh)
    }
    const before=await read(()=>JSON.stringify(p))
    await live();await click('grant')
    await page.selectOption('#midiIn','a');await page.selectOption('#midiOut','b')
    await page.check('#sendNotes');await page.selectOption('#sync','follow')
    await click('addOutput')
    await page.locator('#extraOutputs select.port').selectOption('c')
    await click('connect');await wait(()=>ports.mode==='follow'&&ports.buses.length===2)
    await close();await click('write')
    await read(()=>{
      mock.retired=ports.input.onmidimessage
      document.dispatchEvent(new Event('freeze'))
      mock.retired({data:[0xfa],timeStamp:performance.now()})
    })
    await off();await live()
    assert.ok(await page.isDisabled('#refreshPorts'))
    assert.ok(await page.isDisabled('#reviewPorts'))
    assert.equal(await read(()=>mock.requests),1)
    await restore()
    // Freeze after the permission question but before the answer.
    await read(()=>{mock.log.length=0;mock.hold=true})
    await click('refreshPorts');await wait(()=>ports.request&&!!mock.finishAccess)
    await read(()=>document.dispatchEvent(new Event('resume')))
    await off();await restore()
    await read(()=>{mock.current=mock.inventory('b')})
    await refresh()
    await read(()=>mock.finishAccess())
    assert.ok(await read(()=>ports.access===mock.current))
    assert.match(await page.innerText('#reconnectInfo'),/Input .*Keyboard.*Output 2 .*Rhythm/)
    await read(()=>mock.add(mock.current,'a'))
    assert.match(await page.innerText('#reconnectInfo'),/Output 2 .*Rhythm/)
    assert.ok(await page.isDisabled('#reviewPorts'))
    await read(()=>mock.add(mock.current,'c'))
    await off()
    assert.deepEqual(await read(()=>mock.log),[])
    // A second device change invalidates the prior review even if the ID matches.
    await click('reviewPorts')
    await read(()=>mock.add(mock.current,'a'))
    await click('connect')
    await off()
    assert.deepEqual(await read(()=>mock.log),[])
    // Interrupt both an input and the final output while they are opening.
    for(const id of ['a','c']){
      await page.evaluate(id=>mock.delay(id),id)
      await click('reviewPorts');await click('connect')
      await wait(()=>ports.opening&&!!mock.finish)
      await read(()=>suspendStudio('System resumed. Check audio and MIDI.'))
      await off()
      await read(()=>mock.finish())
      await wait(()=>mock.delayed.connection==='closed')
      await restore();await refresh()
      assert.ok(await read(()=>!mock.log.includes('sent')))
    }
    // A packet delayed in the driver must not restart a new Follow route.
    await click('reviewPorts');await click('connect')
    await wait(()=>ports.mode==='follow'&&ports.buses.length===2)
    await close()
    await read(()=>{
      mock.retired({data:[0xfa],timeStamp:performance.now()})
      ports.input.onmidimessage({data:[0xfb],timeStamp:-1})
    })
    assert.deepEqual(await read(()=>[playing,write,ports.stats.rx,mock.requests]),[false,false,0,5])
    await read(()=>ports.input.onmidimessage({data:[0xfa],timeStamp:performance.now()}))
    await wait(()=>playing)
    await read(()=>{ports.input.connection='closed';mock.current.onstatechange()})
    await off()
    assert.equal(await read(()=>JSON.stringify(p)),before)
    assert.deepEqual(errors,[])
    console.log('Wake, stale permissions, delayed ports, replacement, interrupted input and output opens, stale and fresh transport passed.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
