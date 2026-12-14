// Test the local checker with public digests and invented file bytes only.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {packages}=require('./catalog.json')
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../docs/fm.html')).href
const pkg=(model,version)=>packages.find(p=>p.model===model&&p.version===version)
const fm=pkg('fm','1.07')
const [first,second]=fm.payloads.map(r=>r.sha256)
async function test(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:900}})
    const errors=[],network=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url)network.push(r.url())})
    await page.goto(url)
    const a=page.locator('#hash0'), b=page.locator('#hash1')
    const verdict=()=>page.textContent('#verdict')
    const file=page.locator('[type=file]').first()
    assert.equal(await verdict(),'Waiting for both stages')
    assert.equal(await page.locator('audio,video,form').count(),0)
    if(process.env.FM_SCREENSHOT) await page.screenshot({path:'build/fm-pair.png',fullPage:true})
    await a.fill(first.toUpperCase())
    assert.equal(await verdict(),'One stage missing')
    await b.fill(first)
    assert.equal(await verdict(),'Duplicate stage')
    await b.fill(second)
    assert.equal(await verdict(),'Both digests match in order')
    await page.click('#swap')
    assert.equal(await verdict(),'Stages reversed')
    await page.click('#swap')
    assert.equal(await verdict(),'Both digests match in order')
    for(const [value,issue] of [[pkg('fm','1.03').payloads[1].sha256,'Other release'],
        [pkg('fm2','1.12').payloads[0].sha256,'FM2'],[fm.sha256,'ZIP'],['a'.repeat(64),'Unknown'],['aa','Invalid']]){
      await b.fill(value)
      assert.equal(await page.locator('.state').last().textContent(),issue)
      assert.equal(await page.getAttribute('#verdict','data-state'),'error')
    }
    const sample=Buffer.from('Invented file with a misleading name')
    if(!process.argv[2]){
      // Exercise the positive file path on a local copy with two generated pins.
      const fs=require('node:fs')
      const data=[sample,Buffer.from('Other invented stage')]
      let template=fs.readFileSync(path.resolve(__dirname,'../docs/fm.html'),'utf8')
      for(const [index,hash] of [first,second].entries()){
        template=template.replaceAll(hash,createHash('sha256').update(data[index]).digest('hex'))
      }
      const tab=await browser.newPage()
      tab.on('request',r=>{if(r.url()!==url)network.push(r.url())})
      tab.on('pageerror',e=>errors.push(e.message))
      // Web Crypto requires a trustworthy origin, including a local file URL.
      await tab.route(url,route=>route.fulfill({contentType:'text/html',body:template}))
      await tab.goto(url)
      for(const [index,buffer] of data.entries()){
        await tab.locator('[type=file]').nth(index).setInputFiles({name:'synthetic.wav',mimeType:'audio/wav',buffer})
      }
      await tab.waitForFunction(()=>document.querySelector('#verdict').textContent==='Both files match in order',null,{timeout:4000})
      await tab.close()
    }
    await file.setInputFiles({name:fm.payloads[0].name,mimeType:'audio/wav',buffer:sample})
    await page.waitForFunction(()=>document.querySelector('#hash0').value.length===64)
    assert.equal(await a.inputValue(),createHash('sha256').update(sample).digest('hex'))
    assert.equal(await page.locator('.state').first().textContent(),'Unknown')
    // Finish an old digest after the user clears both slots.
    await page.evaluate(()=>{
      const original=File.prototype.arrayBuffer
      File.prototype.arrayBuffer=function(){
        return new Promise(resolve=>{window.finishRead=()=>resolve(original.call(this))})
      }
    })
    await file.setInputFiles({name:'test.wav',mimeType:'audio/wav',buffer:sample})
    assert.equal(await verdict(),'Checking locally')
    await page.click('#clear')
    await page.evaluate(()=>window.finishRead())
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    assert.equal(await a.inputValue(),'')
    assert.equal(await verdict(),'Waiting for both stages')
    await page.locator('summary').first().click()
    for(const width of [320,390,820,1120]){
      await page.setViewportSize({width,height:800})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    assert.deepEqual(errors,[])
    assert.deepEqual(network,[])
    console.log('PASS · ordered FM pair, duplicates, reversal, old release, FM2, ZIP, hash, reset, 4 widths, no subrequests')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
