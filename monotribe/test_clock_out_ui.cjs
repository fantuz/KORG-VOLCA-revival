// node monotribe/test_clock_out_ui.cjs [published monotribe.html URL]
// Use synthetic ports only. Device calls are shadowed before page startup.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')

async function check(browser,url){
  const page=await browser.newPage({offline:!url,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',error=>{
    console.error(error.stack)
    errors.push(error.message)
  })
  page.setDefaultTimeout(8000)
  await page.addInitScript(()=>{
    const grant=new EventTarget(), state={requests:[],sent:[],opens:[],closes:[],clears:0}
    const refresh=()=>grant.dispatchEvent(new Event('statechange'))
    function port(id,type){
      return Object.assign(new EventTarget(),{
        id,type,name:'Test loopback',state:'connected',connection:'closed',
        async open(){state.opens.push(id);this.connection='open';refresh();return this},
        async close(){state.closes.push(id);this.connection='closed';refresh();return this}
      })
    }
    const source=port('test-source','input'), sink=port('test-sink','output')
    sink.clear=()=>state.clears++
    sink.send=(data,time)=>{
      if(sink.connection!=='open'||sink.state!=='connected')throw Error('Port unavailable')
      state.sent.push({data:Array.from(data),time,now:performance.now()})
    }
    grant.inputs=new Map([[source.id,source]])
    grant.outputs=new Map([[sink.id,sink]])
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
      state.requests.push(options)
      return grant
    }})
    function inject(...bytes){
      const e=new Event('midimessage')
      e.data=Uint8Array.from(bytes)
      source.dispatchEvent(e)
    }
    window.fakeMidi={state,inject,connect(value){sink.state=value?'connected':'disconnected';refresh()}}
  })
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  eq(errors,[])
  const $=id=>page.locator('#'+id)
  const state=()=>page.evaluate(()=>fakeMidi.state)
  const clear=()=>page.evaluate(()=>{fakeMidi.state.sent.length=0})
  async function play(){
    await clear()
    await $('play').click()
    await page.waitForFunction(()=>fakeMidi.state.sent.some(e=>e.data[0]===248))
    return (await state()).sent
  }
  async function offset(value,expected){
    await $('outOffset').fill(String(value))
    await $('outOffset').press('Tab')
    eq(await $('outOffset').inputValue(),String(expected))
  }
  await page.locator('#ports > summary').click()
  eq((await state()).requests,[])
  for(const id of ['outClock','inCC','outCC'])eq(await $(id).isChecked(),false)
  eq(await $('outClock').isDisabled(),true)
  await $('outConnect').click()
  eq((await state()).requests,[{sysex:false,software:true}])
  eq((await state()).opens,[])
  eq(await $('outClock').isDisabled(),true)
  await $('notesOutput').selectOption('test-sink')
  eq((await state()).opens,['test-sink'])
  eq(await $('outClock').isChecked(),false)
  await $('outClock').check()
  eq((await state()).sent,[])
  await offset(500,100)
  await $('rewind').click()
  let sent=await play()
  eq(sent.slice(0,2).map(e=>e.data),[[250],[248]])
  ok(sent[0].time-sent[0].now>50)
  ok(sent.every(e=>e.data[0]>>4!==11))
  await $('panic').click()
  ok((await state()).sent.some(e=>e.data[0]===252))
  ok((await state()).clears>0)

  // Clock-only master, external receiver positioned at the second step.
  await $('outA').selectOption('0')
  await $('outB').selectOption('0')
  await offset(-500,-50)
  await $('rewind').click()
  await $('step').click()
  sent=await play()
  eq(sent.slice(0,3).map(e=>e.data),[[242,1,0],[251],[248]])
  ok(sent[0].time-sent[0].now<25)
  ok(sent.every(e=>[242,248,251,252].includes(e.data[0])))
  await $('play').click()
  eq((await state()).sent.at(-1).data,[252])

  // CC automation is an independent opt-in. Clock, automation and notes
  // share the scheduled timestamp on the first step.
  await $('outA').selectOption('5')
  await page.locator('#automation > summary').click()
  await $('motionDemo').click()
  await $('rewind').click()
  sent=await play()
  ok(sent.every(e=>e.data[0]>>4!==11))
  await $('play').click()
  await $('outCC').check()
  await $('rewind').click()
  sent=await play()
  const cc=sent.find(e=>e.data[0]===180&&e.data[1]===74)
  eq(cc?.data,[180,74,37])
  eq(cc.time,sent[1].time)
  ok(cc.time-sent[0].time>=1)
  eq(sent.find(e=>e.data[0]===148)?.time,cc.time)

  // Selecting an external clock disarms master mode, including on a
  // loopback. Returning to Internal must never arm it automatically.
  await page.locator('#sync > summary').click()
  await $('midiConnect').click()
  await $('midiInput').selectOption('test-source')
  eq(await $('outClock').isChecked(),false)
  eq(await $('outClock').isDisabled(),true)
  match(await $('clockOutState').textContent(),/external/i)
  await clear()
  await page.evaluate(()=>{
    fakeMidi.inject(250)
    fakeMidi.inject(248)
    fakeMidi.inject(252)
  })
  sent=(await state()).sent
  ok(sent.some(e=>e.data[0]===148))
  ok(sent.every(e=>e.data[0]<240))
  await $('midiInput').selectOption('')
  eq(await $('outClock').isDisabled(),false)
  eq(await $('outClock').isChecked(),false)

  await $('outClock').check()
  await play()
  await page.evaluate(()=>fakeMidi.connect(false))
  eq(await page.locator('#play.running').count(),0)
  eq(await $('outClock').isDisabled(),true)
  await page.evaluate(()=>fakeMidi.connect(true))
  eq(await $('notesOutput').inputValue(),'')
  await $('notesOutput').selectOption('test-sink')
  eq(await $('outClock').isChecked(),false)
  eq(await $('outCC').isChecked(),false)
  await $('outClock').check()
  await play()
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  ok((await state()).sent.some(e=>e.data[0]===252))
  eq(await $('notesOutput').isDisabled(),true)
  eq(await $('outClock').isChecked(),false)
  eq(errors,[])
  console.log('Monotribe fake master clock, offsets, SPP, CC playback, feedback blocking, panic and unplug passed.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
