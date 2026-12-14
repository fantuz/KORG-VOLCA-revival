// Temporary muted editor only. Never request MIDI or use a real user library.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:890},serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{requests++;throw Error('Unexpected MIDI')}})
    })
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https://')?file:pathToFileURL(resolve(file)).href)
    const set=(id,value)=>page.selectOption('#'+id,value)
    const click=id=>page.click('#'+id)
    const read=id=>page.inputValue('#'+id)
    const snapshot=()=>page.evaluate(()=>JSON.stringify(p))
    const fit=async()=>{
      for(const [width,height] of [[360,740],[1280,890]]){
        await page.setViewportSize({width,height})
        const info=await page.evaluate(()=>{
          const box=$('synthDialog')
          return [box.scrollWidth<=box.clientWidth+1,box.getBoundingClientRect().width<=innerWidth]
        })
        assert.deepEqual(info,[true,true],'Patch editor overflows at '+width+' px')
      }
    }
    const render=()=>page.evaluate(async()=>{
      const score=Score.clone(p)
      score.mix[0].solo=true
      const data=new Int16Array(await (await StudioMix.render(score,-1,1,1)).arrayBuffer(),44)
      let peak=0,sum=0
      for(const x of data){peak=Math.max(peak,Math.abs(x));sum+=Math.abs(x)}
      return {peak,sum}
    })
    const preview=async()=>{
      await click('synthAudition')
      await page.waitForFunction(()=>$('synthStatus').textContent.includes('Local audition'))
      assert.deepEqual(await page.evaluate(()=>[requests,!!ports.access,playing]),[0,false,false])
    }
    await set('voice','fm')
    await click('editSynth')
    await fit()
    if(process.env.STUDIO_FM_SCREEN)await page.screenshot({path:process.env.STUDIO_FM_SCREEN})
    const old=await snapshot()
    await set('synthAlgorithm','pairs')
    await page.fill('#synthOp2Ratio','0')
    await click('synthApply')
    assert.match(await page.textContent('#synthStatus'),/Check/)
    await page.fill('#synthOp2Ratio','2.53')
    await preview()
    await page.fill('#synthName','Private bell')
    await click('synthSave')
    assert.equal(await read('synthPreset'),'local:Private bell')
    await click('synthClose')
    assert.equal(await snapshot(),old)
    await set('voice','fm2')
    await click('editSynth')
    await set('synthPreset','local:Private bell')
    assert.equal(await read('synthAlgorithm'),'pairs')
    assert.equal(await read('synthOp2Ratio'),'2.53')
    await click('synthApply')
    const fm=await snapshot()
    assert.equal(JSON.parse(fm).mix[0].patch.operators[1].ratio,2.53)
    assert.ok(!fm.includes('Private bell'))
    const a=await render()
    await click('undo')
    assert.equal(await page.evaluate(()=>p.mix[0].patch),undefined)
    await click('redo')
    assert.equal(await snapshot(),fm)
    await page.reload()
    assert.equal(await snapshot(),fm)
    await click('editSynth')
    await set('synthPreset','local:Private bell')
    page.once('dialog',dialog=>dialog.dismiss())
    await click('synthDelete')
    assert.equal(await read('synthPreset'),'local:Private bell')
    page.once('dialog',dialog=>dialog.accept())
    await click('synthDelete')
    assert.equal(await page.locator('#synthPreset option[value^="local:"]').count(),0)
    await click('synthClose')
    assert.equal(await snapshot(),fm)
    await set('voice','modular')
    assert.equal(await page.evaluate(()=>p.mix[0].patch),undefined)
    await click('editSynth')
    await set('synthPreset','builtin:2')
    await set('synthRoute','fold')
    await set('synthWave','triangle')
    await fit()
    if(process.env.STUDIO_MOD_SCREEN)await page.screenshot({path:process.env.STUDIO_MOD_SCREEN})
    await page.setViewportSize({width:360,height:740})
    await preview()
    await click('synthApply')
    const mod=JSON.parse(await snapshot()).mix[0].patch
    assert.equal(mod.routes[0].target,'fold')
    assert.equal(mod.wave,'triangle')
    const b=await render()
    assert.ok(a.peak>100&&b.peak>100&&a.peak<32767&&b.peak<32767&&a.sum!==b.sum)
    await click('editSynth')
    await click('synthReset')
    assert.equal(await page.evaluate(()=>p.mix[0].patch),undefined)
    assert.deepEqual(errors,[])
    console.log('FM operators, private preset recall, cancel, delete, undo, modular routing, mobile and audio passed',a.peak,b.peak)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
