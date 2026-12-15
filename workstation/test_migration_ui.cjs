'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
for(const file of ['./project','../recovery/preservation','../recovery/rig',
  '../recovery/rig_refs','./archive'])require(file+'.js')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href
const old='old practice phrase 🎵',fresh='new practice phrase 🎹'

async function main(){
  const rig=RecoveryRig.fixture(RigReferences)
  rig.format='revival-virtual-rig/2'
  rig.preservation=Preservation.empty()
  rig.preservation.manual.bass.note='Keep private'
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
    const choose=async(id,data)=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(id)])
      await picker.setFiles({name:'synth.vrs',mimeType:'application/octet-stream',buffer:Buffer.from(data)})
    }
    const passwords=async(current,next,again=next)=>{
      if(current)await fill('prCurrent',current)
      await fill('prSecret',next)
      if(again)await fill('prConfirm',again)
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
    await click('prMigration summary')
    await fill('prDigest','0'.repeat(64))
    await choose('prMigrate',original.data)
    await wait('prMigrationMessage','mismatch')
    assert.ok(!await page.isVisible('#prLock'))
    await fill('prDigest',original.pin)
    await choose('prMigrate',original.data)
    await passwords(old,fresh)
    await layout('prLock')
    await page.keyboard.press('Escape')
    await wait('prMigrationMessage','cancelled')
    await cleared()
    await choose('prMigrate',original.data)
    await passwords(old+'x',fresh)
    await click('prLockOK')
    await wait('prMigrationMessage','Cannot unlock')
    await cleared()
    await choose('prMigrate',original.data)
    await passwords(old,old)
    await click('prLockOK')
    await wait('prLockError','different')
    await passwords(old,fresh,old)
    await click('prLockOK')
    await wait('prLockError','do not match')
    assert.equal(downloads.length,0)
    await passwords(old,fresh)
    const data=await fetch('prLockOK')
    await wait('prMigrationMessage','copy prepared')
    await cleared()
    await layout('preserve')
    const pin=await RecoveryRig.hash(data)
    assert.equal(await page.textContent('#prNewPin'),pin)
    assert.equal(await page.textContent('#prOriginalPin'),original.pin)
    assert.equal((await fetch('prMigrationDigest')).toString().trim(),pin)
    assert.notEqual(pin,original.pin)
    assert.equal(data.includes('Keep private'),false)
    assert.equal((await StudioArchive.unseal(data,fresh,pin)).pin,plain.pin)
    await assert.rejects(StudioArchive.unseal(data,old),/Cannot unlock/)
    await choose('prVerifyCopy',original.data)
    await wait('prMigrationMessage','not the new copy')
    await choose('prVerifyCopy',data)
    await passwords(null,old,null)
    await click('prLockOK')
    await wait('prMigrationMessage','Cannot unlock')
    await choose('prVerifyCopy',data)
    await passwords(null,fresh,null)
    await click('prLockOK')
    await wait('prCopyStatus','Download verified')
    await cleared()
    assert.deepEqual(downloads,['studio-'+pin.slice(0,12)+'.vrs','studio-'+pin.slice(0,12)+'.sha256'])
    assert.equal(await page.isVisible('#prHistoryBox'),false)
    assert.equal(await state(),before)
    assert.deepEqual(errors,[])
    console.log('Verified migration on a copy, downloaded file and receipt, old/new authentication, cancellation, history and storage isolation')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
