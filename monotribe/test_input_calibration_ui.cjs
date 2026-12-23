// node monotribe/test_input_calibration_ui.cjs [exact URL to monotribe.html]
// Muted Chromium, fake MIDI and deliberately backdated DOM timestamps.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')

function setup(){
  const grant=new EventTarget()
  const test=window.probe={requests:0,opens:[],sent:[]}
  const refresh=()=>grant.dispatchEvent(new Event('statechange'))
  function port(id,type,name){
    return Object.assign(new EventTarget(),{
      id,type,name,state:'connected',connection:'closed',
      async open(){this.connection='open';test.opens.push(id);refresh();return this},
      async close(){this.connection='closed';refresh();return this},
      send(data,time){test.sent.push({data:Array.from(data),time})},clear(){}
    })
  }
  const source=id=>port(id,'input','Double input')
  grant.inputs=new Map(['private-a','private-b'].map(id=>[id,source(id)]))
  grant.outputs=new Map([['loop',port('loop','output','Double input')],['sink',port('sink','output','Track')]])
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
    if(options.sysex!==false)throw Error('Unexpected SysEx')
    test.requests++
    return grant
  }})
  test.replace=id=>{
    grant.inputs.get(id).state='disconnected'
    refresh()
    grant.inputs.set(id,source(id))
    refresh()
  }
  test.send=(time,...data)=>{
    const event=new Event('midimessage')
    Object.defineProperty(event,'timeStamp',{value:time})
    event.data=Uint8Array.from(data)
    grant.inputs.get('private-a').dispatchEvent(event)
  }
  test.trim=value=>{
    const el=document.getElementById('inOffset')
    el.value=value
    el.dispatchEvent(new Event('change'))
  }
  window.AudioContext=class extends AudioContext{
    createBufferSource(){
      const node=super.createBufferSource(), start=node.start.bind(node)
      node.start=(origin,...args)=>{
        if(node.loop&&node.buffer.duration>1)test.elapsed=()=>1000*(this.currentTime-origin)
        return start(origin,...args)
      }
      return node
    }
  }
}

