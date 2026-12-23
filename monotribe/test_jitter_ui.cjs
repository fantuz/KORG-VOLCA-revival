// node monotribe/test_jitter_ui.cjs [published URL or local file URL]
// Playwright, muted audio, simulated input only. No real hardware timing.
'use strict'
const {chromium}=require('playwright')
const {ok,deepStrictEqual:eq,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')

function setup(){
  const access=new EventTarget()
  const port=()=>Object.assign(new EventTarget(),{
    name:'Private input',id:'test-device-alpha',type:'input',state:'connected',connection:'closed',
    async open(){this.connection='open';return this},
    async close(){this.connection='closed';return this}
  })
  const probe=window.probe={requests:0}
  access.inputs=new Map([['test-device-alpha',port()]])
  access.outputs=new Map()
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
    if(options.sysex!==false)throw Error('Unexpected SysEx')
    probe.requests++
    return access
  }})
  probe.replug=()=>{
    access.inputs.set('test-device-alpha',port())
    access.dispatchEvent(new Event('statechange'))
  }
  probe.pass=(paired=false)=>{
    const input=access.inputs.get('test-device-alpha')
    const base=performance.now()
    let now=base
    Object.defineProperty(performance,'now',{value:()=>now,configurable:true})
    function send(time,...bytes){
      const e=new Event('midimessage')
      Object.defineProperty(e,'timeStamp',{value:base+time})
      now=base+time+2
      e.data=Uint8Array.from(bytes)
      input.dispatchEvent(e)
    }
    try{
      if(paired)send(0,0xfa)
      for(let i=0;i<192;i++){
        const t=10+i*20
        send(t,0xf8)
        if(paired&&i%6===0){
          send(t+4,0x98,64,80)
          send(t+8,0x88,64,0)
        }
      }
    }finally{delete performance.now}
  }
}

async function check(browser,target){
  const page=await browser.newPage({offline:target.startsWith('file:'),serviceWorkers:'block',acceptDownloads:true})
  page.setDefaultTimeout(9000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.isNavigationRequest()&&!r.url().startsWith('blob:'))requests.push(r.url())})
  await page.addInitScript(setup)
  const response=await page.goto(target,{timeout:30000})
  if(response)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const click=id=>$(id).click()
  const get=async id=>{
    const [download]=await Promise.all([page.waitForEvent('download'),click(id)])
    return JSON.parse(await readFile(await download.path(),'utf8'))
  }
  for(const id of ['ports','inputCalibration','inputJitter'])await page.locator('#'+id+' > summary').click()
  eq(await $('jitterStart').isDisabled(),true)
  ok(await $('jitterUnit').isHidden())
  await click('jitterDemo')
  eq(await $('jitterMode').inputValue(),'paired')
  ok(await $('jitterUnit').isVisible())
  const demo=await get('jitterSave')
  eq([demo.example,demo.relativeTrimMs],[true,-4])
  eq(await page.evaluate(()=>probe.requests),0)
  eq(await $('inOffset').inputValue(),'0')
  for(const width of [360,768,1280]){
    await page.setViewportSize({width,height:900})
    ok(await $('inputJitter').evaluate(e=>e.scrollWidth<=e.clientWidth))
  }
  await click('notesConnect')
  const select=()=>$('notesInput').selectOption('test-device-alpha')
  await select()
  eq(await $('jitterSave').isDisabled(),true)
  await $('jitterMode').selectOption('clock')
  await $('inOffset').fill('17')
  await $('inOffset').press('Tab')
  await click('jitterStart')
  await page.evaluate(()=>probe.pass())
  await $('jitterResult').waitFor()
  eq(await $('jitterBars').evaluate(e=>e.getAttribute('d').split('M').length-1),191)
  eq(await $('jitterSpread').textContent(),'0.00 ms')
  eq(await $('jitterDispatch').textContent(),'2.00 ms')
  const clock=await get('jitterSave')
  eq([clock.clocks,clock.tempoBpm,clock.relativeTrimMs],[192,125,null])
  await $('jitterMode').selectOption('paired')
  await $('jitterUnit').selectOption('b')
  await click('jitterStart')
  match(await $('jitterState').textContent(),/Waiting for Start/)
  await page.evaluate(()=>probe.pass(true))
  await $('jitterResult').waitFor()
  const paired=await get('jitterSave')
  eq([paired.example,paired.notes,paired.relativeTrimMs,paired.phase.medianMs],[false,32,-4,4])
  match(await $('jitterAdvice').textContent(),/No offset applied/)
  eq(await $('inOffset').inputValue(),'17')
  eq(await $('outOffset').inputValue(),'0')
  eq(await $('midiInput').inputValue(),'')
  ok(!/test-device-alpha|Private input|timeStamp|channel|pitch|\[/.test(JSON.stringify(paired)))
  ok(!/jitter|Private input|test-device-alpha/.test(JSON.stringify(await get('save'))))
  eq(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/jitter/i.test(k))),[])
  await click('jitterStart')
  await page.evaluate(()=>probe.replug())
  eq(await $('jitterStart').isDisabled(),true)
  eq(await $('jitterSave').isDisabled(),true)
  await select()
  await $('inB').selectOption('0')
  eq(await $('jitterStart').isDisabled(),true)
  await $('jitterUnit').selectOption('a')
  await click('jitterStart')
  await click('jitterStart')
  match(await $('jitterState').textContent(),/Too few/)
  await click('jitterDemo')
  await click('jitterClear')
  eq(await $('jitterSave').isDisabled(),true)
  eq(await page.evaluate(()=>probe.requests),1)
  eq(errors,[])
  eq(requests,[])
  console.log('Jitter panel passed. Muted fake MIDI, independent clock and note timing, offset unchanged, summaries, privacy, replug and three widths.')
}
;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2]||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
