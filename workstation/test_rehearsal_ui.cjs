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
      if(process.env.STUDIO_SCREEN)await page.locator(name==='studio'?'main':'#rehearsal').screenshot({path:'build/'+name+'14.png'})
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
    assert.equal(await page.inputValue('#loopSpeed'),'100')
    await fill('loopStep',12)
    assert.match(await page.textContent('#loopRange'),/01.12.*03.01/)
    assert.equal(await page.textContent('#loopDuration'),'1.638 s')
    await fill('loopLength',65)
    assert.equal(await page.isDisabled('#loopPlay'),true)
    assert.equal(await page.isDisabled('#loopNext'),true)
    await fill('loopLength',16)
    await click('loopNext')
    assert.match(await page.textContent('#loopRange'),/02.01.*03.02/)
    await page.keyboard.press('ArrowLeft')
    assert.match(await page.textContent('#loopRange'),/01.09.*02.12/)
    await fill('loopStep',12)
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
    const before=await page.evaluate(()=>JSON.stringify(p))
    await page.selectOption('#loopSpeed','50')
    await page.waitForFunction(()=>$('loopStatus').textContent.startsWith('Listening to reference'))
    assert.equal(await page.textContent('#loopDuration'),'3.275 s')
    assert.match(await page.textContent('#loopMap'),/3\/4 · 60 BPM.*3\/4 · 75 BPM.*7\/8 · 75 BPM.*4\/4 · 60 BPM/)
    await snapshot('loop')
    const slow=await page.evaluate(()=>{
      const [click,ab]=window.connected.filter(x=>x.loop).slice(-2)
      return [click.buffer.length,ab.buffer.length,ab.playbackRate.value,
        click.buffer.getChannelData(0).findIndex(x=>x!==0)]
    })
    assert.deepEqual(slow,[Math.round(3.275*44100),2*Math.round(3.275*44100),1,Math.round(.225*44100)+1])
    await click('loopNext')
    await page.waitForFunction(()=>$('loopStatus').textContent.startsWith('Listening to reference'))
    assert.equal(await page.textContent('#loopDuration'),'3.300 s')
    assert.equal(await page.inputValue('#loopLength'),'16')
    assert.equal(await page.inputValue('#loopSpeed'),'50')
    assert.equal(await page.getAttribute('[data-hear=alternate]','aria-pressed'),'true')
    await page.evaluate(()=>{for(let i=0;i<5;i++)$('loopNext').click()})
    await page.waitForFunction(()=>$('loopStatus').textContent.startsWith('Listening to reference')&&
      window.connected.filter(n=>n.loop&&!n.finished).length===2)
    assert.match(await page.textContent('#loopRange'),/02.11/)
    assert.equal(await page.evaluate(()=>JSON.stringify(p)),before)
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
    assert.equal(await page.inputValue('#loopSpeed'),'50')
    await snapshot('phone')
    await page.click('#loopPresets button:last-child')
    assert.equal(await page.locator('#loopChart button').count(),64)
    assert.equal(await page.evaluate(()=>$('rehearsal').scrollWidth<=$('rehearsal').clientWidth),true)
    await esc()
    await page.setViewportSize({width:1320,height:960})
    await click('new')
    await click('openLoop')
    assert.equal(await page.inputValue('#loopSpeed'),'100')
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
    const measured=await page.evaluate(async()=>{
      // A single sustained Bass note with a dotted eighth echo at the slowest tempo.
      const bass=Score.make()
      bass.bpm=40;bass.fx.delay=100;bass.fx.feedback=0
      bass.mix[0].send=100;bass.mix[0].color=0
      Object.assign(bass.scenes[0][0].steps[0],{note:36,velocity:110,gate:6})
      const values=[]
      for(const speed of [100,50]){
        const plan=StudioRehearsal.range(bass,1,1,4,speed)
        const clip=await StudioRehearsal.renderLoop(bass,plan)
        const data=clip.getChannelData(0),rate=clip.sampleRate
        const crossings=[]
        for(let i=Math.round(.065*rate);i<.33*rate;i++)
          if(data[i-1]<0&&data[i]>=0)crossings.push(i)
        const hz=rate*(crossings.length-1)/(crossings.at(-1)-crossings[0])
        const echo=data.findIndex((v,i)=>i>rate&&Math.abs(v)>.001)/rate
        values.push({speed,hz,echo})
      }
      return values
    })
    for(const {speed,hz,echo} of measured){
      assert.ok(Math.abs(hz-65.406)<.3,'Bass pitch '+hz)
      assert.ok(Math.abs(echo-1.125*100/speed)<.02,'Echo timing '+echo)
    }
    console.log('Speed changes and beat navigation while alternating, isolated Bass render',measured)
    assert.deepEqual(errors,[])
    console.log('Rehearsal A/B and click routing passed',peaks,result,'Live take bytes',take.length)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
