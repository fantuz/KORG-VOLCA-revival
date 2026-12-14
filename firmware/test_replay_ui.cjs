// Offline listening page, including audible scheduling with muted browser output.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../docs/replay.html')).href

async function check(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:865}})
    const errors=[], network=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url) network.push(r.url())})
    await page.addInitScript(()=>{
      navigator.requestMIDIAccess=()=>{throw Error('Unexpected MIDI call')}
      window.notesStarted=0
      const original=OscillatorNode.prototype.start
      OscillatorNode.prototype.start=function(...args){
        window.notesStarted++
        return original.apply(this,args)
      }
    })
    await page.goto(url,{waitUntil:'load'})
    assert.equal(await page.locator('#source').innerText().then(s=>s.toLowerCase()),'synthetic session')
    assert.equal(await page.locator('#tracks button').count(),5)
    assert.equal(await page.locator('#events .expiry').count(),0)
    assert.equal(await page.evaluate(()=>window.notesStarted),0)
    if(process.env.REPLAY_SCREENSHOT) await page.screenshot({path:'build/replay.png',fullPage:true})
    await page.click('#expire')
    await page.click('#events .expiry')
    assert.match(await page.textContent('#detail'),/Clock timeout.*stopped/)
    assert.equal(await page.inputValue('#seek'),'3017976')
    await page.click('#hold')
    assert.match(await page.textContent('#detail'),/Continue.*running/)
    await page.click('#gap')
    await page.click('#tracks button:first-child')
    assert.equal(await page.getAttribute('#tracks button:first-child','aria-pressed'),'false')
    await page.selectOption('#speed','.5')
    await page.click('#play')
    await page.waitForFunction(()=>window.notesStarted>0,{},{timeout:5000})
    await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>2800000)
    await page.click('#expire')
    await page.click('#play')
    assert.match(await page.textContent('#play'),/Play/)
    await page.click('#rewind')
    assert.equal(await page.inputValue('#seek'),'0')
    assert.equal(await page.textContent('#warning'),'')
    const dl=page.waitForEvent('download')
    await page.click('#download')
    const file=await dl
    assert.equal(file.suggestedFilename(),'replay-example.csv')
    assert.match(require('node:fs').readFileSync(await file.path(),'ascii'),/^us,port,byte\n0,IN,FA/)
    for(const width of [320,390,820,1120]){
      await page.setViewportSize({width,height:800})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
      await page.locator('canvas').click()
      assert.ok(Number(await page.inputValue('#seek'))>0)
    }
    assert.deepEqual(errors,[])
    assert.deepEqual(network,[])
    console.log('PASS · clock loss, seeking, playback, A/B, mute, download, four widths, no subrequests')
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e); process.exitCode=1})
