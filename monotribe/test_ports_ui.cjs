// node monotribe/test_ports_ui.cjs [published monotribe.html URL]
// Shadow Web MIDI before the page loads. Never enumerate or open real ports.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')

async function check(browser,url) {
  const page=await browser.newPage({offline:!url,acceptDownloads:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(8000)
  await page.addInitScript(()=>{
    const state={requests:[],opens:[],closes:[],outputs:0,sent:[],clears:0}
    const grant=new EventTarget(), outputs=new Map()
    grant.inputs=new Map()
    const refresh=()=>grant.dispatchEvent(new Event('statechange'))
    function port(id,name,type){
      return Object.assign(new EventTarget(),{
        id,name,type,state:'connected',connection:'closed',
        async open(){state.opens.push(id);this.connection='open';refresh();return this},
        async close(){state.closes.push(id);this.connection='closed';refresh();return this},
        clear(){state.clears++},
        send(bytes,time){
          if(this.fail)throw Error('Device gone')
          if(this.connection!=='open')throw Error('Port not open')
          state.sent.push({bytes:Array.from(bytes),time})
        }
      })
    }
    const input=port('private-source','DAW','input')
    const output=port('private-sink','Synth','output')
    grant.inputs.set(input.id,input)
    outputs.set(output.id,output)
    outputs.set('echo',port('echo','DAW','output'))
    Object.defineProperty(grant,'outputs',{get(){state.outputs++;return outputs}})
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
      state.requests.push(options)
      return grant
    }})
    function send(...data){
      const e=new Event('midimessage')
      e.data=new Uint8Array(data)
      input.dispatchEvent(e)
    }
    function connect(port,connected){
      port.state=connected?'connected':'disconnected'
      refresh()
    }
    window.testPorts={state,send,input,output,connect}
  })
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const state=()=>page.evaluate(()=>testPorts.state)
  const running=()=>page.locator('#play.running').count()
  await page.locator('#ports > summary').click()
  eq((await state()).requests,[])
  for(const [id,value] of [['inA','5'],['outA','5'],['inB','9'],['outB','9']])
    eq(await $(id).inputValue(),value)
  await $('notesConnect').click()
  eq((await state()).opens,[])
  await $('notesInput').selectOption('private-source')
  eq((await state()).opens,['private-source'])
  eq((await state()).outputs,0)
  await $('outConnect').click()
  eq((await state()).requests,Array(2).fill({sysex:false,software:true}))
  await $('notesOutput').selectOption('echo')
  match(await $('portState').textContent(),/separate/)
  eq((await state()).opens,['private-source'])
  await $('notesOutput').selectOption('private-sink')
  eq((await state()).opens,['private-source','private-sink'])
  // Record from a custom channel without enabling clock or sending MIDI thru.
  await $('inA').selectOption('1')
  await $('record').click()
  await page.evaluate(()=>testPorts.send(148,57,70))
  eq(await $('ribbonPitch').textContent(),'')
  await page.evaluate(()=>testPorts.send(144,63,99))
  eq(await $('ribbonPitch').textContent(),'MIDI 63')
  await page.evaluate(()=>testPorts.send(144,63,0))
  await $('record').click()
  eq((await state()).sent,[])
  const [file]=await Promise.all([page.waitForEvent('download'),$('save').click()])
  const json=await readFile(await file.path(),'utf8')
  ok(!json.includes('private-'))
  eq(JSON.parse(json).patterns[0].flux.a.events[0].pitch,6300)

  // Ambiguous channels mute all outbound lanes. Editing a running route
  // stops playback before the replacement takes effect.
  await $('outA').selectOption('9')
  match(await $('portState').textContent(),/muted/)
  await $('play').click()
  await page.locator('#play.running').waitFor()
  eq((await state()).sent,[])
  await $('outA').selectOption('16')
  eq(await running(),0)
  await $('outDrums').check()
  await $('play').click()
  await page.waitForFunction(()=>testPorts.state.sent.some(e=>e.bytes[0]===159))
  const played=(await state()).sent
  ok(played.some(e=>e.bytes[0]===159&&e.bytes[1]===63))
  ok(played.every(e=>Number.isFinite(e.time)&&[8,9,14].includes(e.bytes[0]>>4)))
  await $('panic').click()
  eq(await running(),0)
  ok((await state()).clears>0)
  eq((await state()).sent.slice(-8).map(e=>e.bytes),
    [16,6,7,8,9,11,12,13].map(channel=>[175+channel,123,0]))

  // Clock and notes can listen on the same port. Closing only the note
  // subscription leaves clock running and the external transport available.
  await page.locator('#sync > summary').click()
  await $('midiConnect').click()
  await $('midiInput').selectOption('private-source')
  await $('notesConnect').click()
  eq((await state()).closes,[])
  await page.evaluate(()=>{
    testPorts.state.sent.length=0
    testPorts.send(250)
    testPorts.send(248)
  })
  ok((await state()).sent.some(e=>e.bytes[0]===159))
  await page.evaluate(()=>testPorts.send(252))
  eq(await running(),0)
  await $('midiConnect').click()
  eq((await state()).closes,['private-source'])

  // Losing the output stops the transport. Reappearance lists the device
  // without opening it. A failed send also disarms the output.
  await $('play').click()
  await page.locator('#play.running').waitFor()
  await page.evaluate(()=>testPorts.connect(testPorts.output,false))
  eq(await running(),0)
  eq(await $('notesOutput').inputValue(),'')
  const before=(await state()).opens.length
  await page.evaluate(()=>testPorts.connect(testPorts.output,true))
  eq((await state()).opens.length,before)
  eq(await $('notesOutput').inputValue(),'')
  await $('notesOutput').selectOption('private-sink')
  await page.evaluate(()=>{testPorts.output.fail=true})
  await $('play').click()
  await $('portState').filter({hasText:/failed/}).waitFor()
  eq(await running(),0)
  eq(await $('notesOutput').isDisabled(),true)
  await checkOverdub(page)
  eq(errors,[])
  console.log('Monotribe fake MIDI, channel mapping, clock sharing, synchronized overdubs, playback, panic and loss passed.')
}

