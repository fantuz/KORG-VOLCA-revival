'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const base=process.argv[2]||'docs/'
const engine=process.argv.includes('--firefox')?firefox:chromium
const url=file=>base.startsWith('https:')?base+file:pathToFileURL(base+file).href
async function run(){
  const browser=await engine.launch({args:engine===chromium?['--mute-audio']:[]})
  try{
    const page=await browser.newPage({viewport:{width:1210,height:920},serviceWorkers:'block'})
    const errors=[]
    page.setDefaultTimeout(22000)
    page.on('pageerror',err=>{console.error(err.message);errors.push(String(err))})
    await page.addInitScript(require('../monotribe/solo_ports.cjs'))
    const send=(...bytes)=>page.evaluate(data=>receive(...data),bytes)
    async function download(id){
      const [item]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)])
      return JSON.parse(await fs.readFile(await item.path(),'utf8'))
    }
    function upload(data){
      return page.setInputFiles('#file',{name:'take.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    }
    async function enable(){
      assert.equal(await page.evaluate(()=>grants),0)
      await page.click('#enable');await page.selectOption('#input','a')
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('MIDI ready'))
    }
    await page.goto(url('beats.html'))
    assert.equal(await page.locator('.hit').count(),10)
    await page.keyboard.press('a')
    await page.waitForFunction(()=>peak>.005)
    await enable()
    await send(144,38,60)
    assert.match(await page.textContent('#readout'),/Kick/)
    for(const [i,n] of [36,38,43,50,42,46,39,75,67,49].entries()){
      await send(153,n,99);await page.waitForSelector('#hit'+i+'.lit')
      assert.match(await page.textContent('#readout'),new RegExp('Note '+n+' '))
    }
    await page.click('#mute0');await send(153,36,99);assert.match(await page.textContent('#readout'),/Crash/)
    await page.click('#unmute')
    await send(185,40,64);await send(185,55,80)
    assert.equal(await page.inputValue('#level0'),'50')
    assert.equal(await page.inputValue('#depth'),'63')
    const kit=await download('savePatch')
    await page.selectOption('#preset','Deep room')
    await upload(kit);await page.waitForFunction(()=>document.getElementById('depth').value==='63')
    await page.evaluate(()=>testContext.suspend());await page.waitForSelector('#resumeAudio:visible')
    await send(153,36,105);await page.click('#resumeAudio');await page.waitForSelector('#resumeAudio',{state:'hidden'})
    await page.evaluate(()=>{disconnect();connect('replacement');stale()})
    assert.equal(await page.inputValue('#input'),'')
    await page.selectOption('#input','replacement');await send(153,36,98)
    assert.match(await page.textContent('#readout'),/Kick/)
    await page.selectOption('#preset','Carbon')
    await page.keyboard.press('a');await page.waitForTimeout(46)
    if(process.env.PANEL_IMAGE)await page.screenshot({path:process.env.PANEL_IMAGE})
    for(const width of [320,390,770,961,1210]){
      await page.setViewportSize({width,height:920})
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
      assert.ok(overflow<=1,'beats width '+width+' overflow '+overflow)
    }
    const peak=await page.evaluate(()=>window.peak)
    await page.goto(url('keys-solo.html'))
    await enable()
    await page.click('#storeA');await page.selectOption('#preset','Satin strings')
    await page.keyboard.down('a');await page.click('#hearA')
    assert.equal(await page.getAttribute('#hearA','aria-pressed'),'true')
    await page.click('#hearA');await page.keyboard.up('a')
    const patch=await download('savePatch')
    await page.fill('#takeBpm','60')
    await page.locator('#recordTake').evaluate(b=>b.click())
    await send(144,48,87);await send(144,52,76);await send(144,55,65)
    await page.waitForTimeout(63);await send(128,55,0);await send(176,64,127)
    await send(128,48,0);await page.waitForTimeout(75);await send(176,64,0)
    await page.waitForTimeout(75);await send(128,52,0)
    await page.locator('#recordTake').evaluate(b=>b.click())
    const take=await download('saveTake')
    assert.deepEqual(take.patch,patch.patch)
    assert.equal(take.notes.length,3);assert.equal(take.pedal.length,2)
    const [c,e,g]=take.notes
    assert.ok(g.end<c.end&&c.up<c.end&&c.end<e.end)
    await page.goto(url('index.html'))
    page.on('dialog',d=>d.accept())
    await upload(take);await page.waitForSelector('#takeOriginal:visible')
    assert.deepEqual(await download('takeOriginal'),take)
    assert.deepEqual((await download('takePatch')).patch,take.patch)
    const project=await download('save')
    assert.deepEqual(project.keysTake,take)
    await page.evaluate(()=>{if(!KeysCapture.source(p)||part!==3)throw Error('Take did not open on the Keys row')})
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({browser:browser.version(),engine:engine.name(),beats:10,kit:true,reconnect:true,wake:true,peak,keys:true,take:true,notes:take.notes.length,pedal:take.pedal.length}))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
