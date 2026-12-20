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
    const save=async id=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)])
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
    await click('tcLongCancel')
    await page.waitForSelector('#tcLongPartialSave')
    const r=StudioLongRehearsal.reviewPartial(await save('tcLongPartialSave'))
    assert.equal(r.reason,'cancelled')
    assert.ok(r.tail.playbackMs>0)
    assert.deepEqual(await save('tcLongSave'),complete)
    await open(complete)
    await page.waitForSelector('#tcLongPartialSave',{state:'hidden'})
    await open(r)
    await page.waitForSelector('#tcLongPartialSave')
    await open({...r,privateNote:'reject'})
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Cannot open'))
    assert.deepEqual(await save('tcLongPartialSave'),r)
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
    assert.ok(await page.evaluate(()=>$('tcLong').scrollWidth<=$('tcLong').clientWidth+1))
    assert.deepEqual(errors,[])
    console.log('Saved and reopened the partial clock, preserved the earlier report and caught a forced timeout.')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
