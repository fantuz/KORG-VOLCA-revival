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
