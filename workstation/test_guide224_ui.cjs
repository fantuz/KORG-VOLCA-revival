'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const trials=require('./cold-order-2.24.json')
const prep=require('./prepared-2.24.json')
const resets=require('./record-resets-2.24.json')
async function main(){
  const src=process.argv[2]||pathToFileURL('docs/studio-2.24/index.html').href
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',offline:src.startsWith('file:')})
    const errors=[],network=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(!r.isNavigationRequest())network.push(r.url())})
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{throw Error('Unexpected MIDI')}})
      window.AudioContext=class{constructor(){throw Error('Unexpected audio')}}
    })
    await page.goto(src)
    assert.ok((await page.textContent("main")).includes("MIDI → Timing → Response → Live"))
    const median=v=>{
      const x=v.toSorted((a,b)=>a-b)
      return (x[(x.length-1)>>1]+x[x.length>>1])/2
    }
    const fmt=n=>n.toFixed(1)+' ms'
    for(const host of ['Apple silicon 26','Apple silicon 15','Intel 15','Windows']){
      await page.selectOption('#machine',host)
      for(const mode of ['Record','Play']){
        await page.selectOption('#mode',mode)
        const rows=trials.filter(t=>t.host===host&&t.measurement.button===mode&&t.measurement.status==='observed')
        for(const v of ['2.23','2.24']){
          const current=v==='2.24',series=rows.filter(t=>t.edition===v).sort((a,b)=>a.measurement.audioMs-b.measurement.audioMs)
          const values=series.map(t=>t.measurement.audioMs)
          const val=selector=>page.textContent('#'+selector)
          assert.equal(await val(current?'recent':'old'),fmt(median(values)))
          assert.equal(await val(current?'newTail':'oldTail'),'95th percentile '+fmt(values[Math.ceil(.95*values.length)-1]))
          if(!current)continue
          const ranks=await page.evaluate(()=>{
            const pick=document.getElementById('pick')
            return Array.from({length:Number(pick.max)},(_,i)=>{
              pick.value=i+1
              pick.dispatchEvent(new Event('input'))
              return ['trial','total','first','wait','gap','flat'].map(k=>document.getElementById(k).textContent)
            })
          })
          assert.deepEqual(ranks,series.map(({measurement:m,rotation,run},i)=>[
            '2.24 · rank '+(i+1)+' of '+values.length+' · block '+(Number(rotation)+1)+', click '+run,
            fmt(m.audioMs)+' to first audio',...['firstMs','afterFirstMs','maxPollMs','flatMs'].map(k=>fmt(m.gateTrace[k]))
          ]))
          await page.click('#typical')
          assert.equal(await page.inputValue('#pick'),String(Math.ceil(values.length/2)))
          await page.click('#slow')
          await page.focus('#pick')
          await page.keyboard.press('ArrowLeft')
          assert.equal(await page.inputValue('#pick'),String(values.length-1))
        }
      }
      const ts=prep.filter(t=>t.host===host&&t.measurement.status==='observed')
      for(const f of [0,1]){
        const ready=await page.textContent('#ready')
        assert.match(ready,/20 cold and 20 prepared/)
        assert.ok(ready.includes(fmt(median(ts.filter(t=>t.prepared===f).map(t=>t.measurement.audioMs)))))
        for(const reason of ['device','writer','freeze']){
          const v=resets.filter(t=>t.host===host&&t.reason===reason&&t.prepared===!!f)
          assert.ok((await page.textContent('#resets')).includes(fmt(median(v.map(t=>t.onset)))))
        }
      }
    }
    for(const width of [320,360,390,420,510,600,780,850,1024,1344]){
      await page.setViewportSize({width,height:850})
      await page.selectOption('#machine','Apple silicon 26')
      await page.selectOption('#mode','Record')
      await page.click('#slow')
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('button,dd,dt,.rank')].every(e=>e.scrollWidth<=e.clientWidth+1)),String(width))
      if(!process.argv[2]&&[320,1344].includes(width))
        await page.screenshot({path:'build/studio-224/guide-'+width+'.png',fullPage:true})
    }
    assert.equal(await page.locator('header a[href="#downloads"]').count(),1)
    assert.equal(await page.locator('#clocks,#downloads,#record').count(),3)
    assert.deepEqual(await page.locator('#downloads a[download]').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),["Hosted-2.23-vs-2.24.json","Repeat-2.23-vs-2.24.json","Rehearsal-2.24.json"])
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    assert.deepEqual(await page.locator('.guide').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['clocks.html','intel.html','windows.html'])
    console.log('Guide passed all eight comparisons, all measured ranks, reset and preparation medians, keyboard controls and ten widths.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
