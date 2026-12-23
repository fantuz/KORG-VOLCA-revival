// node workstation/test_recordings230_ui.cjs [studio.html or URL] [screenshot.png]
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const file=process.argv[2]||'studio.html',url=file.startsWith('https://')?file:pathToFileURL(file).href
async function run(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:980},deviceScaleFactor:1.5,serviceWorkers:'block'})
    const errors=[]
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI access')}}))
    await page.goto(url)
    const click=id=>page.click('#'+id)
    const wait=(id,s)=>page.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s])
    const state=()=>page.evaluate(()=>JSON.stringify([p,localStorage,sessionStorage,!!ports.access]))
    const initial=await state()
    async function save(id){
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)])
      return JSON.parse(await fs.readFile(await d.path(),'utf8'))
    }
    async function choose(id,data){
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(id)])
      await picker.setFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    }
    for(const id of ['openPreserve','prTabInventory','prTribeOpen','tsPairDemo'])await click(id)
    await wait('tsVerdict','changed for Hat')
    if(process.argv[3]){
      await page.locator('#tsLights').evaluate(x=>x.scrollIntoView({block:'center'}))
      await page.locator('#tsLights').screenshot({path:process.argv[3],animations:'disabled'})
    }
    for(const width of [320,390,768,1100]){
      await page.setViewportSize({width,height:790})
      assert.ok(await page.locator('#tribeSync').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Overflow at '+width)
    }
    const pair=await save('tsPairSave')
    assert.equal(pair.earlier.panel.A.lanes[3][2],null)
    assert.equal(pair.later.panel.A.lanes[3][2],null)
    assert.equal(pair.later.views.A,'Hat')
    await click('tsVerdicts button:nth-child(2)')
    await wait('tsVerdict','4 combinations fit')
    await click('tsLampB')
    await click('tsLampStep3')
    await wait('tsVerdict','Which part is unknown')
    await click('tsForget')
    assert.ok(await page.locator('#tsPairSave').isHidden())
    await choose('tsEarlier',pair.earlier)
    await wait('tsPairStatus','Earlier recording loaded')
    assert.deepEqual(await save('tsPairSave'),pair)
    await click('tsExample')
    await choose('tsOpen',pair)
    await wait('tsStatus','Comparison opened')
    assert.deepEqual(await save('tsPairSave'),pair)
    await choose('tsEarlier',pair)
    await wait('tsPairStatus','Nothing changed')
    await choose('tsOpen',{...pair,earlier:{...pair.earlier,example:false}})
    await wait('tsStatus','Invalid worksheet')
    assert.deepEqual(await save('tsPairSave'),pair)
    await click('tsLampStep3')
    await page.selectOption('#tsView','Unknown')
    await wait('tsVerdict','Uncertain')
    await page.selectOption('#tsView','Hat')
    await wait('tsVerdict','changed for Hat')
    await page.fill('#tsRef','<b>new reference</b>')
    assert.equal(await page.locator('#tsSources small').last().textContent(),'<b>new reference</b>')
    const copy=await save('tsPairSave')
    assert.deepEqual(copy.earlier,pair.earlier)
    assert.equal(copy.later.reference,'<b>new reference</b>')
    await click('tsClose')
    assert.deepEqual(await state(),initial)
    assert.deepEqual(errors,[])
    console.log('Two clips, four widths, independent views, private round trip and rejected imports passed')
  }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