async function check(browser,url){
  const page=await browser.newPage({offline:!url,serviceWorkers:'block',acceptDownloads:true})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  await page.addInitScript(setup)
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const open=async id=>{
    if(!await $(id).evaluate(el=>el.open))await page.locator('#'+id+' > summary').click()
  }
  const select=id=>$('notesInput').selectOption('private-'+id)
  const trim=v=>page.evaluate(x=>probe.trim(x),v)
  async function save(){
    const [f]=await Promise.all([page.waitForEvent('download'),$('save').click()])
    const json=await readFile(await f.path(),'utf8')
    ok(!/private-|Double input|Desk alias/.test(json))
    return JSON.parse(json).patterns[0]
  }
  const report={
    format:'monotribe-offset/1',physical_restore:'unverified',synthetic:null,same_timebase:true,
    reference_port:'OUT',observed_port:'IN',reference_events:16,observed_events:16,matched_events:16,
    median_us:25000,jitter_mad_us:0,p95_abs_deviation_us:0,max_abs_deviation_us:0,
    drift_us:0,outliers:0,reasons:[],suggested_offset_ms:-25
  }
  async function review(changes,pattern){
    const json=JSON.stringify({...report,...changes})
    await $('inputTrimFile').setInputFiles({name:'time.json',mimeType:'application/json',buffer:Buffer.from(json)})
    await $('inputTrimReport').filter({hasText:pattern}).waitFor()
  }
  await open('ports')
  await open('inputCalibration')
  await review({synthetic:true},/Preview only/)
  eq(await page.evaluate(()=>probe.requests),0)
  eq(await $('inOffset').isDisabled(),true)
  await $('notesConnect').click()
  await select('a')
  await review({observed_port:'OUT'},/IN observation/)
  eq(await $('inputTrimApply').isDisabled(),true)
  await review({},/Offset -25 ms/)
  await $('inputTrimVerified').check()
  await $('inputTrimApply').click()
  eq(await $('inOffset').inputValue(),'-25')
  await $('inputTrimAlias').fill('Desk alias')
  await $('inputTrimSave').click()
  eq(await page.evaluate(()=>JSON.parse(localStorage.getItem('monotribe.input-offsets.v1'))),[['Desk alias',-25]])
  eq(await page.evaluate(()=>localStorage.getItem('monotribe.output-offsets.v1')),null)
  await select('b')
  eq(await $('inOffset').inputValue(),'0')
  await trim(350)
  eq(await $('inOffset').inputValue(),'100')
  await select('a')
  eq(await $('inOffset').inputValue(),'-25')
  await page.evaluate(()=>probe.replace('private-a'))
  eq(await $('notesInput').inputValue(),'')
  await select('a')
  eq(await $('inOffset').inputValue(),'0')
  await page.reload({timeout:30000})
  await open('ports')
  await open('inputCalibration')
  eq(await page.evaluate(()=>probe.requests),0)
  await $('notesConnect').click()
  await select('a')
  await $('inputTrimList').selectOption('Desk alias')
  eq(await $('inOffset').inputValue(),'0')
  await $('inputTrimUse').click()
  eq(await $('inOffset').inputValue(),'-25')
  await $('outConnect').click()
  await $('notesOutput').selectOption('loop')
  eq(await $('notesOutput').inputValue(),'')
  eq(await page.evaluate(()=>probe.opens),['private-a'])
  await $('notesOutput').selectOption('sink')
  eq(await $('outOffset').inputValue(),'0')
  await $('outClock').check()
  await $('play').click()
  await page.waitForFunction(()=>probe.sent.some(e=>e.data[0]===248))
  await page.evaluate(()=>{
    probe.sent.length=0
    probe.trim(-100)
    probe.send(performance.now(),148,96,80)
    probe.send(performance.now(),132,96,0)
  })
  eq(await $('inOffset').inputValue(),'-50')
  eq(await page.locator('#play.running').count(),1)
  await page.waitForFunction(()=>probe.sent.some(e=>e.data[0]===248))
  ok(await page.evaluate(()=>probe.sent.every(e=>e.data[0]!==252&&!(e.data[0]===148&&e.data[1]===96))))
  await $('play').click()
  await $('outConnect').click()
  await $('reset').click()
  await $('bpm').fill('120')
  await $('bpm').press('Tab')
  await $('speed').selectOption('1')
  await $('inCC').check()
  await open('automation')
  await $('controller').selectOption('74')
  // Free recording has a local origin. Three messages handled in one task
  // still span 24 ticks. A positive trim leaves space before the first key.
  await trim(50)
  await $('record').click()
  await page.evaluate(()=>{
    const t=performance.now()-140
    probe.send(t,148,86,91)
    probe.send(t+62.5,228,0,80)
    probe.send(t+125,132,86,0)
  })
  await $('record').click()
  const free=(await save()).flux.a.events
  eq(free.map(e=>[e.at,e.pitch,e.gate]),[[9,8600,12],[21,8650,12]])
  await page.evaluate(()=>probe.send(performance.now(),228,0,64))
  // Internal playback. Compare against the actual AudioContext launch time,
  // allowing for its block quantization. Dispatch backdated messages together.
  async function internal(id,offset){
    await $('rewind').click()
    await trim(offset)
    await page.evaluate(()=>{probe.elapsed=null})
    await $(id).click()
    await page.waitForFunction(()=>probe.elapsed?.()>280)
    const first=await page.evaluate(({id,offset})=>{
      const t=performance.now()-140, first=(probe.elapsed()-140+offset)*.192
      if(id==='dub'){
        probe.send(t,148,89,100)
        probe.send(t+62.5,228,0,80)
        probe.send(t+125,132,89,0)
      }else{
        probe.send(t,180,74,17)
        probe.send(t+125,180,74,101)
      }
      return first
    },{id,offset})
    await page.locator('#'+id+'[aria-pressed=false]').waitFor()
    await $('play').click()
    const pattern=await save()
    const points=id==='dub'?pattern.flux.a.events.filter(e=>e.pitch>=8900):pattern.automation.a
    eq(points.length,2)
    ok(Math.abs(points[0].at-first)<=2)
    ok(Math.abs(points[1].at-first-(id==='dub'?12:24))<=2)
    if(id==='dub')ok(Math.abs(points[1].gate-12)<=2)
  }
  await internal('dub',-50)
  await internal('ccArm',50)
  // External master and notes share the input. All clock messages below
  // have the same stamp to exercise batch delivery without tempo changes.
  await open('sync')
  await $('midiConnect').click()
  await $('midiInput').selectOption('private-a')
  await trim(-25)
  await $('dub').click()
  await page.evaluate(()=>{
    const stamp=performance.now()-25, send=probe.send
    const pulse=n=>{for(let i=0;i<n;i++)send(stamp,248)}
    send(stamp,250)
    pulse(13)
    send(stamp-15,148,91,90)
    probe.trim(100)
    pulse(6)
    send(stamp-15,228,0,80)
    pulse(4)
    send(stamp-15,132,91,0)
    pulse(26)
    send(stamp,252)
  })
  const external=(await save()).flux.a.events.filter(e=>e.pitch>=9100)
  eq(external.map(e=>[e.at,e.gate,e.pitch]),[[40,24,9100],[64,16,9150]])
  await trim(50)
  await $('ccArm').click()
  await page.evaluate(()=>{
    const stamp=performance.now()-25, send=probe.send
    const pulse=n=>{for(let i=0;i<n;i++)send(stamp,248)}
    send(stamp,250)
    pulse(7)
    send(stamp-15,180,74,13)
    probe.trim(-25)
    pulse(6)
    send(stamp-15,180,74,67)
    pulse(35)
    send(stamp-15,180,74,107)
    pulse(1)
    send(stamp,252)
  })
  eq((await save()).automation.a.map(e=>[e.at,e.value]),[[30,13],[54,67],[191,107]])
  eq(await $('inputTrimState').textContent(),'-25 ms')
  await page.setViewportSize({width:360,height:820})
  eq(await $('inputCalibration').evaluate(el=>el.scrollWidth<=el.clientWidth),true)
  eq(errors,[])
  console.log('Monotribe input offsets, privacy, timestamped CC, note and bend capture on both clocks passed.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
