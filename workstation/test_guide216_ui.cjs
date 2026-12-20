// node workstation/test_guide216_ui.cjs [URL]
// --preview checks the guide while current measurements are still pending.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {chromium}=require('playwright')
const options=process.argv.slice(2)
const target=options.find(x=>!x.startsWith('--'))||'docs/studio-2.16/index.html'
let url=/^https?:/.test(target)?target:pathToFileURL(target).href
const base='https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.16.0/'
const assets=["Volca-Revival-Studio-2.16-portable.zip","Volca-Revival-Studio-2.16.0-windows-x64-setup.exe","Volca-Revival-Studio-2.16.0-windows-x64.zip","Volca-Revival-Studio-2.16.0-macos-arm64.dmg","Volca-Revival-Studio-2.16.0-macos-x64.dmg","volca-revival-studio_2.16.0_amd64.deb","Volca-Revival-Studio-2.16.0-linux-amd64.tar.gz","SHA256SUMS.txt"]
const root='docs/studio-2.16/'
const guide=fs.readFileSync(root+'index.html','utf8')
const studies=Array.from(guide.slice(guide.indexOf('<section id="studies"'),guide.indexOf('<section id="downloads"')).matchAll(/<a\s+href="([^"]+\.json)"[^>]*download/g),match=>match[1])
const onlyGuide=options.includes('--preview')
const archived='../studio-2.14/Partial-macOS-15.json'
assert.deepEqual(studies,[...['Windows','Edge-repeat','Hosted','Repeat','Intel','Intel-repeat'].map(k=>k+'-2.15-vs-2.16.json'),
  'Partial-macOS-15.json',archived,'Rehearsal-2.16.json','First-note-Windows.json'])
