'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project.js')
require('../recovery/rig.js')
require('../recovery/preservation.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href

function practice(){
  const book=Preservation.empty(),r=book.instrumentRecords={}
  for(const id of ['monotribe-a','monotribe-b']){
    const alias=book.manual[id].alias
    const saved=r[id+'/1']=Preservation.instrumentRecord(id,alias)
    const live=r[id+'/live']=Preservation.instrumentRecord(id,alias)
    saved.evidence='Reference '+id
    live.evidence='Current '+id
    saved.handoff=id.endsWith('a')?'First':'Following'
    live.handoff=id.endsWith('a')?'Following':'First'
    saved.startup='Saved'
    live.startup='Initial'
    saved.partner='Recorded handoff '+id
    saved.syncOut='Rising'
    live.syncOut='Falling'
    saved.substeps='<strong>roll at 07</strong>'
  }
  r['monotribe-a/1'].masks.hh=[true,null,null,null,null,null,null,false]
  r['monotribe-a/live'].masks.hh=[false,null,null,null,null,null,null,true]
  r['monotribe-a/1'].masks.sd[7]=false
  r['monotribe-a/1'].masks.bd[1]=true
  r['monotribe-b/live'].masks.synth[5]=true
  r['monotribe-b/1'].masks.synth[5]=false
  Preservation.setFormat(book)
  return Preservation.validate(book)
}
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1140,height:910},serviceWorkers:'block'})
    const errors=[],dialogs=[]
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())})
    page.on('dialog',d=>{dialogs.push(d.message());return d.accept()})
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){window.unexpectedMIDI=true;throw Error('Unexpected MIDI request')}
    }))
    const click=id=>page.click('#'+id)
    const text=id=>page.textContent('#'+id)
    const select=(id,value)=>page.selectOption('#'+id,value)
    const unit=name=>page.locator('#prUnits button').filter({hasText:name}).click()
    const pad='#prRecordSteps button[aria-pressed=true]'
    const step=()=>page.getAttribute(pad,'aria-label')
    const options=()=>page.locator('#prRecordTarget option').evaluateAll(opts=>opts.map(o=>o.value))
    const song=()=>page.evaluate(()=>JSON.stringify([p,localStorage,sessionStorage]))
    async function load(id,book){
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(id)])
      await picker.setFiles({name:'current.private.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify(book))})
    }
    async function fits(){
      for(const width of [320,390,820,1140]){
        await page.setViewportSize({width,height:910})
        for(const id of ['preserve','prRecordCompare','prRecordActivity','prRecordSettings']){
          assert.ok(await page.locator('#'+id).evaluate(d=>d.scrollWidth<=d.clientWidth+1),
            'Overflow in '+id+' at '+width)
        }
      }
    }
    await page.goto(url)
    const book=practice()
    await click('openPreserve')
    await load('prRecords',book)
    await page.waitForSelector('#prExport:enabled')
    const before=await song()
    await unit('Monotribe A')
    await click('prCompareRecords')
    assert.match(await text('prRecordCompare'),/Only Monotribe A records/)
    assert.match(await text('prRecordCompare'),/handoff at step 8/)
    assert.match(await text('prRecordCompare'),/Initial or Demo/)
    assert.doesNotMatch(await text('prRecordCompare'),/monotribe-b/)
    assert.deepEqual(await options(),['monotribe-a/live'])
    assert.equal(await page.locator('#prRecordSteps button').count(),8)
    assert.equal(await page.locator('#prRecordLane option').count(),5)
    assert.match(await text('prRecordSummary'),/differences 2\/8 · With gaps 2\/8/)
    assert.match(await step(),/Step 01 · Different/)
    await page.press(pad,'End')
    assert.match(await step(),/Step 08 · Different · One side only/)
    await page.press(pad,'ArrowRight')
    assert.match(await step(),/Step 08/)
    await page.press(pad,'Home')
    assert.match(await step(),/Step 01/)
    await click('prRecordNext')
    assert.match(await step(),/Step 08/)
    await click('prRecordNext')
    assert.match(await step(),/Step 01/)
    await click('prRecordGap')
    assert.match(await step(),/Step 02 · One side only/)
    await click('prRecordGap')
    assert.match(await step(),/Step 08 · Different/)
    await click('prRecordActivity summary')
    assert.equal(await page.locator('#prRecordActivity tbody tr').count(),4)
    assert.match(await text('prRecordActivity'),/1 on · 1 off · 6 unknown/)
    await click('prRecordSettings summary')
    assert.match(await text('prRecordSettings'),/Selected · SavedCompared · Live/)
    assert.match(await text('prRecordSettings'),/Reference monotribe-a/)
    assert.equal(await page.locator('#prRecordSettings strong').count(),0)
    await fits()
    await select('prRecordLane','sd')
    assert.match(await text('prRecordSummary'),/differences 0\/8 · With gaps 1\/8/)
    assert.equal(await page.locator('#prRecordActivity tbody tr').count(),1)
    assert.match(await text('prRecordData'),/OffUnknown/)
    assert.ok(await page.isDisabled('#prRecordNext'))
    await select('prRecordLane','hh')
    assert.ok(await page.isDisabled('#prRecordGap'))
    const prior=practice()
    const r=prior.instrumentRecords
    r['monotribe-a/1'].unit='former-name'
    r['monotribe-a/1'].masks.hh[7]=true
    r['monotribe-a/1'].evidence='File A only'
    r['monotribe-b/live'].evidence='File B only'
    r['monotribe-b/live'].masks.synth[5]=false
    r['monotribe-b/live'].partner='L'.repeat(160)
    await load('prCompareFile',prior)
    await page.waitForSelector('#prUseCurrent:visible')
    assert.deepEqual(await options(),['monotribe-a/1','monotribe-a/live'])
    assert.equal(await page.inputValue('#prRecordTarget'),'monotribe-a/1')
    assert.match(await text('prRecordSettings'),/File A only/)
    assert.doesNotMatch(await text('prRecordCompare'),/File B only/)
    assert.match(await text('prRecordCompare'),/saved aliases differ/)
    assert.match(await step(),/Step 08 · Different/)
    // Even a matching alias on the other unit must never supply a position.
    const wrong=practice()
    delete wrong.instrumentRecords['monotribe-a/1']
    delete wrong.instrumentRecords['monotribe-a/live']
    wrong.instrumentRecords['monotribe-b/1'].unit='tribe-a'
    await load('prCompareFile',wrong)
    await page.waitForFunction(()=>$('prCompareError').textContent.includes('no Monotribe A'))
    assert.match(await text('prRecordSettings'),/File A only/)
    await click('prUseCurrent')
    assert.deepEqual(await options(),['monotribe-a/live'])
    assert.doesNotMatch(await text('prRecordCompare'),/File A only/)

    await unit('Monotribe B')
    await click('prSlots button:nth-child(2)')
    await click('prCompareRecords')
    assert.deepEqual(await options(),['monotribe-b/1'])
    assert.equal(await page.inputValue('#prRecordLane'),'')
    assert.match(await step(),/Step 06 · Different/)
    assert.match(await text('prRecordData'),/Synth activeDifferentOnOff/)
    await select('prRecordLane','synth')
    await load('prCompareFile',prior)
    await page.waitForSelector('#prUseCurrent:visible')
    assert.deepEqual(await options(),['monotribe-b/1','monotribe-b/live'])
    assert.equal(await page.inputValue('#prRecordTarget'),'monotribe-b/live')
    assert.match(await text('prRecordSettings'),/File B only/)
    assert.doesNotMatch(await text('prRecordCompare'),/File A only/)
    await click('prRecordActivity summary')
    await click('prRecordSettings summary')
    await fits()
    await click('prCompareRecords')
    assert.equal(await text('prRecordCompare'),'')
    assert.equal(await page.evaluate(()=>StudioPreservation.dirty),false)
    assert.equal(await song(),before)
    const [download]=await Promise.all([page.waitForEvent('download'),click('prExport')])
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),'utf-8')),book)
    assert.equal(dialogs.length,1)
    assert.equal(await page.evaluate(()=>!!window.unexpectedMIDI),false)
    assert.deepEqual(errors,[])
    console.log('PASS · independent eight-step Monotribes, all four parts, saved and Live, prior files, keyboard, four widths and unchanged records')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
