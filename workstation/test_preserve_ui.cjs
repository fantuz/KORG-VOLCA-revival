// Muted, isolated Chromium. Use only generated metadata, even on the public site.
'use strict'
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs/promises')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const root=path.resolve(__dirname,'..')
const file=process.argv[2]||path.join(root,'studio.html')
const url=file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href
const generate=(...args)=>JSON.parse(execFileSync(process.env.PYTHON||'python',args,{cwd:root,encoding:'utf8'}))
const report=generate('-m','recovery.coverage_map','demo')
const banks=generate('-c',`import json
from recovery import fm_slots
print(json.dumps({case:fm_slots.example(case=case) for case in fm_slots.CASES}))`)

async function test(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:860}})
    const errors=[],requests=[]
    page.setDefaultTimeout(7000)
    page.on('pageerror',error=>errors.push(error.message))
    page.on('request',req=>{if(/^https?:/.test(req.url())&&req.url()!==url)requests.push(req.url())})
    await page.addInitScript(()=>{
      window.midiAttempts=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiAttempts++
        throw Error('Unexpected MIDI access')
      }})
    })
    const click=selector=>page.click(selector)
    const value=selector=>page.inputValue(selector)
    const text=selector=>page.innerText(selector)
    const select=(selector,choice)=>page.selectOption(selector,String(choice))
    const draft=()=>page.evaluate(()=>localStorage.getItem('volca-revival-studio-v1'))
    async function save(selector){
      const [download]=await Promise.all([page.waitForEvent('download'),click(selector)])
      return JSON.parse(await fs.readFile(await download.path(),'utf8'))
    }
    async function open(selector,document){
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click(selector)])
      assert.equal(await chooser.element().getAttribute('id'),'prFile')
      await chooser.setFiles({name:'generated.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify(document))})
      await page.waitForFunction(()=>!document.querySelector('#prFile').disabled)
    }
    async function fits(){
      for(const width of [320,390,820,1280]){
        await page.setViewportSize({width,height:800})
        const layout=await page.locator('#preserve').evaluate(dialog=>{
          const box=dialog.getBoundingClientRect()
          return box.left>=-1&&box.right<=innerWidth+1&&dialog.scrollWidth<=dialog.clientWidth+1
        })
        assert.ok(layout,'Dialog should fit '+width+' px')
      }
    }

    await page.goto(url)
    await page.fill('#title','Preserve this song')
    await page.locator('#title').blur()
    const before=await save('#save'),stored=await draft()
    assert.equal(JSON.parse(stored).name,'Preserve this song')
    await click('#openPreserve')
    assert.equal(await value('#prView'),'manual')
    assert.equal(await page.locator('#prUnits button').count(),7)
    const unit=name=>page.locator('#prUnits button').filter({hasText:name}).click()
    await unit(/bass/i)
    await page.locator('#prSlots button').first().click()
    await select('#prState','partial')
    const note='Review the slide into step 7 · 演奏'
    await page.fill('#prNote',note)
    await page.locator('#prNote').blur()
    await fits()
    await open('#prReport',report)
    await page.waitForFunction(()=>document.querySelector('#prView').value==='report')
    assert.match(await text('#prSummary'),/\b18\b/)
    assert.match(await text('#prSummary'),/\b38\b/)
    await unit(/bass/i)
    await page.locator('#prSlots button').first().click()
    assert.equal(await value('#prAlias'),report.units.bass.alias)
    assert.equal(await value('#prState'),'recorded')
    assert.ok(await page.isDisabled('#prState'))
    assert.ok(await page.isDisabled('#prAlias'))
    assert.ok(await page.isHidden('#prNote'))
    assert.ok(await page.isHidden('#prInstrument'))
    await unit(/fm/i)
    await page.locator('#prSlots button').first().click()
    assert.equal(await value('#prState'),'partial')
    assert.match(await text('#prReference'),/\b1\b/)
    await unit(/kick/i)
    await page.locator('#prSlots button').nth(15).click()
    assert.equal(await value('#prState'),'conflict')
    await fits()
    await select('#prView','manual')
    await unit(/bass/i)
    await page.locator('#prSlots button').first().click()
    assert.equal(await value('#prState'),'partial')
    assert.equal(await value('#prNote'),note)

    await click('#prTabFM')
    assert.equal(await page.locator('#prPrograms button').count(),32)
    await select('#prSeq',16)
    assert.equal(await value('#prVoice'),'32')
    await select('#prVoice',1)
    await select('#prSeq',1)
    await select('#prVoice',32)
    const changed=await save('#prSaveBank')
    assert.equal(changed.sequences[15].program,1)
    assert.equal(changed.sequences[0].program,32)
    await open('#prOriginal',banks.exact)
    await page.waitForFunction(()=>!document.querySelector('#prCompare').disabled)
    await open('#prCompare',{...banks.exact,unit:'other-unit'})
    assert.match(await text('#prStatus'),/same original FM alias/)
    assert.equal(await text('#prDifferences'),'')
    await open('#prCompare',banks.exact)
    assert.match(await text('#prDifferences'),/16 sound links match/)
    await open('#prCompare',banks.swapped)
    assert.match(await text('#prDifferences'),/Voice links at risk 1, 16/)
    assert.match(await text('#prDifferences'),/Voice different.*Original sound at 32/)
    await fits()
    await open('#prCompare',banks.missing)
    assert.match(await text('#prDifferences'),/Voice unknown/)
    await open('#prCompare',banks.relinked)
    assert.match(await text('#prDifferences'),/Affected sequences 1, 16.*Voice links at risk none/)
    assert.match(await text('#prDifferences'),/P1 → P32.*Phrase same.*Voice same/)
    assert.deepEqual(await save('#prSaveBank'),changed)
    await click('#prTabInventory')
    const exported=await save('#prExport')
    assert.equal(exported.manual.bass.note,note)
    assert.equal(exported.manual.bass.slots[0],'partial')
    assert.deepEqual(exported.report.units,report.units)
    assert.deepEqual(exported.report.programs,report.programs)
    assert.deepEqual(exported.report.references,report.references)
    assert.deepEqual(exported.bank,banks.exact)
    assert.deepEqual(exported.comparison,banks.relinked)
    await click('#prClose')
    assert.deepEqual(await save('#save'),before)
    assert.equal(await draft(),stored)
    assert.equal(await page.evaluate(()=>window.midiAttempts),0)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('PASS · private coverage, manual notes, FM slot links, four widths, draft preserved, no MIDI or network requests')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