const downloads=onlyGuide?[archived]:studies
// file: URLs can navigate instead of starting a download. For local tests,
// expose just these files on a temporary loopback port, never the repository.
let preview
async function serve(){
 const allowed=new Set(['index.html','history.png','probes.png',...downloads])
 for(const name of allowed)assert.ok(fs.existsSync(path.join(root,name)),'Missing '+name)
 preview=require('node:http').createServer((req,res)=>{
   const name=req.url==='/guide/'?'index.html':req.url.startsWith('/guide/')?req.url.slice(7):'..'+req.url
   if(req.method!=='GET'||!allowed.has(name)){res.writeHead(404);res.end();return}
   res.setHeader('Content-Type',name==='index.html'?'text/html; charset=UTF-8':name.endsWith('.png')?'image/png':'application/json')
   res.end(fs.readFileSync(path.join(root,name)))
 })
 await new Promise((resolve,reject)=>preview.once('error',reject).listen(0,'127.0.0.1',resolve))
 url='http://127.0.0.1:'+preview.address().port+'/guide/'
}
async function verifyMac(page,layout,mustShow=false){
  const runs=await page.evaluate(()=>macRuns)
  const chart=page.locator('#macChart')
  if(!runs.length){
    assert.ok(!mustShow&&await chart.isHidden())
    return
  }
  assert.ok(await chart.isVisible())
  const ratio=group=>{
    const n=group.reduce((v,t)=>v+t.playbackMs,0)
    return n?(100*group.reduce((v,t)=>v+t.audioClockMs,0)/n).toFixed(1)+'%':'—'
  }
  const hosts=Array.from(new Set(runs.map(r=>r.host)))
  const cells=page.locator('#macRows tr'),buttons=page.locator('#macBlocks button')
  assert.equal(await cells.count(),4)
  assert.equal(await buttons.count(),8)
  if(mustShow)assert.equal(hosts.length,3)
  for(const host of hosts){
    await page.selectOption('#macCPU',host)
    const setups=[['2.15','headless'],['2.16','headless'],['2.15','window'],['2.16','window']]
    for(const [i,[version,mode]] of setups.entries()){
      const run=runs.find(r=>r.host===host&&r.version===version&&r.mode===mode)
      const row=cells.nth(i)
      if(!run){
        assert.ok(!mustShow&&await row.locator('input').isDisabled())
        continue
      }
      await row.locator('input').check()
      const clocks=run.clocks
      for(const j of [0,1]){
        const group=clocks.slice(j*4,j*4+4)
        assert.equal(await row.locator('td').nth(j).innerText(),group.length===4?ratio(group):'—')
      }
      for(let n=0;n<8;n++){
        const c=clocks[n]
        const expected=c?ratio([c]):'—'
        assert.equal(await buttons.nth(n).locator('b').innerText(),expected)
      }
      await buttons.nth(0).click()
      await page.keyboard.press('End')
      const detail=await page.locator('#macReadout').innerText()
      assert.match(detail,/Bars 29–32/)
      assert.equal(detail.includes('No full block'),clocks.length<8)
      if(run.reason)assert.ok(detail.includes(run.reason))
      await layout('host '+host+version+mode)
    }
  }
  for(const width of [1380,1024,921,920,826,768,560,390,360,320]){
    await page.setViewportSize({width,height:900})
    await layout('Mac '+width)
  }
}
async function run(){
 if(url.startsWith('file:'))await serve()
 const browser=await chromium.launch({args:['--mute-audio']})
 try{
  const page=await browser.newPage({serviceWorkers:'block'})
  const errors=[]
  await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Guide must not access MIDI')}}))
  page.on('pageerror',e=>errors.push(e.message))
  page.on('requestfailed',r=>errors.push(r.url()))
  page.setDefaultTimeout(7000)
  const res=await page.goto(url,{waitUntil:'load',timeout:50000})
  if(url.startsWith('https:'))assert.equal(res.status(),200)
  const links=async selector=>page.locator(selector).evaluateAll(ls=>ls.map(l=>l.getAttribute('href')))
  assert.deepEqual(await links('#downloads li a'),assets.map(a=>base+a))
  const json=await links('#studies a[download][href$=".json"]')
  assert.deepEqual(json.toSorted(),studies.toSorted())
  assert.equal(await page.locator('header .launch').getAttribute('href'),'../')
  assert.equal(await page.locator('#studies a[href$="results-2.16.md"]').count(),1)
  const item=selector=>page.locator(selector)
  const text=selector=>item(selector).innerText()
  const wait=key=>page.waitForFunction(k=>document.querySelector('article:not([hidden])')?.dataset.page===k,key)
  const go=async key=>{
    await item('nav a[href="#'+key+'"]').click()
    await wait(key)
    assert.equal(await page.locator('article:visible').count(),1)
    assert.equal(await page.locator('nav a[aria-current=page]').getAttribute('href'),'#'+key)
  }
  const layout=async key=>{
    const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('article:not([hidden]) .panel, article:not([hidden]) select')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.id,el.scrollWidth,el.clientWidth]))
    assert.deepEqual(over,[],key+' overflow '+JSON.stringify(over))
  }
  for(const width of [1380,360,1024,768,320]){
    await page.setViewportSize({width,height:width>=1024?930:820})
    for(const key of ['edits','probes','clocks','upgrade','research']){
      await go(key)
      await layout(width+key)
      if(['edits','probes'].includes(key)){
        const img=item('article:visible .zoom img')
        assert.ok(await img.evaluate(i=>i.naturalWidth===+i.getAttribute('width')&&i.naturalHeight===+i.getAttribute('height')))
        if([360,1380].includes(width)){
          await item('article:visible .zoom').focus()
          await page.keyboard.press('Enter')
          await page.waitForSelector('dialog[open]')
          await page.keyboard.press('Escape')
          await page.waitForSelector('dialog',{state:'hidden'})
          assert.equal(await page.evaluate(()=>document.activeElement.className),'zoom')
        }
      }
    }
  }
  await item('nav a[href="#research"]').focus()
  await page.keyboard.press('ArrowRight')
  await wait('clocks')
  const move=async (key,n)=>item('#'+key).evaluate((input,value)=>{
    input.value=String(value)
    input.dispatchEvent(new Event('input',{bubbles:true}))
  },n)
  for(let n=1;n<=8;n++){
    await move('complete',n)
    assert.equal(await text('#count'),n+' / 8')
    assert.equal(await item('#blocks .miss').count(),Math.max(0,n-4))
    assert.ok((await text('#ratio')).includes((n*4)+' bars'))
  }
  assert.match(await text('#ratio'),/85.7%/)
  for(const n of [1,7,8,9,16]){
    await move('attacks',n)
    assert.equal(await item('#voiceGrid .attack').count(),n)
    for(const condition of ['preview','new','again','overdub','ports']){
      await page.selectOption('#context',condition)
      const repeat=condition==='again',preview=condition==='preview'
      const dense=n>=8&&(condition==='new'||preview)
      const old=repeat?['','12 ms']:preview?['',dense?'44 ms':'24 ms']:dense?['40 ms','44 ms']:['60 ms','24 ms']
      assert.deepEqual(await item('#oldLead span').allTextContents(),old)
      assert.deepEqual(await item('#newLead span').allTextContents(),preview?['','24 ms']:old)
      assert.equal(await text('#startTitle'),repeat?'12 ms · both versions':
        preview?dense?'44 → 24 ms':'24 ms · both versions':dense?'40 + 44 = 84 ms':'60 + 24 = 84 ms')
      await layout('clock '+condition+n)
    }
  }
  assert.equal(await item('#timingIntro a[href="intel.html"]').count(),1)
  await verifyMac(page,layout,!onlyGuide)
  await go('edits')
  for(const [state,label] of [['past','Next loop'],['midi','MIDI'],['future','In pattern'],['del','Removed'],['queued','Next loop']]){
    await page.selectOption('#edit',state)
    assert.ok((await text('#editResult')).includes(label))
    await layout(state)
  }
  await page.focus('#lead')
  await page.keyboard.press('Home')
  for(let ms=1;ms<=8;ms++){
    assert.equal(await text('#leadText'),ms+' ms')
    assert.equal((await text('#editResult')).startsWith('Queued'),ms>6)
    await page.keyboard.press('ArrowRight')
  }
  await move('lead',6)
  for(const [event,expected] of [['changed','changed · 3 attacks'],['stop','Stopped before read'],
    ['edit','Edited again'],['wait','Waiting'],['read','Read 04.08 · 3 attacks']]){
    await page.selectOption('#follow',event)
    assert.ok((await text('#followResult')).includes(expected))
  }
  await page.selectOption('#edit','midi')
  assert.equal(await text('#followResult'),'Read 04.08 · step off')
  await page.selectOption('#edit','queued')
  await item('#sampleAdd').click()
  await move('lead',7)
  await item('#sampleAdd').click()
  assert.equal(await text('#sampleTotal'),'2 recent · 1 deferred')
  const rows=item('#examples li')
  assert.equal(await rows.count(),2)
  assert.match(await rows.first().innerText(),/Queued/)
  assert.match(await rows.last().innerText(),/Next loop/)
  assert.equal(await rows.last().locator('.visit').innerText(),'Read 04.08 · 3 attacks')
  assert.equal(await rows.first().locator('.visit').count(),0)
  await item('#onlyDeferred').check()
  assert.equal(await rows.count(),1)
  assert.match(await rows.first().innerText(),/Next loop/)
  await page.evaluate(()=>{for(let i=0;i<31;i++)document.getElementById('sampleAdd').click()})
  assert.equal(await rows.count(),0)
  assert.equal(await text('#sampleTotal'),'32 recent · 0 deferred')
  await item('#onlyDeferred').uncheck()
  assert.equal(await rows.count(),32)
  assert.match(await rows.first().innerText(),/^#33/)
  await layout('edit history')
  await item('#sampleClear').click()
  assert.ok(await item('#exampleEmpty').isVisible())
  assert.equal(await rows.count(),0)
  await go('probes')
  assert.equal(await item('[href$="/milestone/37"]').count(),1)
  for(const n of [100,207,208,209,600]){
    await move('gap',n)
    assert.equal(await text('#gapText'),n+' ms')
    for(const next of ['dense','sparse','scene','armed']){
      await page.selectOption('#nextStep',next)
      assert.equal((await text('#guardTitle')).includes('400 ms'),n>=208&&next==='dense')
      await layout('gap '+n+' '+next)
    }
  }
  await go('upgrade')
  for(let i=0;i<7;i++){
    await page.selectOption('#package',String(i))
    assert.equal(await item('#file').getAttribute('href'),base+assets[i])
    assert.ok((await text('#hash')).endsWith(assets[i]))
    await layout('package '+i)
  }
  for(const role of ['editor','metadata','executable']){
    await page.selectOption('#role',role)
    for(const reason of ['5','32','33','retry','mixed','unknown']){
      await page.selectOption('#reason',reason)
      assert.equal(await item('#attempts span').count(),9)
      const attempted=({unknown:0,retry:8,mixed:6,32:9})[reason]??5
      assert.equal(await item('#attempts .unknown').count(),9-attempted)
      const state=await text('#installState'),message=await text('#installText')
      if(reason==='unknown'){
        assert.equal(state,'Cause unknown')
        assert.ok(await item('#role').isDisabled())
        assert.ok(await item('#attempts').isHidden())
      }else if(reason==='retry'){
        assert.equal(state,'Check passed at 1,050 ms')
        assert.equal(await item('#attempts .ready').count(),1)
        assert.equal(await item('#attempts .ready').textContent(),'1050 msOK')
      }else{
        assert.equal(state,'Stopped · '+role)
        assert.ok(message.includes(role+' file'))
        assert.ok(message.endsWith('Windows error '+(reason==='mixed'?'33':reason)+'.'))
        assert.match(message,reason==='5'?/denied access/:/in use/)
      }
      await layout('setup '+role+' '+reason)
    }
    await page.selectOption('#reason','32')
  }
  await go('research')
  for(const [source,label,flags] of [['same','Same input',1],['copy','Shared source',1],['unknown','Origin unknown',2],['separate','Separate reads reported',0]]){
    await page.selectOption('#source',source)
    assert.equal(await item('#pairs .flag').count(),flags)
    assert.equal(await text('#independence'),label)
    assert.equal(await item('#evidence.wait').count(),flags?1:0)
    assert.deepEqual(await item('#pairs tbody tr td:last-child').allTextContents(),Array(3).fill('Separate'))
    assert.equal(await item('#pairs tbody tr').nth(1).locator('td').first().innerText(),flags?label:'Separate')
    await layout(source)
  }
  for(let n=2;n<=16;n++){
    await move('sessions',n)
    assert.equal(await text('#sessionCount'),String(n))
    assert.ok((await text('#pairCount')).startsWith(n*(n-1)/2+' pair'))
  }
  await page.goto(url.split('#')[0]+'#probes')
  await wait('probes')
  await page.reload({timeout:40000})
  await wait('probes')
  assert.equal(json.length,10)
  assert.equal(await page.locator('#macChart a[href="intel.html"]').count(),1)
  for(const file of downloads){
    assert.ok(fs.existsSync(path.join(root,file)),'Missing local copy of '+file)
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:40000}),item('#studies a[href="'+file+'"]').click()])
    const buf=fs.readFileSync(await download.path())
    assert.ok(buf.equals(fs.readFileSync(path.join(root,file))),file+' differs from the checked-in study')
    assert.equal(download.suggestedFilename(),path.basename(file))
    assert.equal(typeof JSON.parse(buf),'object')
  }
  assert.deepEqual(errors,[])
  console.log('Studio 2.16 guide passed across 320, 360, 768, 1024, 1380 px. Warm starts, deferred reads, Intel probes, Setup locks, cross-session review, deep links, zoom and keyboard passed. '+(onlyGuide?'Archived download checked in preview.':downloads.length+' verified downloads.'))
 }finally{await browser.close()}
}
run().finally(()=>{preview?.close()}).catch(e=>{console.error(e);process.exitCode=1})