async function checkOverdub(page){
  const $=id=>page.locator('#'+id)
  async function save(){
    const [file]=await Promise.all([page.waitForEvent('download'),$('save').click()])
    return JSON.parse(await readFile(await file.path(),'utf8'))
  }
  // Internal time. Keep the last six positions while replacing a short
  // section near the start of a running linked turn. One undo restores all.
  await $('tryLive').click()
  await $('bpm').fill('60')
  await $('bpm').press('Tab')
  const demo=await save()
  await $('dub').click()
  await page.locator('#play.running').waitFor()
  await $('ribbon').focus()
  await page.keyboard.press('Home')
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>parseFloat(document.getElementById('progress').style.width)>10)
  await page.keyboard.up('Space')
  await page.locator('#dub[aria-pressed=false]').waitFor()
  eq(await page.locator('#play.running').count(),1)
  await $('play').click()
  const punched=await save()
  const a=punched.patterns[0].flux.a.events
  ok(a.some(e=>e.pitch===4800))
  eq(a.at(-1),demo.patterns[0].flux.a.events.at(-1))
  eq(punched.patterns[1],demo.patterns[1])
  await $('undo').click()
  eq(await save(),demo)
  // External time. B waits for its own turn. 48 clocks make eight steps.
  await page.locator('[data-bank=b]').click()
  await $('bpm').fill('120')
  await $('bpm').press('Tab')
  await $('notesConnect').click()
  await $('notesInput').selectOption('private-source')
  await $('midiConnect').click()
  await $('midiInput').selectOption('private-source')
  const original=await save()
  await $('dub').click()
  eq(await $('record').isDisabled(),true)
  await page.evaluate(()=>{
    const {send}=testPorts, pulses=n=>{for(let i=0;i<n;i++)send(248)}
    send(250)
    pulses(49)
    send(152,83,100)
    pulses(3)
    send(232,0,80)
    pulses(3)
    send(136,83,0)
    pulses(42)
    send(252)
  })
  const after=await save(), b=after.patterns[0].flux.b
  ok(b.on)
  const e=b.events.find(e=>e.pitch===8300)
  const slide=b.events.find(e=>e.pitch===8350)
  ok(e.at<=4 && slide.tie && slide.at===e.at+e.gate && e.gate+slide.gate>=20 && e.gate+slide.gate<=28)
  eq(after.patterns[0].flux.a,original.patterns[0].flux.a)
  eq(after.patterns[0].panel,original.patterns[0].panel)
  eq(after.patterns[1],original.patterns[1])
  // A partial pass must not replace the last committed take on clock loss.
  await $('dub').click()
  await page.evaluate(()=>{
    const {send}=testPorts
    send(242,8,0)
    send(251)
    send(248)
    send(152,72,100)
  })
  await $('midiState').filter({hasText:/Clock lost/}).waitFor()
  eq(await $('dub').getAttribute('aria-pressed'),'false')
  eq(await save(),after)

  await page.locator('#automation > summary').click()
  await $('controller').selectOption('74')
  await $('inCC').check()
  await $('ccArm').click()
  await page.evaluate(()=>{
    const {send}=testPorts
    const pulse=n=>{for(let i=0;i<n;i++)send(248)}
    send(242,8,0)
    send(251)
    pulse(1)
    send(184,74,21)
    send(184,7,33)
    send(144,50,0)
    send(176,74,99)
    pulse(24)
    send(184,74,118)
    pulse(24)
    send(252)
  })
  const result=await save()
  eq(result.format,'monotribe-set/3')
  const controls=result.patterns[0].automation
  eq(controls.a,[])
  eq(controls.b.map(e=>[e.cc,e.value]),[[74,21],[74,118]])
  ok(controls.b[0].at<=4&&controls.b[1].at>=96&&controls.b[1].at<=100)
  eq(result.patterns[0].flux,after.patterns[0].flux)
  eq(await $('ccArm').getAttribute('aria-pressed'),'false')
  await $('ccArm').click()
  await page.evaluate(()=>{
    const {send}=testPorts
    send(242,8,0)
    send(251)
    send(248)
    send(184,74,2)
    send(252)
  })
  eq(await save(),result)
  await $('ccClear').click()
  eq((await save()).patterns[0].automation.b,[])
  await $('undo').click()
  eq(await save(),result)
  await $('controller').selectOption('11')
  await $('ccTick').press('End')
  await $('ccValue').press('Home')
  await $('ccSet').click()
  eq((await save()).patterns[0].automation.b.at(-1),{at:191,cc:11,value:0})
  await $('ccDelete').click()
  eq(await save(),result)
  await $('envelope').scrollIntoViewIfNeeded()
  const box=await $('envelope').boundingBox()
  await page.mouse.move(box.x+box.width*.2,box.y+box.height*.2)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*.7,box.y+box.height*.8,{steps:4})
  await page.mouse.up()
  const written=(await save()).patterns[0].automation.b.filter(e=>e.cc===11)
  ok(written.length>=94 && written[0].value>written.at(-1).value)
  await $('undo').click()
  eq(await save(),result)

  await $('voicePart').selectOption('hat')
  await $('voiceLevel').press('Home')
  await $('voiceTune').press('End')
  await $('voiceDecay').press('End')
  await $('voiceListen').click()
  const voices=(await save()).patterns[0].analog.b.drums
  eq(voices.hat,{level:0,tune:12,decay:200})
  eq(voices.kick,{level:100,tune:0,decay:100})
  await $('voiceReset').click()
  eq(await save(),result)
  console.log('Clocked MIDI CC capture, interruption, pointer drawing, tick edits and individual drum reset passed.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
