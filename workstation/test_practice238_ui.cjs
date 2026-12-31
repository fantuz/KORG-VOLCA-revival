'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs/promises')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const input=process.argv[2]||'studio.html'
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const page=await browser.newPage({serviceWorkers:'block'})
  const errors=[]
  page.setDefaultTimeout(12000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('dialog',d=>d.dismiss())
  await page.addInitScript(()=>{
    window.midiRequests=0
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.midiRequests++;throw Error('No hardware')}})
  })
  const click=id=>page.click('#'+id)
  const wait=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
  const baseline=()=>page.evaluate(()=>JSON.stringify([p,document.querySelector('#prCheckpoint').textContent,
    document.querySelector('#prUndoBox').hidden,window.midiRequests]))
  async function verify(source){
    await wait('prPracticeStatus','10 of 10')
    const [d]=await Promise.all([page.waitForEvent('download'),click('prPracticeExport')])
    const raw=await fs.readFile(await d.path(),'utf8'),report=JSON.parse(raw)
    assert.equal(report.source,source)
    assert.equal(report.rollbacks,10)
    assert.equal(report.verifiedRetry,true)
    assert.equal(report.instruments.length,7)
    assert.ok(!/Example only|Private name|secret field/.test(raw))
    return report
  }
  try{
    await page.goto(input.startsWith('https://')?input:pathToFileURL(input).href)
    await click('openPreserve')
    await click('prTabBackup')
    await click('prPractice summary')
    const before=await baseline()
    await click('prPracticeDemo')
    await verify('example')
    for(const width of [320,390,1160]){
      await page.setViewportSize({width,height:850})
      assert.ok(await page.evaluate(()=>{
        const box=document.getElementById('preserve')
        return box.scrollWidth<=box.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1
      }),'overflow at '+width)
    }
    const {pin,data}=await page.evaluate(async()=>{
      const file=PreservationDrill.fixture()
      file.preservation.manual['monotribe-b'].note='secret field'
      const {pin,data}=await RecoveryRig.backup(file,RigReferences)
      return {pin,data:Array.from(data)}
    })
    await page.fill('#prDigest',pin)
    const [open]=await Promise.all([page.waitForEvent('filechooser'),click('prOpen')])
    await open.setFiles({name:'Private name.json',mimeType:'application/json',buffer:Buffer.from(data)})
    await wait('prStatus','Verified in memory')
    assert.ok(await page.isDisabled('#prPracticeSelection'))
    await click('prCheck')
    await wait('prResult','13 trials passed')
    await click('prSelect summary')
    await click('prNone')
    assert.ok(await page.isDisabled('#prPracticeSelection'))
    for(const key of ['bass','record/monotribe-b'])await click('prSections input[value="'+key+'"]')
    await click('prPracticeSelection')
    const report=await verify('selection')
    assert.deepEqual(report.selection,['bass','record/monotribe-b'])
    assert.equal(report.instruments.find(r=>r.id==='monotribe-b').coverage.conflict,1)
    assert.equal(report.instruments.find(r=>r.id==='monotribe-a').coverage.conflict,0)
    await click('prNone')
    assert.ok(await page.isDisabled('#prPracticeExport'))
    await click('prOnlySong')
    await click('prPracticeSelection')
    await wait('prPracticeStatus','Selection · 1 section · 10 of 10')
    assert.equal(await baseline(),before)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({examples:1,selection:report.selection,instruments:7,rollbacks:10,retry:true,midiRequests:0}))
  }catch(e){
    console.error(errors,await page.locator('#prStatus,#prPracticeStatus').allTextContents())
    throw e
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
