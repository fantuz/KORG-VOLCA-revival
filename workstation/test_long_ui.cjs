// node workstation/test_long_ui.cjs studio.html --full --mode=balanced --json=build/rehearsal.json
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,firefox,webkit}=require('playwright')
require('./project.js')
require('./benchmark.js')
require('./long_rehearsal.js')

async function main(){
  const args=process.argv.slice(2)
  const flag=key=>args.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)
  const mode=flag('mode')||'balanced',cycles=args.includes('--full')?8:1
  const reference=args.includes('--reference')
  const browserName=flag('browser')||process.env.STUDIO_BROWSER||'chromium'
  const engine={chromium,msedge:chromium,chrome:chromium,firefox,webkit}[browserName]
  const target=args.find(a=>!a.startsWith('--'))||path.join(__dirname,'../studio.html')
  const url=target.startsWith('https://')?target:pathToFileURL(path.resolve(target)).href
  assert.ok(['balanced','stage','live'].includes(mode),'Use --mode=balanced, live or stage.')
  assert.equal(typeof engine?.launch,'function','Unknown browser.')
  const browser=await engine.launch(engine===chromium?{
    channel:browserName==='chromium'?undefined:browserName,args:['--mute-audio']
  }:{})
  try{
    const errors=[]
    const page=await browser.newPage({serviceWorkers:'block'})
    if(url.startsWith('file:'))await page.route(/^https?:/,r=>r.abort())
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{
        window.midiRequests++
        throw Error('Unexpected MIDI request')
      }})
    })
    const response=await page.goto(url)
    // Compare exactly the same workload, disabling only the extra read.
    if(args.includes('--no-extra-read'))await page.evaluate(()=>{
      const original=StudioTiming.prototype.previewNext
      StudioTiming.prototype.previewNext=function(...input){
        const result=original.apply(this,input)
        this.busyBatch=null
        return result
      }
    })
    if(url.startsWith('https:'))assert.ok(response.ok())
    const snapshot=()=>page.evaluate(()=>JSON.stringify([p,localStorage,!!ports.access,playing,!!ctx,window.midiRequests]))
    const before=await snapshot()
    await page.click('#midi')
    await page.click('#toTest')
    await page.click('#tcLong summary')
    await page.selectOption('#tcLongMode',mode)
    const output=await page.evaluate(()=>StudioOutput.current)
    if(args.includes('--playback-buffer'))await page.selectOption('#tcLongBuffer','playback')
    if(reference)await page.selectOption('#tcLongLoad','reference')
    await page.evaluate(()=>{ports.opening=true})
    await page.click('#tcLongRun')
    assert.match(await page.textContent('#tcLongStatus'),/disconnect MIDI/)
    await page.evaluate(()=>{ports.opening=false})
    await page.click('#tcLongRun')
    await page.waitForFunction(()=>$('tcLongProgress').value>0&&!$('tcLongProgress').hidden)
    assert.ok(await page.isDisabled('#runTiming'))
    assert.ok(await page.isDisabled('#tcLongLoad'))
    assert.ok(await page.isDisabled('#connect'))
    await page.click('#tcLongCancel')
    await page.waitForSelector('#tcLongCancel',{state:'hidden'})
    assert.match(await page.textContent('#tcLongStatus'),/cancelled/)
    assert.ok(await page.isEnabled('#runTiming'))
    assert.ok(await page.isHidden('#tcLongDetail'))
    // Use the public setting for 2.51+, retaining older comparisons.
    if(cycles===1){
      if(await page.locator('#tcLongCycles').count()){
        await page.selectOption('#tcLongCycles','1')
        assert.equal(await page.textContent('#tcLongRun'),'Run 7.5 s')
      }else await page.evaluate(()=>{
        const original=StudioBenchmark
        window.StudioBenchmark={...original,rehearse:args=>original.rehearse({...args,cycles:1})}
      })
    }
    await page.click('#tcLongRun')
    const started=Date.now()
    const trace=setInterval(async()=>{
      try{
        const bar=await page.locator('#tcLongProgress').evaluate(p=>p.value)
        console.error('Rehearsal',Math.round((Date.now()-started)/1000),'s elapsed, bar',bar)
      }catch{}
    },15000)
    try{await page.waitForSelector('#tcLongCancel',{state:'hidden',timeout:175000})}
    finally{clearInterval(trace)}
    if(await page.isVisible('#tcLongPartialSave')){
      const partial=StudioLongRehearsal.reviewPartial(JSON.parse(await save('#tcLongPartialSave')))
      console.error('Interrupted rehearsal '+JSON.stringify(partial))
      throw Error('Rehearsal interrupted: '+partial.reason)
    }
    assert.ok(await page.isVisible('#tcLongDetail'),await page.textContent('#tcLongStatus'))
    async function save(id){
      const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)])
      return fs.readFileSync(await file.path(),'utf8')
    }
    const file=await save('#tcLongSave')
    const receipt=StudioLongRehearsal.parse(file)
    assert.ok(receipt.playbackMs>0&&receipt.audioClockMs>=cycles*7500)
    assert.match(await page.textContent('#tcLongResult'),/s elapsed for/)
    assert.equal(receipt.mode,mode)
    assert.equal(receipt.buffer,args.includes('--playback-buffer')?'playback':output)
    assert.equal(await page.evaluate(()=>StudioOutput.current),output)
    assert.equal(receipt.cycles,cycles)
    assert.equal(receipt.steps,56*cycles)
    assert.equal(receipt.voices,(reference?20:688)*cycles)
    assert.equal(receipt.workload,reference?'reference':'dense')
    assert.equal(receipt.clocks.length,cycles)
    assert.equal(await page.locator('#tcLongClockRows tr').count(),cycles)
    if(reference)assert.match(await page.textContent('#tcLongResult'),/probes only/)
    assert.equal(await save('#tcLongCsv'),StudioLongRehearsal.csv(receipt))
    // The comparison runner also opens older versions without clock CSV.
    const middle=await page.locator('#tcLongClockCsv[data-windows="4"]').count()>0
    if(await page.locator('#tcLongClockCsv').count()){
      assert.ok(Number.isSafeInteger(receipt.recorder.jumps))
      assert.match(await page.textContent('#tcLongRecorder'),/worklet clock jumps across the take/)
      assert.equal(await save('#tcLongClockCsv'),StudioLongRehearsal.clockCsv(receipt,middle))
      assert.equal(await page.isVisible('#tcLongWindows'),cycles===8)
    }
    const open=async text=>{
      const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('#tcLongOpen')])
      await chooser.setFiles({name:'trial.json',mimeType:'application/json',buffer:Buffer.from(text)})
    }
    await open(file)
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Opened'))
    await open('{"format":"studio-timing/1"}')
    await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('Cannot open'))
    assert.equal(await save('#tcLongSave'),file,'Invalid files must leave the previous result intact.')
    await page.setViewportSize({width:360,height:720})
    assert.ok(await page.evaluate(()=>$('tcLong').scrollWidth<=$('tcLong').clientWidth+1),'Clock panel overflows at 360 px.')
    if(cycles===1&&!reference&&!args.includes('--short-pair')){
      // Smoke-only display fixture. Never include it in the measured output.
      const archived=require('./rehearsals-2.10.json').find(({report})=>
        report.status==='ok'&&report.playbackMs-report.audioClockMs>1000).report
      await open(JSON.stringify(archived))
      await page.waitForFunction(()=>$('tcLongResult').textContent.includes('audio clock ran slowly'))
      assert.ok(await page.isHidden('#tcLongClocks'),'Earlier reports do not have block clocks.')
      assert.equal(await save('#tcLongCsv'),StudioLongRehearsal.csv(archived))
      const offset=structuredClone(archived)
      Object.assign(offset,{status:'incomplete',trace:'offset'})
      offset.blocks.forEach(b=>{b.peakMs=null})
      await open(JSON.stringify(offset))
      await page.waitForFunction(()=>$('tcLongResult').textContent.includes('Check marker alignment'))
      assert.match(await page.textContent('#tcLongResult'),/160\/160 probes · offset · Check marker alignment.*Block deviations withheld/)
      assert.ok(await page.locator('#tcLongResult').evaluate(n=>n.classList.contains('tcWarning')))
      if(await page.locator('#tcLongClockCsv').count()){
        assert.ok(await page.isHidden('#tcLongClockCsv'))
        const clocked=require('../docs/studio-2.16/Rehearsal-2.16.json')
        await open(JSON.stringify(clocked))
        await page.waitForSelector('#tcLongWindows')
        assert.match(await page.textContent('#tcLongWindows'),/First 15 s .*\nLast 15 s .*\nChange · .*percentage points/)
        if(middle)assert.match(await page.textContent('#tcLongWindows'),/Bars 9–16 .*\nBars 17–24 .*\nSlowest completed block/)
        assert.match(await page.textContent('#tcLongRecorder'),/unavailable/)
        assert.equal(await save('#tcLongClockCsv'),StudioLongRehearsal.clockCsv(clocked,middle))
      }
      const demo=structuredClone(receipt)
      Object.assign(demo,{lateVoices:1,minMarginMs:-2})
      Object.assign(demo.blocks[0],{ordinary:1,roll:0,probe:0,minMarginMs:-2})
      demo.late=[{step:47,voice:1,source:'ordinary',track:3,note:55,offsetTicks:0,
        dueMs:6212.5,readyMs:6214.5,marginMs:-2,shiftMs:2,stepMs:3,wakeMs:25}]
      await open(JSON.stringify(demo))
      // The previous imported minute already shows clock rows. Wait for
      // the new, single-block file to replace it before checking voice 1.
      await page.waitForFunction(()=>$('tcLongClockRows').rows.length===1&&!$('tcLongEvents').hidden)
      assert.match(await page.textContent('#tcLongVoice'),/Step 47 · voice 1 · Volca Bass VCO 3/)
      assert.equal(await save('#tcLongCsv'),StudioLongRehearsal.csv(demo))
      await page.click('#tcLongRun')
      await page.evaluate(()=>$('io').close())
      await page.waitForFunction(()=>$('tcLongStatus').textContent.includes('cancelled'))
      await page.click('#midi')
      await page.click('#toTest')
      assert.ok(await page.isVisible('#tcLongVoice'),'A cancellation should keep the last report.')
    }
    assert.ok(await page.evaluate(()=>$('tcLong').scrollWidth<=$('tcLong').clientWidth+1),'Panel overflows at 360 px.')
    assert.equal(await snapshot(),before,'Project, storage, MIDI or playback changed during rehearsal.')
    assert.deepEqual(errors,[])
    if(flag('json'))fs.writeFileSync(flag('json'),file,{flag:'wx'})
    console.log(JSON.stringify(args.includes('--short-pair')?{format:'studio-short-buffer/1',receipt}:args.includes('--playback-buffer')?{format:'studio-buffer/1',receipt}:args.includes('--repeat-pair')?
      {format:'studio-repeat-pair/1',enabled:!args.includes('--no-extra-read'),receipt}:args.includes('--no-extra-read')?{format:'studio-no-extra-read/1',receipt}:receipt))
    if(!args.includes('--observe'))assert.equal(receipt.status,'ok','Incomplete rehearsal, see result above.')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
