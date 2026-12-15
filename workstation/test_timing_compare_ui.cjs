'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
require('./benchmark.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href

function take(mismatch,shift,loss=false){
  const beats=[0,287.5,737.5,1125,1500,1750]
  const trace=beats.map((t,i)=>({dueMs:t+24+mismatch,shiftMs:i===2?shift:0}))
  const markers=beats.map((t,i)=>({ms:t+24+(i===2?shift:0),db:-10}))
  const attacks=loss?markers.slice(1):markers
  const sample=StudioBenchmark.compare({rate:44100,attacks,trace},
    {attacks:beats.map(ms=>({ms,db:-10}))})
  return {...sample,steps:14,late:0,restarts:0,leadMs:24,startupMs:110,maxGapMs:30}
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)requests.push(r.url())})
    page.setDefaultTimeout(10000)
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.requests++;throw Error('No MIDI access')}})
    })
    await page.goto(url)
    const snapshot=()=>page.evaluate(()=>[JSON.stringify(p),!!ctx,!!ports.access,!!playing,window.requests])
    const before=await snapshot()
    const click=key=>page.click('#'+key)
    const text=key=>page.textContent('#'+key)
    await click('midi')
    await click('toTest')
    await click('tcPanel summary')
    const select=async(side,data,name='report.json')=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('tcOpen'+side)])
      await picker.setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
      await page.waitForFunction(side=>!document.querySelector('#tcStatus').textContent.startsWith('Checking')&&
        (document.querySelector('#tcName'+side).textContent!=='Empty'||document.querySelector('#tcStatus').textContent),
        side)
    }
    const a={edition:'Web 2.2',workload:'reference',format:'studio-timing/1',first:'balanced',
      balanced:take(0,0),live:take(75,80.5)}
    const b={...a,edition:'Web 2.3',live:take(0,0)}
    await select('A',a,'Old.json')
    assert.match(await text('tcResults'),/Trace misaligned/)
    await select('B',[b,{...b,workload:'dense'}],'New.json')
    assert.match(await text('tcResults'),/-80.5/)
    assert.equal(await page.isDisabled('#tcUseA'),true)
    await click('tcDetails summary')
    assert.match(await text('tcEntries'),/Scheduled time minus observed onset/)
    const [download]=await Promise.all([page.waitForEvent('download'),click('tcCsv')])
    const csv=await readFile(await download.path(),'utf8')
    assert.match(csv,/"offset","75"/)
    assert.equal(csv.trim().split(/\r?\n/).length,5)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:810})
      assert.ok(await page.evaluate(()=>['io','tcPanel','tcResults'].every(id=>{
        const node=document.getElementById(id)
        return node.scrollWidth<=node.clientWidth+1
      })),'Overflow at '+width)
    }
    await page.selectOption('#tcGroupB','1')
    assert.match(await text('tcResults'),/Different workloads/)
    assert.doesNotMatch(await text('tcResults'),/-80.5/)
    await select('B',{format:'unsupported'})
    await page.waitForFunction(()=>document.getElementById('tcStatus').textContent.includes('Previous results kept'))
    assert.equal(await text('tcNameB'),'New.json')
    await select('B',{...b,edition:'<img src=x>',live:take(0,0,true)},'Loss.json')
    await page.waitForFunction(()=>document.getElementById('tcNameB').textContent==='Loss.json')
    assert.equal(await page.locator('#tcPanel img').count(),0)
    assert.match(await text('tcEntries'),/Missing attacks/)
    assert.match(await text('tcResults'),/Incomplete takes/)
    assert.deepEqual(await snapshot(),before)
    // Pass a simulated finished pair through the same handler as a silent probe.
    await page.evaluate(data=>{globalThis.StudioBenchmark={...StudioBenchmark,run:async()=>data}},b)
    await click('runTiming')
    await click('tcUseB')
    assert.match(await text('tcResults'),/-80.5/)
    await click('tcClear')
    assert.ok(await page.isHidden('#tcAnalysis'))
    assert.equal(await text('tcNameA'),'Empty')
    assert.equal(await text('tcNameB'),'Empty')
    assert.deepEqual(await snapshot(),before)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('Timing files, version and workload comparisons, trace warnings, latest pair, CSV and four widths passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
