'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const assert=require('node:assert/strict')
function fixture(){
  const label=Buffer.from('<img src=fake> · level / automation')
  const tracks=[
    [0,255,3,label.length,...label,0,0xb0,74,77,60,74,91,0,74,92,0,64,127],
    [0,0xbf,74,82,13,74,91],
    [0,0xb9,20,60,0,21,61,0,22,62,0,23,63,0,24,64]
  ]
  const bytes=[77,84,104,100,0,0,0,6,0,1,0,tracks.length,1,224]
  for(const t of tracks)bytes.push(77,84,114,107,0,0,0,t.length+4,...t,0,255,47,0)
  return Buffer.from(bytes)
}

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(10000)
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.requests++;throw Error('Unexpected MIDI access')}})
    })
    const file=process.argv[2]||path.join(__dirname,'../studio.html')
    const url=file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href
    page.on('request',r=>{if(r.url()!==url)errors.push(r.url())})
    await page.goto(url)
    const click=id=>page.locator('#'+id).click()
    const read=fn=>page.evaluate(fn)
    const choose=(id,v)=>page.selectOption('#'+id,v)
    const text=id=>page.textContent('#'+id)
    const open=async (bytes=fixture())=>{
      const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('ccImport')])
      await picker.setFiles({name:'DAW take.mid',mimeType:'audio/midi',buffer:bytes})
    }
    await click('midi');await click('toAutomation')
    await page.fill('#ccTick','0');await page.fill('#ccValue','10');await click('ccAdd')
    await page.fill('#ccTick','6');await page.fill('#ccValue','22');await click('ccAdd')
    const before=await read(()=>[JSON.stringify(p),undo.length,localStorage.getItem(storageKey)])
    await open()
    await page.waitForSelector('#ccReview')
    assert.match(await text('ccSource'),/480 PPQ.*1 reserved/)
    assert.match(await text('ccRows'),/1 conflicting tick.*now 10, file 77/)
    assert.match(await text('ccRows'),/1 repeated tick/)
    assert.equal(await page.locator('#ccRows img').count(),0)
    assert.ok(await page.isDisabled('#ccApply'))
    assert.ok(await page.isDisabled('#ccMode1'))
    for(const width of [320,390,820,1160]){
      await page.setViewportSize({width,height:810})
      assert.ok(await read(()=>$('io').scrollWidth<=$('io').clientWidth+1),'Overflow at '+width)
    }
    await click('ccNextPage');assert.ok(await page.isVisible('#ccMode6'))
    await click('ccPrevPage')
    await choose('ccMode0','keep')
    assert.match(await text('ccTotals'),/1 added · 0 changed · 0 removed/)
    await choose('ccMode0','replace')
    assert.match(await text('ccTotals'),/1 added · 1 changed · 1 removed/)
    await choose('ccTo1','1');await choose('ccMode1','merge')
    assert.ok(await page.isDisabled('#ccApply'))
    assert.match(await text('ccTotals'),/Two tracks/)
    await click('ccCancel')
    assert.deepEqual(await read(()=>[JSON.stringify(p),undo.length,localStorage.getItem(storageKey)]),before)
    await open(Buffer.from('Not a MIDI file'))
    await page.waitForSelector('#ccFileInfo')
    assert.match(await text('ccFileInfo'),/Invalid/)
    assert.deepEqual(await read(()=>[JSON.stringify(p),undo.length,localStorage.getItem(storageKey)]),before)
    await open()
    await choose('ccTo1','4');await click('ccCurves')
    assert.match(await text('ccTotals'),/1 selected/)
    await choose('ccMode0','merge')
    assert.match(await text('ccTotals'),/3 added · 1 changed · 0 removed/)
    await click('ccApply')
    const expected=[{channel:1,cc:74,points:[[0,77],[6000,22],[12000,92]]},
      {channel:4,cc:74,points:[[0,82],[2600,91]]}]
    const after=await read(()=>[p,undo.length,JSON.parse(localStorage.getItem(storageKey)).automation])
    assert.deepEqual(after,[{...JSON.parse(before[0]),automation:expected},before[1]+1,expected])
    assert.equal(await read(()=>StudioAutomation.armed||requests>0),false)
    await page.keyboard.press('Escape')
    await click('undo')
    assert.equal(await read(()=>JSON.stringify(p)),before[0])
    await click('redo')
    assert.deepEqual(await read(()=>p.automation),expected)
    await click('midi');await click('toAutomation')
    await open()
    await choose('ccMode0','replace')
    await page.keyboard.press('Escape')
    await click('midi');await click('toAutomation')
    assert.ok(await page.isHidden('#ccReview'))
    assert.deepEqual(await read(()=>p.automation),expected)
    assert.equal(await read(()=>requests),0)
    assert.deepEqual(errors,[])
    console.log('DAW controller review, channel remap, conflicts, cancellation, single import, undo and clean reopen passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
