// node monotribe/test_performance_ui.cjs [published monotribe.html URL]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,match,ok}=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
require('./panel.js')
require('./cpu.js')
const Performance=require('./performance.js'), Audio=require('./audio.js'), Midi=require('./midi.js')

async function check(browser,url) {
  const target=url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href
  const page=await browser.newPage({offline:!url,acceptDownloads:true,serviceWorkers:'block'})
  const errors=[],requests=[]
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('websocket',ws=>requests.push(ws.url()))
  await page.route('**/*',route=>{
    const r=route.request()
    if(r.isNavigationRequest() && r.url()===target) return route.continue()
    requests.push(r.url())
    return route.abort()
  })
  await page.addInitScript(()=>{
    window.ports=[]
    for(const [obj,key] of [[navigator,'requestMIDIAccess'],[navigator.mediaDevices,'getUserMedia']]){
      if(obj) Object.defineProperty(obj,key,{value:async()=>{window.ports.push(key);throw Error(key)}})
    }
  })
  const response=await page.goto(target,{timeout:30000})
  if(url) ok(response.ok())
  const $=selector=>page.locator(selector)
  const click=selector=>$(selector).click()
  const pressed=selector=>$(selector).getAttribute('aria-pressed')
  const reference=JSON.parse(await $('#reference').textContent())
  async function download(id,name) {
    if(id!=='save') await click('#export')
    const [file]=await Promise.all([page.waitForEvent('download'),click('#'+id)])
    eq(file.suggestedFilename(),'Monotribe-'+name)
    return readFile(await file.path())
  }
  const save=async()=>JSON.parse(await download('save','set.json'))
  async function open(data,message) {
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('#open')])
    await chooser.setFiles({name:'set.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    await $('#status').filter({hasText:message}).waitFor()
  }
  async function commit(id,value) {
    await $(id).fill(value)
    await $(id).press('Tab')
  }
  // Move only after several ticks. The test compares musical relationships
  // instead of assuming a particular time for browser and pointer events.
  const advancing=()=>page.waitForFunction(()=>parseFloat(document.querySelector('#progress').style.width)>2)
  async function finish() {
    if(await pressed('#record')==='true') await click('#record')
    eq(await pressed('#flux'),'true')
    eq(await pressed('#record'),'false')
    match(await $('#gesture').getAttribute('d'),/^M.*L/)
  }

  await $('#speed').selectOption('4')
  await $('#range').selectOption('wide')
  await click('#record')
  const box=await $('#ribbon').boundingBox()
  const drag=x=>page.mouse.move(box.x+x*box.width,box.y+box.height/2)
  await drag(.173)
  await page.mouse.down()
  await advancing()
  await drag(.713)
  await page.mouse.up()
  await finish()
  const first=await save()
  eq(first.format,'monotribe-set/1')
  const a=first.patterns[0].flux.a
  ok(a.on && a.events.length>=2)
  eq(a.events[0].at,0)
  ok(a.events.some(e=>e.pitch%100))
  ok(a.events.some(e=>e.tie))
  eq(first.patterns[0].panel,reference.project)
  eq(first.patterns[0].flux.b.events,[])
  const trace=JSON.parse(await download('json','trace.json'))
  eq(trace,Performance.checked(first.patterns[0],reference).frames)
  await click('#flux')
  eq((await save()).patterns[0].flux.a,{...a,on:false})
  eq(JSON.parse(await download('json','trace.json')),reference.frames)
  await click('#flux')
  await click('#erase')
  ok(await $('#flux').isDisabled())
  await click('#undo')
  eq(await save(),first)

  // Escape during live input must preserve the last committed take.
  await click('#record')
  await $('#ribbon').focus()
  await page.keyboard.down('Space')
  await advancing()
  await page.keyboard.press('Escape')
  await page.keyboard.up('Space')
  eq(await pressed('#record'),'false')
  eq(await save(),first)

  await click('[data-bank=b]')
  await $('#range').selectOption('key')
  await $('#speed').selectOption('2')
  await click('#record')
  await $('#ribbon').focus()
  await page.keyboard.press('Home')
  await page.keyboard.down('Space')
  await advancing()
  await page.keyboard.press('ArrowRight')
  // Hold through the last step. Finishing automatically must release the
  // voice even though the keyup arrives after recording has stopped.
  await $('#record[aria-pressed=false]').waitFor()
  eq(await $('#ribbon.held').count(),0)
  await page.keyboard.up('Space')
  await finish()
  await click('#analog summary')
  for(const id of ['#drive','#resonance','#depth']) await $(id).press('End')
  await $('#target').selectOption('both')
  await $('#hold').selectOption('6')
  await commit('#seed','1267')
  const edited=await save(), current=edited.patterns[0]
  eq(current.flux.a,a)
  eq(current.flux.b.events.map(e=>e.pitch),[4800,4900])
  eq(current.flux.b.events.reduce((ticks,e)=>ticks+e.gate,0),192)
  eq(current.analog.a,first.patterns[0].analog.a)
  eq(current.analog.b,{resonance:100,drive:100,depth:100,target:'both',hold:6,seed:1267})
  await click('#copy')
  const copied=await save()
  eq(copied.patterns,[current,current])
  eq(copied.selected,1)
  await click('[data-mode=both]')
  await commit('#order','2 1 2')
  if(await pressed('#chain')!=='true') await click('#chain')
  const set=await save()
  eq(set.order,[1,0,1])
  eq(set.patterns[0],current)
  eq(set.patterns[1].panel.mode,'both')
  await click('#remove')
  eq((await save()).patterns.length,1)
  await click('#undo')
  eq(await save(),set)
  await click('#reset')
  await open(set,/opened/i)
  eq(await save(),set)
  for(const key of ['order','pitch','seed']){
    const broken=structuredClone(set)
    if(key==='order') broken.order.push(9)
    if(key==='pitch') broken.patterns[0].flux.a.events[0].pitch=12701
    if(key==='seed') broken.patterns[0].analog.b.seed=0
    await open(broken,/Cannot open/)
    eq(await save(),set)
  }

  await click('#tryFlux')
  const demo=await save()
  eq(demo,Performance.demo(reference.project))
  const {frames,loops}=Performance.chain(demo,reference)
  eq(JSON.parse(await download('chainTrace','chain.json')),frames)
  eq(await download('chainMidi','chain.mid'),Buffer.from(Midi.encode(frames,120)))
  const wav=await download('chainWav','chain.wav')
  const samples=44100*4
  eq(wav.length,44+2*samples*demo.order.length)
  for(const [i,n] of demo.order.entries()) {
    const rendered=Audio.render(loops.get(n).frames,120,44100,Performance.patch(demo.patterns[n]))
    const expected=Buffer.from(Audio.wav(rendered))
    let max=0
    for(let j=0;j<samples;j++)
      max=Math.max(max,Math.abs(wav.readInt16LE(44+2*(i*samples+j))-expected.readInt16LE(44+2*j)))
    ok(max<=1,'PCM error in chain position '+(i+1)+' was '+max)
  }
  await click('#play')
  await $('#play.running').waitFor()
  await $('#chainStep').filter({hasText:'2 / 3 · P2'}).waitFor()
  eq(await $('#values span').count(),2)
  await click('#play')
  eq(await $('#play.running').count(),0)
  eq(await $('#chainStep').textContent(),'96 steps')
  await $('details').evaluateAll(nodes=>nodes.forEach(d=>d.open=true))
  for(const width of [320,360,390,414,650,651,768,881,1001,1280]) {
    await page.setViewportSize({width,height:800})
    eq(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    const clipped=await page.locator('button').evaluateAll(nodes=>
      nodes.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.id||b.title))
    eq(clipped,[],'Clipped buttons at '+width+' px: '+clipped.join(', '))
  }
  eq(await page.evaluate(()=>window.ports),[])
  eq(errors,[])
  eq(requests,[])
  console.log('Performance controls passed. Mouse and keyboard Flux, cancel, erase, undo, two patches, order, chain handoffs, set validation, MIDI, WAV, traces and ten widths with no device or network access.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try {await check(browser,process.argv[2])} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
