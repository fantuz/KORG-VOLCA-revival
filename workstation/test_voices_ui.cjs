// Local-only audio in a muted disposable browser. No device permission.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')

async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1360,height:900},serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.discovery=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{discovery++;throw Error('Unexpected MIDI')}})
    })
    const file=process.argv[2]||'studio.html'
    const url=file.startsWith('https://')?file:pathToFileURL(resolve(file)).href
    await page.goto(url+'#glass')
    await page.waitForSelector('#sets[open]')
    assert.equal(await page.inputValue('#title'),'Night Transit')
    assert.equal(await page.locator('#setRows li').count(),1)
    assert.match(await page.textContent('#setRows'),/Glass Arcade/)
    page.on('dialog',d=>d.accept())
    await page.locator('#setRows').getByText('Load',{exact:true}).click()
    await page.waitForFunction(()=>p.name==='Glass Arcade')
    assert.equal(await page.inputValue('#voice'),'nubass')
    assert.equal(await page.locator('.part[data-sound]').count(),7)
    if(process.env.STUDIO_GLASS_SCREEN)await page.screenshot({path:process.env.STUDIO_GLASS_SCREEN,fullPage:true})
    await page.selectOption('#voice','fm2')
    await page.click('#undo')
    assert.equal(await page.inputValue('#voice'),'nubass')
    await page.click('#redo')
    assert.equal(await page.inputValue('#voice'),'fm2')
    await page.selectOption('#voice','')
    assert.equal(await page.evaluate(()=>Object.hasOwn(p.mix[0],'voice')),false)
    await page.click('#glass')
    await page.waitForFunction(()=>p.mix[0].voice==='nubass')
    await page.evaluate(()=>{
      window.sent=0
      const port={id:'test',state:'connected',send(){sent++},clear(){}}
      ports.access={inputs:new Map(),outputs:new Map([['test',port]])}
      ports.connect('','test','internal',true)
    })
    await page.click('#hearVoice')
    await page.waitForFunction(()=>$('status').textContent.includes('local preview'))
    assert.deepEqual(await page.evaluate(()=>[sent,discovery,!!ports.output]),[0,0,true])
    await page.evaluate(()=>portsOff())
    await page.click('#midi')
    const select=(id,value)=>page.selectOption(id,value)
    assert.equal(await page.locator('#device option').count(),14)
    for(const [id,part] of [['nubass','0'],['kick','22'],['bass','0'],['keys','3'],['fm2','3']]){
      await select('#device',id)
      assert.equal(await page.inputValue('#outTrack'),part)
    }
    await select('#device','drum-single')
    assert.match(await page.textContent('#deviceHint'),/experimental/i)
    await select('#device','beats')
    await page.click('#addOutput')
    await select('#extraOutputs .profile','kick')
    assert.equal(await page.inputValue('#extraOutputs .sourcePart'),'22')
    await select('#latencyMode','live')
    await page.click('#io .close')
    for(const ms of [24,12]){
      await page.click('#play')
      await page.waitForFunction(()=>playing&&shown!==null&&timing.voices>0)
      assert.equal(await page.evaluate(()=>timing.startLead*1000),ms)
      assert.ok(await page.evaluate(()=>Number.isFinite(timing.minMarginMs)))
      await page.click('#stop')
    }
    const peaks=await page.evaluate(async()=>{
      const peaks=[]
      for(const i of [0,1,3,14]){
        const demo=Score.glass()
        demo.mix[i].solo=true
        const render=async()=>{
          const blob=await StudioMix.render(demo,-1,1,1)
          return new Int16Array(await blob.arrayBuffer(),44)
        }
        const voiced=await render()
        delete demo.mix[i].voice
        const plain=await render()
        let peak=0,different=0
        for(let n=0;n<voiced.length;n++){
          peak=Math.max(peak,Math.abs(voiced[n]))
          if(plain[n]!==voiced[n])different++
        }
        peaks.push([peak,different])
      }
      return peaks
    })
    for(const [peak,different] of peaks)assert.ok(peak>100&&peak<32767&&different>1000,JSON.stringify(peaks))
    await page.setViewportSize({width:360,height:780})
    await page.click('[data-rack="drums"]')
    await page.locator('#grid .part').nth(14).click()
    assert.equal(await page.inputValue('#voice'),'drum')
    assert.equal(await page.locator('#voice option').count(),2)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.reload()
    assert.equal(await page.evaluate(()=>p.mix[14].voice),'drum')
    assert.deepEqual(errors,[])
    console.log('Glass Arcade, local audition, profiles, fresh and warm starts, mobile and four distinct WAVs passed',peaks)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
