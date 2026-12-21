'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const file=path.join(__dirname,'../docs/studio-2.24/clocks.html')
const target=process.argv[2]||pathToFileURL(file).href
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.violations=[]
      document.addEventListener('securitypolicyviolation',e=>violations.push(e.violatedDirective))
      window.AudioContext=class{constructor(){throw Error('Unexpected audio request')}}
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI request')}})
    })
    page.setDefaultTimeout(6500)
    await page.route(/^https?:/,request=>{
      if(request.request().url()===target&&request.request().resourceType()==='document')return request.continue()
      errors.push('Unexpected network request')
      return request.abort()
    })
    const res=await page.goto(target)
    if(target.startsWith('https:')){
      assert.ok(res.ok())
      assert.deepEqual(await res.body(),fs.readFileSync(file))
    }
    const runs=JSON.parse(await page.textContent('#measurements'))
    assert.equal(runs.length,36)
    for(const host of ['macos-15','macos-26','macos-15-intel']){
      await page.selectOption('#host',host)
      const buttons=page.locator('#list button')
      assert.equal(await buttons.count(),12)
      assert.match(await page.textContent("#advice"),/Interactive.*Balanced.*Playback/)
      for(const r of runs.filter(d=>d.host===host)){
        await buttons.nth(r.round-1).press('Enter')
        assert.equal(await buttons.nth(r.round-1).getAttribute('aria-pressed'),'true')
        assert.equal(await page.locator('#list [aria-pressed=true]').count(),1)
        assert.ok((await page.textContent('#title')).startsWith('Take '+r.round+' · '))
        assert.equal(await page.locator('#list button[aria-pressed=true].warn').count(),Number(!!r.early||!!r.slow||r.state!=='ok'||r.late>0||r.restarts>0))
        const lead=await page.textContent('#lead')
        assert.ok(lead.includes((r.blocks.reduce((n,p)=>n+p[0],0)/1000).toFixed(2)+' s elapsed'))
        assert.ok(lead.includes(r.attacks===null?'Partial · '+r.state:r.attacks+'/160 markers'))
        assert.equal(await page.isVisible('#miss'),r.late>0)
        if(r.late)assert.match(await page.textContent('#miss'),/Step 227 · bar 17 · 6 backing voices and 1 probe .*28\.5 ms.*249\.6 ms.*28\.639 ms/)
        const cells=await page.locator('#bars div').allTextContents()
        assert.equal(cells.length,8)
        cells.forEach((text,i)=>{
          const block=i<r.complete?r.blocks[i]:null
          const suffix=block?.[0]?(100*block[1]/block[0]).toFixed(1)+'%':'—'
          assert.ok(text.endsWith(suffix))
        })
        assert.ok((await page.getAttribute('#job','href')).endsWith('/job/'+r.job))
        const focus=r.early||!r.slow?'before':'after'
        assert.equal(await page.getAttribute('#'+focus,'aria-pressed'),'true')
        for(const [phase,pairs,signal] of [['before',r.before,r.early],['after',r.after,r.slow]]){
          await page.press('#'+phase,'Enter')
          assert.equal(await page.getAttribute('#'+phase,'aria-pressed'),'true')
          assert.equal(await page.locator('#phase [aria-pressed=true]').count(),1)
          assert.match(await page.textContent('#origin'),phase==='before'?/From recorder arm/:/After bar 20/)
          assert.equal(await page.isVisible('#detail'),!!pairs.length)
          assert.equal((await page.textContent('#verdict')).startsWith('First sustained slowdown'),!!signal)
          if(!pairs.length)continue
          const initial=Number(await page.inputValue('#range'))
          if(signal)assert.ok(Math.abs(pairs.slice(0,initial).reduce((n,p)=>n+p[0],0)-signal.toMs)<.001)
          for(const [key,i] of [['Home',0],['End',pairs.length-1]]){
            if(pairs.length>1)await page.press('#range',key)
            const [ms,audio]=pairs[i]
            assert.equal(await page.textContent('#readout'),(audio*100/ms).toFixed(1)+'%')
            assert.equal(await page.textContent('#progress'),audio.toFixed(1)+' ms of audio in '+ms.toFixed(1)+' ms elapsed.')
            assert.equal(await page.inputValue('#range'),String(i+1))
            assert.doesNotMatch(await page.getAttribute('#marker','d'),/NaN|Infinity/)
          }
        }
      }
    }
    for(const width of [1280,1060,960,885,720,560,360,320]){
      await page.setViewportSize({width,height:920})
      assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('main *')).filter(el=>
        el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.tagName)),[])
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
    }
    assert.deepEqual(await page.evaluate(()=>[violations,localStorage.length,sessionStorage.length]),[[],0,0])
    assert.deepEqual(errors,[])
    console.log('Mac clock explorer passed. 36 real traces across three requested buffers, both sides of bar 20, keyboard readings, eight widths, no audio, MIDI or external requests.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
