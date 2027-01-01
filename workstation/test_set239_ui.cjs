'use strict'
const {chromium,firefox}=require('playwright'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict'),fs=require('node:fs/promises')
const target=process.argv[2]||'studio.html'
async function main(){
  const browser=process.argv.includes('--browser=firefox')?await firefox.launch():await chromium.launch({args:['--mute-audio']})
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1080,height:1050}})
  const errors=[]
  page.on('dialog',d=>d.accept())
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(14000)
  const click=id=>page.click('#'+id)
  const state=()=>page.evaluate(()=>JSON.stringify({songs:StudioSetlist.scores(),draft:p}))
  const wait=(id,text)=>page.waitForFunction(([id,text])=>document.getElementById(id).textContent.includes(text),[id,text])
  const download=async id=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(id)])
    return fs.readFile(await file.path())
  }
  const open=raw=>page.setInputFiles('#setFile',{name:'Synthetic.set.json',mimeType:'application/json',buffer:raw})
  try{
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){
      window.tried=true;throw Error('Unexpected MIDI')
    }}))
    await page.goto(target.startsWith('https://')?target:pathToFileURL(target).href)
    await page.evaluate(()=>{
      const set=StudioSetlist.evening()
      for(const [index,score] of set.projects.entries()){
        score.chain=['AAB','ABA','BAA'][index]
        score.bpm=200
        score.timing=[{bar:1,tick:0,meter:'1/4'}]
        CCAutomation.put(score,1,74,0,61)
        score.meta={artist:'Secret artist',notes:'Private notes'}
      }
      if(!StudioSetlist.open(set))throw Error('Expected set')
    })
    await page.check('#setPrivate')
    const before=await state(),bytes=await download('setSave')
    await click('setNew')
    await open(bytes)
    await wait('setNotice','Set opened')
    assert.equal(await state(),before)
    const bad=JSON.parse(bytes)
    bad.projects[1].bpm=-1
    await open(Buffer.from(JSON.stringify(bad)))
    await wait('setNotice','song 2')
    assert.equal(await state(),before)
    await click('setRun summary')
    await page.check('#showRepeat')
    await page.fill('#setQuery','Cloud')
    await click('showStart')
    await wait('showState','Bar 1')
    assert.ok(await page.isDisabled('#setSave'))
    await click('showPause')
    await wait('showState','Paused')
    const marker=await page.inputValue('#setQuery')
    assert.equal(marker,'Cloud')
    await click('showPause')
    await wait('showState','Complete')
    const raw=await download('showSave'),report=JSON.parse(raw)
    assert.deepEqual([report.songs,report.passes,report.expected,report.changes,report.controllers,report.pauses],[3,2,18,8,6,1])
    assert.equal(report.markers.map(r=>r.scene).join(''),'AABABABAA'.repeat(2))
    assert.ok(!/Secret artist|Private notes|Cloud|Night Transit/.test(raw.toString()))
    assert.ok(report.ordered&&report.signal)
    assert.equal(await state(),before)
    if(await page.locator('#showAdd').count()){
      await page.uncheck('#showRepeat')
      const file=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))})
      await page.setInputFiles('#showFile',file('set.json',JSON.parse(bytes)))
      await wait('showList','6 songs')
      await page.setInputFiles('#showFile',file('set.json',bad))
      await wait('showState','song 2')
      await wait('showList','6 songs')
      await page.setInputFiles('#showFile',file('set.json',JSON.parse(bytes)))
      await wait('showList','9 songs')
      await click('showStart')
      await wait('showState','Set 2 / 3')
      await wait('showState','Complete')
      const raw=await download('showSave'),joined=JSON.parse(raw)
      assert.deepEqual([joined.sets,joined.songs,joined.expected,joined.missing,joined.duplicates],[3,9,27,0,0])
      assert.ok(joined.prepared&&joined.ordered)
      assert.ok(!/Secret artist|Private notes|Cloud|Night Transit/.test(raw.toString()))
      await click('showClear')
      assert.ok(await page.isDisabled('#showSave'))
      const book=await page.evaluate(()=>PreservationDrill.fixture().preservation)
      const files=[file('set.json',JSON.parse(bytes)),file('private.json',book)]
      await click('showRecords summary')
      await page.setInputFiles('#inventoryFiles',files)
      await wait('inventoryNote','seven unit')
      assert.equal(await page.locator('#inventoryRows select').count(),7)
      await page.locator('#inventoryRows select').last().selectOption('conflict')
      const sheet=JSON.parse(await download('inventorySave'))
      await page.setInputFiles('#inventoryFiles',[...files,file('startup.json',sheet)])
      await page.waitForFunction(()=>document.querySelector('#inventoryRows>div:last-child select').value==='conflict')
      await page.fill('#reviewDate','2026-12-12')
      const first=JSON.parse(await download('saveReview'))
      await page.fill('#reviewDate','2026-12-31')
      await page.locator('#inventoryRows select').last().selectOption('unknown')
      const second=JSON.parse(await download('saveReview'))
      await page.setInputFiles('#datedReviews',[file('second.json',second),file('first.json',first)])
      await wait('dateNote','Seven matched')
      assert.equal(await page.locator('#dateRows details').count(),7)
      assert.match(await page.locator('#dateRows summary').last().textContent(),/conflict → unknown/)
      second.units['monotribe-a'].alias='replaced'
      await page.setInputFiles('#datedReviews',[file('first.json',first),file('second.json',second)])
      await wait('dateNote','Previous comparison unchanged')
      assert.equal(await page.locator('#dateRows details').count(),7)
      sheet.units['monotribe-a'].alias=sheet.units['monotribe-b'].alias
      await page.setInputFiles('#inventoryFiles',[...files,file('swapped.json',sheet)])
      await wait('inventoryNote','Could not verify')
      assert.equal(await state(),before)
      await click('showRecords summary')
      console.log(JSON.stringify({sets:joined.sets,songs:joined.songs,bars:joined.expected,records:7,swappedRejected:true}))
    }
    await page.fill('#setQuery','')
    await page.locator('#setQuery').blur()
    for(const width of [340,1080]){
      await page.setViewportSize({width,height:1050})
      assert.ok(await page.evaluate(()=>{const el=document.getElementById('sets');return el.scrollWidth<=el.clientWidth+1}))
    }
    if(process.env.SHOW_SCREENSHOT)await page.locator('#sets').screenshot({path:process.env.SHOW_SCREENSHOT})
    await click('showStart')
    await wait('showState','Bar 1')
    await page.evaluate(()=>document.dispatchEvent(new Event('freeze')))
    await wait('showState','Stopped')
    assert.equal(await state(),before)
    assert.ok(await page.isDisabled('#showSave'))
    await click('showStart')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#sets',{state:'hidden'})
    await click('openSets')
    assert.ok(await page.isEnabled('#setSave'))
    assert.equal(await state(),before)
    assert.ok(await page.evaluate(()=>!window.tried&&!ports.access&&!playing))
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({format:'studio-set-check/1',bars:report.expected,unchanged:true,
      cancelled:true,privateFieldsOmitted:true,damagedSong:2,midiRequests:0}))
  }catch(error){
    console.error(errors,await page.locator('#setNotice,#showState').allTextContents())
    throw error
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
