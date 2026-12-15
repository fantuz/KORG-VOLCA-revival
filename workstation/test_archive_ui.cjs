// Exercise real downloads and clean browser sessions with invented music only.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project.js')
require('../recovery/preservation.js')
require('../recovery/rig.js')
require('../recovery/rig_refs.js')
const source=process.argv[2]||'studio.html'
const url=source.startsWith('https://')?source:pathToFileURL(path.resolve(source)).href
const restoreURL=process.argv[3]||pathToFileURL(path.resolve('docs/restore.html')).href
const hash=raw=>createHash('sha256').update(raw).digest('hex')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const errors=[],requests=[]
  let accept=true
  async function tab(target){
    const page=await browser.newPage({viewport:{width:1160,height:890},serviceWorkers:'block'})
    page.setDefaultTimeout(8500)
    page.on('dialog',d=>accept?d.accept():d.dismiss())
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==target)requests.push(r.url())})
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected device request')}
    }))
    // Insert one bad destination value after loading, before Studio checks it.
    // This hook is confined to the test page. The real verifier stays intact.
    await page.addInitScript(()=>{
      Object.defineProperty(globalThis,'RecoveryTransaction',{configurable:true,set(api){
        Object.defineProperty(globalThis,'RecoveryTransaction',{value:{...api,
          assertWorkspace(workspace,expected,prior){
            if(globalThis.injectReadbackFault && expected.units.fm.patterns[0].program===25){
              globalThis.injectReadbackFault=false
              workspace.units.fm.patterns[0].program=2
            }
            return api.assertWorkspace(workspace,expected,prior)
          }
        }})
      }})
    })
    await page.goto(target)
    return page
  }
  try{
    let page=await tab(url)
    const click=sel=>page.locator(sel).click()
    const waitFor=(sel,word)=>page.waitForFunction(([id,part])=>
      document.querySelector(id).textContent.includes(part),[sel,word])
    const get=selector=>page.textContent(selector)
    const song=()=>page.evaluate(()=>JSON.stringify(p))
    const snapshot=async()=>{
      const [download]=await Promise.all([page.waitForEvent('download'),click('#prSave')])
      return fs.readFile(await download.path())
    }
    const choose=async(selector,data)=>{
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click(selector)])
      await chooser.setFiles({name:'rig.private.json',mimeType:'application/json',buffer:data})
    }
    const open=async(data,pin)=>{
      await page.fill('#prDigest',pin)
      await choose('#prOpen',data)
    }
    async function layout(){
      for(const width of [320,390,820,1160]){
        await page.setViewportSize({width,height:810})
        assert.ok(await page.evaluate(()=>{
          const box=document.getElementById('preserve')
          return box.scrollWidth<=box.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1
        }),'Overflow at '+width)
      }
    }
    await click('#prism')
    const original=await song()
    await click('#openPreserve')
    await page.selectOption('#prState','recorded')
    await page.fill('#prNote','Saved separately · 测试')
    await click('#prTabFM')
    await page.selectOption('#prVoice','25')
    await click('#prTabBackup')
    await click('#prCapture')
    await click('#shareCancel')
    assert.equal(await page.isVisible('#prSave'),false)
    await click('#prCapture')
    await click('#shareInclude')
    await waitFor('#prStatus','Verified in memory')
    const data=await snapshot(),pin=await get('#prPin')
    assert.equal(hash(data),pin)
    const raw=JSON.parse(data)
    assert.equal(raw.format,'revival-virtual-rig/2')
    assert.equal(raw.preservation.manual.bass.slots[0],'recorded')
    assert.equal(raw.units.fm.patterns[0].program,25)
    assert.ok(raw.studio===original)
    assert.equal(Score.sampleCount(JSON.parse(raw.studio)),3)
    const [receipt]=await Promise.all([page.waitForEvent('download'),click('#prReceipt')])
    assert.equal((await fs.readFile(await receipt.path(),'utf8')).trim(),pin)
    assert.match(await get('#prPreviewTitle'),/No changes/)
    await click('#prCheck')
    await waitFor('#prResult','13 trials passed')
    await click('#prTrials summary')
    assert.equal(await page.locator('#prTrialRows>div').count(),13)
    assert.match(await get('#prTrialRows'),/Numbers changed in sequences 16/)
    assert.match(await get('#prTrialRows'),/All 16 FM sound links match/)
    await layout()
    await click('#prTrials summary')
    assert.ok(await song()===original)
    await layout()
    if(process.env.PRESERVE_SCREENSHOT)await page.screenshot({path:'build/backup19.png'})
    await click('#prCapture')
    await click('#shareStrip')
    await waitFor('#prStatus','Verified in memory')
    assert.equal(Score.sampleCount(JSON.parse(JSON.parse(await snapshot()).studio)),0)
    assert.equal(await page.locator('#prHistory option').count(),2)
    assert.match(await get('#prPreviewRows'),/Sample audio removed/)
    await page.selectOption('#prHistory','1')
    assert.equal(await get('#prPin'),pin)
    await click('#prForget')
    assert.equal(await page.locator('#prHistory option').count(),1)
    await page.close()

    page=await tab(url)
    const initial=await song()
    await click('#openPreserve')
    await click('#prTabBackup')
    await open(data,'0'.repeat(64))
    await waitFor('#prStatus','SHA-256 mismatch')
    assert.equal(await page.isVisible('#prRecover'),false)
    assert.ok(await song()===initial)
    await open(data,pin)
    await waitFor('#prStatus','Verified in memory')
    await click('#prPreview summary')
    const preview=await get('#prPreviewRows')
    assert.match(preview,/Sample audio added/)
    assert.match(preview,/P1 → P25 · Different voice/)
    assert.match(preview,/Private note added/)
    assert.ok(!preview.includes('Saved separately'))
    assert.equal(await song()===initial,true)
    const expand=page.locator('#prPreviewRows h4 button').first()
    assert.equal(await expand.getAttribute('aria-expanded'),'false')
    await expand.click()
    assert.equal(await expand.getAttribute('aria-expanded'),'true')
    await layout()
    await expand.click()
    if(process.env.PREVIEW_SCREENSHOT)await page.locator('#preserve').screenshot({path:'build/preview20.png'})
    accept=false
    await click('#prRecover')
    await waitFor('#prStatus','cancelled')
    assert.ok(await song()===initial)
    accept=true
    const stored=()=>page.evaluate(()=>localStorage.getItem(storageKey))
    const previous=await stored()
    await click('#prDrill')
    await waitFor('#prDrillResult','10 of 10')
    assert.equal(await song()===initial,true)
    await page.evaluate(()=>{globalThis.injectReadbackFault=true})
    await click('#prRecover')
    await waitFor('#prStatus','failed verification')
    assert.equal(await song()===initial,true)
    assert.equal(await stored()===previous,true)
    assert.equal(await page.isVisible('#prUndo'),false)
    await click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'')
    await click('#prTabFM')
    assert.equal(await page.inputValue('#prVoice'),'1')
    await click('#prTabBackup')
    await click('#prRecover')
    await page.waitForSelector('#preserve',{state:'hidden'})
    assert.ok(await song()===original)
    await click('#openPreserve')
    await click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'Saved separately · 测试')
    await click('#prTabFM')
    assert.equal(await page.inputValue('#prVoice'),'25')
    await click('#prTabBackup')
    const v1=await RecoveryRig.backup(RecoveryRig.fixture(RigReferences),RigReferences)
    await open(Buffer.from(v1.data),v1.pin)
    await waitFor('#prEntry','Original format')
    assert.match(await get('#prPreviewRows'),/Kept · Original backups/)
    await click('#prRecover')
    await page.waitForSelector('#preserve',{state:'hidden'})
    assert.ok(await song()===initial)
    await click('#openPreserve')
    await click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'Saved separately · 测试')
    // A v1 restore retained private records. Its undo must recover the earlier
    // song with samples, non-default FM assignment and unsaved note.
    await page.fill('#prNote','Later edit')
    await click('#prTabBackup')
    await click('#prForget')
    await click('#prForget')
    assert.ok(!await page.isVisible('#prHistoryBox'))
    assert.ok(await page.isVisible('#prUndo'))
    await layout()
    accept=false
    await click('#prUndo')
    await waitFor('#prStatus','cancelled')
    assert.ok(await song()===initial)
    accept=true
    await click('#prUndo')
    await page.waitForSelector('#preserve',{state:'hidden'})
    assert.ok(await song()===original)
    assert.ok(await stored()===original)
    await click('#openPreserve')
    assert.ok(!await page.isVisible('#prUndo'))
    await click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'Saved separately · 测试')
    await click('#prTabFM')
    assert.equal(await page.inputValue('#prVoice'),'25')
    await page.close()

    page=await tab(restoreURL)
    await click('#existing summary')
    await page.fill('#digest',pin)
    await page.setInputFiles('#archive',{name:'v2.private.json',mimeType:'application/json',buffer:data})
    await page.waitForSelector('#withNotes')
    await click('#command')
    await waitFor('#status','Working copy cleared')
    await click('#command')
    await waitFor('#status','Verified byte for byte')
    const [songFile]=await Promise.all([page.waitForEvent('download'),click('#download')])
    assert.ok(await fs.readFile(await songFile.path(),'utf8')===original)
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
    console.log('PASS · private song and FM edits, audio choices, history, digest, 13 trials, 10 rollbacks, rejected bad destination, undo, cancellation, v1 and v2, fresh reopen, standalone readback')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1})
