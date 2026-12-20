'use strict'
// Muted Chromium only. There is no real USB, MIDI or sleep access.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

function simulatedAccess(){
  const m=window.mock={requests:0,log:[],wire:[]}
  m.port=id=>({
    id,name:{a:'Keyboard',b:'Bass',c:'Rhythm',d:'Controller',e:'Keys'}[id],manufacturer:'Simulated',
    type:id==='a'||id==='d'?'input':'output',state:'connected',connection:'closed',
    async open(){this.connection='open';m.log.push('open '+id);return this},
    async close(){this.connection='closed';m.log.push('close '+id)},
    clear(){},send(bytes){m.log.push('sent');m.wire.push([id,...bytes])}
  })
  m.add=(list,id)=>{
    const port=m.port(id)
    ;(port.type==='input'?list.inputs:list.outputs).set(id,port)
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
    const screen=process.env.STUDIO_WAKE_SCREEN
    const page=await browser.newPage({serviceWorkers:'block',viewport:{width:360,height:830},deviceScaleFactor:screen?1.5:1})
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

    // Another sleep can arrive with the dialog open. An edit or Forget ports
    // must not make the driver's old inventory usable again.
    const cycle=async()=>{
      await read(()=>{
        mock.oldAccess=mock.current
        mock.oldNotification=mock.current.onstatechange
        mock.oldPacket=ports.input?.onmidimessage
        document.dispatchEvent(new Event('freeze'))
        document.dispatchEvent(new Event('resume'))
        mock.oldNotification()
      })
      await off()
      assert.ok(await read(()=>!ports.access&&!mock.oldAccess.onstatechange&&
        portFields().every(f=>f.disabled&&f.length===1)))
      await restore()
    }
    const choose=async(input,first,second)=>{
      await page.selectOption('#midiIn',input)
      await page.selectOption('#midiOut',first)
      await page.locator('#extraOutputs select.port').selectOption(second)
    }
    const apply=async(mode,input,first,second)=>{
      await click('connect')
      await wait(()=>!ports.opening&&!!ports.input)
      assert.deepEqual(await read(()=>[ports.mode,ports.input.id,...ports.buses.map(b=>b.port.id)]),
        [mode,input,first,second])
      await close()
      assert.deepEqual(await read(()=>{
        const before=ports.stats.rx
        mock.oldNotification()
        mock.oldPacket?.({data:[0xfa],timeStamp:performance.now()})
        for(const data of [[0xfa],[0xfb],[0xf2,4,0],[0x90,60,78],[0xb0,22,64]])
          ports.input.onmidimessage({data,timeStamp:mock.beforeApply})
        return [ports.stats.rx-before,playing,write,!!clock,inputVoices.size,ports.started]
      }),[0,false,false,false,0,false])
    }
    await cycle()
    assert.match(await page.innerText('#reconnectInfo'),/Last route .*Follow input clock/)
    await page.selectOption('#sync','send')
    assert.ok(await page.isHidden('#reconnect'))
    assert.ok(await page.isVisible('#grant'))
    assert.ok(await page.isHidden('#connect'))
    await read(()=>{mock.beforeApply=performance.now();mock.current=mock.inventory('dec');mock.wire=[]})
    await click('grant')
    await choose('d','e','c')
    await page.locator('#extraOutputs .clockOut').check()
    await apply('send','d','e','c')
    await read(()=>ports.input.onmidimessage({data:[0xfa],timeStamp:performance.now()}))
    assert.deepEqual(await read(()=>[playing,mock.wire.length]),[false,0])
    await click('play');await wait(()=>playing&&ports.started)
    await live()
    await cycle()
    assert.match(await page.innerText('#reconnectInfo'),/Send clock to Output 1, Output 2/)
    if(screen){
      await page.setViewportSize({width:1040,height:920})
      await click('toLive')
      const clip=await read(()=>{
        const a=$('liveHead').getBoundingClientRect(),b=$('reconnect').getBoundingClientRect()
        return {x:a.x-12,y:a.y-12,width:a.width+24,height:b.bottom-a.y+24}
      })
      await page.screenshot({path:screen,clip})
      await page.setViewportSize({width:360,height:830})
    }
    assert.deepEqual(await read(()=>mock.wire.filter(([,s])=>s===0xfa||s===0xfc)),
      [['e',0xfa],['c',0xfa],['e',0xfc],['c',0xfc]])
    await read(()=>{mock.beforeApply=performance.now();mock.current=mock.inventory('abe');mock.wire=[]})
    await refresh()
    assert.match(await page.innerText('#reconnectInfo'),/Input .*Controller.*Output 2 .*Rhythm/)
    assert.ok(await page.isDisabled('#reviewPorts'))
    await page.selectOption('#sync','internal')
    await page.locator('#extraOutputs .clockOut').uncheck()
    await choose('a','b','e')
    await apply('internal','a','b','e')
    await read(()=>ports.input.onmidimessage({data:[0xfb],timeStamp:performance.now()}))
    assert.deepEqual(await read(()=>[playing,mock.wire.length]),[false,0])
    await live();await cycle()
    assert.match(await page.innerText('#reconnectInfo'),/Internal clock only/)
    await click('forgetPorts')
    assert.ok(await page.isVisible('#grant'))
    await read(()=>{mock.beforeApply=performance.now();mock.current=mock.inventory()})
    await click('grant')
    await choose('a','b','c')
    await page.selectOption('#sync','follow')
    await apply('follow','a','b','c')
    await read(()=>ports.input.onmidimessage({data:[0xfb],timeStamp:performance.now()}))
    await wait(()=>playing)
    await live();await cycle()
    assert.match(await page.innerText('#reconnectInfo'),/Follow input clock/)
    await refresh();await click('reviewPorts')
    assert.deepEqual(await read(()=>portFields().map(f=>f.value)),['a','b','c'])
    await read(()=>{activity()})
    assert.match(await page.innerText('#activity'),/16 ignored after wake/)
    await click('resetStats')
    assert.doesNotMatch(await page.innerText('#activity'),/ignored after wake/)
    // A resume without an active route must also clear manually selected
    // ports and any isolated-cable confirmation.
    await click('forgetPorts')
    await choose('a','b','c')
    await read(()=>{
      $('testPath').value='cable'
      $('isolated').checked=true
      document.dispatchEvent(new Event('resume'))
    })
    await off()
    assert.ok(await read(()=>!ports.access&&!$('isolated').checked&&$('testPath').value==='local'))
    await close();await click('restoreAudio')
    await wait(()=>$('audioRecovery').hidden)
    assert.equal(await read(()=>JSON.stringify(p)),before)
    // Before the first route there is no audio context or saved shortcut.
    // A resume alone still expires the list, even if the same object returns.
    await page.reload()
    await live();await click('grant')
    await page.selectOption('#midiIn','a')
    await page.selectOption('#midiOut','b')
    assert.ok(await read(()=>!ctx&&!previousRoute))
    await read(()=>document.dispatchEvent(new Event('resume')))
    assert.ok(await read(()=>!ports.access&&!ctx&&$('audioRecovery').hidden&&
      portFields().every(f=>f.disabled&&!f.value)))
    await click('grant')
    assert.ok(await read(()=>ports.access===mock.current&&mock.requests===2&&!mock.log.length&&
      portFields().every(f=>!f.disabled&&!f.value)))
    assert.deepEqual(errors,[])
    console.log('Wake, stale permissions, delayed ports, replacements, interrupted opens and repeated Follow → Send → Internal → Follow passed.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
