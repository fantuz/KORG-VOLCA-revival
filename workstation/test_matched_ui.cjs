'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
require('./benchmark.js')
require('./timing_compare.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href
const study=require('../docs/Studio-2.4-matched.json')
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:800},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())})
    page.setDefaultTimeout(12000)
    await page.addInitScript(()=>{
      window.accesses=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){accesses++;throw Error('No MIDI')}})
    })
    await page.goto(url)
    const state=()=>page.evaluate(()=>JSON.stringify([p,playing,ports.access,!!ctx,window.accesses,localStorage]))
    const before=await state()
    const click=id=>page.click('#'+id)
    const text=id=>page.textContent('#'+id)
    const load=async(side,name,data)=>{
      const [prompt]=await Promise.all([page.waitForEvent('filechooser'),click('tcOpen'+side)])
      await prompt.setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
      await page.waitForFunction(([side,name])=>document.getElementById('tcName'+side).textContent===name,[side,name])
    }
    await click('midi')
    await click('toTest')
    await click('tcPanel summary')
    await load('A','Windows.json',study)
    await click('tcMatched summary')
    await click('tcPairFile')
    await page.waitForSelector('#tcMatchRow table')
    assert.match(await text('tcInfoA'),/Studio 2.3/)
    assert.match(await text('tcInfoB'),/Studio 2.4/)
    assert.match(await text('tcMatchNote'),/4\/4 groups matched/)
    assert.equal(await page.locator('#tcMatchGroup option').count(),4)
    await page.selectOption('#tcMatchGroup','1')
    assert.match(await text('tcMatchRow'),/0.289/)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:810})
      assert.ok(await page.evaluate(()=>['io','tcPanel','tcMatched','tcMatchControls','tcMatchRow'].every(id=>{
        const n=document.getElementById(id)
        return n.scrollWidth<=n.clientWidth+1
      })),'Overflow at '+width)
    }
    await page.selectOption('#tcMatchFilter','changed')
    assert.match(await text('tcMatchNote'),/No groups in this filter/)
    const [item]=await Promise.all([page.waitForEvent('download'),click('tcMatchedCsv')])
    assert.equal(item.suggestedFilename(),'Studio-timing-matched.csv')
    assert.equal(await readFile(await item.path(),'utf8'),
      StudioTimingCompare.matchedCsv(...StudioTimingCompare.review(study)))
    await page.selectOption('#tcMatchFilter','unmatched')
    await load('B','Other.json',{...study[2],browser:'firefox'})
    assert.match(await text('tcMatchNote'),/Runtime or host details differ/)
    assert.match(await text('tcMatchRow'),/Only A/)
    const changed=study.filter(r=>r.edition==='Studio 2.4').map(r=>({...r,edition:'<img src=x>',live:{...r.live,late:2}}))
    await page.selectOption('#tcMatchFilter','warning')
    await load('B','Warnings.json',changed)
    assert.equal(await page.locator('#tcMatchGroup option').count(),2)
    assert.match(await text('tcMatchRow'),/4 late steps/)
    assert.equal(await page.locator('#tcPanel img').count(),0)
    await click('tcClear')
    assert.equal(await text('tcMatchRow'),'')
    assert.equal(await page.inputValue('#tcMatchFilter'),'all')
    assert.deepEqual(await state(),before)
    assert.deepEqual(errors,[])
    console.log('Matched timing, release selection, warnings, all-group CSV and four widths passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
