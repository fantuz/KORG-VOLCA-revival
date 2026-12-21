'use strict'
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const raw=require('./polling-2.25.json')
const median=values=>{
 const sorted=values.toSorted((a,b)=>a-b),n=sorted.length
 return (sorted[(n-1)>>1]+sorted[n>>1])/2
}
const fmt=v=>v==null?'Unverified':v.toFixed(2)+' ms'
async function main(){
 const src=process.argv[2]||pathToFileURL('docs/studio-2.25/index.html').href
 const browser=await chromium.launch({args:['--mute-audio']})
 try{
  const page=await browser.newPage({serviceWorkers:'block',offline:src.startsWith('file:')})
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  page.on('request',r=>{if(!r.isNavigationRequest())failures.push(r.url())})
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{throw Error('Unexpected MIDI')}})
    window.AudioContext=class{constructor(){throw Error('Unexpected audio')}}
  })
  await page.goto(src)
  assert.deepEqual(await page.locator('#machine option').allTextContents(),Object.keys(raw.hosts))
  for(const [name,host] of Object.entries(raw.hosts)){
   await page.selectOption('#machine',name)
   const starts=host.pairs,delta=[]
   for(const schedule of ['fixed','bounded']){
    const list=starts.filter(v=>v.schedule===schedule&&v.measurement.status==='observed')
      .map(v=>v.measurement.audioMs).sort((a,b)=>a-b)
    assert.equal(await page.textContent('#'+schedule),fmt(median(list)))
    assert.equal(await page.textContent('#'+schedule+'Tail'),'95th percentile '+fmt(list[Math.ceil(list.length*.95)-1]))
   }
   for(const k of [0,1]){
    const group=host.prep.filter(r=>r.prepared===k&&r.measurement.status==='observed')
    assert.ok((await page.textContent('#ready')).includes(fmt(median(group.map(v=>v.measurement.audioMs)))))
   }
   const actual=await page.evaluate(()=>{
     const pick=document.querySelector('#pick')
     return Array.from({length:Number(pick.max)},(_,i)=>{
       pick.value=i+1
       pick.dispatchEvent(new Event('input'))
       return Array.from(document.querySelectorAll('#breakdown td'),e=>e.textContent)
     })
   })
   for(let i=0;i<80;i++){
    const pair=starts.slice(i*2,i*2+2),[f,b]=['fixed','bounded'].map(k=>pair.find(v=>v.schedule===k).measurement)
    if(f.status==='observed'&&b.status==='observed')delta.push(b.audioMs-f.audioMs)
    const times=m=>[m.status==='observed'?m.audioMs:null,m.clock.waitMs,m.gateTrace.maxPollMs,m.samples.sampledFlatMs,m.samples.longMs]
    assert.deepEqual(actual[i],times(f).flatMap((t,j)=>[fmt(t),fmt(times(b)[j])]))
   }
   assert.equal(await page.textContent('#delta'),(median(delta)>0?'+':'')+fmt(median(delta)))
   for(const mode of ['slow','time']){
    await page.selectOption('#mode',mode)
    for(const key of ['slow','gap']){
     await page.click('#'+key)
     const index=key==='slow'?0:4
     const a=await page.locator('#breakdown td').allTextContents()
     const peak=Math.max(...starts.map(({measurement:m})=>index?m.gateTrace.maxPollMs:m.status==='observed'?m.audioMs:0))
     assert.ok(a.slice(index,index+2).includes(fmt(peak)))
    }
   }
  }
  await page.locator('#pick').press('Home')
  await page.locator('#pick').press('ArrowRight')
  assert.equal(await page.inputValue('#pick'),'2')
  assert.equal(await page.locator('#clocks,#downloads,#record').count(),3)
  assert.deepEqual(await page.locator('.guide').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['clocks.html','intel.html','windows.html'])
  await page.selectOption('#machine',{index:0})
  for(const width of [320,360,390,460,511,541,720,850,1024,1344]){
    await page.setViewportSize({width,height:900})
    await page.click('#slow')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
     [...document.querySelectorAll('button,dd,dt,td,th')].every(e=>e.scrollWidth<=e.clientWidth+1)),String(width))
    if(!process.env.CI&&src.startsWith('file:')&&[320,1344].includes(width))
     await page.screenshot({path:'build/studio-225/guide-'+width+'.png',fullPage:true})
  }
  assert.deepEqual(failures,[])
  console.log('Paired recording guide passed all host summaries, every pair, clock details, two sort orders and ten widths.')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
