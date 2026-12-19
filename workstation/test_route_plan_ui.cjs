// Reuse an output plan on a new set without MIDI permission or playback.
'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
const {chromium,firefox}=require('playwright')
const path=process.argv[2]||'studio.html'
const url=path.startsWith('https://')?path:pathToFileURL(path).href

async function run(){
  const browser=process.env.STUDIO_BROWSER==='firefox'?
    await firefox.launch({firefoxUserPrefs:{'media.volume_scale':'0.0'}}):await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:840},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('blob:'))errors.push(r.url())})
    page.setDefaultTimeout(12000)
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        throw Error('Unexpected MIDI access')
      }})
    })
    const click=id=>page.click('#'+id)
    const wait=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
    const upload=async buffer=>{
      const [file]=await Promise.all([page.waitForEvent('filechooser'),click('openRoutePlan')])
      await file.setFiles({name:'routes.json',mimeType:'application/json',buffer})
    }
    const state=()=>page.evaluate(()=>JSON.stringify([p,StudioSetlist.scores(),routeChange,
      document.getElementById('pendingRoute').hidden,localStorage,sessionStorage,
      document.getElementById('sendNotes').checked,document.getElementById('sendCC').checked,
      document.getElementById('sync').value]))
    await page.goto(url)
    await click('midi')
    await click('rigPlan > summary')
    assert.ok(await page.isDisabled('#saveRoutePlan'))
    await page.check('#sendNotes')
    await page.check('#sendCC')
    await page.selectOption('#sync','send')
    await click('addOutput')
    await page.selectOption('.extraOut .profile','bass')
    await page.check('.extraOut .clockOut')
    await click('rigCables summary')
    const cables=page.locator('.rigCable')
    await cables.first().selectOption('1')
    await cables.last().selectOption('1')
    await click('checkSong')
    await wait('rigPlanStatus','Ready to save')
    const before=await state()
    const [download]=await Promise.all([page.waitForEvent('download'),click('saveRoutePlan')])
    const file=await readFile(await download.path())
    assert.equal(download.suggestedFilename(),'Studio-routing-plan.json')
    const plan=JSON.parse(file)
    assert.equal(plan.controls,true)
    assert.deepEqual(plan.outputs.map(o=>o.cable),[1,1])
    await click('holdRoutePlan')
    await wait('rigPlanStatus','Same output plan')
    assert.equal(await state(),before)
    await cables.last().selectOption('2')
    await page.uncheck('.extraOut .clockOut')
    assert.ok(await page.isDisabled('#saveRoutePlan'))
    assert.equal(await page.innerText('#rigPlanDiff'),'')
    await click('checkSong')
    await wait('rigPlanStatus','Output plan changed')
    assert.match(await page.innerText('#rigPlanDiff'),/Out 2[\s\S]*Cable 1[\s\S]*Cable 2/)
    await click('io .close')
    await click('midi')
    await wait('rigPlanStatus','Check a song or set')
    await click('clearRoutePlan')
    assert.ok(await page.isDisabled('#clearRoutePlan'))

    await page.reload()
    // Firefox can restore checkboxes before a file is chosen. No connection
    // should survive reload. Make the silent proposal explicit on every engine.
    assert.deepEqual(await page.evaluate(()=>[ports.access,ports.output,StudioAutomation.armed]),[null,null,false])
    await click('midi')
    await page.uncheck('#sendNotes')
    await page.uncheck('#sendCC')
    await page.selectOption('#sync','internal')
    await click('io .close')
    await page.evaluate(()=>{
      const a=Score.make(),b=Score.make()
      a.name='Opening'
      a.scenes[0][0].steps[0].note=36
      CCAutomation.put(a,1,1,0,95)
      b.name='Encore <b>private</b>'
      b.scenes[0][0].steps[0].note=48
      if(!StudioSetlist.open({format:StudioSetlist.format,title:'Second pair',projects:[a,b]}))throw Error()
    })
    await click('setCheck')
    await click('rigPlan > summary')
    await wait('rigPlanStatus','Ready to save')
    const start=await state()
    await upload(file)
    await wait('rigPlanStatus','Output plan changed')
    const diff=await page.innerText('#rigPlanDiff')
    assert.match(diff,/Reference · 4 notes · 1 conflict · 1 possible held CC/)
    assert.match(diff,/Proposed · 0 notes · 0 conflicts · 0 possible held CCs/)
    await click('rigPlanDiff summary')
    await wait('rigPlanDiff','Song 2 · Encore <b>private</b>')
    assert.equal(await page.locator('#rigPlanDiff b').count(),0)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:840})
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#io,#rigPlan,#rigPlanDiff')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id)),[])
    }
    const latest=await page.innerText('#rigPlanDiff')
    for(const bad of [Buffer.from('{"portId":"hidden"}'),Buffer.alloc(65537)]){
      await upload(bad)
      await wait('rigPlanStatus','Reference unchanged')
      assert.equal(await page.innerText('#rigPlanDiff'),latest)
    }
    await click('checkSet')
    await wait('rigPlanStatus','Output plan changed')
    assert.equal(await state(),start)
    assert.deepEqual(await page.evaluate(()=>[ports.access,ports.output,StudioAutomation.armed]),[null,null,false])
    assert.deepEqual(errors,[])
    console.log('Routing plan export, hold, changed cable, second set, private input, invalid file and four widths passed')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
