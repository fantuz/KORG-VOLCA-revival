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
    // Set deterministic control timestamps on the capture page only.
    // Web Audio, previews, DOM events and all downloads remain real.
    await page.addInitScript(()=>{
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
    for(const instrument of ['beats','keys-solo']){
      const drums=instrument==='beats'
      await page.goto(url(instrument+'.html'))
      await page.click('#enable');await page.selectOption('#input','a')
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('MIDI ready'))
      await page.fill('#takeBpm','120')
      await page.selectOption('#takeBars','4')
      await page.locator('#recordTake').evaluate(b=>{takeClock(10000);b.click()})
      await page.waitForFunction(()=>document.getElementById('recordTake').getAttribute('aria-pressed')==='true')
      await page.evaluate(drums=>{
        if(drums)receive(153,36,110)
        else receive(144,60,110)
        const knob=document.getElementById(drums?'kick':'peak')
        for(const [n,v] of [28,55,89,32,18,64,99,75,30,68,44,9,74,90,62,26].entries()){
          takeClock(10100+n*350)
          receive(drums?185:176,drums?55:74,v)
          if(drums)receive(153,n%2?36:38,100)
          if(n===2){knob.value=80;knob.dispatchEvent(new Event('input'))}
        }
        if(!drums)receive(128,60,0)
        document.getElementById('recordTake').click();takeClock(undefined)
      },drums)
      const file=await save('saveTake'),take=JSON.parse(file.buffer)
      const changes=take.controls||take.events.filter(e=>e.id)
      assert.equal(changes.length,17,JSON.stringify(changes))
      await page.goto(url('index.html'))
      await page.setInputFiles('#file',{...file,mimeType:'application/json'})
      await page.click('#compareTake')
      assert.equal(await page.inputValue('#soloSound'),'studio')
      await page.selectOption('#soloSound','native')
      await page.selectOption('#soloParameter',drums?'depth':'cutoff')
      assert.match(await page.textContent('#soloTraceInfo'),/16 changes/)
      await page.uncheck('#soloMotion')
      assert.equal(await page.evaluate(()=>p.soloStatic),true)
      await page.check('#soloMotion')
      if(process.env.SOLO245)await page.locator('#soloReview').screenshot({path:process.env.SOLO245+'-'+instrument+'.png'})
      await page.click('#soloClose')
      await page.click('#play')
      await page.waitForFunction(()=>{
        if(!playing||!graph?.solo?.node)return false
        const a=new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(a)
        return a.some(x=>Math.abs(x)>.0001)
      })
      await page.evaluate(()=>halt(true))
      const result=await page.evaluate(async drums=>{
        if(graph?.solo?.node)throw Error('node left connected')
        const group=Score.tracks[drums?12:3].group
        const wav=async(song,i=-1)=>{
          const blob=await StudioMix.render(song,i,1,2)
          const data=new Int16Array(await blob.arrayBuffer(),44)
          let hash=0,peak=0
          for(const x of data){hash=(Math.imul(hash,31)+x)|0;peak=Math.max(peak,Math.abs(x))}
          return {peak,hash}
        }
        const native=await wav(p),stem=await wav(p,group),frozen=await wav({...p,soloStatic:true})
        const studio=Score.clone(p);delete studio.soloNative
        const ordinary=await wav(studio)
        const zip=await StudioStems.render(p,'groups',1,2)
        // Read the uncompressed group WAV inside the ZIP and verify that
        // only the selected instrument contains nonzero frames.
        const bytes=new DataView(await zip.arrayBuffer())
        let cursor=0
        for(let i=0;i<Score.groups.length;i++){
          if(bytes.getUint32(cursor,true)!==0x04034b50)throw Error('Missing group entry')
          cursor+=30+bytes.getUint16(cursor+26,true)
          const size=bytes.getUint32(cursor+40,true)
          const samples=new Uint8Array(bytes.buffer,cursor+44,size)
          if(samples.some(x=>x)!==(i===group))throw Error('Unexpected stem audio in group '+i)
          cursor+=44+size+16
        }
        const loop=await StudioRehearsal.renderLoop(p,StudioRehearsal.range(p,2,1,8,75))
        return {native,stem,frozen,ordinary,zip:zip.size,loop:loop.getChannelData(0).some(x=>Math.abs(x)>.0001)}
      },drums)
      assert.ok(result.native.peak>0&&result.loop&&result.zip>100000,JSON.stringify(result))
      assert.deepEqual(result.native,result.stem)
      assert.notEqual(result.native.hash,result.frozen.hash)
      assert.notEqual(result.native.hash,result.ordinary.hash)
      assert.deepEqual(await page.evaluate(()=>p.beatsTake||p.keysTake),take)
      assert.equal(await page.evaluate(()=>grants),0)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({engine:engine.name(),instrument,changes:changes.length,...result}))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
