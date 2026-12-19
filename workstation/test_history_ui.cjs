'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const fixture=require('./history_fixture.cjs')
const file=process.argv[2]||'studio.html'
const url=file.startsWith('https://')?file:pathToFileURL(file).href

async function main(){
  const {plain,sealed,pass,list,pin,rows}=await fixture()
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:780},serviceWorkers:'block'})
    page.setDefaultTimeout(10000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())})
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value:()=>{throw Error('Unexpected MIDI access')}
    }))
    const click=id=>page.click('#pr'+id)
    const fill=(id,v)=>page.fill('#pr'+id,v)
    const wait=(id,text)=>page.waitForFunction(([k,s])=>document.getElementById('pr'+k).textContent.includes(s),[id,text])
    const state=()=>page.evaluate(()=>JSON.stringify([p,localStorage,sessionStorage]))
    const choose=async(id,...data)=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(id)])
      await picker.setFiles(data.map((d,i)=>({name:'private-'+i+(d===sealed.data?'.vrs':'.json'),
        mimeType:'application/octet-stream',buffer:Buffer.from(d)})))
    }
    const save=async id=>{
      const [download]=await Promise.all([page.waitForEvent('download'),click(id)])
      return fs.readFile(await download.path())
    }
    async function start(){
      await page.goto(url)
      await page.click('#openPreserve')
      await click('TabBackup')
    }
    await start()
    const before=await state()
    for(const [i,archive] of [plain,sealed].entries()){
      await fill('Digest',archive.pin)
      await choose('Inspect',archive.data)
      if(i){await fill('Secret',pass);await click('LockOK')}
      await click('LedgerAdd')
      await wait('LedgerAdded','entry 0'+(i+1))
      await click('InspectClose')
    }
    await wait('LedgerRows','Same contents as 01')
    const file=await save('LedgerSave')
    const reference=(await save('LedgerDigest')).toString().trim()
    assert.equal(reference,await RecoveryRig.hash(file))
    assert.deepEqual(JSON.parse(file).entries,rows.slice(1))
    for(const width of [320,390,820,1140]){
      await page.setViewportSize({width,height:780})
      assert.ok(await page.locator('#preserve').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await choose('LedgerCheck',sealed.data,sealed.data,RecoveryRig.bytes('damaged'))
    await wait('LedgerMessage','Missing entries 1')
    await wait('LedgerMessage','Unlisted files 3')
    await wait('LedgerMessage','Duplicate files 2')
    await choose('LedgerCheck',sealed.data,plain.data)
    await wait('LedgerMessage','Exact file set')
    assert.equal(await state(),before)
    assert.ok(!await page.isVisible('#prHistoryBox'))
    await page.reload()
    await page.click('#openPreserve')
    await click('TabBackup')
    await click('Ledger summary')
    assert.ok(!await page.isVisible('#prLedgerData'))
    await fill('LedgerExpected','0'.repeat(64))
    await choose('LedgerLoad',file)
    await wait('LedgerMessage','mismatch')
    await fill('LedgerExpected',reference)
    await choose('LedgerLoad',file)
    await wait('LedgerMessage','History SHA-256 matched')
    await fill('LedgerExpected',pin)
    await choose('LedgerLoad',list)
    await wait('LedgerMessage','earlier entries')
    assert.equal(await page.textContent('#prLedgerPin'),reference)
    await choose('LedgerCheck',plain.data,sealed.data)
    await wait('LedgerMessage','Exact file set')
    page.once('dialog',d=>d.accept())
    await click('LedgerReset')
    await wait('LedgerMessage','cleared')
    assert.equal(await page.textContent('#prLedgerPin'),'')
    assert.equal(await state(),before)
    assert.deepEqual(errors,[])
    console.log('History export, fresh reopen, missing, duplicate and unlisted files, prefix checks and tab isolation passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
