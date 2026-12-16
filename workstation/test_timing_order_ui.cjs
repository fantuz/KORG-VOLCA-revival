'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
require('./benchmark.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href

function probe(shift=0,missing=false,delay=0){
  const times=[0,287.5,737.5,1125,1500,1750]
  const trace=times.map((ms,i)=>({dueMs:ms+24+delay,shiftMs:i===2?shift:0}))
  const attacks=times.map((ms,i)=>({ms:ms+24+(i===2?shift:0),db:-10}))
  if(missing)attacks.pop()
  return {...StudioBenchmark.compare({rate:44100,trace,attacks},
    {attacks:times.map(ms=>({ms,db:-10}))}),steps:14,late:0,restarts:0,
    leadMs:24,startupMs:89,maxGapMs:31,lateVoices:shift?1:0}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:780},serviceWorkers:'block'})
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)requests.push(r.url())})
    page.setDefaultTimeout(10000)
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.requests++;throw Error('No MIDI')}})
    })
    await page.goto(url)
    const state=()=>page.evaluate(()=>[JSON.stringify(p),!!ctx,!!ports.access,!!playing,window.requests])
    const before=await state()
    const text=key=>page.textContent('#'+key)
    const click=key=>page.click('#'+key)
    const save=async(key,name)=>{
      const [item]=await Promise.all([page.waitForEvent('download'),click(key)])
      assert.equal(item.suggestedFilename(),name)
      return readFile(await item.path(),'utf8')
    }
    await click('midi')
    await click('toTest')
    await page.selectOption('#timingRuns','4')
    await page.selectOption('#timingLoad','sustained')
    assert.match(await text('timingRuns option:checked'),/~68 s/)
    await page.selectOption('#timingLoad','reference')
    assert.match(await text('timingRuns option:checked'),/~24 s/)
    const a={format:'studio-timing/1',workload:'reference',first:'balanced',balanced:probe(),live:probe(7)}
    const reports=[a,{...a,first:'live',live:probe(139.569)},{...a,live:probe(0,false,75)},
      {...a,first:'live',live:probe(0,true)},{...a,workload:'dense'}]
    await click('tcPanel summary')
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('tcOpenA')])
    await picker.setFiles({name:'order.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(reports))})
    await click('tcRepeats summary')
    await page.waitForSelector('#tcOrderRows table')
    const rows=()=>text('tcOrderRows')
    assert.match(await rows(),/Live · Reference · Balanced \+ Live · 44100 Hz/)
    assert.match(await rows(),/Peak in A 2 at #3/)
    assert.match(await rows(),/missing attacks in 1\/2/)
    assert.match(await rows(),/trace misaligned in 1\/2/)
    await page.selectOption('#tcOrderFilter','balanced')
    assert.doesNotMatch(await rows(),/139\.569/)
    await page.selectOption('#tcOrderFilter','other')
    assert.match(await rows(),/139\.569/)
    assert.doesNotMatch(await rows(),/trace misaligned/)
    await page.selectOption('#tcGroupA','1')
    assert.match(await text('tcOrderNote'),/Only one order recorded on A.*No takes in this order/)
    assert.equal(await rows(),'')
    await page.selectOption('#tcOrderFilter','all')
    assert.match(await rows(),/Live · Dense/)
    await page.selectOption('#tcGroupA','0')
    assert.deepEqual(await state(),before)

    // Feed simulated takes through the repetition loop. Never start the audio engine.
    await page.evaluate(pair=>{
      globalThis.StudioBenchmark={...StudioBenchmark,run:async({first})=>({...pair,first})}
    },a)
    await click('runTiming')
    const receipt=JSON.parse(await save('saveTiming','Studio-timing-4.json'))
    assert.deepEqual(receipt.map(r=>[r.run,r.first]),[[1,'balanced'],[2,'live'],[3,'balanced'],[4,'live']])
    await click('tcUseB')
    assert.match(await rows(),/B · Live/)
    await page.selectOption('#tcGroupA','1')
    assert.match(await text('tcResults'),/Different proportions of Balanced-first pairs/)
    await page.selectOption('#tcGroupA','0')
    assert.doesNotMatch(await text('tcResults'),/Different proportions/)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:810})
      assert.ok(await page.evaluate(()=>['io','tcPanel','tcRepeats','tcOrderRows'].every(id=>{
        const node=document.getElementById(id)
        return node.scrollWidth<=node.clientWidth+1
      })),'Overflow at '+width)
      assert.ok(await page.locator('#tcOrderRows td[data-metric]').evaluateAll(cells=>cells.length&&cells.every(cell=>{
        const value=document.createRange()
        value.selectNodeContents(cell)
        return value.getClientRects().length===1
      })),'Wrapped timing value at '+width)
    }
    await page.selectOption('#tcOrderFilter','other')
    const csv=await save('tcOrderCsv','Studio-timing-orders.csv')
    assert.equal(csv.trim().split('\r\n').length,11)
    assert.match(csv,/"dense","0","live","balanced"/)
    assert.match(csv,/"139\.569","139\.569","139\.569","2","3"/)
    await click('tcClear')
    assert.equal(await rows(),'')
    assert.equal(await page.inputValue('#tcOrderFilter'),'all')
    assert.ok(await page.isHidden('#tcAnalysis'))
    assert.deepEqual(await state(),before)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('Timing order UI passed for four alternating pairs, filters, diagnostics, all-group CSV and narrow screens.')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
