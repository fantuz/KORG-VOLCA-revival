'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
for(const file of ['./project','../recovery/preservation','../recovery/rig',
  '../recovery/rig_refs','./archive','./inspection'])require(file+'.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href
const old='test phrase 🎵'

async function main(){
  const rig=RecoveryRig.fixture(RigReferences)
  const legacy=await RecoveryRig.backup(rig,RigReferences)
  const music=Score.prism()
  music.name='Private <title>'
  rig.studio=JSON.stringify(music)
  rig.format='revival-virtual-rig/2'
  rig.preservation=Preservation.empty()
  rig.preservation.manual.bass.note='Keep private'
  rig.preservation.manual.kick.slots[15]='conflict'
  rig.preservation.manual.kick.alias='unit-test'
  const plain=await RecoveryRig.backup(rig,RigReferences)
  const original=await StudioArchive.seal(plain,old)
  const browser=await chromium.launch({args:['--mute-audio']})
  const errors=[],downloads=[]
  try{
    const page=await browser.newPage({viewport:{width:320,height:785},serviceWorkers:'block'})
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())})
    page.on('download',d=>downloads.push(d.suggestedFilename()))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected MIDI access')}
    }))
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const fill=(id,value)=>page.fill('#'+id,value)
    const state=()=>page.evaluate(()=>JSON.stringify([p,localStorage,sessionStorage]))
    const wait=(id,part)=>page.waitForFunction(([id,w])=>document.getElementById(id).textContent.includes(w),[id,part])
    const layout=async id=>assert.ok(await page.locator('#'+id).evaluate(box=>
      box.scrollWidth<=box.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),'Overflow in '+id)
    const choose=async(data,name='synth.vrs')=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('prInspect')])
      await picker.setFiles({name,mimeType:'application/octet-stream',buffer:Buffer.from(data)})
    }
    const fetch=async id=>{
      const [item]=await Promise.all([page.waitForEvent('download'),click(id)])
      return fs.readFile(await item.path())
    }
    const cleared=async()=>{
      for(const id of ['prCurrent','prSecret','prConfirm'])assert.equal(await page.inputValue('#'+id),'')
    }
    await click('openPreserve')
    await click('prTabBackup')
    const before=await state()
    await fill('prDigest','0'.repeat(64))
    await choose(legacy.data,'old.json')
    await wait('prStatus','mismatch')
    assert.equal(await page.isVisible('#prInspection'),false)
    await fill('prDigest',legacy.pin)
    await choose(legacy.data,'old.json')
    await wait('prInspectHint','no private observations')
    assert.equal(await page.locator('.inspectPlain').count(),7)
    await click('prInspectClose')
    await fill('prDigest',original.pin)
    await choose(original.data)
    await fill('prSecret',old)
    await page.keyboard.press('Escape')
    await wait('prStatus','cancelled')
    await cleared()
    await choose(original.data)
    await fill('prSecret',old+'x')
    await click('prLockOK')
    await wait('prStatus','Cannot unlock')
    await cleared()
    await choose(original.data)
    await fill('prSecret',old)
    await click('prLockOK')
    await wait('prInspectSource','Authenticated')
    await cleared()
    assert.equal(await page.textContent('#prInspectSong'),music.name)
    assert.equal(await page.locator('#prInspectUnits summary').count(),7)
    await page.locator('#prInspectUnits summary').nth(3).click()
    await wait('prInspectUnits','1 conflict')
    await click('prInspectDigests summary')
    for(const pin of [original.pin,plain.pin])await wait('prInspectHashes',pin)
    for(const text of ['Keep private','unit-test',old])
      assert.ok(!(await page.textContent('#prInspection')).includes(text))
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:785})
      await layout('prInspection')
    }
    const report=JSON.parse((await fetch('prInspectReport')).toString())
    assert.deepEqual(report,(await StudioInspection.inspect(plain.data,plain.pin)).report)
    assert.deepEqual(downloads,['studio-counts.json'])
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!document.getElementById('prInspectSong').textContent)
    assert.equal(await page.isVisible('#prHistoryBox'),false)
    assert.equal(await state(),before)
    await click('prCapture')
    await click('prInspectRecent')
    await wait('prInspectSource','Selected copy')
    await wait('prLedgerAdd','plain copy')
    await wait('prLedgerHint','encrypted .vrs')
    await click('prInspectClose')
    assert.equal(await page.locator('#prHistory option').count(),1)
    assert.equal(await state(),before)
    assert.deepEqual(errors,[])
    console.log('Verified original, encrypted and recent archive inspection, counts report, cancellation and unchanged project and history')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
