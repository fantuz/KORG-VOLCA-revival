// Exercise a fresh, isolated browser profile with generated music. No device or network access.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const source=process.argv[2]||'studio.html'
const url=source.startsWith('https://')?source:pathToFileURL(path.resolve(source)).href

async function main(){
  const base=await fs.realpath(os.tmpdir())
  const profile=await fs.mkdtemp(path.join(base,'studio-21-profile-'))
  let ctx,page,allow=true
  const errors=[]
  const start=async()=>{
    ctx=await chromium.launchPersistentContext(profile,{args:['--mute-audio'],serviceWorkers:'block'})
    await ctx.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected MIDI access')}
    }))
    if(!url.startsWith('https://'))await ctx.route(/^https?:/,route=>route.abort())
  }
  const tab=async()=>{
    const p=await ctx.newPage()
    p.setDefaultTimeout(10000)
    p.on('dialog',d=>allow?d.accept():d.dismiss())
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto(url)
    await p.waitForFunction(()=>!!globalThis.StudioPreservation&&!document.querySelector('#prStorage').hasAttribute('aria-busy'))
    return p
  }
  const visit=async p=>{
    await p.click('#openPreserve')
    await p.click('#prTabBackup')
    await p.click('#prStorage summary')
  }
  const wait=(p,text)=>p.waitForFunction(word=>!document.getElementById('prStorage').hasAttribute('aria-busy')&&
    document.getElementById('prPointStatus').textContent.includes(word),text)
  const points=p=>p.evaluate(async()=>(await StudioCheckpoints.inspect()).points.map(x=>x.copy?.pin??null))
  const change=async note=>{
    await page.click('#prTabInventory')
    await page.fill('#prNote',note)
    await page.click('#prTabBackup')
  }
  try{
    await start()
    page=await tab()
    const stale=await tab()
    await page.click('#prism')
    const song=await page.evaluate(()=>JSON.stringify(p))
    await visit(page)
    await change('First complete workspace')
    assert.deepEqual(await points(page),[])
    allow=false
    await page.click('#prSavePoint')
    assert.deepEqual(await points(page),[])
    allow=true
    await page.click('#prSavePoint')
    await wait(page,'saved and verified')
    const first=await points(page)
    assert.equal(first.length,1)
    await page.click('#prCrashTest')
    await wait(page,'Original and retry verified')
    assert.deepEqual(await points(page),first)
    await visit(stale)
    await stale.click('#prSavePoint')
    await wait(stale,'different tab')
    assert.deepEqual(await points(stale),first)
    await stale.close()
    await page.check('#prAuto')
    await wait(page,'saved and verified')
    assert.deepEqual(await points(page),first)
    await change('Second complete workspace')
    await page.waitForFunction(()=>document.querySelectorAll('#prPoints button').length===2)
    const two=await points(page)
    assert.equal(two[1],first[0])
    assert.notEqual(two[0],two[1])
    await page.uncheck('#prAuto')
    await change('Unsaved change')
    // Terminate only the disposable test renderer, then restart the isolated browser.
    const session=await ctx.newCDPSession(page)
    const crashed=page.waitForEvent('crash')
    session.send('Page.crash').catch(()=>{})
    await crashed
    await ctx.close()
    await start()
    page=await tab()
    await visit(page)
    assert.deepEqual(await points(page),two)
    assert.equal(await page.isChecked('#prAuto'),false)
    await page.click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'')
    await page.click('#prTabBackup')
    await page.locator('#prPoints button').first().click()
    await page.waitForFunction(()=>document.getElementById('prPreview').open)
    assert.equal(await page.textContent('#prPin'),two[0])
    await page.click('#prRecover')
    await page.waitForSelector('#preserve',{state:'hidden'})
    assert.ok(await page.evaluate(()=>JSON.stringify(p))===song)
    await page.click('#openPreserve')
    await page.click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'Second complete workspace')
    await page.click('#prTabBackup')
    await page.click('#prStorage summary')
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('volca-revival-studio-recovery-v1')
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('workspace','readwrite'),store=tx.objectStore('workspace')
        const read=store.get('points')
        read.onsuccess=()=>{
          const row=read.result
          row.copies[0].data[4]^=1
          store.put(row,'points')
        }
        tx.oncomplete=()=>{db.close();resolve()}
        tx.onabort=()=>reject(tx.error)
      }
      open.onerror=()=>reject(open.error)
    }))
    await page.click('#prRefresh')
    await page.waitForSelector('#prPoints strong:has-text("Unavailable")')
    assert.deepEqual(await points(page),[null,first[0]])
    assert.equal(await page.locator('#prPoints button').count(),1)
    for(const width of [320,390,820,1180]){
      await page.setViewportSize({width,height:840})
      assert.ok(await page.locator('#preserve').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    }
    await page.click('#prPoints button')
    await page.waitForFunction(pin=>document.getElementById('prPin').textContent===pin,first[0])
    await page.click('#prRecover')
    await page.waitForSelector('#preserve',{state:'hidden'})
    await page.click('#openPreserve')
    await page.click('#prTabInventory')
    assert.equal(await page.inputValue('#prNote'),'First complete workspace')
    await page.click('#prTabBackup')
    await page.click('#prStorage summary')
    allow=false
    await page.click('#prClearPoints')
    assert.equal((await points(page)).length,2)
    allow=true
    await page.click('#prClearPoints')
    await wait(page,'deleted')
    assert.deepEqual(await points(page),[])
    await page.evaluate(()=>Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Denied','SecurityError')}}))
    await page.click('#prSavePoint')
    await wait(page,'unavailable')
    assert.ok(await page.evaluate(()=>JSON.stringify(p))===song)
    assert.deepEqual(errors,[])
    console.log('PASS · isolated renderer crash, browser restart, two copies, conflict, abort, fallback, denied storage and deletion')
  }finally{
    if(ctx)await ctx.close()
    if(path.dirname(profile)===base&&path.basename(profile).startsWith('studio-21-profile-'))
      await fs.rm(profile,{recursive:true,force:true,maxRetries:3})
  }
}
main().catch(e=>{console.error(e.stack.slice(0,950));process.exitCode=1})
