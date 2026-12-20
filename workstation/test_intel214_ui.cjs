'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const base='docs/studio-2.14/'
const args=process.argv.slice(2)
const url=args.find(x=>!x.startsWith('--'))||pathToFileURL(path.resolve(base+'intel.html')).href
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n')
const full=JSON.parse(read(base+'Rehearsal-2.14.json'))
const partial=JSON.parse(read(base+'Partial-macOS-15.json'))
const validateSource=(source,b)=>{
  const piece=(source,left,right)=>{const start=source.indexOf(left),stop=source.indexOf(right,start+1);if(start===-1||stop===-1)throw Error('Missing validator fragment');return source.slice(start,stop).trimEnd()}
  return [
    '// Studio 2.14 · fixed markers from workstation/benchmark.js',
    piece(b,'  const phrase=','  const scoreMs='),
    piece(b,'  function markerSteps(','  // Independent of'),
    '  const StudioBenchmark={markerSteps}',
    '// Studio 2.14 · receipt validation from workstation/long_rehearsal.js',
    piece(source,'  const format=','  const ms='),
    piece(source,'  const total=','  function session('),
    piece(source,'  const number=','  function clockText('),
    piece(source,'  function review(r){','  function parse(')
  ].join('\n')
}
const validators=validateSource(read('workstation/long_rehearsal.js'),read('workstation/benchmark.js'))
const tests=async page=>{
 const requests=[],errors=[],blocked=[]
 await page.addInitScript(()=>{
   for(const feature of ['requestMIDIAccess'])Object.defineProperty(navigator,feature,{value:()=>{throw Error('Unwanted '+feature)}})
   window.requests=[]
   window.addEventListener('securitypolicyviolation',event=>window.requests.push(event.violatedDirective))
 })
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>requests.push(r.url()))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route(/^https?:/,r=>{
   if(url.startsWith('http')&&r.request().url()===url&&r.request().resourceType()==='document')return r.continue()
   blocked.push(r.request().url())
   return r.abort()
 })
 page.setDefaultTimeout(5500)
 const res=await page.goto(url)
 if(url.startsWith('http'))assert.equal(res.status(),200)
 const el=q=>page.locator(q)
 const text=q=>el(q).innerText()
 const tab=(side,selector)=>el('#'+side+' '+selector)
 const title=()=>text('#resultTitle')
 assert.ok((await el('script').textContent()).replace(/\r\n/g,'\n').includes(validators),'Studio validation changed')
 assert.equal(await el('input[type=file]').count(),2)
 assert.equal(await el('header .launch').getAttribute('href'),'../')
 assert.equal(await el('header a').first().getAttribute('href'),'./#clocks')
 assert.deepEqual(await el('link[rel=stylesheet],script[src],iframe,img[src],form').count(),0)
 const fmt=n=>(n/1000).toFixed(2)+' s'
 const ratio=items=>{
   const sum=k=>items.reduce((n,c)=>n+c[k],0)
   return (100*sum('audioClockMs')/sum('playbackMs')).toFixed(1)+'%'
 }
 const upload=async(side,report,expected)=>{
   const buffer=Buffer.isBuffer(report)?report:Buffer.from(JSON.stringify(report))
   await tab(side,'input').setInputFiles({name:'private-user-path.json',mimeType:'application/json',buffer})
   await page.waitForFunction(id=>!document.getElementById(id).hasAttribute('aria-busy'),side)
   assert.equal(await tab(side,'input').inputValue(),'')
   assert.ok(!(await text('body')).includes('private-user-path'))
   if(expected)assert.equal(await tab(side,'.tag').innerText(),expected)
 }
 const layout=async key=>{
   const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('main, .card, .files, .data, table, summary, .row, header')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth]))
   assert.deepEqual(over,[],key+' overflow '+JSON.stringify(over))
 }
 const widths=[1380,1024,846,801,800,768,560,390,360,320]
 const check=async (state)=>{
   for(const width of widths){
     await page.setViewportSize({width,height:900})
     await layout(state+' '+width)
   }
 }
 await check('empty')
 assert.equal(await el('.card .data:visible').count(),0)
 await upload('chrome',partial,'Timed out')
 assert.match(await text('#chrome .info'),/4\/8/)
 assert.equal(await tab('chrome','tbody').first().locator('tr').count(),3)
 assert.equal(await tab('chrome','tbody').first().locator('tr').nth(0).locator('td').last().innerText(),ratio(partial.clocks))
 assert.match(await tab('chrome','tbody').first().locator('tr').nth(1).innerText(),/0 of 4 blocks/)
 assert.equal(await tab('chrome','.tail td').nth(0).innerText(),fmt(partial.tail.audioClockMs))
 assert.equal(await tab('chrome','.tail td').nth(1).innerText(),fmt(partial.tail.playbackMs))
 await upload('desktop',full,'Captured')
 for(const i of [0,1]){
   assert.equal(await tab('desktop','tbody').first().locator('tr').nth(i).locator('td').last().innerText(),ratio(full.clocks.slice(i*4,i*4+4)))
 }
 assert.match(await title(),/partial/)
 await check('real')
 await tab('chrome','summary').click()
 await tab('desktop','summary').click()
 assert.equal(await tab('chrome','details tbody tr').count(),4)
 assert.equal(await tab('desktop','details tbody tr').count(),8)
 await el('#sleep summary').click()
 await el('#sleep input').first().check()
 await check('opened')
 await el('#clear').click()
 assert.equal(await el('#sleep input:checked').count(),0)
 assert.equal(await el('.card .data:visible').count(),0)
 await upload('chrome',full,'Captured')
 await upload('desktop',full,'Captured')
 assert.match(await title(),/Identical/)
 const twice=structuredClone(full)
 for(const c of twice.clocks.slice(4))c.playbackMs*=2
 twice.playbackMs=twice.clocks.reduce((n,c)=>n+c.playbackMs,0)
 await upload('desktop',twice,'Captured')
 assert.match(await title(),/Desktop took [0-9.]+ s more/)
 assert.match(await text('#resultText'),/slower/)
 await check('slow')
 await upload('desktop',{...twice,rate:44100})
 assert.match(await title(),/sample rate/)
 const hidden=structuredClone(full)
 hidden.clocks[2].focused=false
 await upload('desktop',hidden)
 assert.match(await title(),/in front/)
 const unverified=structuredClone(full)
 unverified.blocks[5].signal=false
 unverified.status='incomplete'
 await upload('desktop',unverified,'Incomplete capture')
 assert.match(await title(),/incomplete/)
 const t=structuredClone(partial)
 for(const [reason,label] of [['cancelled','Cancelled'],['interrupted','Interrupted'],['stopped','Clock stopped']]){
   await upload('desktop',{...t,reason,clocks:[]},label)
   assert.equal(await tab('desktop','details').isVisible(),false)
   assert.match(await tab('desktop','.tail').innerText(),/Tail/)
 }
 await upload('desktop',{...t,clocks:full.clocks,tail:null},'Timed out')
 assert.equal(await tab('desktop','.tail').count(),0)
 const invalid=[
   {...t,reason:'bad'}, {...t,tail:null}, {...t,workload:'reference'}, {...t,mode:'balanced'},
   {...t,buffer:'playback'}, {...t,cycles:1}, {...t,extra:'<div data-marker></div>'},
   {...t,clocks:[{...t.clocks[0],visible:'x'}]}, {...t,tail:{...t.tail,maxGapMs:123456}},
   {...full,mode:'stage'}, {...full,status:'unknown'}, {...full,rate:7999},
   {...full,playbackMs:700}, {...full,maxGapMs:2}, {...full,rate:'<script>bad()'},
   {...full,clocks:[...full.clocks,full.clocks[0]]}, {...full,lateSteps:-1}, {...full,late:[{}]},
   {format:'studio-rehearsal/1'}, JSON.parse('{"__proto__":{"bad":1}}'), null,
   Buffer.alloc(0),Buffer.alloc(128*1024+1),Buffer.from([0xc3,0x28]),Buffer.from('oops')
 ]
 for(const bad of invalid){
   await upload('desktop',bad,'Timed out')
   assert.match(await text('#desktop .warning'),/Previous readings kept/)
   assert.equal(await el('[data-marker]').count(),0)
 }
 await check('invalid')
 await upload('desktop',full,'Captured')
 assert.equal(await el('#desktop .warning').isVisible(),false)
 await tab('desktop','button').click()
 assert.equal(await el('#desktop input').evaluate(node=>node===document.activeElement),true)
 assert.equal(await el('#desktop tbody tr').count(),0)
 assert.match(await title(),/Chrome/)
 await page.evaluate(()=>{
   const fn=File.prototype.arrayBuffer
   File.prototype.arrayBuffer=async function(){
     const data=await fn.call(this)
     if(this.name==='hold.json')return new Promise(resolve=>window.release=()=>resolve(data))
     return data
   }
 })
 const pending=async()=>{
   await tab('desktop','input').setInputFiles({name:'hold.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(partial))})
   await page.waitForFunction(()=>!!window.release)
 }
 const release=()=>page.evaluate(()=>{window.release();delete window.release})
 await pending()
 await el('#clear').click()
 await release()
 assert.equal(await el('.card .data:visible').count(),0)
 await pending()
 await upload('desktop',full,'Captured')
 await release()
 assert.equal(await text('#desktop .tag'),'Captured')
 assert.equal(await el('#desktop .tail').count(),0)
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 assert.equal(await el('.card .data:visible').count(),0)
 assert.equal(await el('tbody tr').count(),0)
 assert.deepEqual(await page.evaluate(()=>[window.requests,localStorage.length,sessionStorage.length]),[[],0,0])
 assert.deepEqual(blocked,[])
 assert.deepEqual(requests,[url])
 assert.deepEqual(errors,[])
 console.log('Intel worksheet passed. Studio validators identical. Full, timeout, separate tail, focus, rates, duplicate, incomplete, read races, '+invalid.length+' invalid inputs, '+widths.length+' widths, no extra requests or web storage.')
}
;(async()=>{
 const browser=await chromium.launch({args:['--mute-audio']})
 try{await tests(await browser.newPage({serviceWorkers:'block'}))}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
