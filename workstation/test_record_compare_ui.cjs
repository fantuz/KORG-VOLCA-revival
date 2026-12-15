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
  const p=Preservation.empty()
  const r=p.instrumentRecords={}
  for(const key of ['bass/1','bass/8','bass/live','keys/1','keys/live']){
    const id=key.split('/')[0]
    r[key]=Preservation.instrumentRecord(id,p.manual[id].alias)
  }
  const a=r['bass/1'],b=r['bass/8'],c=r['keys/1'],d=r['keys/live']
  a.notes='A'.repeat(400)
  a.vcoGroup='1+2 / 3'
  b.vcoGroup='1+2+3'
  a.masks.slide3[15]=true
  b.masks.slide3[15]=false
  a.masks.active2[0]=false
  b.masks.note1[5]=true
  a.annotations.pitch3[15]='E2 · 80 ms'
  b.annotations.pitch3[15]='<b>Private take</b>'+'F'.repeat(130)
  c.flux='Off'
  d.flux='On'
  c.masks.motion[6]=d.masks.motion[6]=true
  c.annotations.motion[6]='Cutoff +23 ms'
  d.annotations.motion[6]='Cutoff +42 ms'
  c.annotations.chord[6]='D3 F3 A3'
  d.motionSource='private log'
  Preservation.setFormat(p)
  return Preservation.validate(p)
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
      value(){throw Error('Unexpected MIDI request')}
    }))
    const click=sel=>page.click('#'+sel)
    const text=id=>page.textContent('#'+id)
    const set=(id,value)=>page.selectOption('#'+id,value)
    const step=()=>page.getAttribute('#prRecordSteps button[aria-pressed=true]','aria-label')
    const unit=name=>page.locator('#prUnits button').filter({hasText:name}).click()
    const song=()=>page.evaluate(()=>JSON.stringify(p))
    async function load(button,book){
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(button)])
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
    const before=await song(),original=sample()
    await click('openPreserve')
    assert.equal(await page.locator('#prCompareRecords').count(),0)
    await load('prRecords',original)
    await click('prCompareRecords')
    assert.equal(dialogs.length,1)
    assert.equal(await page.inputValue('#prRecordTarget'),'bass/8')
    assert.match(await step(),/Step 16 · Different/)
    assert.match(await text('prRecordData'),/VCO 3 slide/)
    assert.match(await text('prRecordData'),/<b>Private take/)
    assert.equal(await page.locator('#prRecordData b').count(),0)
    assert.match(await text('prRecordSummary'),/differences 1\/16 · With gaps 2\/16/)
    await click('prRecordSettings summary')
    await fits()
    await page.press('#prRecordSteps button[aria-pressed=true]','Home')
    assert.match(await step(),/Step 01 · One side only/)
    assert.match(await text('prRecordData'),/OffUnknown/)
    await page.keyboard.press('ArrowRight')
    assert.match(await step(),/Step 02 · Unknown/)
    await set('prRecordFields','all')
    assert.equal(await page.locator('#prRecordData tbody tr').count(),12)
    await click('prRecordGap')
    assert.match(await step(),/Step 06/)
    await click('prRecordNext')
    assert.match(await step(),/Step 16/)
    await set('prRecordFields','changed')
    assert.equal(await page.locator('#prRecordData tbody tr').count(),2)
    await click('prRecordGap')
    assert.equal(await page.inputValue('#prRecordFields'),'observed')
    assert.match(await text('prRecordData'),/OffUnknown/)
    await set('prRecordTarget','bass/live')
    assert.ok(await page.isDisabled('#prRecordNext'))
    const ref=sample()
    ref.instrumentRecords['bass/1'].unit='other'
    ref.instrumentRecords['bass/1'].annotations.pitch3[15]='File only'
    await load('prCompareFile',ref)
    await page.waitForSelector('#prUseCurrent:visible')
    assert.equal(await page.inputValue('#prRecordTarget'),'bass/1')
    assert.match(await text('prRecordData'),/File only/)
    assert.match(await text('prRecordCompare'),/saved aliases differ/)
    await load('prCompareFile',{bad:'file'})
    await page.waitForFunction(()=>$('prCompareError').textContent.includes('valid'))
    assert.match(await text('prRecordData'),/File only/)
    await load('prCompareFile',Preservation.empty())
    await page.waitForFunction(()=>$('prCompareError').textContent.includes('no Bass'))
    assert.match(await text('prRecordData'),/File only/)
    await click('prUseCurrent')
    assert.doesNotMatch(await text('prRecordCompare'),/File only/)
    await unit('Keys')
    await click('prCompareRecords')
    assert.match(await step(),/Step 07/)
    assert.match(await text('prRecordCompare'),/Flux is on/)
    assert.match(await text('prRecordData'),/Cutoff \+23 ms/)
    assert.match(await text('prRecordData'),/Cutoff \+42 ms/)
    assert.match(await text('prRecordData'),/D3 F3 A3/)
    await click('prRecordSettings summary')
    await fits()
    await click('prCompareRecords')
    assert.equal(await text('prRecordCompare'),'')
    await unit('Kick')
    assert.equal(await page.locator('#prCompareRecords').count(),0)
    assert.equal(await page.evaluate(()=>StudioPreservation.dirty),false)
    assert.equal(await song(),before)
    const [download]=await Promise.all([page.waitForEvent('download'),click('prExport')])
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),'utf-8')),original)
    assert.equal(dialogs.length,1)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('PASS · Bass and Keys record comparison, file reference, keyboard, four widths and unchanged records')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
