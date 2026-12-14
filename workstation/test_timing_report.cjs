// Exercise the static chart without a device, project or audio context.
'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const errors=[]
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840}})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../docs/timing.html')).href)
    const bars=page.locator('#bars .row')
    const values=()=>page.locator('.value').allTextContents()
    assert.deepEqual(await values(),['0.245 ms','0.056 ms','0.056 ms','0.056 ms'])
    if(process.env.CHART_SCREEN)await page.screenshot({path:process.env.CHART_SCREEN,fullPage:true})
    await page.click('summary')
    await page.click('[data-view=gap]')
    assert.deepEqual(await values(),['0.276 ms','0.266 ms','243.425 ms','0.266 ms'])
    assert.equal(await page.locator('#counts tr').last().locator('td').last().textContent(),'0')
    await page.selectOption('#host','Edge')
    assert.equal((await values())[2],'222.091 ms')
    await page.setViewportSize({width:360,height:760})
    for(const view of ['local','gap','hosted']){
      await page.click('[data-view='+view+']')
      const hosts=await page.locator('#host option').allTextContents()
      assert.equal(hosts.length,view==='hosted'?4:2)
      for(const host of hosts){
        await page.selectOption('#host',host)
        for(const choice of ['live','balanced']){
          for(const load of ['reference','dense']){
            if(view!=='gap'){
              await page.selectOption('#mode',choice)
              await page.selectOption('#load',load)
            }
            const n=view==='gap'?4:(view==='hosted'?2:1)*(load==='dense'?2:4)
            assert.equal(await bars.count(),n)
            assert.equal(await page.locator('#counts tr').count(),n)
            for(const metric of ['offset','gap','deviation']){
              await page.selectOption('#metric',metric)
              assert.ok((await values()).every(v=>/^-?\d+\.\d{3} ms$/.test(v)))
              assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
            }
            if(view==='gap')break
          }
          if(view==='gap')break
        }
      }
    }
    await page.selectOption('#mode','stage')
    assert.equal(await bars.count(),2)
    assert.ok(await page.isDisabled('#load'))
    assert.deepEqual(await values(),['0.266 ms','0.266 ms'])
    await page.click('[data-view=local]')
    assert.equal(await page.inputValue('#mode'),'live')
    assert.ok(await page.isEnabled('#load'))
    assert.deepEqual(errors,[])
    console.log('Release, gap and hosted charts match measurements, mobile controls and counts passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
