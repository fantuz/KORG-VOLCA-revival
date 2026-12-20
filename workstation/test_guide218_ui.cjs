// node workstation/test_guide218_ui.cjs [URL]
// --preview checks the guide while current measurements are still pending.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {chromium}=require('playwright')
const options=process.argv.slice(2)
const target=options.find(x=>!x.startsWith('--'))||'docs/studio-2.18/index.html'
let url=/^https?:/.test(target)?target:pathToFileURL(target).href
const base='https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.18.0/'
const assets=["Volca-Revival-Studio-2.18-portable.zip","Volca-Revival-Studio-2.18.0-windows-x64-setup.exe","Volca-Revival-Studio-2.18.0-windows-x64.zip","Volca-Revival-Studio-2.18.0-macos-arm64.dmg","Volca-Revival-Studio-2.18.0-macos-x64.dmg","volca-revival-studio_2.18.0_amd64.deb","Volca-Revival-Studio-2.18.0-linux-amd64.tar.gz","SHA256SUMS.txt"]
const root='docs/studio-2.18/'
const guide=fs.readFileSync(root+'index.html','utf8')
const studies=Array.from(guide.slice(guide.indexOf('<section id="studies"'),guide.indexOf('<section id="downloads"')).matchAll(/<a\s+href="([^"]+\.json)"[^>]*download/g),match=>match[1])
const onlyGuide=options.includes('--preview')
const partial='../studio-2.16/Partial-macOS-15.json'
const previous='../studio-2.17/Partial-macOS-15.json'
const retry='../studio-2.17/Partial-macOS-15-retry.json'
const archived='../studio-2.14/Partial-macOS-15.json'
assert.deepEqual(studies,[...['Windows','Edge-repeat','Hosted','Repeat','Intel','Intel-repeat'].map(k=>k+'-2.17-vs-2.18.json'),
  'Partial-macOS-15.json','Partial-macOS-15-retry.json','Partial-macOS-15-third.json','Partial-macOS-15-fourth.json',previous,retry,partial,archived,'Rehearsal-2.18.json','First-note-Windows.json'])
