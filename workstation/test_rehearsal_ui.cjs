// Muted browser with a real transport, loop buffers and worklet capture.
'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
async function run(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1320,height:960}})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https:')?file:pathToFileURL(path.resolve(file)).href)
    const click=id=>page.click('#'+id)
    const fill=(id,val)=>page.fill('#'+id,String(val))
    const esc=()=>page.keyboard.press('Escape')
    const snapshot=async name=>{
      if(process.env.STUDIO_SCREEN)await page.locator(name==='studio'?'main':'#rehearsal').screenshot({path:'build/'+name+'12.png'})
    }
    await snapshot('studio')
    await page.evaluate(()=>{
      window.notesSent=0
      for(const key of ['hit','tick','start'])ports[key]=()=>{window.notesSent++}
      window.connected=[]
      const original=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.context instanceof AudioContext){
          window.connected.push(this)
          this.addEventListener('ended',()=>this.finished=true)
        }
        return original.apply(this,args)
      }
      p.chaining=true
      p.timing=[{bar:1,tick:0,meter:'3/4',us:500000},{bar:1,tick:276,us:400000},
                {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
      render()
    })
    const song=await page.evaluate(()=>structuredClone(p))
    await click('openLoop')
    await fill('loopStep',12)
    assert.match(await page.textContent('#loopRange'),/01.12.*03.01/)
    assert.equal(await page.textContent('#loopDuration'),'1.638 s')
    await fill('loopLength',65)
    assert.equal(await page.isDisabled('#loopPlay'),true)
    await fill('loopLength',16)
    await click('loopKeep')
    await click('loopClick')
    await page.locator('#loopLevel').fill('45')
    await esc()
    assert.equal(await page.inputValue('#clickLevel'),'45')
    assert.deepEqual(await page.evaluate(()=>p),song)
    await page.evaluate(()=>{for(const mix of p.mix)mix.mute=true;render()})
    await click('openLoop')
    await page.click('[data-hear=alternate]')
    await click('loopPlay')
    await page.waitForFunction(()=>$('loopStatus').textContent.startsWith('Listening to reference'))
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#loopChart i')].some(i=>i.style.background)))
    await snapshot('loop')
    const peaks=await page.evaluate(()=>{
      const [tick,ab]=window.connected.filter(x=>x.loop)
      function peak(samples){return samples.reduce((a,x)=>Math.max(a,Math.abs(x)),0)}
      const data=ab.buffer.getChannelData(0)
      return [peak(tick.buffer.getChannelData(0)),peak(data.slice(0,data.length/2)),
        peak(data.slice(data.length/2)),tick.buffer.length,ab.buffer.length]
    })
    assert.ok(peaks[0]>.35&&peaks[1]>.01&&peaks[2]===0&&peaks[3]*2===peaks[4])
    await page.waitForFunction(()=>$('loopStatus').textContent.includes('current · alternating'))
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#loopChart i')].every(i=>!i.style.background)))
    await page.click('[data-hear=reference]')
    await page.click('#loopChart button:nth-child(7)')
    assert.equal(await page.inputValue('#loopLength'),'7')
    assert.equal(await page.textContent('#loopPlay'),'Play loop')
    await click('loopPlay')
    await esc()
    await page.waitForFunction(()=>window.connected.every(n=>n.finished))
    assert.equal(await page.evaluate(()=>playing||!!ports.access||!!window.notesSent),false)
    await page.setViewportSize({width:360,height:770})
    await click('openLoop')
    await page.click('#loopPresets button:last-child')
    assert.equal(await page.locator('#loopChart button').count(),64)
    assert.equal(await page.evaluate(()=>$('rehearsal').scrollWidth<=$('rehearsal').clientWidth),true)
    await esc()
    await page.setViewportSize({width:1320,height:960})
    await click('new')
    await click('openLoop')
    assert.equal(await page.isDisabled('[data-hear=alternate]'),true)
    await esc()
    await page.evaluate(()=>{window.connected=[];p.timing=[{bar:1,tick:0,meter:'7/8'}];render()})
    await click('rec')
    await page.waitForFunction(()=>recorder?.active&&window.connected.length>=4)
    await click('openLoop')
    assert.equal(await page.isVisible('#rehearsal'),false)
    await click('stop')
    await page.waitForFunction(()=>takeURL)
    const request=page.waitForEvent('download')
    await click('wav')
    const take=fs.readFileSync(await (await request).path())
    assert.ok(take.length>40000&&!take.subarray(44).some(Boolean))
    const result=await page.evaluate(async()=>{
      const wav=await StudioMix.render(p,-1,1,1)
      const notes=MidiFile.inspect(MidiFile.encode(p,{embed:false})).notes
      return {wav:new Uint8Array(await wav.slice(44).arrayBuffer()).some(Boolean),notes,
        clicks:window.connected.length,midi:!!ports.access}
    })
    assert.ok(result.clicks>=4&&!result.wav&&!result.notes&&!result.midi)
    assert.deepEqual(errors,[])
    console.log('Rehearsal A/B and click routing passed',peaks,result,'Live take bytes',take.length)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
