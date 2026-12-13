// Synthetic Studio projects only. No ports, playback, system printer or user files.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
require('./project.js')

async function check(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:850}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(8000)
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{requests++;throw Error('Unexpected MIDI')}})
      window.print=()=>{}
    })
    const file=process.argv[2]||path.join(__dirname,'index.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const click=s=>page.click(s)
    const text=s=>page.innerText(s)
    const input=(name,obj)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))})
    const save=async()=>{
      const wait=page.waitForEvent('download')
      await click('#setSave')
      const download=await wait
      assert.match(download.suggestedFilename(),/\.set\.json$/)
      return JSON.parse(fs.readFileSync(await download.path(),'utf-8'))
    }
    const original=await page.evaluate(()=>p)
    const a=Score.make(),b=Score.make()
    a.name='Cloud atlas';a.meta={artist:'PRIVATE ARTIST',notes:'PRIVATE NOTES'}
    a.chaining=true;a.chain='ABB'
    a.timing=[{bar:1,tick:0,meter:'3/4',us:600000},{bar:1,tick:48,us:400000},
      {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
    b.name='Drive <img src=x>';b.bpm=132
    await click('#openSets')
    await page.fill('#setTitle','Evening set')
    await click('#setAdd')
    await page.setInputFiles('#setFiles',[input('one.json',a),input('two.json',b)])
    await page.waitForSelector('#setRows li:nth-child(3)')
    assert.equal(await page.locator('#setRows img').count(),0)
    assert.match(await text('#setCount'),/3 songs · 0:08.5/)
    await page.setInputFiles('#setFiles',[input('one.json',a),input('bad.json',{})])
    await page.waitForFunction(()=>$('setNotice').textContent.includes('Invalid'))
    assert.equal(await page.locator('#setRows li').count(),3)
    await page.fill('#setQuery','aTLaS')
    await page.fill('#setBpm','150')
    assert.equal(await page.locator('#setRows li').count(),1)
    assert.ok(await page.isDisabled('#setRows button[aria-label^="Move"]'))
    await click('#setRows summary')
    await page.waitForFunction(()=>$('setRows').textContent.includes('+48 ticks'))
    await page.fill('#setQuery','')
    await page.fill('#setBpm','')
    await click('#setRows li:nth-child(2) button[aria-label$=" up"]')
    assert.equal(await text('#setRows li:first-child strong'),a.name)
    await click('#setRows summary')
    await page.waitForFunction(()=>$('setRows').textContent.includes('+48 ticks'))
    for(const width of [360,320,700]){
      await page.setViewportSize({width,height:765})
      assert.ok(await page.locator('#sets').evaluate(d=>d.scrollWidth<=d.clientWidth))
      assert.ok(await page.locator('#setRows').evaluate(d=>d.scrollWidth<=d.clientWidth))
    }
    const saved=await save()
    assert.deepEqual(saved.projects.map(x=>x.name),[a.name,original.name,b.name])
    assert.ok(!JSON.stringify(saved).includes('PRIVATE'))
    await page.check('#setPrivate')
    const full=await save()
    assert.deepEqual(full.projects[0],a)
    await page.fill('#setQuery','atlas')
    await click('#setPrint')
    await page.emulateMedia({media:'print'})
    assert.ok(await page.isVisible('#setSheet'))
    assert.ok(await page.isHidden('main'))
    const sheet=await text('#setSheet')
    assert.match(sheet,/Bar 2 · B · 0:01.3 · 7\/8/)
    assert.match(sheet,/Drive <img src=x>/)
    assert.doesNotMatch(sheet,/PRIVATE/)
    await page.emulateMedia({media:'screen'})
    await page.fill('#setQuery','')
    page.once('dialog',d=>d.accept())
    await click('#setRows li:first-child button[aria-label^="Remove"]')
    assert.equal(await page.locator('#setRows li').count(),2)
    page.once('dialog',d=>d.accept())
    await page.setInputFiles('#setFile',input('set.json',full))
    await page.waitForSelector('#setRows li:nth-child(3)')
    assert.ok(!await page.isChecked('#setPrivate'))
    for(const state of ['playing','recording','pending']){
      await page.evaluate(s=>{
        playing=s==='playing';recorder={active:s==='recording'};recordPending=s==='pending'
      },state)
      await click('#setRows .setLoad')
      assert.match(await text('#setNotice'),/Stop playback/)
    }
    await page.evaluate(()=>{playing=false;recorder=undefined;recordPending=false})
    page.once('dialog',d=>d.dismiss())
    await click('#setRows .setLoad')
    assert.deepEqual(await page.evaluate(()=>p),original)
    page.once('dialog',d=>d.accept())
    await click('#setRows .setLoad')
    assert.deepEqual(await page.evaluate(()=>p),a)
    assert.ok(await page.isHidden('#sets'))
    assert.equal(await page.evaluate(()=>playing||requests),0)
    await page.evaluate(()=>{p.name='New draft'})
    await click('#openSets')
    assert.equal(await text('#setRows [aria-current] strong'),a.name)
    assert.equal(await text('#setNext'),'Load next · 02')
    page.once('dialog',d=>d.accept())
    await click('#setNext')
    assert.deepEqual(await page.evaluate(()=>p),original)
    await click('#openSets')
    page.once('dialog',d=>d.accept())
    await click('#setNew')
    assert.ok(await page.isDisabled('#setSave'))
    assert.deepEqual(await page.evaluate(()=>p),original)
    if(process.env.STUDIO_SETS_SCREEN){
      await page.setViewportSize({width:1150,height:890})
      await page.fill('#setTitle','Evening set')
      const intro={...original,chaining:true,chain:'AABCAABC'}
      const outro={...b,name:'Velvet drive',chaining:true,chain:'DDDDEEEEFFFF'}
      await page.setInputFiles('#setFiles',[input('one.json',intro),input('two.json',a),input('three.json',outro)])
      await page.waitForSelector('#setRows li:nth-child(3)')
      await click('#setRows li:nth-child(2) summary')
      await page.waitForFunction(()=>$('setRows').textContent.includes('+48 ticks'))
      await page.locator('#sets').screenshot({path:process.env.STUDIO_SETS_SCREEN})
    }
    assert.deepEqual(errors,[])
    console.log('Set order, search, mixed meters, mobile, printed cues, privacy, file round trips and loading guards passed')
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
