'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
require('./long_rehearsal')
async function run(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:740},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https://')?file:pathToFileURL(file).href)
    const click=id=>page.click('#'+id)
    // A scripted sequence of exports can trigger Chromium's burst limit.
    // Space real download requests and still compare every file on disk.
    let nextSave=0
    const download=async id=>{
      const left=nextSave-Date.now()
      if(left>0)await new Promise(resolve=>setTimeout(resolve,left))
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)])
      nextSave=Date.now()+1100
      return d
    }
    const save=async id=>{
      const d=await download(id)
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'))
    }
    const open=async data=>{
      await page.setInputFiles('#tcLongFile',{name:'saved.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    }
    await click('midi')
    await click('toTest')
    await click('tcLong summary')
    const complete=require('./rehearsals-2.13.json')[0].report
    await open(complete)
    await page.waitForSelector('#tcLongSave')
    await click('tcLongRun')
    await page.waitForFunction(()=>!$('tcLongNow').hidden&&$('tcLongNow').textContent.includes('%'))
    const snapshot=StudioLongRehearsal.reviewPartial(await save('tcLongSnapshot'))
    assert.equal(snapshot.reason,'snapshot')
    assert.ok(snapshot.tail.playbackMs>=1000)
    assert.ok(snapshot.before20.length>=1)
    assert.equal(snapshot.after20,undefined)
    assert.ok(await page.isVisible('#tcLongCancel'))
    assert.ok(await page.isDisabled('#tcLongRun'))
    await click('tcLongCancel')
    await page.waitForSelector('#tcLongPartialSave')
    assert.ok(await page.isHidden('#tcLongSnapshot'))
    const r=StudioLongRehearsal.reviewPartial(await save('tcLongPartialSave'))
    assert.equal(r.reason,'cancelled')
    assert.ok(r.tail.playbackMs>0)
    assert.deepEqual(await save('tcLongSave'),complete)
    await open(snapshot)
    await page.waitForFunction(()=>$('tcLongPartialText').textContent.includes('snapshot'))
    assert.deepEqual(await save('tcLongPartialSave'),snapshot)
    assert.deepEqual(await save('tcLongSave'),complete)
    const block={playbackMs:7500,audioClockMs:7500,maxGapMs:30,visible:true,focused:true}
    const early={...snapshot,clocks:[],before20:[[1000,825],[1000,800]],
      tail:{...block,playbackMs:2000,audioClockMs:1625}}
    await open(early)
    await page.waitForFunction(()=>$('tcLongPartialWindows').textContent.includes('First sustained slowdown in bars 1–20'))
    assert.match(await page.textContent('#tcLongPartialWindows'),/0\.00–2\.00 s from start · 81\.3%/)
    assert.deepEqual(await save('tcLongPartialSave'),early)
    await open({...early,before20:[[1000,999],[1000,900]]})
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Cannot open'))
    assert.deepEqual(await save('tcLongPartialSave'),early)
    const slow={...snapshot,clocks:Array(5).fill(block),before20:Array(37).fill([1000,1000]),after20:[[1000,900],[1000,800]],
      tail:{...block,playbackMs:2000,audioClockMs:1700}}
    await open(slow)
    await page.waitForFunction(()=>$('tcLongPartialWindows').textContent.includes('s after bar 20 · 85.0%'))
    assert.match(await page.textContent('#tcLongPartialWindows'),/at snapshot .*0\.00–2\.00 s after bar 20 · 85\.0%/s)
    assert.deepEqual(await save('tcLongPartialSave'),slow)
    await open(complete)
    await page.waitForSelector('#tcLongPartialSave',{state:'hidden'})
    await open(r)
    await page.waitForSelector('#tcLongPartialSave')
    await open({...r,privateNote:'reject'})
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Cannot open'))
    assert.deepEqual(await save('tcLongPartialSave'),r)
    const mac=require('../docs/studio-2.16/Partial-macOS-15.json')
    await open(mac)
    await page.waitForFunction(()=>$('tcLongPartialWindows').textContent.includes('34.16%'))
    const progress=await page.textContent('#tcLongPartialWindows')
    assert.match(progress,/First 15 s .*34\.16%.*84\.8 ms longest wake gap/)
    assert.match(progress,/Last 15 s .*unavailable/)
    assert.doesNotMatch(progress,/percentage points/)
    assert.match(progress,/Bars 9–16 .*%.*\nBars 17–24 · unavailable\nSlowest completed block/)
    assert.equal(await page.locator('#tcLongBlocks li').count(),5)
    const d=await download('tcLongPartialCsv')
    assert.equal(d.suggestedFilename(),'Studio-partial-clock.csv')
    assert.equal(fs.readFileSync(await d.path(),'utf8'),StudioLongRehearsal.clockCsv(mac))
    assert.deepEqual(await save('tcLongSave'),complete)
    // Shorten only the capture deadline in this test window. Exercise the
    // production timeout, cleanup, download and original report side by side.
    await page.evaluate(()=>{
      const timer=window.setTimeout.bind(window)
      window.setTimeout=(fn,n,...args)=>timer(fn,n===150000?3200:n,...args)
    })
    await click('tcLongRun')
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('timed out'))
    const expired=StudioLongRehearsal.reviewPartial(await save('tcLongPartialSave'))
    assert.equal(expired.reason,'timeout')
    assert.ok(expired.tail.playbackMs>0)
    assert.deepEqual(await save('tcLongSave'),complete)
    await page.waitForSelector('#tcLongRestart')
    assert.match(await page.textContent('#tcLongRestart'),/reopened clock advanced .* ms in .* ms/)
    // Start on a fresh clock after the forced timeout. Confirm a fresh
    // result and that loading the older report removes live-only metadata.
    await click('tcLongRun')
    await page.waitForFunction(()=>!$('tcLongProgress').hidden&&$('tcLongProgress').value>0)
    assert.ok(await page.isVisible('#tcLongRestart'))
    await click('tcLongCancel')
    await page.waitForSelector('#tcLongPartialSave')
    assert.equal(StudioLongRehearsal.reviewPartial(await save('tcLongPartialSave')).reason,'cancelled')
    await open(expired)
    await page.waitForSelector('#tcLongRestart',{state:'hidden'})
    assert.deepEqual(await save('tcLongPartialSave'),expired)
    assert.ok(await page.evaluate(()=>$('tcLong').scrollWidth<=$('tcLong').clientWidth+1))
    assert.deepEqual(errors,[])
    console.log('Saved and reopened the partial clock, preserved the earlier report and caught a forced timeout.')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
