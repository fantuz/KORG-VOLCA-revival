'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const file=path.join(__dirname,'../docs/studio-2.25/clocks.html')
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
    const reports=require('./clock-restarts-2.25.json')
    assert.equal(runs.length,reports.length)
    assert.ok(runs.length>0)
    assert.equal(await page.getAttribute('#introJump','href'),'#replay')
    assert.equal(await page.textContent('#model'),'103.5 ms to spare')
    await page.press('#delay','Home')
    assert.equal(await page.textContent('#model'),'112.5 ms to spare')
    await page.press('#delay','End')
    assert.equal(await page.textContent('#model'),'36.5 ms late')
    assert.equal(await page.locator('#model.warn').count(),1)
    await page.press('#delay','Home')
    assert.equal(await page.locator('#model.warn').count(),0)
    for(const ms of [10,110,113,114]){
      await page.locator('#delay').evaluate((el,value)=>{
        el.value=value
        el.dispatchEvent(new Event('input'))
      },ms)
      assert.equal(await page.textContent('#model'),Math.abs(113.5-ms)+' ms '+(ms>=114?'late':'to spare'))
    }
    for(const host of ['macos-15','macos-26','macos-15-intel']){
      const hasData=reports.some(t=>t.host===host)
      assert.equal(await page.locator('#host option[value="'+host+'"]').isDisabled(),!hasData)
      if(!hasData)continue
      await page.selectOption('#host',host)
      const buttons=page.locator('#list button')
      assert.equal(await buttons.count(),8)
      assert.match(await page.textContent("#advice"),/Interactive.*Balanced/)
      for(const r of runs.filter(d=>d.host===host)){
        await buttons.nth(r.round-1).press('Enter')
        assert.equal(await buttons.nth(r.round-1).getAttribute('aria-pressed'),'true')
        assert.equal(await page.locator('#list [aria-pressed=true]').count(),1)
        assert.ok((await page.textContent('#title')).startsWith('Take '+r.round+' · '))
        assert.equal(await page.locator('#list button[aria-pressed=true].warn').count(),Number(!!r.early||!!r.slow||r.state!=='ok'||r.late>0||r.restarts>0))
        const lead=await page.textContent('#lead')
        assert.ok(lead.includes((r.blocks.reduce((n,p)=>n+p[0],0)/1000).toFixed(2)+' s elapsed'))
        assert.ok(lead.includes(r.attacks===null?'Partial · '+r.state:r.attacks+'/160 markers'))
        assert.equal(await page.isVisible('#miss'),!!r.misses.length)
        if(r.late)assert.ok((await page.textContent('#miss')).includes('Step '+r.misses[0][0]+' · bar '))
        const wake=await page.textContent('#wake')
        assert.ok(wake.includes(r.maxGap+' ms'))
        assert.equal(wake.includes('Scheduling stall'),!!r.stall)
        if(r.stall){
          assert.ok(wake.includes('step '+r.stall.step+' after '+r.stall.wakeMs+' ms'))
          assert.ok(wake.includes('least margin '+r.stall.marginMs+' ms'))
          assert.equal(wake.includes('Next sounding step'),!!r.stall.next)
        }
        const affected=[...new Set(r.misses.map(m=>m[0]))]
        assert.equal(await page.isVisible('#steps'),!!affected.length||!!r.restarts)
        if(affected.length){
          await page.press('#steps summary','Enter')
          const stepRows=await page.locator('#eventList li').allTextContents()
          assert.equal(stepRows.length,affected.length)
          for(const [i,step] of affected.entries())assert.ok(stepRows[i].startsWith('Step '+step+' · '))
          if(r.restarts)assert.match(await page.textContent('#restart'),/217.*97\.043 ms.*109\.043 ms.*offset 0 ms/)
        }
        const observed=reports.find(record=>record.host===host&&record.round===r.round)
        assert.deepEqual(r.receipt,observed.report??observed.partial)
        assert.equal(await page.textContent('#save'),r.attacks===null?'Save partial JSON':'Save rehearsal JSON')
        if(r.round===1){
          const [item]=await Promise.all([page.waitForEvent('download'),page.press('#save','Enter')])
          assert.equal(item.suggestedFilename(),'Studio-2.25-'+host+'-1'+(r.attacks===null?'-partial':'')+'.json')
          assert.deepEqual(JSON.parse(fs.readFileSync(await item.path(),'utf8')),r.receipt)
        }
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
    console.log('Mac clock explorer passed. '+runs.length+' real traces, step 227 model, two requested buffers, both sides of bar 20, keyboard readings, eight widths, no audio, MIDI or external requests.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
