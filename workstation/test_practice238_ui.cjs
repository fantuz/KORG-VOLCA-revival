'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs/promises')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const input=process.argv[2]||'studio.html'
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const page=await browser.newPage({serviceWorkers:'block'})
  const errors=[]
  page.setDefaultTimeout(12000)
  page.on('pageerror',error=>errors.push(error.message))
  let committing=false
  page.on('dialog',d=>committing&&d.type()==='confirm'?d.accept():d.dismiss())
  await page.addInitScript(()=>{
    window.midiRequests=0
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.midiRequests++;throw Error('No hardware')}})
  })
  const click=id=>page.click('#'+id)
  const wait=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
  const baseline=()=>page.evaluate(()=>JSON.stringify([p,document.querySelector('#prCheckpoint').textContent,
    document.querySelector('#prUndoBox').hidden,window.midiRequests]))
  async function download(){
    const [save]=await Promise.all([page.waitForEvent('download'),click('prSave')])
    const bytes=await fs.readFile(await save.path())
    assert.equal(createHash('sha256').update(bytes).digest('hex'),await page.textContent('#prPin'))
    return bytes
  }
  async function capture(){
    await click('prCapture')
    if(await page.isVisible('#shareInclude'))await click('shareInclude')
    await wait('prStatus','Verified in memory')
    return download()
  }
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
    const original=await capture()
    const {pin,data}=await page.evaluate(async()=>{
      const file=PreservationDrill.fixture()
      file.units.bass.live.steps[0]=0
      file.preservation.manual['monotribe-b'].note='secret field'
      const {pin,data}=await RecoveryRig.backup(file,RigReferences)
      return {pin,data:Array.from(data)}
    })
    await page.fill('#prDigest',pin)
    const [open]=await Promise.all([page.waitForEvent('filechooser'),click('prOpen')])
    await open.setFiles({name:'Private name.json',mimeType:'application/json',buffer:Buffer.from(data)})
    await wait('prStatus','Verified in memory')
    assert.ok((await download()).equals(Buffer.from(data)))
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
    // Exercise a real selective restore only inside this disposable,
    // synthetic browser profile. Then check another rehearsal preserves Undo.
    await click('prNone')
    for(const key of report.selection)await click('prSections input[value="'+key+'"]')
    committing=true
    await click('prRecover')
    await page.waitForSelector('#preserve',{state:'hidden'})
    await click('openPreserve')
    await click('prTabBackup')
    const applied=JSON.parse(await capture()),prior=JSON.parse(original),saved=JSON.parse(Buffer.from(data))
    assert.notDeepEqual(applied.units.bass,prior.units.bass)
    const expected=await page.evaluate(({prior,saved,keys})=>StudioArchive.select(prior,saved,keys),
      {prior,saved,keys:report.selection})
    assert.deepEqual(applied,expected)
    const checkpoint=await baseline()
    assert.ok(await page.isVisible('#prUndo'))
    await click('prPracticeDemo')
    await wait('prPracticeStatus','10 of 10')
    assert.equal(await baseline(),checkpoint)
    await click('prUndo')
    await page.waitForSelector('#preserve',{state:'hidden'})
    await click('openPreserve')
    await click('prTabBackup')
    assert.ok((await capture()).equals(original),'Undo must restore the original archive bytes')
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({examples:2,selection:report.selection,instruments:7,rollbacks:10,retry:true,
      importedBytes:true,applied:true,undoBytes:true,midiRequests:0}))
  }catch(e){
    console.error(errors,await page.locator('#prStatus,#prPracticeStatus').allTextContents())
    throw e
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
