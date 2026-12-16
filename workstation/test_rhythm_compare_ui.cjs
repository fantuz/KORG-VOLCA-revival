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

function sample(){
  const book=Preservation.empty()
  const r=book.instrumentRecords={}
  for(const key of ['kick/1','kick/16','kick/live','beats/1','beats/8','beats/live']){
    const id=key.split('/')[0]
    r[key]=Preservation.instrumentRecord(id,book.manual[id].alias)
  }
  r['kick/1'].masks.reverse[15]=true
  r['kick/16'].masks.reverse[15]=false
  r['kick/1'].masks.active[1]=false
  r['kick/1'].chain='01–16'
  r['kick/16'].chain='01–02'
  r['kick/1'].swing='12'
  r['beats/1'].masks.snare[0]=false
  r['beats/8'].masks.snare[0]=true
  for(const i of [0,7]){
    r['beats/1'].masks.crash[i]=true
    r['beats/8'].masks.crash[i]=false
  }
  r['beats/1'].stutter='Global'
  r['beats/8'].stutter='Selected part'
  r['beats/8'].stutterPart='Snare'
  r['beats/8'].evidence='M'.repeat(160)
  Preservation.setFormat(book)
  return Preservation.validate(book)
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1140,height:920},serviceWorkers:'block'})
    page.setDefaultTimeout(9500)
    const errors=[],requests=[],dialogs=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)requests.push(r.url())})
    page.on('dialog',d=>{dialogs.push(d.message());return d.accept()})
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){window.midiRequested=true;throw Error('Unexpected MIDI request')}
    }))
    const click=id=>page.click('#'+id)
    const text=id=>page.textContent('#'+id)
    const lane=k=>page.selectOption('#prRecordLane',k)
    const step=()=>page.getAttribute('#prRecordSteps button[aria-pressed=true]','aria-label')
    const unit=name=>page.locator('#prUnits button').filter({hasText:name}).click()
    const song=()=>page.evaluate(()=>JSON.stringify(p))
    async function load(id,book){
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(id)])
      await picker.setFiles({name:'observations.private.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify(book))})
    }
    async function fits(){
      for(const width of [320,390,820,1140]){
        await page.setViewportSize({width,height:920})
        for(const selector of ['#preserve','#prRecordCompare']){
          assert.ok(await page.locator(selector).evaluate(d=>d.scrollWidth<=d.clientWidth+1),
            'Overflow in '+selector+' at '+width)
        }
      }
    }
    await page.goto(url)
    const before=await song(),book=sample()
    await click('openPreserve')
    await load('prRecords',book)
    await page.waitForSelector('#prExport:enabled')
    await unit('Kick')
    await click('prCompareRecords')
    assert.equal(await page.inputValue('#prRecordTarget'),'kick/16')
    assert.equal(await page.locator('#prRecordLane option').count(),6)
    assert.match(await step(),/Step 16 · Different/)
    assert.match(await text('prRecordData'),/Bend reverse/)
    assert.match(await text('prRecordSettings'),/Chain range/)
    await lane('active')
    assert.match(await step(),/Step 02 · One side only/)
    assert.match(await text('prRecordData'),/OffUnknown/)
    assert.ok(await page.isDisabled('#prRecordNext'))
    await lane('reverse')
    assert.ok(await page.isDisabled('#prRecordGap'))
    assert.match(await text('prRecordSettings'),/Swing/)
    await page.selectOption('#prRecordTarget','kick/live')
    assert.match(await step(),/Step 16 · One side only/)
    const prior=sample()
    prior.instrumentRecords['kick/1'].masks.reverse[15]=false
    prior.instrumentRecords['kick/1'].evidence='<i>Prior take</i>'
    await load('prCompareFile',prior)
    await page.waitForSelector('#prUseCurrent:visible')
    assert.equal(await page.inputValue('#prRecordTarget'),'kick/1')
    assert.match(await step(),/Step 16 · Different/)
    await click('prRecordSettings summary')
    assert.match(await text('prRecordSettings'),/<i>Prior take/)
    assert.equal(await page.locator('#prRecordSettings i').count(),0)
    await fits()
    await load('prCompareFile',Preservation.empty())
    await page.waitForFunction(()=>$('prCompareError').textContent.includes('no Kick'))
    assert.match(await text('prRecordSettings'),/Prior take/)
    await click('prUseCurrent')
    assert.doesNotMatch(await text('prRecordSettings'),/Prior take/)

    await unit('Beats')
    await click('prCompareRecords')
    assert.equal(await page.inputValue('#prRecordTarget'),'beats/8')
    assert.equal(await page.locator('#prRecordLane option').count(),12)
    assert.match(await text('prRecordCompare'),/Check the Stutter scope/)
    assert.match(await text('prRecordStep'),/2 different/)
    await lane('crash')
    assert.match(await text('prRecordStep'),/1 different/)
    await click('prRecordNext')
    assert.match(await step(),/Step 08 · Different/)
    assert.match(await text('prRecordData'),/Crash/)
    await lane('snare')
    assert.match(await text('prRecordSummary'),/differences 1\/16/)
    await click('prRecordSettings summary')
    assert.match(await text('prRecordSettings'),/Selected part/)
    await fits()
    prior.instrumentRecords['beats/1'].masks.snare[0]=true
    await load('prCompareFile',prior)
    await page.waitForSelector('#prUseCurrent:visible')
    assert.equal(await page.inputValue('#prRecordTarget'),'beats/1')
    assert.match(await step(),/Step 01 · Different/)
    await page.selectOption('#prRecordTarget','beats/live')
    assert.match(await step(),/Step 01 · One side only/)
    await click('prCompareRecords')
    assert.equal(await page.evaluate(()=>StudioPreservation.dirty),false)
    assert.equal(await song(),before)
    const [download]=await Promise.all([page.waitForEvent('download'),click('prExport')])
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),'utf-8')),book)
    assert.equal(dialogs.length,1)
    assert.equal(await page.evaluate(()=>!!window.midiRequested),false)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('PASS · Kick and Beats lane comparison, prior files, four widths, unchanged records and song')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
