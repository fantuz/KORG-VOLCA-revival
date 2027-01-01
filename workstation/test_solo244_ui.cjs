'use strict'
const {chromium,firefox}=require('playwright'),fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const engine=process.argv.includes('--firefox')?firefox:chromium,root=process.argv[2]||'docs/'
const url=name=>root.startsWith('https:')?root+name:pathToFileURL(root+name).href
async function run(){
  const browser=await engine.launch(engine===chromium?{args:['--mute-audio']}:{})
  try{
    const page=await browser.newPage({viewport:{width:1270,height:960},serviceWorkers:'block'})
    const errors=[]
    page.setDefaultTimeout(30000)
    page.on('dialog',d=>d.accept())
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    await page.addInitScript(require('../monotribe/solo_ports.cjs'))
    // Firefox on a busy Windows machine can pause the UI longer than a
    // complete take. Give the recorder repeatable input timestamps there.
    // Web Audio, previews, DOM events and all downloads remain real.
    if(engine===firefox)await page.addInitScript(()=>{
      if(!location.pathname.match(/(beats|keys-solo)\.html$/))return
      let now
      const clock=performance.now.bind(performance)
      window.takeClock=ms=>{now=ms}
      Object.defineProperty(performance,'now',{value:()=>now??clock()})
    })
    async function save(id){
      const [item]=await Promise.all([page.waitForEvent('download'),page.locator('#'+id).evaluate(b=>b.click())])
      return {name:item.suggestedFilename(),buffer:await fs.readFile(await item.path())}
    }
    async function listen(id){
      await page.click('#'+id)
      await page.waitForFunction(()=>document.getElementById('soloStatus').textContent.includes('Playing')).catch(async e=>{console.error(id,await page.textContent('#soloStatus'));throw e})
      await page.waitForFunction(()=>{
        const samples=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(samples)
        return samples.some(v=>Math.abs(v)>.0001)
      })
      await page.click('#soloStop')
      assert.ok(await page.isDisabled('#soloStop'))
    }
    for(const instrument of ['beats','keys-solo']){
      const drums=instrument==='beats'
      await page.goto(url(instrument+'.html'))
      await page.click('#enable');await page.selectOption('#input','a')
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('MIDI ready'))
      await page.fill('#takeBpm','120')
      await page.selectOption('#takeBars','4')
      if(!drums)await page.check('#countIn')
      await page.locator('#recordTake').evaluate(b=>{window.takeClock?.(10000);b.click()})
      await page.waitForFunction(()=>document.getElementById('recordTake').getAttribute('aria-pressed')==='true')
      if(drums){
        await page.evaluate(async()=>{
          receive(153,38,40)
          if(window.takeClock)takeClock(10018)
          else await new Promise(r=>setTimeout(r,18))
          receive(153,38,112)
          document.getElementById('mute1').click();receive(153,38,50)
          document.getElementById('mute1').click();receive(153,36,88)
        })
      }else{
        await page.evaluate(()=>{receive(144,42,110);receive(128,42,0);window.takeClock?.(12100)})
        await page.waitForFunction(()=>document.getElementById('takeInfo').textContent.includes('Recording'))
        await page.evaluate(()=>{receive(144,60,110);receive(176,64,127);receive(128,60,0)})
      }
      await page.evaluate(drums=>window.takeClock?.(drums?12040:14100),drums)
      await page.waitForFunction(()=>document.getElementById('takeInfo').textContent.includes('Bar 2'))
      if(drums)await page.evaluate(()=>receive(153,49,96))
      else await page.evaluate(()=>receive(176,64,0))
      if(process.env.SOLO244)await page.screenshot({path:process.env.SOLO244+'-'+instrument+'.png'})
      await page.evaluate(()=>{
        const btn=document.getElementById('recordTake')
        if(btn.getAttribute('aria-pressed')==='true')btn.click()
        window.takeClock?.(undefined)
      })
      assert.ok(await page.isEnabled('#saveTake'),await page.textContent('#takeInfo'))
      const file=await save('saveTake'),take=JSON.parse(file.buffer)
      assert.equal(take.bars,4)
      if(drums){
        assert.deepEqual(take.events.filter(e=>e.pad!==undefined).map(e=>e.velocity),[40,112,50,88,96])
        assert.deepEqual(take.events.filter(e=>e.mask!==undefined).map(e=>e.mask),[0,2,0])
      }else{
        assert.equal(take.notes.length,1);assert.equal(take.notes[0].pitch,6000)
        assert.ok(take.notes[0].end>=2000000)
      }
      await page.goto(url('index.html'))
      await page.setInputFiles('#file',{...file,mimeType:'application/json'})
      await page.waitForSelector('#compareTake:visible')
      const before=await page.evaluate(()=>JSON.stringify(p))
      assert.equal(JSON.parse(before).chain,'ABCD')
      await page.click('#compareTake')
      assert.equal(await page.locator('#soloCounts div').count(),4)
      if(process.env.SOLO244)await page.screenshot({path:process.env.SOLO244+'-compare-'+instrument+'.png'})
      await listen('soloSource');await listen('soloGrid')
      assert.equal(await page.evaluate(()=>JSON.stringify(p)),before)
      await page.click('#soloApply')
      assert.equal(await page.evaluate(()=>p.soloGrid),true)
      await page.click('#undo')
      assert.equal(await page.evaluate(()=>JSON.stringify(p)),before)
      await page.click('#midi');await page.click('#toFiles')
      const midi=await save('saveMidi')
      const clean=await browser.newPage({serviceWorkers:'block'})
      clean.on('dialog',d=>d.accept())
      await clean.goto(url('index.html'))
      await clean.setInputFiles('#file',{...midi,mimeType:'audio/midi'})
      await clean.waitForSelector('#takeOriginal:visible')
      assert.deepEqual(await clean.evaluate(()=>p.beatsTake||p.keysTake),take)
      await clean.close()
      assert.equal(await page.evaluate(()=>grants),0)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({engine:engine.name(),instrument,capture:4,original:true,grid:true,undo:true,projectMidi:midi.buffer.length}))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
