'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const root='docs/studio-2.23/'
const local=pathToFileURL(root+'index.html').href
const target=process.argv[2]??local
const trials=file=>JSON.parse(readFileSync('workstation/'+file+'-2.23.json','utf8'))
const evidence={prep:trials('prepared'),cue:trials('cues'),record:trials('cold-order')}
evidence.play=evidence.record
const fmt=x=>x.toFixed(1)+' ms'
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:target===local,serviceWorkers:'block'})
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>requests.push(r.url()))
    await page.goto(target)
    const get=id=>page.locator('#'+id)
    const controls=['study','host','rank']
    let comparisons=0
    for(const mode of ['prep','play','record','cue']){
      await get('study').selectOption(mode)
      for(const host of ['Apple silicon 26','Apple silicon 15','Intel 15','Windows']){
        if(mode==='cue'&&!host.startsWith('Apple'))continue
        await get('host').selectOption(host)
        const groups=[0,1].map(i=>evidence[mode].filter(t=>t.host===host&&t.measurement.status==='observed'&&
           (mode==='cue'?t.enabled===i:mode==='prep'?t.prepared===i:
             t.edition===['2.22','2.23'][i]&&t.measurement.button===(mode==='play'?'Play':'Record'))))
        const a=groups.map(g=>g.map(t=>t.measurement.audioMs).sort((x,y)=>x-y))
        assert.deepEqual(await page.evaluate(()=>[first,second]),a)
        for(const [k,id] of ['first','second'].entries()){
          const x=a[k]
          assert.equal(await get(id).textContent(),fmt((x[x.length>>1]+x[(x.length-1)>>1])/2))
          assert.equal(await get(id+'Tail').textContent(),'95th · '+fmt(x[Math.ceil(.95*x.length)-1]))
        }
        if(mode==='prep'){
          const p=groups[1].map(t=>t.measurement.prepMs).sort((a,b)=>a-b)
          assert.equal(await get('extra').textContent(),fmt((p[p.length>>1]+p[(p.length-1)>>1])/2))
        }
        await get('rank').press('End')
        const rank=Math.max(a[0].length,a[1].length)
        const last=await get('detail').textContent()
        for(const g of a)assert.ok(last.includes(g.length<rank?'unavailable':fmt(g[rank-1])))
        await get('rank').press('Home')
        assert.match(await get('detail').textContent(),/^Rank 1 /)
        assert.equal(await page.locator('#plot polyline').count(),2)
        comparisons++
      }
    }
    await get('study').selectOption('prep')
    await get('host').selectOption('Apple silicon 26')
    for(const width of [320,360,390,550,680,768,900,1100,1366]){
      await page.setViewportSize({width,height:940})
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
      for(const id of controls)assert.ok(await get(id).isVisible())
      assert.ok(!/undefined|NaN|\{\{/.test(await page.locator('body').innerText()))
      if(process.env.GUIDE_SHOTS&&[320,1366].includes(width))
        await page.screenshot({path:'build/studio-223/guide-'+width+'.png',fullPage:width===1366})
    }
    const links=await page.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')))
    assert.equal(links.filter(x=>x.includes('/download/studio-v2.23.0/')).length,8)
    for(const file of ['clocks.html','windows.html','intel.html','Hosted-2.22-vs-2.23.json','Repeat-2.22-vs-2.23.json','Rehearsal-2.23.json'])assert.ok(links.includes(file))
    assert.deepEqual(requests,[target])
    assert.deepEqual(errors,[])
    console.log('2.23 field guide passed at nine widths. Checked all '+comparisons+' comparisons, ranks, labels, links and offline isolation.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
