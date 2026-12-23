// Exercise Web MIDI through the actual page without permission or a device.
// node monotribe/test_clock_ui.cjs [published monotribe.html URL]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')

async function check(browser,url) {
  const page=await browser.newPage({offline:!url,acceptDownloads:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.addInitScript(()=>{
    const state={requests:[],opens:[],closes:[],outputs:0}
    const grant={inputs:new Map(),get outputs(){state.outputs++;throw Error('Unexpected output access')}}
    const port=(id,name)=>({
      type:'input',id,name,state:'connected',connection:'closed',
      async open(){
        state.opens.push(this.id)
        this.connection='open'
        grant.onstatechange?.({port:this})
        return this
      },
      async close(){
        state.closes.push(this.id)
        this.connection='closed'
        grant.onstatechange?.({port:this})
        return this
      }
    })
    const p=port('clock-private-id','Test DAW')
    grant.inputs.set(p.id,p)
    grant.inputs.set('unused',port('unused','Other clock'))
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
      state.requests.push(options)
      return grant
    }})
    let stamp=performance.now()
    function send(...data) {
      if (data[0]===0xf8) stamp+=2500/120
      p.onmidimessage?.({data:Uint8Array.from(data),timeStamp:stamp})
    }
    function clocks(n){for(let i=0;i<n;i++)send(0xf8)}
    function connect(present){
      p.state=present?'connected':'disconnected'
      if(present) grant.inputs.set(p.id,p)
      else grant.inputs.delete(p.id)
      grant.onstatechange?.({port:p})
    }
    window.testClock={state,send,clocks,connect}
  })
  const target=url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href
  const response=await page.goto(target,{timeout:30000})
  if(url) ok(response.ok())
  const $=id=>page.locator('#'+id)
  const state=()=>page.evaluate(()=>testClock.state)
  async function save(){
    const [file]=await Promise.all([page.waitForEvent('download'),$('save').click()])
    return readFile(await file.path(),'utf8')
  }
  // Reopening the demo never asks to connect or chooses an input.
  const before=await save()
  await $('file').setInputFiles({name:'demo.json',mimeType:'application/json',buffer:Buffer.from(before)})
  await $('status').filter({hasText:/Project opened/}).waitFor()
  await page.locator('#sync > summary').click()
  eq((await state()).requests,[])
  await $('midiConnect').click()
  await page.waitForFunction(()=>document.getElementById('midiInput').options.length===3)
  eq((await state()).requests,[{sysex:false,software:true}])
  eq((await state()).opens,[])
  await $('midiInput').selectOption('clock-private-id')
  eq((await state()).opens,['clock-private-id'])
  eq(await $('play').isDisabled(),true)
  ok(!(await save()).includes('clock-private-id'))

  const steps=await page.evaluate(async()=>{
    const {send,clocks}=testClock
    const step=()=>document.getElementById('position').textContent
    const running=()=>document.getElementById('play').classList.contains('running')
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    clocks(12)
    send(0xfa)
    const armed=running()
    clocks(1)
    await frame()
    const first=[step(),running()]
    clocks(6)
    await frame()
    const second=step()
    send(0xfc)
    send(0xf2,8,0)
    send(0xfb)
    clocks(1)
    await frame()
    const located=step()
    document.getElementById('play').click()
    clocks(12)
    return [armed,first,second,located,running()]
  })
  eq(steps,[false,['STEP 01',true],'STEP 02','STEP 09',false])

  // Locate pattern two from the external song pointer. A remote stop must
  // give the trace back to the selected pattern, including both pad banks.
  await $('tryFlux').click()
  eq(await $('record').isDisabled(),true)
  await page.evaluate(()=>{testClock.send(0xf2,32,0);testClock.send(0xfb);testClock.clocks(1)})
  eq(await $('chainStep').textContent(),'2 / 3 · P2')
  eq(await page.locator('#values span').count(),2)
  await page.evaluate(()=>testClock.send(0xfc))
  eq(await $('chainStep').textContent(),'96 steps')
  eq(await page.locator('#values span').count(),1)

  // Intentionally withhold the clock. Late clocks alone cannot resume play.
  await page.evaluate(()=>{testClock.send(0xfa);testClock.clocks(1)})
  await page.waitForFunction(()=>document.getElementById('play').disabled)
  await page.evaluate(()=>testClock.clocks(8))
  eq(await page.locator('#play.running').count(),0)
  await page.evaluate(()=>{testClock.send(0xfb);testClock.clocks(1);testClock.connect(false)})
  eq(await page.locator('#play.running').count(),0)
  eq(await $('midiInput').inputValue(),'')
  await page.evaluate(()=>testClock.connect(true))
  eq(await $('midiInput').inputValue(),'')
  eq((await state()).opens,['clock-private-id'])
  await $('midiConnect').click()
  eq(await $('play').isEnabled(),true)
  eq((await state()).outputs,0)
  eq(errors,[])
  console.log('Monotribe MIDI sync passed with fake inputs, transport, SPP, timeout, unplug and reselection checks.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try {await check(browser,process.argv[2])} finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