const downloads=onlyGuide?['Partial-macOS-15.json','Partial-macOS-15-retry.json','Partial-macOS-15-third.json','Partial-macOS-15-fourth.json',previous,retry,partial,archived]:studies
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
    const setups=[['2.17','headless'],['2.18','headless'],['2.17','window'],['2.18','window']]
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
  assert.equal(await page.locator('#studies a[href$="results-2.18.md"]').count(),1)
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
      const due=repeat?12:preview?24:dense?44:24
      const wait=repeat||preview?0:dense?40:60
      assert.equal(await text('#targetTime'),(wait+due)+' ms')
      assert.equal(await text('#startTitle'),repeat?'12 ms lead':
        preview?'24 ms lead':dense?'40 + 44 = 84 ms':'60 + 24 = 84 ms')
      for(const cost of [1,due-1,due,due+1,60]){
        const delta=cost-due
        await move('cost',cost)
        assert.equal(await text('#readyTime'),(wait+cost)+' ms')
        assert.equal(await item('#readyBar .late').evaluate(n=>parseFloat(n.style.width)>0),delta>0)
        assert.equal(await text('#marginTitle'),'Opening step · '+(delta>0?1:0)+'/'+n+' late · minimum '+(-delta)+' ms')
        assert.equal(await item('#voiceGrid .delayed').count(),delta>0?1:0)
      }
      await layout('clock '+condition+n)
    }
  }
  assert.equal(await item('#timingIntro a[href="intel.html"]').count(),1)
  await verifyMac(page,layout,!onlyGuide)
  await go('edits')
  for(const lead of [420,360,10]){
    await page.selectOption('#launchTime',String(lead))
    for(const [key,read] of [['#launchNormal',32],['#launchSlow',383]])
      assert.ok((await text(key)).endsWith(lead>read?'A → C → C':'A → B → C'))
    await layout('launch '+lead)
  }
  for(const [bar,elapsed] of [[4,58.6],[16,18.6]]){
    await page.selectOption('#editBar',String(bar))
    assert.ok((await text('#readAge')).startsWith(elapsed+' ms'))
    for(const copy of [0,8.6,8.7,10,14]){
      await move('copyMs',copy)
      assert.equal((await text('#copyFirst')).endsWith('defer'),copy>=8.7)
      assert.equal(await text('#queueFirst'),'Queue first · 14.7 ms left · eligible')
    }
  }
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
  for(const [event,expected] of [['chain','A → B → A'],['replace','A → C → A'],['changed','changed · 3 attacks'],['stop','Stopped before read'],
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
  assert.equal(await item('[href$="/milestone/39"]').count(),1)
  for(const [key,name] of [['again','../studio-2.18/Partial-macOS-15-retry.json'],['current','../studio-2.18/Partial-macOS-15.json'],['third','../studio-2.18/Partial-macOS-15-third.json'],['fourth','../studio-2.18/Partial-macOS-15-fourth.json'],['full','Rehearsal-2.17.json'],['retry','Partial-macOS-15-retry.json'],['partial','Partial-macOS-15.json']]){
    const {clocks}=JSON.parse(fs.readFileSync('docs/studio-2.17/'+name))
    await page.selectOption('#windowRun',key)
    const entries=item('#clockRows>div')
    assert.equal(await entries.count(),4)
    for(let j=0;j<8;j+=2){
      const a=clocks[j],b=clocks[j+1],row=entries.nth(j/2)
      const speed=b?(100*(a.audioClockMs+b.audioClockMs)/(a.playbackMs+b.playbackMs)).toFixed(2)+'%':'Unavailable'
      assert.equal(await row.locator('b').innerText(),speed)
      if(b)assert.ok((await row.locator('small').innerText()).includes(Math.max(a.maxGapMs,b.maxGapMs)+' ms'))
    }
    const ratios=clocks.map(c=>c.audioClockMs/c.playbackMs)
    const index=ratios.indexOf(Math.min(...ratios))
    assert.equal(await text('#slowest'),'Slowest block · bars '+(4*index+1)+'–'+(4*index+4)+' · '+(100*ratios[index]).toFixed(2)+'%')
    await layout(key+' clock windows')
  }
  for(const prior of [true,false]){
    await item('#priorWake').setChecked(prior)
    for(const n of [50,95,96,207,208,209,500]){
      await move('gap',n)
      assert.equal(await text('#gapText'),n+' ms')
      for(const next of ['dense','sparse','scene','armed']){
        await page.selectOption('#nextStep',next)
        assert.equal((await text('#guardTitle')).includes('400 ms'),n>=(prior?96:208)&&next==='dense')
        await layout('gap '+n+' '+next)
      }
    }
  }
  await go('upgrade')
  for(let i=0;i<=4;i++){
    await move('recheck',i)
    assert.equal(await text('#recheckTime'),(2016+i*250).toLocaleString('en-US')+' ms · '+(i===4?'Exclusive read succeeded':'Sharing error 32'))
    assert.match(await text('#readerLab'),/Initial result · failed at 2,016 ms/)
  }
  for(let i=0;i<7;i++){
    await page.selectOption('#package',String(i))
    assert.equal(await item('#file').getAttribute('href'),base+assets[i])
    assert.ok((await text('#hash')).endsWith(assets[i]))
    await layout('package '+i)
  }
  await page.selectOption('#reason','move')
  assert.equal(await text('#installState'),'Stopped · editor')
  assert.equal(await item('#attempts span:not(.unknown)').count(),9)
  assert.equal(await item('#role').inputValue(),'editor')
  await page.selectOption('#reason','32')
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
  const categories=['agree','conflict','split','missing','unknown']
  for(const left of categories)for(const right of categories){
    await page.selectOption('#chunk0',left)
    await page.selectOption('#chunk1',right)
    const count=key=>[left,right].filter(x=>x===key).length*128
    assert.equal(await text('#ledger'),count('agree')+' agree · '+count('conflict')+' conflict · '+(256-count('agree')-count('conflict'))+' uncompared')
    assert.equal((await text('#gapReasons')).includes('unresolved'),!!count('unknown'))
    assert.equal((await text('#gapReasons')).includes('target unreported'),!!count('missing'))
    assert.equal((await text('#gapReasons')).includes('no exact interval'),!!count('split'))
    await layout('range '+left+right)
  }
  for(const [choice,label,overlap] of [['partial','Overlap · 32',4],['whole','Overlap · 64',8],['split','Two overlaps',8],
    ['same','Agree',8],['different','Disagree',8],['missing','Missing',0],['unresolved','Unresolved',0]]){
    await page.selectOption('#range',choice)
    const finding=await text('#finding')
    assert.ok(finding.startsWith(label))
    assert.equal((await item('#ranges span').allTextContents()).filter(x=>!['–','?'].includes(x)).length,overlap)
    for(const [source,name] of [['same','Same input'],['copy','Shared source'],['unknown','Origin unknown'],['separate','Separate reads reported']]){
      await page.selectOption('#source',source)
      assert.equal(await text('#independence'),name)
      assert.equal(await text('#finding'),finding)
    }
    await layout(choice)
  }
  await page.goto(url.split('#')[0]+'#probes')
  await wait('probes')
  await page.reload({timeout:40000})
  await wait('probes')
  assert.equal(json.length,studies.length)
  assert.equal(await page.locator('#macChart a[href="intel.html"]').count(),1)
  // Keep a fast runner from issuing all downloads in a single burst.
  // Still require a real click and an exact byte match for every file.
  let lastClick=0
  for(const file of downloads){
    const pause=150-(performance.now()-lastClick)
    if(pause>0)await new Promise(resolve=>setTimeout(resolve,pause))
    lastClick=performance.now()
    console.log('Checking study download',file)
    assert.ok(fs.existsSync(path.join(root,file)),'Missing local copy of '+file)
    const [download]=await Promise.all([page.waitForEvent('download',{timeout:40000}),item('#studies a[href="'+file+'"]').click()])
    const buf=fs.readFileSync(await download.path())
    assert.ok(buf.equals(fs.readFileSync(path.join(root,file))),file+' differs from the checked-in study')
    assert.equal(download.suggestedFilename(),path.basename(file))
    assert.equal(typeof JSON.parse(buf),'object')
  }
  assert.deepEqual(errors,[])
  console.log('Studio 2.18 guide passed across 320, 360, 768, 1024, 1380 px. Cold starts, near-deadline edits, middle windows, Windows rechecks, range gaps, deep links, zoom and keyboard passed. '+(onlyGuide?'All archived downloads checked in preview.':downloads.length+' verified downloads.'))
 }finally{await browser.close()}
}
run().finally(()=>{preview?.close()}).catch(e=>{console.error(e);process.exitCode=1})
