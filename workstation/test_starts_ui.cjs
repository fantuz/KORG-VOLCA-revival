'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {readFile}=require('node:fs/promises')
require('./benchmark.js')
require('./timing_compare.js')
const study=require('../docs/studio-2.7/Hosted-2.6-vs-2.7.json')
const repeat=require('../docs/studio-2.7/Repeat-2.6-vs-2.7.json')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:810},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('blob:'))errors.push(r.url())})
    page.setDefaultTimeout(12000)
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){requests++;throw Error('Unexpected MIDI access')}})
    })
    await page.goto(url)
    const state=()=>page.evaluate(()=>JSON.stringify([p,playing,ports.access,!!ctx,window.requests,localStorage,sessionStorage]))
    const before=await state()
    const click=id=>page.click('#'+id)
    const detail=()=>page.textContent('#tcStartDetail')
    const choose=value=>page.selectOption('#tcStartFilter',value)
    const count=()=>page.locator('#tcStartTake option').count()
    const load=async(side,name,data)=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('tcOpen'+side)])
      await picker.setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
      await page.waitForFunction(([side,name])=>document.getElementById('tcName'+side).textContent===name,[side,name])
    }
    await click('midi')
    await click('toTest')
    await click('tcPanel summary')
    await load('A','Hosted.json',study)
    await click('tcStarts summary')
    await page.waitForSelector('#tcStartTake')
    assert.equal(await count(),384)
    assert.match(await detail(),/Intel Mac.*First deviation\+83\.617.*Later peak0\.193 at step 14/)
    await choose('late')
    assert.equal(await count(),1)
    assert.match(await detail(),/Probe entry margin-81\.1.*Longest timer gap433\.8.*Step 3 margin\+183\.18/)
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:810})
      assert.ok(await page.evaluate(()=>['io','tcPanel','tcStarts','tcStartDetail'].every(id=>{
        const n=document.getElementById(id)
        return n.scrollWidth<=n.clientWidth+1
      })),'Overflow at '+width)
    }
    await choose('overdue')
    assert.equal(await count(),0)
    assert.equal(await detail(),'')
    assert.ok(await page.isHidden('#tcStartTake'))
    await load('B','Repeat.json',repeat)
    await choose('gaps')
    assert.equal(await count(),768)
    assert.match(await detail(),/Longest timer gap433\.8/)
    await choose('uncertain')
    assert.equal(await count(),16)
    assert.match(await detail(),/Median gap on WAV.*On worklet clock.*Step deviations withheld/)
    await page.selectOption('#tcStartTake','15')
    assert.match(await detail(),/First deviation—.*Later peak—/)
    const [item]=await Promise.all([page.waitForEvent('download'),click('tcStartCsv')])
    assert.equal(item.suggestedFilename(),'Studio-timing-starts.csv')
    assert.equal(await readFile(await item.path(),'utf8'),
      StudioTimingCompare.startsCsv(StudioTimingCompare.review(study),StudioTimingCompare.review(repeat)))
    await click('tcClear')
    assert.equal(await detail(),'')
    assert.equal(await count(),0)
    assert.equal(await page.inputValue('#tcStartFilter'),'all')
    const modern=structuredClone(study[0]),t=modern.balanced
    const sample=Math.round(t.attackMs[0]*t.rate/1000)
    t.firstSignal={sample,frame:sample+100,armFrame:100,armMs:5,deliveryMs:903}
    t.actionToAudioMs=Math.round((5+1000*sample/t.rate)*1000)/1000
    t.actionToNoticeMs=903
    t.startup={policy:'steady',contextMs:10,graphMs:4,resumeMs:1,clockMs:75,recorderMs:t.startupMs-90,
      firstProgressMs:1,targetMs:307,clockAgeMs:110,waitMs:70,checks:4,steady:3}
    await load('A','New.json',modern)
    await choose('audio')
    assert.equal(await count(),1)
    assert.match(await detail(),/To first audio ≈.*To notification903/)
    assert.match(await detail(),/Clock policySteady.*Build mixer4.*Clock wait \/ target70 \/ 307.*Steady polls \/ checks3 \/ 4/)
    t.startup.clockMs=0
    await load('A','Inconsistent.json',modern)
    assert.doesNotMatch(await detail(),/Clock policy/)
    assert.match(await detail(),/To first audio ≈.*To notification903/)
    await click('tcClear')
    const intel=require('../docs/studio-2.15/Hosted-2.14-vs-2.15.json').find(r=>
      r.edition==='Studio 2.15'&&r.arch==='x64'&&r.platform==='darwin'&&r.browser==='chromium'&&
      r.workload==='sustained'&&r.first==='live'&&r.run===4)
    await load('A','Intel.json',intel)
    await choose('uncertain')
    assert.match(await detail(),/Probe 2 WAV \/ meter peak0\.039307 \/ —/)
    assert.match(await detail(),/19\/20 attacks · Missing attacks.*Probe 2 · WAV window signal · upstream meter unavailable/)
    assert.match(await detail(),/57 worklet clock jumps · WAV frame count matches recorder/)
    assert.match(await detail(),/Probe 1 source shifted 153\.37 ms later. Probe 2 spacing is inconclusive/)
    await click('tcClear')
    const electron=require('../docs/studio-2.16/Hosted-2.15-vs-2.16.json').find(r=>
      r.edition==='Studio 2.16'&&r.arch==='x64'&&r.platform==='darwin'&&r.browser==='electron'&&
      r.workload==='dense'&&r.first==='balanced'&&r.balanced.status==='incomplete')
    await load('A','IntelDesktop.json',electron)
    await choose('uncertain')
    assert.match(await detail(),/5\/6 attacks .*91\.95 ms separation .*Probe 1 source shifted 141\.932 ms later.*tail could mask probe 2/)
    await click('tcClear')
    assert.deepEqual(await state(),before)
    assert.deepEqual(errors,[])
    console.log('First attacks, late setup, two files, unconfirmed timing, CSV and four widths passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
