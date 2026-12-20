'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')

async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.midiRequests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>{window.midiRequests++;throw Error('Unexpected MIDI access')}})
    })
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https://')?file:pathToFileURL(file).href)
    const snapshot=()=>page.evaluate(()=>[JSON.stringify(p),!!ctx,!!ports.access,!!playing,window.midiRequests])
    const before=await snapshot()
    await page.click('#midi')
    await page.click('#toTest')
    assert.equal(await page.inputValue('#timingRuns'),'1')
    assert.equal(await page.inputValue('#timingPair'),'live')
    await page.click('#runTiming')
    assert.ok(await page.isDisabled('#connect'))
    await page.click('#cancelTiming')
    await page.waitForSelector('#runTiming:enabled')
    assert.match(await page.textContent('#benchResult'),/cancelled/)
    assert.ok(await page.isHidden('#saveTiming'))
    await page.click('#runTiming')
    await page.waitForSelector('#runTiming:enabled')
    const summary=await page.textContent('#benchResult')
    assert.equal(summary.match(/6\/6 attacks/g)?.length,2,summary)
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#saveTiming')])
    assert.equal(download.suggestedFilename(),'Studio-timing.json')
    const report=JSON.parse(await readFile(await download.path(),'utf8'))
    assert.equal(report.format,'studio-timing/1')
    assert.equal(report.run,undefined)
    for(const mode of ['balanced','live']){
      assert.equal(report[mode].status,'ok')
      assert.equal(report[mode].steps,14)
      assert.equal(report[mode].leadMs,mode==='live'?24:35)
      assert.equal(report[mode].voices,6)
      assert.ok(Number.isFinite(report[mode].minMarginMs))
    }
    const fits=()=>page.evaluate(()=>{
      const el=document.querySelector('.benchPanel')
      return el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('select')].every(item=>
        item.getBoundingClientRect().right<=el.getBoundingClientRect().right)
    })
    assert.ok(await fits())
    await page.selectOption('#timingLoad','sustained')
    assert.match(await page.textContent('#timingRuns'),/~17 s/)
    await page.click('#runTiming')
    await page.waitForSelector('#runTiming:enabled',{timeout:42000})
    const extended=await page.textContent('#benchResult')
    assert.equal(extended.match(/20\/20 attacks/g)?.length,2,extended)
    const [longFile]=await Promise.all([page.waitForEvent('download'),page.click('#saveTiming')])
    const long=JSON.parse(await readFile(await longFile.path(),'utf8'))
    assert.equal(long.workload,'sustained')
    for(const mode of ['live','balanced']){
      assert.equal(long[mode].steps,56)
      assert.equal(long[mode].loadVoices,668)
      assert.equal(long[mode].voices,688)
      const rolls=long[mode].rollTrace
      assert.equal(rolls.length,16)
      assert.deepEqual(rolls.map(r=>r.step),Array.from({length:8},(_,i)=>[7*i+6,7*i+7]).flat())
      assert.ok(rolls.every(r=>Number.isFinite(r.minMarginMs)&&Number.isFinite(r.stepMs)))
      assert.equal(rolls.reduce((n,r)=>n+r.voices,0),344)
      assert.ok(rolls.reduce((n,r)=>n+r.lateVoices,0)<=long[mode].lateVoices)
      assert.ok(Number.isInteger(long[mode].burstGuards))
      const {continuity,markerTrace}=long[mode]
      assert.ok(Number.isInteger(continuity.firstFrame))
      assert.equal(continuity.frames,continuity.wavFrames)
      assert.equal(markerTrace.length,20)
      assert.equal(markerTrace[0].step,1)
      assert.equal(markerTrace[0].wakeMs,null)
      for(const row of markerTrace.slice(0,2)){
        assert.ok(Object.hasOwn(row,'monitor'))
        assert.equal(typeof row.windowComplete,'boolean')
        if(row.monitor!==null){
          assert.ok(Number.isFinite(row.monitor.peak))
          assert.equal(typeof row.monitor.attack,'boolean')
        }
      }
      assert.ok(markerTrace.slice(2).every(m=>m.monitor===undefined))
      for(const row of markerTrace)
        for(const key of ['stepMs','dueMs','entryMs','readyMs','shiftMs','peak'])
          assert.ok(Number.isFinite(row[key]),'Missing marker field '+key)
    }
    assert.deepEqual(await snapshot(),before)
    assert.ok(await fits())
    await page.selectOption('#timingLoad','dense')
    assert.match(await page.textContent('#timingRuns'),/~6 s/)
    await page.selectOption('#timingPair','stage')
    await page.selectOption('#timingRuns','3')
    await page.click('#runTiming')
    for(const id of ['timingLoad','timingPair','timingRuns','runTiming','connect','probe'])
      assert.ok(await page.isDisabled('#'+id))
    assert.ok(await page.isHidden('#saveTiming'))
    await page.waitForSelector('#runTiming:enabled',{timeout:65000})
    const [batch]=await Promise.all([page.waitForEvent('download'),page.click('#saveTiming')])
    assert.equal(batch.suggestedFilename(),'Studio-timing-3.json')
    const pairs=JSON.parse(await readFile(await batch.path(),'utf8'))
    assert.deepEqual(pairs.map(r=>r.run),[1,2,3])
    assert.deepEqual(pairs.map(r=>r.first),['balanced','stage','balanced'])
    assert.ok(pairs.every(r=>r.edition===report.edition&&r.workload==='dense'&&r.format==='studio-timing/1'&&!r.live))
    const result=await page.textContent('#benchResult')
    assert.match(result,/Dense · 3 pairs/)
    for(const mode of ['balanced','stage']){
      const rows=pairs.map(r=>r[mode])
      for(const row of rows){
        assert.equal(row.status,'ok',row.reason)
        assert.equal(row.steps,14)
        assert.equal(row.loadVoices,167)
      }
      const total=k=>rows.reduce((n,r)=>n+r[k],0)
      const label=mode==='stage'?'Stage':'Balanced'
      const max=Math.max(...rows.map(r=>r.maxResidualMs))
      assert.ok(result.includes(label+' · 3/3 complete · '+max+' ms worst deviation · '+
        total('late')+'/42 late steps · '+total('restarts')+' restart'),result)
    }
    assert.ok(await fits())
    // Supply a repeatable partial failure to check that saved data and the
    // summary retain missed deadlines, without inventing a deviation.
    await page.evaluate(()=>{
      window.starts=[]
      window.StudioBenchmark={async run({first}){
        starts.push(first)
        return {format:'studio-timing/1',workload:'reference',first,
          balanced:{status:'unavailable',reason:'No audio device.'},
          live:starts.length===2?{status:'incomplete',steps:14,late:1,restarts:1,reason:'Missed a marker.'}:
            {status:'ok',steps:14,late:0,restarts:0,maxResidualMs:starts.length}}
      }}
    })
    await page.selectOption('#timingLoad','reference')
    await page.selectOption('#timingPair','live')
    await page.click('#runTiming')
    await page.waitForSelector('#runTiming:enabled')
    const partial=await page.textContent('#benchResult')
    assert.match(partial,/Balanced · 0\/3 complete · No audio device\./)
    assert.match(partial,/Live · 2\/3 complete · 3 ms worst deviation · 1\/42 late steps · 1 restart · Missed a marker\./)
    assert.deepEqual(await page.evaluate(()=>starts),['balanced','live','balanced'])
    const [retry]=await Promise.all([page.waitForEvent('download'),page.click('#saveTiming')])
    const incomplete=JSON.parse(await readFile(await retry.path(),'utf8'))
    assert.equal(incomplete[1].live.status,'incomplete')
    assert.equal(incomplete[0].balanced.status,'unavailable')
    await page.evaluate(()=>{
      starts=[]
      window.StudioBenchmark={async run({first,signal}){
        starts.push(first)
        if(starts.length===2)await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))
        return {}
      }}
    })
    await page.click('#runTiming')
    await page.waitForFunction(()=>document.getElementById('benchResult').textContent.includes('Pair 2 of 3'))
    await page.click('#cancelTiming')
    await page.waitForSelector('#runTiming:enabled')
    assert.deepEqual(await page.evaluate(()=>starts),['balanced','live'])
    assert.ok(await page.isHidden('#saveTiming'))
    assert.match(await page.textContent('#benchResult'),/cancelled/)
    assert.deepEqual(await snapshot(),before)
    assert.deepEqual(errors,[])
    console.log('Timing comparison, three alternating pairs, cancellation, incomplete runs, isolation and saved JSON passed')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
