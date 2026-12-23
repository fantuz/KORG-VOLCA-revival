'use strict'
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const base='docs/studio-2.25/'
const args=process.argv.slice(2)
const url=args.find(x=>!x.startsWith('--'))||pathToFileURL(path.resolve(base+'intel.html')).href
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n')
// Use the real archived long rehearsal and timeout to exercise the shared format.
const fixtures='docs/studio-2.14/'
const full=JSON.parse(read(fixtures+'Rehearsal-2.14.json'))
const partial=JSON.parse(read(fixtures+'Partial-macOS-15.json'))
// Reuse observed marker fields, changing only the launch metadata for the
// new synthetic test inputs. Deliberately give Desktop a different margin.
const web=JSON.parse(read(fixtures+'Chromium-2.13-vs-2.14.json')).filter(t=>t.edition==='Studio 2.14')
  .map(({run,format,first,workload,balanced,live})=>{
    live.leadMs=44
    live.startup.targetMs=40
    return {run,format,first,workload,balanced,live,edition:'VOLCA REVIVAL   /   Web 2.25'}
  })
const desktop=structuredClone(web)
for(const pair of desktop)pair.edition='VOLCA REVIVAL  /  Desktop 2.25'
desktop[0].live.markerTrace[0].readyMs=1.5
const validateSource=(source,b)=>{
  const piece=(source,left,right)=>{const start=source.indexOf(left),stop=source.indexOf(right,start+1);if(start===-1||stop===-1)throw Error('Missing validator fragment');return source.slice(start,stop).trimEnd()}
  const timings=read('workstation/timing_compare.js')
  const pairs=[
    '  // Studio 2.25 · marker alignment and short-report validation',
    '  const reviewPairs=(()=>{',
    piece(b,'  function traceReport(','  function traceWarning('),
    piece(b,'  function probeSpacing(','  // Rebuild these observations'),
    piece(b,'  // Rebuild these observations','  function compare('),
    '  const StudioBenchmark={markerSteps,traceReport,probeEvidence,probeSummary}',
    '  const limit=4',
    piece(timings,'  const round=','  // A probe'),
    piece(timings,'  function review(data){','  function parse('),
    '  return Object.assign(review,{probeSummary,probeSpacing})',
    '  })()'
  ].join('\n')
  const long=[
    '// Studio 2.25 · fixed markers from workstation/benchmark.js',
    piece(b,'  const phrase=','  const scoreMs='),
    piece(b,'  function markerSteps(','  // Independent of'),
    '  const StudioBenchmark={markerSteps}',
    '// Studio 2.25 · receipt validation from workstation/long_rehearsal.js',
    piece(source,'  const format=','  const ms='),
    piece(source,'  const total=','  // A fresh AudioContext'),
    piece(source,'  const number=','  function clockText('),
    piece(source,'  // Studio 2.24 starts a separate interval series','  function review(r){'),
    piece(source,'  // Studio 2.25 · scheduling stalls','  // Rehearsal capture'),
    piece(source,'  function stallText(','  function addStallColumns('),
    piece(source,'  // A complete record with a restart','  function csv(receipt){'),
    piece(source,'  function review(r){','  function parse('),
    '',
    piece(source,'  // Keep the historical validation','  function clockCsv('),
    '',
    piece(source,'  // The clock can return to its usual rate','  const trackName=')
  ].join('\n')
  return [long,pairs,piece(b,'  // A short trial can expire','  // Bound pending permissions')]
}
const validators=validateSource(require('./pre230_worksheet.cjs')(read('workstation/long_rehearsal.js')),read('workstation/benchmark.js'))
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
 const script=(await el('script').textContent()).replace(/\r\n/g,'\n')
 for(const part of validators)assert.ok(script.includes(part),'Studio validation changed')
 assert.equal(await el('input[type=file]').count(),4)
 assert.equal(await el('header .launch').getAttribute('href'),'../')
 assert.equal(await el('header a').first().getAttribute('href'),'./#clocks')
 assert.equal(await el('footer a').first().getAttribute('href'),'../studio-2.24/intel.html')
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
   const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('main, .card, .triplet, .files, .data, table, summary, .row, header, .switch, button, .route, .confirm, details, .tag, .evidence, select')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+1).map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth]))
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
 await el('#physical summary').click()
 assert.match(await text('#physical'),/Live restart shift/)
 assert.match(await text('#physical'),/Reading a restart.*394\.4 ms gap/)
 assert.match(await text('#minutePanel .steps'),/Save clock snapshot/)
 assert.match(await text('#physical'),/Step 415.*262\.2 ms/)
 assert.match(await text('#physical'),/After bar 20.*fresh window/)
 assert.match(await text('#physical'),/Step 2 and step 30.*4\.26 ms.*307 ms/)
 assert.match(await text('#physical'),/External check.*MIDI output/)
 assert.match(await text('#physical'),/Mixed meter.*4\/4 to 3\/8/)
 await el('#afterCancel summary').click()
 assert.match(await text('#methodHint'),/fresh Studio window/)
 await el('#restartProtocol').selectOption('restart')
 assert.match(await text('#methodHint'),/Cancel rehearsal in the first bar/)
 assert.match(await text('#methodHint'),/remainder of the 1\.5 seconds/)
 assert.match(await text('#afterCancel'),/Check Cancel.*without a new capture/)
 await el('#webAudio').fill('41.2')
 assert.match(await text('#restartReading'),/Check both values/)
 await el('#webElapsed').fill('54.5')
 await el('#appAudio').fill('11')
 await el('#appElapsed').fill('22.0')
 assert.match(await text('#restartReading'),/13\.3 ms behind.*Check both values/)
 await el('#appAudio').fill('25')
 assert.match(await text('#restartReading'),/Desktop · 3\.0 ms ahead/)
 await check('restart')
 await el('#restartProtocol').selectOption('half')
 assert.match(await text('#methodHint'),/0\.5 seconds.*up to 1 second/)
 assert.equal(await el('#webAudio').inputValue(),'')
 await el('#restartProtocol').selectOption('one')
 assert.match(await text('#methodHint'),/1 second.*up to 0\.5 seconds/)
 await el('#restartProtocol').selectOption('delay')
 assert.match(await text('#methodHint'),/1\.5 seconds/)
 assert.equal(await el('#appAudio').inputValue(),'')
 await el('#restartProtocol').selectOption('timeout')
 assert.match(await text('#methodHint'),/partial JSON first/)
 await el('#webElapsed').fill('99')
 await el('#clear').click()
 assert.equal(await el('#webElapsed').inputValue(),'')
 assert.equal(await el('#physical').evaluate(e=>e.open),false)
 assert.equal(await el('#restartProtocol').inputValue(),'fresh')
 assert.ok(await el('#restartProtocol').isHidden())
 assert.equal(await el('.card .data:visible').count(),0)
 const {intel,modeled,receipt}=require('./test_intel223.cjs')
 const multiRestart=receipt([modeled(),modeled(283)])
 await upload('desktop',intel.report,'Captured')
 assert.match(await text('#desktop .shifts'),/Exact restart steps unavailable/)
 await upload('desktop',multiRestart,'Captured')
 const shifts=tab('desktop','.shifts select')
 assert.equal(await shifts.locator('option').count(),2)
 assert.equal(await shifts.locator('option').first().innerText(),'Step 281 · Bar 21')
 assert.match(await text('#desktop .shifts output'),/Wake gap 394\.4 ms · 116\.662 ms late · shifted 128\.662 ms/)
 assert.match(await text('#desktop .shifts output'),/Correction began/)
 assert.equal(await tab('desktop','.shifts dd').first().innerText(),'37500.000 ms')
 await shifts.press('ArrowDown')
 assert.match(await text('#desktop .shifts output'),/No correction/)
 assert.equal(await tab('desktop','.shifts dd').first().innerText(),'37787.500 ms')
 assert.equal(await tab('desktop','.shifts dd').nth(1).innerText(),'37912.100 ms')
 const snapshot={...partial,reason:'snapshot',clocks:full.clocks.slice(0,5),tail:{
    playbackMs:2300,audioClockMs:2120,maxGapMs:31,visible:true,focused:true},after20:[[1000,900],[1000,925]]}
 await upload('chrome',snapshot,'Snapshot')
 assert.match(await text('#chrome .quarters'),/First sustained slowdown · 0\.00–2\.00 s after bar 20 · 91\.3%/)
 assert.match(await text('#chrome .recovery'),/at snapshot/)
 await check('restarts and snapshot')
 const openingClock={...snapshot,clocks:[],before20:[[1000,810],[1000,915]],
   tail:{...snapshot.tail,playbackMs:2240,audioClockMs:1965}}
 delete openingClock.after20
 for(const buffer of ['balanced','playback','interactive']){
   await el('#bufferHint').selectOption(buffer)
   assert.equal(await el('.card .data:visible').count(),0)
   assert.equal(await el('#minuteMatch').isChecked(),false)
   await upload('chrome',{...openingClock,buffer},'Snapshot')
   assert.match(await text('#chrome .quarters'),/First sustained slowdown in bars 1–20 · 0\.00–2\.00 s from start · 86\.3%/)
   assert.ok((await el('#chrome .meta').first().innerText()).toLowerCase().includes(buffer+' request'))
   assert.doesNotMatch(await text('#chrome .quarters'),/No sustained slowdown observed after bar 20/)
 }
 await check('early slowdown')
 await upload('desktop',receipt(),'Captured')
 assert.match(await text('#desktop .shifts output'),/back on the original grid/)
 await el('#clear').click()
 assert.equal(await el('.shifts select').count(),0)
 const recent=JSON.parse(read('workstation/clock-restarts-2.21.json'))
 const gap=recent.find(r=>r.report?.late.some(t=>t.step===2)).report
 await upload('desktop',gap,'Captured')
 assert.match(await text('#desktop .evidence'),/Step 2 appears in 3 late voice entries in bars 1–4/)
 const after=recent.find(r=>r.report?.playbackMs>100000&&r.edition==='2.21').report
 await upload('desktop',after,'Captured')
 assert.ok((await text('#desktop .quarters')).includes(
   'Bars 1–20 · '+ratio(after.clocks.slice(0,5))+' · Bars 21–32 · '+ratio(after.clocks.slice(5))))
 await upload('desktop',recent.find(r=>r.partial).partial,'Timed out')
 assert.match(await text('#desktop .quarters'),/After bar 20 · full comparison unavailable/)
 const recentIntel=JSON.parse(read('workstation/rehearsals-2.21.json'))
 for(const [step,count,bars] of [[187,3,'13–16'],[277,9,'17–20']]){
   const raw=recentIntel.find(r=>r.report.late.some(t=>t.step===step)).report
   await upload('desktop',raw,step===187?'Captured':'Incomplete capture')
   assert.ok((await text('#desktop .evidence')).includes(
     'Step '+step+' appears in '+count+' late voice entries in bars '+bars))
 }
 await check('late voices')
 const archived=JSON.parse(read('workstation/clock-restarts-2.24.json')).find(r=>r.report?.late?.some(e=>e.step===227))
 await upload('desktop',archived.report,'Captured')
 assert.match(await text('#desktop .quarters'),/step 227.*249\.6 ms wake gap.*7 late voices.*-28\.5 ms/)
 assert.match(await text('#desktop .evidence'),/Step 227 appears in 7 late voice entries/)
 await check('stall')
 const step415=JSON.parse(read('workstation/intel-apps-2.20.json')).desktop.find(r=>r.report.late.some(t=>t.step===415))
 await upload('desktop',step415.report,'Captured')
 assert.match(await text('#desktop .evidence'),/Step 415 appears in 4 late voice entries in bars 29–32/)
 // The archived recording does not identify a marker. Add one only to
 // this fixture to exercise the optional 2.25 evidence and reject bad data.
 const unmatched=JSON.parse(read('workstation/mac-browser-2.20.json')).find(r=>r.report?.trace==='unmatched').report
 await upload('desktop',unmatched,'Incomplete capture')
 assert.doesNotMatch(await text('#desktop .evidence'),/First unmatched marker/)
 await upload('desktop',{...unmatched,firstUnmatched:21},'Incomplete capture')
 assert.match(await text('#desktop .evidence'),/First unmatched marker 21 in block 2/)
 const archive=JSON.parse(read('workstation/rehearsals-2.19.json'))
 const arm=archive.find(r=>r.host==='Apple silicon'&&r.report.restarts).report
 await upload('desktop',arm,'Captured')
 const point=(side,n)=>tab(side,'.lag-strip button').nth(n)
 assert.equal(await tab('desktop','.lag-strip button').count(),8)
 assert.match(await text('#desktop .recovery'),/First over 125 ms behind after bar 8.*at end 1749\.4 ms behind/)
 assert.match(await text('#desktop .evidence'),/Step 373 appears in 2 late voice entries/)
 assert.equal(await point('desktop',1).getAttribute('aria-pressed'),'true')
 await point('desktop',6).press('Enter')
 assert.equal(await point('desktop',1).getAttribute('aria-pressed'),'false')
 assert.match(await text('#desktop .recovery output'),/After bar 28 · 1366\.633 ms behind.*304\.7 ms/)
 const slowTail=JSON.parse(read('docs/studio-2.19/Partial-macOS-26-1.json'))
 await upload('chrome',slowTail,'Timed out')
 assert.match(await text('#chrome .recovery'),/at interruption 112004\.1 ms behind/)
 assert.equal(await tab('chrome','.lag-strip button').count(),6)
 await point('chrome',5).press('Space')
 assert.match(await text('#chrome .recovery output'),/Partial block from bar 21 · 112004\.133 ms behind/)
 await check('clock lag')
 const block=lag=>({playbackMs:7500+lag,audioClockMs:7500,maxGapMs:12,visible:true,focused:true})
 const catching={...partial,clocks:[125,.001,0,-50,51].map(block),tail:block(-100)}
 await upload('chrome',catching,'Timed out')
 assert.match(await text('#chrome .recovery'),/First over 125 ms behind after bar 8.*caught up in partial block from bar 21 · 2 delays/)
 assert.equal(await tab('chrome','.lag-strip .behind').count(),3)
 assert.match(await point('chrome',0).getAttribute('aria-label'),/within limit/)
 assert.match(await point('chrome',1).getAttribute('aria-label'),/125\.001 ms behind/)
 await point('chrome',2).click()
 assert.match(await text('#chrome .recovery output'),/still behind.*100\.0%/)
 await point('chrome',3).click()
 assert.match(await text('#chrome .recovery output'),/caught up/)
 await upload('chrome',{...catching,clocks:[],tail:block(-70)},'Timed out')
 assert.equal(await tab('chrome','.lag-strip button').count(),1)
 assert.match(await text('#chrome .recovery output'),/Partial block from bar 1 · 70\.000 ms ahead/)
 await el('#clear').click()
 assert.equal(await el('.lag-strip button').count(),0)
 await upload('chrome',partial,'Timed out')
 assert.equal(await el('#chrome progress').getAttribute('value'),'4')
 assert.match(await text('#chrome .info'),/4\/8/)
 assert.equal(await tab('chrome','tbody').first().locator('tr').count(),3)
 assert.equal(await tab('chrome','tbody').first().locator('tr').nth(0).locator('td').last().innerText(),ratio(partial.clocks))
 assert.match(await tab('chrome','tbody').first().locator('tr').nth(1).innerText(),/0 of 4 blocks/)
 assert.equal(await tab('chrome','.tail td').nth(0).innerText(),fmt(partial.tail.audioClockMs))
 assert.equal(await tab('chrome','.tail td').nth(1).innerText(),fmt(partial.tail.playbackMs))
 await upload('desktop',full,'Captured')
 assert.equal(await el('#desktop progress').getAttribute('value'),'8')
 assert.match(await text('#desktop .evidence'),/160\/160 probes · aligned/)
 assert.match(await text('#desktop .quarters'),/First 15 s .*\nLast 15 s .*\nChange ·/)
 const restart=JSON.parse(read('docs/studio-2.18/Partial-macOS-15-fourth.json'))
 await upload('chrome',restart,'Timed out')
 assert.match(await text('#chrome .quarters'),/Bars 17–24 · 19[.]58%/)
 const mid=JSON.parse(read('docs/studio-2.17/Partial-macOS-15.json'))
 await upload('chrome',mid,'Timed out')
 assert.match(await text('#chrome .quarters'),/Bars 17–24 · 19[.]91%/)
 assert.match(await text('#chrome .quarters'),/Slowest completed block · bars 17–20/)
 const timed=JSON.parse(read('docs/studio-2.16/Partial-macOS-15.json'))
 await upload('chrome',timed,'Timed out')
 assert.match(await text('#chrome .quarters'),/34\.16%.*84\.8 ms longest wake gap\nLast 15 s .*unavailable/)
 assert.match(await title(),/Match the workload/)
 await upload('chrome',partial,'Timed out')
 const clocks={...full,recorder:{frames:2880000,wavFrames:2880000,jumps:42}}
 await upload('desktop',clocks,'Captured')
 assert.match(await text('#desktop .quarters'),/42 worklet clock jumps.*WAV frame count matches/)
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
 const shifted=structuredClone(full)
 shifted.trace='offset'
 shifted.status='incomplete'
 shifted.blocks.forEach(b=>{b.peakMs=null})
 await upload('chrome',shifted,'Incomplete capture')
 assert.match(await text('#chrome .evidence'),/160\/160 probes · offset · Check alignment/)
 await upload('chrome',full,'Captured')
 await upload('desktop',full,'Captured')
 assert.match(await title(),/Identical/)
 const twice=structuredClone(full)
 for(const c of twice.clocks.slice(4))c.playbackMs*=2
 twice.playbackMs=twice.clocks.reduce((n,c)=>n+c.playbackMs,0)
 await upload('desktop',twice,'Captured')
 assert.match(await title(),/Confirm the setup/)
 await el('#minuteMatch').check()
 assert.match(await title(),/Desktop took [0-9.]+ s more/)
 assert.match(await text('#resultText'),/slower/)
 await check('slow')
 await el('#afterCancel summary').click()
 await el('#restartProtocol').selectOption('restart')
 assert.equal(await el('#minuteMatch').isChecked(),false)
 assert.match(await title(),/Confirm the setup/)
 await el('#afterCancel summary').click()
 await el('#minuteMatch').check()
 await upload('desktop',{...twice,rate:44100})
 assert.equal(await el('#minuteMatch').isChecked(),false)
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
 const wrongLog=change=>{
   const r=structuredClone(multiRestart)
   change(r.restartLog)
   return r
 }
 const invalid=[
   {...openingClock,before20:[[2000,2222]]},{...openingClock,before20:[]},{...openingClock,before20:[[1000,800,"text"]]},
   {...openingClock,after20:[]}, {...snapshot,before20:[[1000,700]]},
   wrongLog(l=>l.events[0].step++),wrongLog(l=>l.events[0].gapMs=400),
   wrongLog(l=>l.events[1].dueMs--),wrongLog(l=>l.events[1].recover=true),
   wrongLog(l=>l.events[0].shiftMs='<svg>'),wrongLog(l=>l.endOffsetMs++),
   {...snapshot,after20:[[900,500]]},{...snapshot,after20:[[1000,700]]},
   Buffer.from(JSON.stringify(full).padStart(128*1024+1)),Buffer.alloc(256*1024+1),
   {...full,firstUnmatched:1},...[-1,0,161,'3',1.5,null].map(firstUnmatched=>({...unmatched,firstUnmatched})),
   {...t,reason:'bad'}, {...t,tail:null}, {...t,workload:'wrong'}, {...t,mode:'balanced'},
   {...full,recorder:{...clocks.recorder,jumps:-1}}, {...full,recorder:{...clocks.recorder,wavFrames:9}},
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
 await tab('desktop','.files button').click()
 assert.equal(await el('#desktop input').evaluate(node=>node===document.activeElement),true)
 assert.equal(await el('#desktop tbody tr').count(),0)
 assert.match(await title(),/Chrome/)
 // Four balanced-first/live-first pairs. These local fixtures test parsing
 // and rendering only. No timing result generated here is a measurement.
 await el('#startButton').click()
 assert.equal(await el('#startButton').getAttribute('aria-pressed'),'true')
 assert.equal(await el('#minutePanel').isHidden(),true)
 assert.equal(await el('#startChrome input').isVisible(),true)
 await check('opening empty')
 await el('#deadlineModel summary').click()
 assert.equal(await text('#referenceMargin'),'10.83 ms late')
 assert.equal(await text('#denseMargin'),'9.17 ms to spare')
 await el('#cost').press('Home')
 assert.equal(await text('#referenceMargin'),'24.00 ms to spare')
 await el('#cost').press('End')
 assert.equal(await text('#denseMargin'),'36.00 ms late')
 await el('#measured').click()
 assert.equal(await text('#costMs'),'34.83 ms')
 await check('opening model')
 await upload('startChrome',web,'8 takes aligned')
 await upload('startDesktop',desktop,'8 takes aligned')
 assert.equal(await el('#startDesktop progress').getAttribute('value'),'8')
 assert.equal(await el('#startDesktop select option').count(),8)
 assert.match(await text('#startResult'),/Confirm the setup/)
 await el('#startMatch').check()
 assert.match(await text('#startResult'),/Live ready margin/)
 assert.equal(await tab('startChrome','tbody').first().locator('tr').count(),6)
 assert.equal(await tab('startChrome','details tbody tr').count(),8)
 const cell=async(i,j=0)=>tab('startChrome','tbody').first().locator('tr').nth(i).locator('td').nth(j).innerText()
 assert.equal(await cell(0),'44')
 assert.equal(await cell(0,1),'128')
 for(const [column,key] of ['live','balanced'].entries()){
   const takes=web.map(p=>p[key])
   const offsets=takes.map(t=>t.attackMs.map((v,i)=>Math.abs(v-t.referenceMs[i]-t.medianOffsetMs)))
   assert.equal(await cell(1,column),Math.min(...takes.map(t=>t.markerTrace[0].readyMs)).toFixed(3))
   assert.equal(await cell(2,column),Math.max(...offsets.map(a=>a[0])).toFixed(3))
   assert.equal(await cell(3,column),Math.max(...offsets.flatMap(a=>a.slice(1))).toFixed(3))
   assert.equal(await cell(4,column),String(takes.reduce((n,t)=>n+t.lateVoices,0)))
   assert.equal(await cell(5,column),String(takes.reduce((n,t)=>n+t.restarts,0)))
 }
 await tab('startChrome','summary').click()
 await tab('startDesktop','summary').click()
 await check('opening both')
 await el('#minuteButton').click()
 assert.equal(await el('#startPanel').isHidden(),true)
 assert.equal(await el('#desktop tbody tr').count(),0)
 await el('#startButton').click()
 assert.equal(await el('#startMatch').isChecked(),true)
 await upload('startDesktop',web.map((p,i)=>({...p,edition:desktop[i].edition})))
 assert.match(await text('#startResult'),/Identical/)
 assert.equal(await el('#startMatch').isChecked(),false)
 const change=fn=>{
   const pairs=structuredClone(desktop)
   fn(pairs[0].live,pairs)
   return pairs
 }
 // Keep the observed 19/20 take intact inside a synthetic four-pair envelope.
 const missed=JSON.parse(read('docs/studio-2.15/Hosted-2.14-vs-2.15.json')).find(r=>
   r.edition==='Studio 2.15'&&r.arch==='x64'&&r.platform==='darwin'&&r.browser==='chromium'&&
   r.workload==='sustained'&&r.first==='live'&&r.run===4).live
 const evidence=()=>text('#startDesktop .evidence')
 const absent=change((_,pairs)=>{pairs[3].live=structuredClone(missed)})
 await upload('startDesktop',absent,'Check takes')
 assert.equal(await el('#startDesktop progress').getAttribute('value'),'7')
 assert.match(await text('#startDesktop select option:checked'),/4 · Live · 19\/20 · Incomplete/)
 assert.match(await evidence(),/Probe 2 · WAV window signal · upstream meter unavailable/)
 assert.match(await evidence(),/57 worklet clock jumps · WAV frame count matches recorder/)
 assert.match(await evidence(),/Probe 2 spacing is inconclusive/)
 assert.equal(await el('#startMatch').isVisible(),false)
 const second=absent[3].live.markerTrace[1]
 Object.assign(second,{monitor:{peak:.035,attack:false},windowComplete:true,wavQuietMs:52.1})
 await upload('startDesktop',absent,'Check takes')
 assert.match(await evidence(),/52.1 ms separation .*upstream meter signal without a separate onset/)
 assert.match(await evidence(),/tail could mask probe 2/)
 await check('missing opening')
 await el('#startDesktop select').selectOption('0')
 assert.doesNotMatch(await evidence(),/52.1 ms separation/)
 second.monitor={peak:'<script>',attack:true}
 await upload('startDesktop',absent,'Check takes')
 assert.match(await evidence(),/meter unavailable/)
 assert.equal(await el('#startDesktop .evidence script').count(),0)
 await upload('startDesktop',change(t=>{t.unmatchedMarkers=[1];t.markerTrace[0].attackMs=null}),'Check takes')
 assert.match(await evidence(),/20\/20 attacks · Check marker alignment/)
 const firstWindow=changes=>change(t=>{
   t.unmatchedMarkers=[1]
   Object.assign(t.markerTrace[0],{attackMs:null,windowComplete:true,peak:.04},changes)
 })
 for(const [changes,expected] of [
   [{windowComplete:false},/missing observation cannot establish silence/],
   [{},/separate first attack is unconfirmed/],
   [{peak:0,monitor:{peak:.04,attack:true}},/meter caught an onset/],
   [{peak:.001},/stayed below threshold/]
 ]){
   await upload('startDesktop',firstWindow(changes),'Check takes')
   assert.match(await evidence(),expected)
 }
 await upload('startDesktop',change(t=>{t.rate=44100}),'Mixed rates')
 assert.match(await text('#startResult'),/sample rate/)
 await upload('startDesktop',change(t=>{t.markerTrace[0].readyMs=-1.234;t.lateVoices++}))
 await el('#startMatch').check()
 assert.match(await text('#startResult'),/-1.234 ms/)
 assert.match(await text('#startText'),/missed deadline/)
 assert.equal(await tab('startDesktop','tbody td.issue').count()>=2,true)
 for(const [what,bad] of [
   ['Unavailable',change((_,d)=>{d[0].live={status:'unavailable',reason:'driver offline'}})],
   ['Check trace',change(t=>{t.unmatchedMarkers=[1];t.markerTrace[0].attackMs=null})],
   ['Incomplete',change(t=>{t.status='incomplete'})]
 ]){
   await upload('startDesktop',bad,'Check takes')
   assert.equal(await el('#startMatch').isVisible(),false)
   assert.match(await text('#startResult'),/incomplete/)
   await tab('startDesktop','summary').click()
   assert.match(await text('#startDesktop details'),new RegExp(what))
   assert.equal(await tab('startDesktop','tbody').first().locator('tr').nth(1).locator('td').first().innerText(),'—')
 }
 await check('short incomplete')
 const {fixture}=require('./test_intel225.cjs')
 const stalled=change((_,d)=>{d[0].live={status:'unavailable',
   reason:'Audio timed out. Keep Studio active and try again.',progress:fixture()}})
 await upload('startDesktop',stalled,'Check takes')
 assert.match(await text('#startDesktop .evidence'),/Timeout while scheduling.*2 probes queued.*No attack count/)
 await check('unavailable progress')
 stalled[0].live.progress.probes=3
 await upload('startDesktop',stalled,'Check takes')
 assert.match(await text('#startDesktop .evidence'),/No usable probe trace/)
 const invalidShort=[
   web,full,partial,desktop.slice(0,3),desktop.concat(desktop),Buffer.alloc(512*1024+1),
   change((_,d)=>{d[0].first='live'}),change((_,d)=>{d[0].workload='dense'}),
   change((_,d)=>{d[0].edition='VOLCA REVIVAL  /  Desktop 2.14'}),
   change((_,d)=>{d[0].run=2}),change((_,d)=>{d[0].gapMs=100}),
   change(t=>{t.loadPeak=0}),change(t=>{t.loadVoices++}),
   change(t=>{t.leadMs=24}),change(t=>{t.lateVoices=689}),change(t=>{t.startup.targetMs=60}),
   change(t=>{t.markerTrace[0].readyMs='<a data-marker>'}),change(t=>{t.markerTrace[0].readyMs=10000}),
   change(t=>{t.attackMs[0]+=1}),change(t=>{t.medianOffsetMs+=2}),change(t=>{t.maxResidualMs+=3})
 ]
 for(const file of invalidShort){
   await upload('startDesktop',file,'Check takes')
   assert.match(await text('#startDesktop .warning'),/Previous readings kept/)
   assert.equal(await el('[data-marker]').count(),0)
 }
 await check('short invalid')
 await el('#coldButton').click()
 const coldText=()=>text('#coldWebResult')
 await el('#coldWeb').fill('20 25 181\n45 60 -\n14 - 179,4\n- 50')
 assert.match(await coldText(),/2 of 4 complete pairs/)
 assert.match(await coldText(),/Play 32\.50 ms \/ Record 42\.50 ms/)
 assert.match(await coldText(),/Record − Play \+10\.00 ms/)
 assert.match(await coldText(),/2\/4 observed · median 180\.20 ms/)
 assert.doesNotMatch(await coldText(),/p95/)
 for(const invalid of ['10 20 30 40','10 -1','12 2e6','NaN 42','<span> 20','20 30\n\n5 10']){
   await el('#coldWeb').fill(invalid)
   assert.match(await coldText(),/Check row/)
   assert.doesNotMatch(await coldText(),/Median/)
   assert.equal(await el('#coldWeb').getAttribute('aria-invalid'),'true')
 }
 await el('#coldApp').fill('0 0 -\n- - -')
 assert.match(await text('#coldAppResult'),/1 of 2 complete pairs/)
 assert.match(await text('#coldAppResult'),/0\/2 observed/)
 const series=Array.from({length:20},(_,i)=>[i+1,100-i,150+i].join(' ')).join('\n')
 await el('#coldWeb').fill(series+'\n3 4')
 assert.match(await coldText(),/up to 20 pairs/)
 await el('#coldWeb').fill(series)
 assert.match(await coldText(),/p95 wait · Play 19\.00 ms \/ Record 99\.00 ms/)
 assert.equal(await el('#coldWeb').getAttribute('aria-invalid'),'false')
 await check('cold starts')
 await el('#clear').click()
 assert.equal(await el('#coldWeb').inputValue(),'')
 assert.equal(await el('#coldApp').inputValue(),'')
 await el('#minuteButton').click()
 await page.evaluate(()=>location.hash='cold')
 await el('#coldPanel').waitFor({state:'visible'})
 await el('#coldWeb').fill('1 2 3')
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
 assert.equal(await el('#coldWeb').inputValue(),'')
 await el('#startButton').click()
 await upload('startChrome',web,'8 takes aligned')
 await upload('startDesktop',desktop,'8 takes aligned')
 await el('#startMatch').check()
 await tab('startChrome','button').click()
 assert.match(await text('#startResult'),/One set/)
 assert.equal(await el('#startMatch').isChecked(),false)
 await el('#previewButton').click()
 assert.equal(await el('#previewButton').getAttribute('aria-pressed'),'true')
 const numbers=el('#previewPanel .lead,#previewPanel .wait')
 assert.equal(await numbers.count(),20)
 await numbers.nth(0).fill('44')
 assert.equal(await text('#previewProgress'),'0 of 6 starts recorded')
 for(const [i,v] of [44,33.7,24,0,12,0,44,17,24,18,44,35,24,0,12,0].entries())await numbers.nth(i).fill(String(v))
 assert.equal(await text('#previewProgress'),'6 of 6 starts recorded')
 assert.match(await text('#previewStatus'),/Both apps show the expected/)
 await numbers.nth(3).fill('0.2')
 assert.match(await el('#previewPanel .reading').first().innerText(),/Clock wait after preview · 0\.2 ms/)
 assert.equal(await el('#previewPanel .reading.warn').count(),0)
 assert.match(await text('#previewStatus'),/Optional interruption checks · 2 of 4/)
 const counts=el('#previewPanel .voices'),margins=el('#previewPanel .margin')
 await counts.nth(1).fill('0/11')
 await margins.nth(1).fill('13.5')
 assert.match(await el('#previewPanel .reading').first().innerText(),/Opening step readings · 1 of 5/)
 await counts.nth(6).fill('0/11')
 await margins.nth(6).fill('10.3')
 assert.match(await text('#voiceComparison'),/After preview · Chrome 0\/11 late · minimum 13\.5 ms \/ desktop 0\/11 late · minimum 10\.3 ms/)
 const first=el('#previewPanel .firstMs'),last=el('#previewPanel .lastMs')
 const message=()=>el('#previewPanel .reading').first().innerText()
 await first.nth(1).fill('15')
 assert.match(await message(),/Enter both setup margins/)
 await last.nth(1).fill('12')
 assert.match(await message(),/disagrees with the opening step/)
 await last.nth(1).fill('13.5')
 await first.nth(6).fill('14.8')
 await last.nth(6).fill('11.7')
 assert.match(await text('#voiceComparison'),/First → last · Chrome 15 → 13\.5 ms \/ desktop 14\.8 → 11\.7 ms/)
 await counts.nth(1).fill('1/11')
 await margins.nth(1).fill('-1.4')
 await last.nth(1).fill('-1.4')
 assert.match(await text('#voiceComparison'),/Chrome 15 → -1.4 ms/)
 await first.nth(1).fill('-1.2')
 assert.match(await message(),/disagrees with the opening step/)
 await first.nth(1).fill('15')
 await last.nth(1).fill('13.5')
 await counts.nth(1).fill('0/11')
 await margins.nth(1).fill('13.5')
 await counts.nth(6).fill('0/12')
 assert.match(await text('#voiceComparison'),/Different voice counts/)
 await counts.nth(3).fill('1/12')
 await margins.nth(3).fill('-1.2')
 assert.match(await el('#previewPanel .reading').first().innerText(),/After sleep · 1 of 12 voices late/)
 await margins.nth(3).fill('3')
 assert.match(await el('#previewPanel .reading').first().innerText(),/disagree/)
 await counts.nth(3).fill('20/12')
 assert.match(await el('#previewPanel .reading').first().innerText(),/Check late/)
 await el('#interruptions summary').click()
 await numbers.nth(12).fill('44')
 assert.match(await text('#previewStatus'),/Review the marked/)
 assert.match(await el('#previewPanel .reading').nth(1).innerText(),/Expected 24 ms/)
 await numbers.nth(3).fill('-1')
 assert.equal(await text('#previewProgress'),'5 of 6 starts recorded')
 await check('manual preview')
 await el('#startButton').click()
 assert.equal(await el('#previewPanel').isHidden(),true)
 await page.evaluate(()=>location.hash='preview')
 await el('#previewPanel').waitFor({state:'visible'})
 assert.equal(await numbers.nth(12).inputValue(),'44')
 await el('#sleep summary').click()
 for(const box of await el('#sleep input').all())await box.check()
 assert.equal(await text('#cycles'),'3 of 3 checks marked')
 await check('wake')
 await el('#clear').click()
 assert.equal(await text('#previewProgress'),'0 of 6 starts recorded')
 assert.ok((await el('#previewPanel input').evaluateAll(inputs=>inputs.map(n=>n.value))).every(v=>v===''))
 assert.equal(await text('#voiceComparison'),'')
 assert.equal(await el('input[type=checkbox]:checked').count(),0)
 assert.equal(await el('tbody tr').count(),0)
 await el('#minuteButton').click()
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
 console.log('Intel 2.25 worksheet passed. Matched validators, restart steps and timing, in-progress snapshots, three buffer requests, restart waiting, both sides of bar 20, steps 2, 187, 277 and 415, unmatched markers, cold Record and Play, first and last margins, keyboard navigation, sleep, physical checks, expired reads, '+(invalid.length+invalidShort.length)+' invalid reports, '+widths.length+' widths, no extra requests or web storage.')
}
;(async()=>{
 const browser=await chromium.launch({args:['--mute-audio']})
 try{await tests(await browser.newPage({serviceWorkers:'block'}))}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
