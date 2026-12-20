// Compare workload and cancellation separately on the same host. Reports are
// measurements. Release gates stay in test_long_ui.cjs with the original limit.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project')
require('./benchmark')
require('./long_rehearsal')
const smoke=process.argv.includes('--smoke')
const cases=[['reference',true],['dense',true],['dense',false],['reference',false]]
const order=process.env.CONTROL_ORDER||'forward'
assert.ok(['forward','reverse'].includes(order))
if(order==='reverse')cases.reverse()

async function run(workload,cancel){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(path.resolve('studio.html')).href)
    assert.equal(await page.title(),'Volca Revival Studio 2.17')
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode','live')
    if(workload==='reference')await page.selectOption('#tcLongLoad','reference')
    if(cancel){
      await page.click('#tcLongRun')
      await page.waitForFunction(()=>$('tcLongProgress').value>0&&!$('tcLongProgress').hidden)
      await page.click('#tcLongCancel')
      await page.waitForSelector('#tcLongCancel',{state:'hidden'})
      assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    }
    if(smoke)await page.evaluate(()=>{
      const original=StudioBenchmark
      window.StudioBenchmark={...original,rehearse:args=>original.rehearse({...args,cycles:1})}
    })
    await page.click('#tcLongRun')
    await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})
    const interrupted=await page.isVisible('#tcLongPartialSave')
    const [file]=await Promise.all([page.waitForEvent('download'),
      page.click(interrupted?'#tcLongPartialSave':'#tcLongSave')])
    const raw=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    const r=interrupted?StudioLongRehearsal.reviewPartial(raw):StudioLongRehearsal.review(raw)
    assert.deepEqual([r.mode,r.workload,r.cycles],['live',workload,smoke?1:8])
    if(interrupted)assert.ok(['timeout','stopped'].includes(r.reason))
    assert.deepEqual(errors,[])
    console.log('Mac control '+JSON.stringify({order,workload,cancel,arch:process.arch,
      browser:browser.version(),[interrupted?'partial':'report']:r}))
  }finally{await browser.close()}
}

async function main(){
  for(const [workload,cancel] of cases)await run(workload,cancel)
}
main().catch(e=>{console.error(e);process.exitCode=1})
