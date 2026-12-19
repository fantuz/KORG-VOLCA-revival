// Local bundle or Pages. No MIDI discovery or output outside the mock.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

function mock(){
  const calls=window.routeCalls=[]
  const output={id:'mock',name:'Mock output',state:'connected',type:'output',
    open(){calls.push('open')},close(){calls.push('close')},send(){calls.push('send')},clear(){calls.push('clear')}}
  const access={inputs:new Map(),outputs:new Map([[output.id,output]])}
  window.unplugRoute=()=>{
    output.state='disconnected'
    access.outputs.clear()
    access.onstatechange({port:output})
  }
  Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{
    calls.push('discover')
    return access
  }})
}
async function run(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER==='chromium'?undefined:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    page.setDefaultTimeout(10000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(mock)
    const file=process.argv[2]||path.join(__dirname,'../studio.html')
    await page.goto(/^https?:/.test(file)?file:pathToFileURL(path.resolve(file)).href)
    const before=await page.evaluate(()=>{
      const lead=Score.make(),next=Score.make()
      lead.name='Opener'
      lead.scenes[0][0].steps[0].note=45
      CCAutomation.put(lead,1,1,0,78)
      CCAutomation.put(lead,1,74,200,77)
      next.name='Encore <b>one</b>'
      next.scenes[0][0].steps[0].note=40
      if(!StudioSetlist.open({format:StudioSetlist.format,title:'Pair',projects:[lead,next]}))throw Error('Set did not open')
      return JSON.stringify([p,StudioSetlist.scores()])
    })
    await page.fill('#setQuery','Encore')
    assert.equal(await page.locator('#setRows li').count(),1)
    async function scan(button='#checkSet'){
      await page.click(button)
      await page.waitForFunction(()=>document.querySelector('#cancelScan').hidden)
      assert.match(await page.innerText('#rigStatus'),/2 songs/)
      return page.innerText('#rigResults')
    }
    assert.match(await scan('#setCheck'),/All outputs are off/)
    await page.check('#sendNotes')
    await page.check('#sendCC')
    await page.click('details:has(#channelMap) > summary')
    await page.selectOption('#route1','16')
    await page.selectOption('#sync','send')
    await page.click('#addOutput')
    await page.selectOption('.extraOut .profile','bass')
    await page.selectOption('.extraOut .channel','16')
    await page.check('.extraOut .clockOut')
    await page.click('#rigCables summary')
    const fields=page.locator('.rigCable')
    await fields.first().selectOption('1')
    await fields.last().selectOption('1')
    assert.match(await scan(),/share Ch 16 and clock on rehearsal cable 1/)
    assert.equal(await page.locator('#rigReview .rigSong').count(),2)
    assert.equal(await page.locator('#rigReview b').count(),0)
    await page.locator('.rigSong summary').first().click()
    await page.locator('.rigSong summary').last().click()
    const review=await page.innerText('#rigReview')
    for(const pattern of [/Out 1 Ch 16 · CC 74/,/replaces mix CC when armed/,/first point after first note/,
      /both use Ch 16/,/CC 1 may hold its value from song 1/,/Encore <b>one<\/b>/])assert.match(review,pattern)
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#io,#routes,#rigCables,#rigReview,#rigResults')]
      .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id)),[])
    await fields.last().selectOption('2')
    assert.ok(await page.isHidden('#rigResults'))
    assert.doesNotMatch(await scan(),/share Ch/)
    await page.uncheck('.extraOut .clockOut')
    await page.uncheck('.extraOut .notesOut')
    assert.match(await scan(),/Output 2 needs Notes or Clock/)
    assert.equal(await page.evaluate(()=>{try{StudioRig.extra()}catch{return true}}),true)
    await page.check('.extraOut .notesOut')
    await page.check('.extraOut .clockOut')
    assert.deepEqual(await page.evaluate(()=>routeCalls),[])
    await page.click('#grant')
    await page.selectOption('#midiOut','mock')
    await page.selectOption('.extraOut .port','mock')
    assert.ok(await fields.first().isDisabled())
    assert.match(await scan(),/share Ch 16 and clock on the same port/)
    await page.evaluate(()=>unplugRoute())
    assert.ok(await page.isHidden('#rigResults'))
    assert.equal(await fields.last().inputValue(),'2')
    assert.equal(await page.evaluate(()=>JSON.stringify([p,StudioSetlist.scores()])),before)
    assert.deepEqual(await page.evaluate(()=>[routeCalls,ports.output,StudioAutomation.armed]),[['discover'],null,false])
    assert.deepEqual(errors,[])
    console.log('Routing review passed · filtered set, offline cables, mock unplug, CC handoff and 360px layout')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
