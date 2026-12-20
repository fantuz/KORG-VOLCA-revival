// Exercise the actual editor and Web Audio queue without sending MIDI.
// The synthetic lead lets us inspect pending voices before they sound.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')

async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(/^https?:/,route=>route.abort())
    await page.addInitScript(()=>{
      window.confirm=()=>true
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){
        window.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    await page.goto(pathToFileURL(process.argv[2]||'studio.html').href)
    const status=page.locator('#editFeedback')
    assert.equal(await status.getAttribute('role'),'status')
    assert.equal(await status.getAttribute('aria-live'),'polite')
    assert.equal(await status.getAttribute('aria-atomic'),'true')
    assert.equal(await status.textContent(),'')
    const byStep=n=>page.getByRole('button',{name:'Volca Bass VCO 1 step '+n,exact:true})
    await page.evaluate(async()=>{
      if(!project(Score.make())||!setTimingMode('live'))throw Error('Could not start the test')
      await audio()
      playing=true
      clock=Score.cursor(p)
      scheduleOne(ctx.currentTime+20,performance.now()+20000)
      window.originalStatus=$('status').textContent
    })
    const first=byStep(1),log=[]
    const check=async(expected,n,count)=>{
      const text=await status.textContent()
      assert.equal(text,expected+' · Scene A · Volca Bass VCO 1 · step 0'+n)
      assert.equal(await page.evaluate(()=>voices.live.size),count)
      assert.ok(await page.evaluate(()=>$('status').textContent===originalStatus))
      assert.ok(await status.evaluate(el=>el.scrollWidth<=el.clientWidth))
      log.push(text)
    }
    await first.focus()
    await page.keyboard.press('Enter')
    await check('Queued',1,1)
    assert.ok(await first.evaluate(el=>el===document.activeElement))
    await page.keyboard.press('Enter')
    await check('Removed pending hits',1,0)
    await byStep(2).click()
    await check('In pattern · on next read',2,0)
    await page.evaluate(()=>{write=true})
    await first.click()
    await check('Next loop · queued step unchanged',1,0)
    await page.evaluate(()=>{
      write=false
      // A frame may reach its timestamp before the next paint. It has no voices.
      frames[0].when=ctx.currentTime
      lines[0].pads[0].click()
      lines[0].pads[0].click()
    })
    await check('Next loop · step passed',1,0)
    await page.evaluate(()=>$('undo').click())
    assert.equal(await status.textContent(),'')
    await byStep(3).click()
    await check('In pattern · on next read',3,0)
    await page.evaluate(()=>halt(true))
    assert.equal(await status.textContent(),'')
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({chromium:browser.version(),log}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
