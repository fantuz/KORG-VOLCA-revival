// node monotribe/test_live_ui.cjs [published monotribe.html URL]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,match,ok}=require('node:assert/strict')
const {isDeepStrictEqual}=require('node:util')
const {readFile}=require('node:fs/promises')
const {resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
require('../workstation/project.js')
const model=require('./performance.js')
const bridge=require('./studio.js')

// Native samples and non-Monotribe tracks, both Monotribes, a chain longer
// than the simulator accepts, and project data that must survive an overlay.
function studioProject(){
  const project=Score.prism(), band=Score.make(true)
  for(const [n,scene] of project.scenes.entries())
    for(let i=4;i<12;i++)scene[i]=band.scenes[n][i]
  project.chain='ABCDEFGH'.repeat(3)
  project.chaining=true
  project.timing=[{bar:1,tick:0,meter:'3/4'},{bar:2,tick:2,us:600000}]
  project.automation=[{channel:5,cc:7,points:[[0,100],[800,96]]}]
  project.scenes[7][11].locks[3]={cutoff:58,color:45,decay:28}
  project.mix[4].mute=true
  return Score.validate(project)
}

async function check(browser,url){
  const target=url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href
  const page=await browser.newPage({offline:!url,serviceWorkers:'block',acceptDownloads:true})
  page.setDefaultTimeout(10000)
  const errors=[],requests=[],files=[]
  page.on('download',d=>files.push(d.suggestedFilename()))
  page.on('pageerror',e=>errors.push(e.stack || e.message))
  page.on('websocket',ws=>requests.push(ws.url()))
  await page.route('**/*',route=>{
    const r=route.request()
    if(r.isNavigationRequest() && r.url()===target)return route.continue()
    requests.push(r.url())
    return route.abort()
  })
  await page.addInitScript(()=>{
    window.ports=[]
    for(const [object,key] of [[navigator,'requestMIDIAccess'],[navigator.mediaDevices,'getUserMedia']]){
      if(object)Object.defineProperty(object,key,{value:async()=>{window.ports.push(key);throw Error(key)}})
    }
  })
  const response=await page.goto(target,{timeout:30000})
  if(url)ok(response.ok())
  const $=selector=>page.locator(selector)
  const click=selector=>$(selector).click()
  const factory=JSON.parse(await $('#reference').textContent()).project
  const same=(a,b,message)=>ok(isDeepStrictEqual(a,b),message)
  async function download(button,name){
    const [file]=await Promise.all([page.waitForEvent('download'),click(button)])
    eq(file.suggestedFilename(),name)
    return JSON.parse(await readFile(await file.path(),'utf8'))
  }
  const save=()=>download('#save','Monotribe-set.json')
  async function choose(button,file){
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click(button)])
    await chooser.setFiles(file)
  }
  async function open(button,data,status){
    await choose(button,{name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    if(status)await $('#status').filter({hasText:status}).waitFor()
  }
  async function preview({counts,warnings}){
    await $('#exchange[open]').waitFor()
    const numbers=(await $('#exchangeStats').innerText()).match(/\d+/g).map(Number)
    eq(numbers,[counts.patterns,counts.notes,counts.hits])
    const lines=await $('#losses li').allTextContents()
    eq(lines.slice(0,warnings.length),warnings)
  }
  async function cancel(){
    const before=files.length
    await click('#cancelStudio')
    await $('#exchange').waitFor({state:'hidden'})
    eq(files.length,before)
  }

  // Original panel and Flux saves retain their old formats. A single new
  // control upgrades every unit. Undo must restore the untouched v1 set.
  eq(await download('#save','Monotribe-panel.json'),factory)
  await click('#tryFlux')
  const v1=model.demo(factory)
  eq(await save(),v1)
  ok(await $('#drumTune').isDisabled())
  ok(await $('#drumDecay').isDisabled())
  ok(await $('#seed').isEnabled())
  await $('#lfo').selectOption('sine')
  const converted=model.upgrade(v1)
  converted.patterns[0].analog.a.lfo='sine'
  eq(await save(),converted)
  await click('#undo')
  eq(await save(),v1)

  await click('#tryLive')
  const live=model.liveDemo(factory)
  eq(live.format,'monotribe-set/2')
  eq(await save(),live)
  eq(await $('#lfo').inputValue(),'triangle')
  ok(await $('#seed').isDisabled())
  match(await $('#periodLabel').innerText(),/cycle/i)
  await $('#lfo').selectOption('saw')
  await $('#target').selectOption('both')
  await $('#hold').selectOption('6')
  await $('#drumTune').press('End')
  await $('#drumDecay').press('Home')
  Object.assign(live.patterns[0].analog.a,{lfo:'saw',target:'both',hold:6,drumTune:12,drumDecay:25})
  await click('[data-bank=b]')
  eq(await $('#lfo').inputValue(),'hold')
  ok(await $('#seed').isEnabled())
  await $('#lfo').selectOption('square')
  await $('#drumModel').selectOption('classic')
  ok(await $('#drumDecay').isDisabled())
  Object.assign(live.patterns[0].analog.b,{lfo:'square',drumModel:'classic'})
  eq(await save(),live)
  await click('#reset')
  await open('#open',live,/opened/i)
  eq(await save(),live)
  eq(await $('#drumTune').inputValue(),'12')
  eq(await $('#drumDecay').inputValue(),'25')
  const malformed=structuredClone(live)
  malformed.patterns[1].analog.b.drumTune=13
  await open('#open',malformed,/cannot open/i)
  eq(await save(),live)

  await click('#studio summary')
  ok(await $('#mergeStudio').isDisabled())
  ok(await $('#keepFlux').isChecked())
  const fresh=bridge.toStudio(live,null,{includeOriginal:true})
  await click('#exportStudio')
  await preview(fresh)
  match(await $('#losses').innerText(),/pitches rounded/)
  await cancel()
  eq(await save(),live)
  await click('#exportStudio')
  await preview(fresh)
  const created=Score.validate(await download('#acceptStudio','Monotribe.volca.json'))
  same(created,fresh.project,'Studio download differs from the reviewed project')
  eq(Score.timeline(created).steps.length,96)
  eq(created.chain,'ABA')
  eq(created.monotribeFlux.length,2)
  for(const [i,take] of created.monotribeFlux.entries()){
    eq([take.scene,take.unit],[i,'a'])
    eq({on:take.on,events:take.events},live.patterns[i].flux.a)
  }
  await $('#keepFlux').uncheck()
  await click('#exportStudio')
  await preview(bridge.toStudio(live,null,{preserveFlux:false}))
  const grid=Score.validate(await download('#acceptStudio','Monotribe.volca.json'))
  same(created.monotribeOriginal,live,'Complete source set was not preserved')
  ok(!Object.hasOwn(grid,'monotribeOriginal'))
  ok(!Object.hasOwn(grid,'monotribeFlux'))
  ok(!Object.hasOwn(grid,'monotribeDrums'))
  ok(created.monotribeDrums?.length)
  eq(created.monotribeDrums.filter(t=>Score.drumMatches(created.scenes[t.scene][(t.unit==='a'?5:9)+['kick','snare','hat'].indexOf(t.part)],t)).length,created.monotribeDrums.length)
  same(grid.scenes,created.scenes,'Compatibility export changed Studio step cells')
  await $('#keepFlux').check()

  const project=studioProject(), imported=bridge.fromStudio(project)
  await open('#importStudio',project)
  await preview(imported)
  match(await $('#losses').innerText(),/first 16 chain entries/)
  await cancel()
  eq(await save(),live)
  ok(await $('#mergeStudio').isDisabled())
  await open('#importStudio',project)
  await preview(imported)
  await click('#acceptStudio')
  ok(await $('#mergeStudio').isEnabled())
  same(await save(),imported.set,'Both Studio units and all eight scenes must import')
  await click('#kick0')
  await $('#level').press('End')
  await click('[data-bank=b]')
  await click('#hat0')
  await $('#level').press('Home')
  const edited=await save()
  eq(edited.patterns[0].panel.a.kick[0].level,127)
  eq(edited.patterns[0].panel.b.hat[0].level,0)
  const invalid=structuredClone(project)
  invalid.scenes[7][22].steps[15].gate=0
  await open('#importStudio',invalid,/cannot open/i)
  ok(await $('#exchange').isHidden())
  same(await save(),edited,'Invalid Studio input replaced the current set')

  const overlay=bridge.toStudio(edited,project)
  await click('#mergeStudio')
  await preview(overlay)
  await cancel()
  await click('#mergeStudio')
  await preview(overlay)
  const updated=Score.validate(await download('#acceptStudio','Monotribe-update.volca.json'))
  const expected=structuredClone(project)
  expected.scenes[0][5].steps[0].velocity=127
  expected.scenes[0][11].steps[0].velocity=0
  same(updated,expected,'Overlay must change exactly the two edited drum cells')
  same(await save(),edited,'Export changed the simulator set')
  await open('#open',v1,/opened/i)
  eq(await save(),v1)
  ok(await $('#mergeStudio').isDisabled())
  await click('#undo')
  same(await save(),edited,'Undo must restore the imported set and overlay source')
  ok(await $('#mergeStudio').isEnabled())
  // Reimport the actual Studio download, including its bytes and filename.
  const returned=await checkStudio(browser,url,[created,updated,grid])
  await choose('#importStudio',returned)
  await preview(bridge.fromStudio(created))
  await click('#acceptStudio')
  const restored=await save()
  for(const [i,pat] of live.patterns.entries())eq(restored.patterns[i].flux,pat.flux)
  eq(await page.evaluate(()=>window.ports),[])
  eq(errors,[])
  eq(requests,[])
  console.log('Live controls passed. Panel and v1 compatibility, v2 sound edits, Studio previews, cancellation, validation, exact two-cell update, undo, exact Flux round trip, grid-only export and no device access.')
}

// Reopen all three downloads in a fresh Studio profile. Local draft
// changes and embedded audio are confined to this disposable context.
async function checkStudio(browser,url,projects){
  const page=await browser.newPage({offline:!url,acceptDownloads:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  page.on('dialog',d=>d.type()==='confirm'&&d.message().includes('Replace the current draft')?d.accept():d.dismiss())
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{throw Error('Unexpected MIDI request')}})
  })
  await page.goto(url?new URL(url.startsWith('file:')?'studio.html':'./',url).href:pathToFileURL(resolve(__dirname,'../studio.html')).href,{timeout:30000})
  let returned
  for(const data of projects){
    await page.locator('#file').setInputFiles({name:'test.volca.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    await page.waitForFunction(t=>document.getElementById('title').value===t,data.name)
    await page.locator('#details').click()
    await page.locator('#info[open]').waitFor()
    const info=page.locator('#fluxInfo')
    if(data.monotribeFlux){
      ok(await info.isVisible())
      match(await info.innerText(),/2 stored Flux takes/)
    }else ok(await info.isHidden())
    await page.locator('#info [data-close]').click()
    await page.locator('#play').click()
    await page.locator('#play.running').waitFor()
    await page.locator('#play').click()
    const saved=page.waitForEvent('download')
    await page.locator('#save').click()
    if(Score.sampleCount(data))await page.locator('#shareInclude').click()
    const download=await saved, buffer=await readFile(await download.path())
    const roundtrip=JSON.parse(buffer.toString('utf8'))
    ok(isDeepStrictEqual(roundtrip,data),'Reopening and saving in Studio changed the project')
    if(data.monotribeFlux)returned={name:download.suggestedFilename(),mimeType:'application/json',buffer}
  }
  eq(errors,[])
  ok(returned)
  console.log('Studio showed two stored Flux takes, opened, played and re-saved all three exports unchanged.')
  return returned
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
