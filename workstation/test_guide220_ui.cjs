// node workstation/test_guide220_ui.cjs [URL]
// --preview checks the guide while current measurements are still pending.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {chromium}=require('playwright')
for(const module of ['project','benchmark','long_rehearsal','recorder'])require('./'+module)
const options=process.argv.slice(2)
const target=options.find(x=>!x.startsWith('--'))||'docs/studio-2.20/index.html'
let url=/^https?:/.test(target)?target:pathToFileURL(target).href
const base='https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.20.0/'
const assets=["Volca-Revival-Studio-2.20-portable.zip","Volca-Revival-Studio-2.20.0-windows-x64-setup.exe","Volca-Revival-Studio-2.20.0-windows-x64.zip","Volca-Revival-Studio-2.20.0-macos-arm64.dmg","Volca-Revival-Studio-2.20.0-macos-x64.dmg","volca-revival-studio_2.20.0_amd64.deb","Volca-Revival-Studio-2.20.0-linux-amd64.tar.gz","SHA256SUMS.txt"]
const root='docs/studio-2.20/'
const guide=fs.readFileSync(root+'index.html','utf8')
const studies=Array.from(guide.slice(guide.indexOf('<section id="studies"'),guide.indexOf('<section id="downloads"')).matchAll(/<a\s+href="([^"]+\.json)"[^>]*download/g),match=>match[1])
const fixture=name=>JSON.parse(fs.readFileSync('workstation/'+name+'.json','utf8'))
const opening=fixture('opening-restart-2.19').filter(row=>row.edition.endsWith('2.19'))
const immediate=fixture('clock-restarts-2.19')
const archived=fixture('clock-restarts-2.18')
const transitions=fixture('lock-controls-2.19').tests.filter(t=>t.fixture==='transition')
const onlyGuide=options.includes('--preview')
const archive=fs.readFileSync('docs/studio-2.19/index.html','utf8')
const previous=Array.from(archive.slice(archive.indexOf('<section id="studies"'),archive.indexOf('<section id="downloads"')).matchAll(/<a\s+href="([^"]+\.json)"[^>]*download/g),m=>m[1].startsWith('../')?m[1]:'../studio-2.19/'+m[1])
assert.equal(previous.length,21)
const rehearsals={mac26a:'../studio-2.19/Partial-macOS-26-1.json',mac26b:'../studio-2.19/Partial-macOS-26-2.json',windows:'../studio-2.19/Rehearsal-2.19.json'}
const latest={macDense:'Partial-macOS-26-1.json',macRetry:'Partial-macOS-26-2.json',rerun3:'Partial-macOS-26-3.json',macQuiet:'Reference-macOS-26-1.json'}
assert.deepEqual(studies,['Hosted-2.19-vs-2.20.json','Repeat-2.19-vs-2.20.json','Rehearsal-2.20.json',...Object.values(latest),...previous])
const downloads=onlyGuide?studies.slice(3):studies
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
async function verifyMac(page,layout){
  const chart=page.locator('#macChart')
  assert.ok(await chart.isVisible())
  const ratio=group=>{
    const n=group.reduce((v,t)=>v+t.playbackMs,0)
    return n?(100*group.reduce((v,t)=>v+t.audioClockMs,0)/n).toFixed(1)+'%':'—'
  }
  const systems={'macos-15':'macOS 15 · Apple silicon','macos-26':'macOS 26 · Apple silicon','macos-15-intel':'macOS 15 · Intel'}
  const cells=page.locator('#macRows tr'),buttons=page.locator('#macBlocks button'),capture=page.locator('#macCapture')
  assert.equal(await cells.count(),4)
  assert.equal(await buttons.count(),8)
  assert.equal(await page.locator('#macPair').inputValue(),'2.19')
  assert.equal(await page.locator('#macCPU').inputValue(),systems['macos-15'])
  assert.equal(await capture.innerText(),'Incomplete · 160 attacks · unmatched timing · 364 recorder jumps')
  for(const [before,after] of [['2.18','2.19'],['2.17','2.18']]){
    const runs=fixture('mac-browser-'+after)
    assert.equal(runs.length,12)
    await page.selectOption('#macPair',after)
    assert.ok((await page.locator('#macData').getAttribute('href')).endsWith('/mac-browser-'+after+'.json'))
    for(const [host,label] of Object.entries(systems)){
      await page.selectOption('#macCPU',label)
      const setups=[[before,'shell'],[after,'shell'],[before,'window'],[after,'window']]
      for(const [i,[edition,launch]] of setups.entries()){
        const {report}=runs.find(r=>r.host===host&&r.edition===edition&&r.launch===launch)
        const row=cells.nth(i)
        await row.locator('input').check()
        const mode=launch==='shell'?'Headless':'Window'
        assert.equal(await page.locator('#macTitle').innerText(),'Studio '+edition+' '+mode)
        assert.equal(await capture.innerText(),(report.status==='ok'?'Complete':'Incomplete')+' · '+report.attacks+' attacks · '+report.trace+' timing · '+report.recorder.jumps+' recorder jumps')
        assert.equal(await capture.evaluate(el=>el.classList.contains('wait')),report.status!=='ok')
        const {clocks}=report
        for(const j of [0,1]){
          const group=clocks.slice(j*4,j*4+4)
          assert.equal(await row.locator('td').nth(j).innerText(),group.length===4?ratio(group):'—')
        }
        for(let n=0;n<8;n++){
          const c=clocks[n]
          assert.equal(await buttons.nth(n).locator('b').innerText(),c?ratio([c]):'—')
        }
        await buttons.nth(0).click()
        await page.keyboard.press('End')
        const detail=await page.locator('#macReadout').innerText()
        assert.match(detail,/Bars 29–32/)
        assert.equal(detail.includes('No full block'),clocks.length<8)
        await layout('host '+host+edition+mode)
      }
    }
  }
  await page.selectOption('#macPair','2.19')
  await page.selectOption('#macCPU',systems['macos-15'])
  assert.equal(await capture.innerText(),'Incomplete · 160 attacks · unmatched timing · 364 recorder jumps')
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
  assert.equal(await page.locator('#downloads h2').textContent(),'Get Studio 2.20')
  const json=await links('#studies a[download][href$=".json"]')
  assert.deepEqual(json.toSorted(),studies.toSorted())
  assert.equal(await page.locator('header .launch').getAttribute('href'),'../')
  assert.equal(await page.locator('#studies a[href$="results-2.20.md"]').count(),1)
  const item=selector=>page.locator(selector)
  const text=selector=>item(selector).innerText()
  const wait=key=>page.waitForFunction(k=>document.querySelector('article:not([hidden])')?.dataset.page===k,key)
  const go=async key=>{
    await item('nav a[href="#'+key+'"]').click()
    await wait(key)
    assert.equal(await page.locator('article:visible').count(),1)
    assert.equal(await page.locator('nav a[aria-current=page]').getAttribute('href'),'#'+key)
  }
  assert.equal(await item('article:visible').getAttribute('data-page'),'edits')
  assert.equal(await item('header a:not(.launch)').getAttribute('href'),base.replace('/download/','/tag/').slice(0,-1))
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
  await wait('edits')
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
  await page.selectOption('#clockPath','recover')
  const replay=[0,0,0,0,300,-150,-55,0].map(ms=>({playbackMs:7500+ms,audioClockMs:7500}))
  for(let n=1;n<=8;n++){
    const r=StudioLongRehearsal.clockRecovery({clocks:replay.slice(0,n)})
    await move('complete',n)
    assert.equal(await item('#blocks .miss').count(),r.points.filter(p=>p.lagMs>125).length)
    assert.equal(await item('#take').evaluate(e=>e.classList.contains('wait')),r.behind)
    const duration=await text('#duration')
    if(r.peakMs)assert.ok(duration.includes('current delay '+r.finalMs+' ms, peak '+r.peakMs+' ms'))
    if(r.caughtUp)assert.ok(duration.includes('Caught up after bar '+r.caughtUp.lastBar))
    await layout('recovered clock '+n)
  }
  await page.selectOption('#clockPath','slow')
  assert.match(await text('#ratio'),/85.7%/)
  const samples=[-1,0,127,128,240,300]
  assert.equal(await item('#pulseCase option').count(),samples.length)
  for(const sample of samples){
    // Same clock anchor and right-channel pulse as test_onset220_ui.cjs.
    const signal=sample<0?null:{sample,frame:sample===240?null:4800+sample,armFrame:4800,armMs:20}
    const t=TakeRecorder.openingEvidence(signal,48000)
    const label={quiet:'No signal detected',unobserved:'Audio present · onset unconfirmed',
      observed:'First audio ≈ '+Math.round(t.ms)+' ms',unavailable:'Audio present · clock unavailable'}
    await page.selectOption('#pulseCase',String(sample))
    assert.equal(await text('#pulseTitle'),sample===300?'No timing label':label[t.state])
    assert.ok((await text('#pulseDetail')).length>25)
    await layout('first signal '+sample)
  }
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
  await verifyMac(page,layout)
  assert.equal(opening.length,9)
  assert.equal(await item('#restartCase option').count(),opening.length)
  for(const row of opening){
    await page.selectOption('#restartCase',row.scenario)
    const decision=row.restart?.action||'outside rule'
    const onset=row.onsetMs===null?'no local onset':'onset at '+row.onsetMs+' ms'
    assert.equal((await text('#restartAction')).toLowerCase(),decision+' · '+onset)
    assert.ok((await text('#restartSound')).length>10)
    await layout('opening '+row.scenario)
  }
  await go('edits')
  const scenes=fixture('scenes-2.20')
  assert.equal(await item('#proofCase').inputValue(),'twice')
  assert.equal(scenes.length,10)
  assert.equal(await item('#proofCase option').count(),5)
  for(const scenario of new Set(scenes.map(t=>t.scenario))){
    const pair=scenes.filter(t=>t.scenario===scenario)
    assert.deepEqual(pair.map(t=>t.edition),['Volca Revival Studio 2.19','Volca Revival Studio 2.20'])
    await page.selectOption('#proofCase',scenario)
    assert.equal(await text('#proofCue'),'2.20 cue · '+pair[1].requested)
    for(const source of ['audio','midi']){
      await item('#sceneProof button[data-source="'+source+'"]').click()
      assert.equal(await item('#sceneProof button[aria-pressed=true]').getAttribute('data-source'),source)
      for(const [i,{ticks,notes,attacks}] of pair.entries()){
        const track=item('#sceneTracks .track').nth(i)
        const starts=source==='audio'?attacks:notes.map(n=>n[1])
        assert.equal(await track.locator('strong').innerText(),'G at '+starts.at(-1)+' ms')
        assert.equal(await track.locator('.rail .arrival').count(),1)
        const markers=await track.locator('.rail b').allInnerTexts()
        assert.deepEqual(markers,notes.map(([n])=>n===64?'G':n>=48?'C':'B'))
        for(const [selector,values] of [['b',starts],['i',source==='audio'?[]:ticks.filter(t=>t>=200&&t<=1000)]]){
          const plotted=await track.locator('.rail '+selector).evaluateAll(m=>m.map(n=>200+8*parseFloat(n.style.left)))
          assert.equal(plotted.length,values.length)
          values.forEach((v,j)=>assert.ok(Math.abs(plotted[j]-v)<.001))
        }
      }
      await layout('scene '+scenario+' '+source)
    }
  }
  for(const lead of [420,360,10]){
    await page.selectOption('#launchTime',String(lead))
    for(const [key,read] of [['Normal',32],['Slow',383]]){
      assert.ok((await text('#launch'+key)).endsWith(lead>read?'A → C → C':'A → B → C'))
      assert.equal(await text('#cue'+key),lead>read?'Scene C · Bar 02 · Queued · Replaced B':'Scene C · Bar 03 · Queued · B already scheduled for bar 02')
    }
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
  const phases=fixture('phase-2.20')
  assert.equal(phases.length,4)
  for(const step of [373,281]){
    const [prior,current]=phases.filter(t=>t.plan.step===step)
    await page.selectOption('#phaseCase',String(step))
    assert.ok((await text('#phaseSource')).includes(step===373?'Apple silicon':'unknown'))
    assert.equal(await text('#phaseWhen'),'2.20 rejoins the beat at step '+current.settled)
    assert.equal(await text('#phaseEnd'),'Last marker · 2.19 was '+prior.finalResidualMs+' ms late. 2.20 was '+Math.abs(current.finalResidualMs)+' ms early.')
    for(let i=0;i<8;i++){
      await move('phaseStep',i+1)
      assert.equal(await text('#phaseRange'),(4*i+1)+'–'+(4*i+4))
      const detail=await text('#phasePeak')
      const peaks=await item('#phaseBars .picked i').evaluateAll(m=>m.map(n=>1.25*parseFloat(n.style.getPropertyValue('--peak'))))
      for(const [j,row] of [prior,current].entries()){
        assert.ok(detail.includes(row.blockPeaksMs[i].toFixed(3)+' ms'))
        assert.ok(Math.abs(peaks[j]-row.blockPeaksMs[i])<.001)
      }
      await layout('phase '+step+' '+i)
    }
  }
  const canceled=[...immediate,...archived]
  assert.equal(immediate.length,8)
  assert.equal(archived.length,8)
  assert.equal(immediate.filter(t=>t.report).length,7)
  assert.equal(await text('#cancelTrial option:checked'),'2.19 · 23 parts · forward')
  assert.equal(await text('#cancelTitle'),'Timed out · 24.50% of real time')
  assert.equal(await item('#cancelTrial optgroup').count(),2)
  assert.equal(await item('#cancelTrial option').count(),canceled.length)
  assert.equal(await item('#cancelPanel a[href="intel.html#afterCancel"]').count(),1)
  for(const [i,trial] of canceled.entries()){
    await page.selectOption('#cancelTrial',String(i))
    const context=trial.history.contexts[1], report=trial.report||trial.partial
    const blocks=report.clocks.concat(report.tail||[])
    const elapsed=blocks.reduce((t,b)=>t+b.playbackMs,0)
    const audio=blocks.reduce((t,b)=>t+b.audioClockMs,0)
    if(i<immediate.length){
      const old=trial.history.contexts[0]
      const label=[trial.edition,trial.workload==='dense'?'23 parts':'Probes',trial.order].join(' · ')
      assert.equal(await text('#cancelTrial option:checked'),label)
      assert.equal(await text('#cancelContext'),'The previous audio context closed '+(old.closed-trial.history.cancel).toFixed(1)+' ms after Cancel. Studio began opening the next one '+(context.at-old.closed).toFixed(1)+' ms later.')
    }else{
      assert.equal(await text('#cancelTrial option:checked'),(i+1-immediate.length)+' · '+trial.order+' · '+(trial.delay?'2 s':'immediate'))
      assert.match(await text('#cancelContext'),trial.delay?/two seconds/:/without a deliberate pause/)
    }
    assert.equal(await item('#cancelResult').evaluate(el=>el.classList.contains('wait')),!!trial.partial)
    assert.equal(await text('#cancelTitle'),(trial.report?'Finished':'Timed out')+' · '+(100*audio/elapsed).toFixed(2)+'% of real time')
    assert.equal(await text('#cancelSummary'),'First clock progress after '+(context.progress-context.at).toFixed(1)+' ms. Audio advanced '+(audio/1000).toFixed(2)+' s in '+(elapsed/1000).toFixed(2)+' s.')
    await layout('restart '+i)
  }
  assert.equal(await item('[href$="/milestone/41"]').count(),1)
  const archiveClocks={
    again:'../studio-2.18/Partial-macOS-15-retry.json',current:'../studio-2.18/Partial-macOS-15.json',
    third:'../studio-2.18/Partial-macOS-15-third.json',fourth:'../studio-2.18/Partial-macOS-15-fourth.json',
    full:'../studio-2.17/Rehearsal-2.17.json',retry:'../studio-2.17/Partial-macOS-15-retry.json',partial:'../studio-2.17/Partial-macOS-15.json'
  }
  assert.equal(await item('#windowRun').inputValue(),'macDense')
  assert.equal(await item('#windowRun option').count(),Object.keys({...latest,...rehearsals,...archiveClocks}).length)
  const macTrials=fixture('incomplete-rehearsals-2.20')
  for(const [key,name] of Object.entries({...latest,...rehearsals,...archiveClocks})){
    const report=JSON.parse(fs.readFileSync(path.join(root,name)))
    const {clocks,workload,reason,mode}=report
    await page.selectOption('#windowRun',key)
    assert.equal(await item('#windowTotal').isVisible(),key in latest)
    if(key in latest){
      const macTrial=macTrials[key.startsWith('rerun')?Number(key.slice(5))-1:key==='macRetry'?1:0]
      const partial=key!=='macQuiet'
      assert.deepEqual(report,partial?macTrial.partial:macTrial.quiet)
      assert.deepEqual([mode,workload,reason],[partial?macTrial.partial.mode:'live',partial?macTrial.partial.workload:'reference',partial?'timeout':undefined])
      const checked=partial?StudioLongRehearsal.reviewPartial(report):StudioLongRehearsal.review(report)
      const t=StudioLongRehearsal.clockRecovery(checked)
      const points=partial?[...clocks,report.tail]:clocks
      const elapsed=points.reduce((sum,c)=>sum+c.playbackMs,0),audio=points.reduce((sum,c)=>sum+c.audioClockMs,0)
      assert.equal(await text('#windowSource'),macTrial.os+' · '+(workload==='dense'?'23 parts':'Probes only'))
      assert.equal(await text('#windowRate'),(partial?'Interrupted':'Completed')+' · '+(100*audio/elapsed).toFixed(2)+'% of real time')
      assert.equal(await text('#windowLag'),(audio/1000).toFixed(2)+' s of audio in '+(elapsed/1000).toFixed(2)+' s. Delay first exceeded 125 ms after bar '+t.first.lastBar+
        '. Peak delay '+(t.peakMs/1000).toFixed(3)+' s. Final delay '+(t.finalMs/1000).toFixed(3)+' s.')
      assert.match(await text('#windowFinish'),partial?/16 complete bars.*bar 17.*No verified recording/:/32 bars completed.*160 attacks matched/)
      assert.equal(await item('#windowDownload').getAttribute('href'),name)
      assert.equal(await item('#windowDownload').getAttribute('download'),'')
    }else if(key in rehearsals){
      const win=key==='windows'
      assert.deepEqual([mode,workload,reason],['live',win?'dense':'reference',win?undefined:'timeout'])
      assert.equal(await text('#windowSource'),win?'Local Windows · 23 parts · Complete minute':'macOS 26 · Apple silicon · Probes only · Partial clock')
    }else assert.equal(await text('#windowSource'),'Archived trial')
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
  const controls=fixture('lock-controls-2.20').tests
  const portable=controls.find(r=>r.fixture==='portable-handoff')
  const reserved=controls.find(r=>r.fixture==='reserved-during-metadata')
  assert.deepEqual(portable.secondReaderCodes,Array(41).fill(32))
  assert.deepEqual([portable.refusal,portable.originalIntact,portable.workingProfilePreserved,portable.retryAfterRefusal],['refused',true,true,true])
  assert.equal(portable.snapshotSha256,portable.restoredSha256)
  assert.equal(portable.releaseTargetMs,4250)
  assert.deepEqual(portable.gate[0].codes,Array(21).fill(32))
  assert.deepEqual(portable.followup[0].codes,[...Array(9).fill(32),0])
  assert.deepEqual([reserved.exitCode,reserved.originalIntact,reserved.decisions[2].attempts],[7,true,9])
  assert.equal(await item('#conflict').inputValue(),'again')
  const roles=['executable','editor','metadata']
  for(const [name,codes,expected] of [
    ['busy',portable.gate.map(t=>t.codes.at(-1)),'2,000 ms'],
    ['free',[portable.followup[0].codes.at(-1)],'4,500 ms'],
    ['again',[portable.secondReaderCodes.at(-1)],'41 sharing violations'],
    ['retry',[],'matching digests'],
    ['during',[reserved.during.executable,reserved.during.editor,reserved.decisions[2].winerror],'nine failed metadata'],
    ['after',roles.map(role=>reserved.after[role]),'code 7']
  ]){
    await page.selectOption('#conflict',name)
    assert.deepEqual(await item('#accessRow td').allInnerTexts(),roles.map((_,i)=>codes[i]==null?'—':codes[i]===32?'Busy · 32':'Open'))
    assert.ok((await text('#handoffLab .reading')).includes(expected))
    await layout('reader '+name)
  }
  assert.equal(transitions.length,9)
  assert.equal(await item('#lockGrid button').count(),transitions.length)
  for(const trial of transitions){
    assert.ok(trial.projectPreserved)
    const decision=trial.decisions.find(d=>d.fileRole===trial.fileRole)
    const button=item('#lockGrid button[data-trial="'+trial.stage+'-'+trial.fileRole+'"]')
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),'true')
    assert.equal(await item('#lockGrid button[aria-pressed=true]').count(),1)
    assert.equal(await button.innerText(),trial.readerMs===null?'Held':trial.readerMs+' ms')
    assert.ok((await text('#lockTitle')).toLowerCase().endsWith(decision.decision))
    const detail=await text('#lockDetail')
    if(trial.exitCode)assert.ok(detail.includes(decision.attempts+' sharing violations (exit '+trial.exitCode+')')&&trial.retryAfterRefusal)
    else assert.ok(detail.includes(trial.readerMs+' ms')&&detail.includes('attempt '+decision.attempts))
    await layout('lock '+trial.stage+' '+trial.fileRole)
  }
  const rollback=fixture('windows-rollback-2.19').events
  const [initial,editor,metadata,followup]=rollback.filter(r=>r.stage==='rollback'&&['exit-read','exit-followup'].includes(r.phase))
  assert.deepEqual([initial.version,initial.fileRole,followup.fileRole],['2.18.0','executable','executable'])
  assert.deepEqual([initial.observerDelayMs,followup.observerDelayMs],[3,3])
  assert.deepEqual(initial.codes,Array(21).fill(32))
  assert.deepEqual([editor.codes,metadata.codes],[[0],[0]])
  assert.deepEqual(followup.codes,[32,32,32,32,32,32,32,32,0])
  assert.equal(rollback.at(-1).state,'failed')
  assert.equal(await item('#readTrial').inputValue(),'portable')
  assert.equal(await text('#recheckTime'),'4,500 ms · Exclusive read succeeded')
  const ms=n=>n.toLocaleString('en-US')+' ms'
  for(const [key,times] of [['rollback',[initial.samplesMs.at(-1),...followup.samplesMs]],['control',[2016,2266,2516,2766,3016]],['portable',[portable.gate[0].samplesMs.at(-1),...portable.followup[0].samplesMs]]]){
    await page.selectOption('#readTrial',key)
    assert.equal(await item('#recheck').inputValue(),String(times.length-1))
    assert.equal(await text('#recheckStart'),ms(times[0]))
    assert.equal(await text('#recheckEnd'),ms(times.at(-1)))
    assert.match(await text('#readContext'),key==='rollback'?/cannot identify the holder/:key==='control'?/deliberately held/:/4,250 ms/)
    for(const [i,t] of times.entries()){
      await move('recheck',i)
      const available=i===times.length-1
      assert.equal(await text('#recheckTime'),ms(t)+' · '+(available?'Exclusive read succeeded':'Sharing error 32'))
      assert.equal(await text('#recheckFailure'),'Initial result · failed at '+ms(times[0]))
      const detail=await text('#recheckDetail')
      assert.equal(detail.includes(ms(t+3)+' after Electron exited'),key==='rollback')
      if(available)assert.ok(detail.includes(ms(times[i-1])))
      await layout('Windows '+key+' '+t)
    }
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
  console.log('Studio 2.20 guide passed across 320, 360, 768, 1024, 1380 px. Scene and phase replays, six WAV cases, cumulative clock, opening restart, scene deadlines, Mac cancellations, Windows portable and Setup locks, range gaps, deep links, zoom and keyboard passed. '+downloads.length+' verified downloads'+(onlyGuide?' in preview.':'.'))
 }finally{await browser.close()}
}
run().finally(()=>{preview?.close()}).catch(e=>{console.error(e);process.exitCode=1})
