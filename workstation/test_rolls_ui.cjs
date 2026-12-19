'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
require('./benchmark.js')
require('./timing_compare.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href
const study=require('../docs/Studio-2.5-rolls.json')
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
    await load('A','Intel.json',study)
    await click('tcRolls summary')
    await page.waitForSelector('#tcRollSummary table')
    assert.equal(await page.locator('#tcRollTake option').count(),8)
    assert.match(await text('tcRollDetail'),/Step 6/)
    await page.selectOption('#tcRollTake','5')
    assert.match(await text('tcRollSummary'),/No load setup trace/)
    assert.match(await text('tcRollSummary'),/45\.283/)
    assert.match(await text('tcRollDetail'),/Step 48.*Probe #18.*-42\.525 ms ready/)
    assert.match(await text('tcRollDetail'),/Pair 4/)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:810})
      assert.ok(await page.locator('#tcRolls').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Overflow at '+width)
    }
    await page.selectOption('#tcRollTake','6')
    assert.match(await text('tcRollSummary'),/Trace misaligned/)
    assert.match(await text('tcRollSummary'),/Step deviations withheld/)
    await load('B','Next.json',study.slice(4))
    assert.equal(await page.locator('#tcRollTake option').count(),16)
    await page.selectOption('#tcRollTake','13')
    const step=await page.locator('#tcRollStep option').filter({hasText:'Step 48'}).getAttribute('value')
    await page.selectOption('#tcRollStep',step)
    assert.match(await text('tcRollDetail'),/180\.967 ms ready/)
    const [item]=await Promise.all([page.waitForEvent('download'),click('tcRollCsv')])
    assert.equal(item.suggestedFilename(),'Studio-timing-rolls.csv')
    assert.equal(await readFile(await item.path(),'utf8'),
      StudioTimingCompare.rollCsv(...StudioTimingCompare.review(study)))
    await page.selectOption('#tcGroupA','3')
    assert.match(await text('tcRollSummary'),/Isolated/)
    assert.doesNotMatch(await text('tcRollSummary'),/Roll start/)
    const sample=structuredClone(study.find(r=>r.workload==='dense'))
    sample.balanced.rollTrace=[6,7,13,14].map((step,i)=>({
      step,voices:i%2?23:20,lateVoices:0,stepMs:65,minMarginMs:50,preview:!i,restarted:false
    }))
    sample.live={status:'unavailable'}
    await load('A','Dense.json',sample)
    assert.match(await text('tcRollSummary'),/0\/40 load setups late/)
    assert.match(await text('tcRollDetail'),/Early window/)
    await page.selectOption('#tcRollStep','3')
    assert.match(await text('tcRollDetail'),/Step 7.*No probe here.*0\/23/)
    await page.selectOption('#tcRollTake','1')
    assert.match(await text('tcRollSummary'),/No measurement/)
    assert.equal(await text('tcRollDetail'),'')
    await click('tcClear')
    assert.equal(await text('tcRollTake'),'')
    assert.equal(await text('tcRollSummary'),'')
    assert.deepEqual(await state(),before)
    assert.deepEqual(errors,[])
    console.log('Roll timing, repeated probes, alignment, load traces, CSV and four widths passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
