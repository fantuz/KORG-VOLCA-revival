// node workstation/test_guide222_ui.cjs [URL] [--preview]
// Preview supplies synthetic comparisons in the loopback server only, before
// the packages exist. A release run checks the actual three published files.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const {cases:incidents,replay,verify}=require('./test_intel222.cjs')
require('./recorder')
const args=process.argv.slice(2)
const preview=args.includes('--preview'),target=args.find(s=>s!=='--preview')
assert.ok(!target||(!preview&&/^https?:/.test(target)),'Use --preview locally only')
const root=path.resolve(__dirname,'../docs/studio-2.22')
const files=['Hosted-2.21-vs-2.22.json','Repeat-2.21-vs-2.22.json','Rehearsal-2.22.json']
const read=name=>fs.readFileSync(path.join(root,name))
const lockData=require('./lock-controls-2.22.json')
const late=lockData.tests.filter(t=>t.fixture==='promotion-reader')
const occupied=lockData.tests.filter(t=>t.fixture==='occupied-promotion')
assert.equal(late.length,18)
assert.equal(occupied.length,3)
const restarts=require('./clock-restarts-2.22.json')
const factors=require('./record-factors-2.22.json')
const clicks=require('./cold-order-2.22.json')
assert.equal(clicks.length,1280)
const intel=require('./intel-replay-2.22.json')
const hosts=['macos-15','macos-26','macos-15-intel']
assert.equal(restarts.length,36)
assert.equal(restarts.filter(t=>t.report?.status==='ok').length,35)
const auto=restarts.filter(r=>r.intervention==='auto')
assert.equal(auto.length,6)
assert.ok(auto.every(t=>t.report?.status==='ok'&&t.report.lateVoices===0))
assert.equal((Math.max(...auto.map(x=>x.recovery.finalMs))/1000).toFixed(2),'3.51')
assert.equal(factors.length,640)

function trialCells(host,unit){
  const records=restarts.filter(r=>r.host===host).sort((a,b)=>a.round-b.round)
  assert.deepEqual(records.map(r=>r.round),Array.from({length:12},(_,i)=>i+1))
  assert.equal(new Set(records.map(r=>r.job)).size,1)
  const rows=[]
  for(const method of ['direct',0,500,1000,1500,'auto']){
    const label=typeof method==='number'?method.toLocaleString('en-US')+' ms':method==='direct'?'Fresh':'Auto'
    const row=[[label]]
    const both=records.filter(r=>(r.intervention==='controlled'?r.pauseMs:r.intervention)===method)
    assert.equal(both.length,2)
    for(const r of both){
      const {report,partial}=r
      const reason=report?(report.status==='ok'?'Aligned':'Incomplete'):(partial.reason==='timeout'?'Timeout':'Stopped')
      const {clocks,tail}=report??partial
      const sum=(items,key)=>items.reduce((s,t)=>s+t[key],0)
      const seconds=key=>((report?report[key]:sum(clocks,key)+(tail?.[key]??0))/1000).toFixed(2)
      const speed=(start,end)=>{
        if(clocks.length<end)return '—'
        const blocks=clocks.slice(start,end),elapsed=sum(blocks,'playbackMs')
        return elapsed?(sum(blocks,'audioClockMs')*100/elapsed).toFixed(1)+'%':'—'
      }
      if(unit==='lag'){
        const take=report||partial
        const recovery=StudioLongRehearsal.clockRecovery(take)
        assert.deepEqual(recovery,r.recovery)
        row.push([reason,recovery.peakMs.toFixed(1),recovery.finalMs.toFixed(1)])
      }
      if(unit==='tail')row.push([reason,speed(0,5),speed(5,8)])
      if(unit==='gap')row.push([reason,r.gapMs===null?'—':r.gapMs.toFixed(1)+' ms',r.requestMs.toFixed(1)+' ms'])
      if(unit==='duration')row.push([reason,seconds('audioClockMs')+' / '+seconds('playbackMs'),
        report?report.lateVoices+' late':'No count'])
    }
    rows.push(row)
  }
  return rows
}

function demo(){
  return JSON.stringify(['2.21','2.22'].flatMap(edition=>Array.from({length:96},(_,i)=>{
    const t={status:'ok',traceCheck:{state:'aligned'},maxResidualMs:i/100,lateVoices:i%3,maxGapMs:i+1}
    const [platform,arch]=['darwin-x64','darwin-arm64','win32-x64','linux-x64'][i%4].split('-')
    return {format:'studio-timing/1',edition:'Studio '+edition,platform,arch,
      browser:i%8<4?'electron':'chromium',balanced:t,[i<20?'stage':'live']:t}
  })))
}

let server
async function address(){
  if(target)return target
  const allowed=new Set(['index.html',...(preview?[]:files)])
  server=http.createServer((req,res)=>{
    const name=req.url==='/guide/'?'index.html':req.url.slice(7)
    if(req.method!=='GET'||!req.url.startsWith('/guide/')||!allowed.has(name)){
      res.writeHead(404);res.end();return
    }
    res.setHeader('Content-Type',name==='index.html'?'text/html; charset=utf-8':'application/json')
    res.end(read(name))
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  return 'http://127.0.0.1:'+server.address().port+'/guide/'
}

async function check(page,url){
  const base=new URL(url),allowed=new Set([base.href,...files.map(name=>new URL(name,base).href)])
  const errors=[]
  const ref=id=>page.locator('#'+id)
  const get=id=>ref(id).textContent()
  const range=(id,value)=>ref(id).fill(String(value))
  const select=(id,value)=>ref(id).selectOption(value)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!allowed.has(r.url())||r.method()!=='GET')errors.push(r.url())})
  await page.addInitScript(()=>{
    window.guideRequests=0
    Object.defineProperty(navigator,'requestMIDIAccess',{value(){window.guideRequests++}})
    Object.defineProperty(window,'AudioContext',{value:class{constructor(){window.guideRequests++}}})
  })
  const response=await page.goto(base.href+'#clocks')
  assert.match(await page.locator('[data-page="clocks"]').innerText(),/allows 1\.5 seconds/i)
  assert.ok(response.ok())
  const nav=name=>page.locator('nav a[href="#'+name+'"]')
  const chapter=async name=>{
    await nav(name).click()
    await page.locator('[data-page="'+name+'"]:visible').waitFor()
    assert.equal(await nav(name).getAttribute('aria-current'),'page')
    assert.equal(await page.locator('article:visible').count(),1)
  }
  const fits=async label=>{
    const [w,s]=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth])
    assert.ok(s<=w+1,label+' at '+w+' expanded to '+s)
  }
  assert.match(await page.title(),/2\.22/)
  assert.match(await get('trialOverview'),/35 of 36 captures aligned/)
  assert.match(await get('trialOverview'),/six automatic restarts finished with no late voices/)
  assert.match(await get('trialOverview'),/3\.51 seconds behind/)
  const widths=[320,360,540,768,826,1024,1380]
  for(const width of widths){
    await page.setViewportSize({width,height:900})
    for(const name of ['clocks','rolls','record','upgrade','research']){
      await chapter(name)
      await fits(name)
      if(name==='record'){
        await ref('factorDetails').locator('summary').click()
        await fits('expanded baseline')
        await ref('factorDetails').locator('summary').click()
      }
      if(name==='clocks')for(const host of hosts){
        await select('restartHost',host)
        const observation=await get('restartFinding')
        if(host==='macos-26')assert.match(observation,/31\.12 seconds of audio/)
        if(host==='macos-15')assert.match(observation,/41\.4% of real time/)
        if(host==='macos-15-intel')assert.match(observation,/within 105 ms/)
        for(const unit of ['duration','tail','gap','lag']){
          await select('restartUnit',unit)
          await fits(host+' '+unit)
          if(width!==widths[0])continue
          const rows=await ref('restartRows').locator('tr').evaluateAll(nodes=>
            nodes.map(tr=>Array.from(tr.cells,c=>Array.from(c.childNodes,n=>n.textContent))))
          assert.deepEqual(rows,trialCells(host,unit),host+' '+unit)
          const trials=restarts.filter(r=>r.host===host&&r.report)
          assert.equal(await get('restartSummary'),trials.length+' of 12 captures finished. '+
            trials.filter(r=>r.report.status==='ok').length+' matched all markers.')
        }
      }
    }
  }
  await nav('clocks').focus()
  await page.keyboard.press('Enter')
  await ref('scenario').waitFor()
  const delay=StudioLongRehearsal.retryDelay('MacIntel')
  for(const elapsed of [0,500,1450,1500,1550,2000]){
    await range('retryTime',elapsed)
    const left=Math.max(0,delay-elapsed)
    assert.equal(await get('leftTime'),left+' ms left')
    assert.equal(await get('usedTime'),Math.min(delay,elapsed)+' ms counted')
    assert.equal(await ref('cancelRetry').isDisabled(),!left)
    assert.equal(await ref('afterRetry').isVisible(),true)
    if(!left){
      assert.equal(await ref('cancelRetry').isChecked(),false)
      assert.match(await get('pauseTitle'),/now/)
      continue
    }
    assert.equal(await get('pauseTitle'),'Wait '+left+' ms')
    await ref('cancelRetry').check()
    assert.equal(await get('pauseTitle'),'Canceled')
    assert.equal(await ref('afterRetry').isVisible(),false)
    assert.equal(await ref('noClock').isVisible(),true)
    if(elapsed<1450)await ref('cancelRetry').uncheck()
  }
  const cases={
    running:[[0,0],[8,4],[16,8],[24,12]],
    jump:[[0,0],[8,20],[16,20],[24,20]],
    frozen:[[0,1000],[1000,1000],[5000,1000],[10000,1000]],
    resume:[[0,0],[8,8],[16,8,true],[24,17],[32,21]]
  }
  for(const [key,points] of Object.entries(cases)){
    await select('scenario',key)
    const ctx={currentTime:points[0][1]/1000,state:'running'}
    const gate=StudioLongRehearsal.restartGate(ctx,0)
    for(const [i,[ms,time,suspended]] of points.entries()){
      ctx.currentTime=time/1000
      ctx.state=suspended?'suspended':'running'
      await range('position',i)
      if(ms>=10000){
        assert.throws(()=>gate(ms),/Audio clock stopped/)
        assert.equal(await get('status'),'Stopped')
        continue
      }
      const stats=gate(ms)
      assert.equal(await get('advances'),String(stats.advances))
      assert.equal(await get('clockProgress'),stats.audioClockMs+' ms')
      assert.equal(await get('status'),stats.ready?'Ready':'Waiting')
    }
  }
  for(const audioClockMs of [874,875,876,1000]){
    await range('block',audioClockMs)
    const expected=StudioLongRehearsal.slowClock({tail:{audioClockMs,playbackMs:1000}})
    assert.equal((await get('warning')).includes('Slow audio clock'),expected)
  }
  await page.locator('[data-page="clocks"] summary').click()
  for(let block=1;block<=8;block++)for(const marker of [block*20-19,block*20]){
    await range('marker',marker)
    assert.equal(await get('locationText'),'Block '+block+' · Bars '+(4*block-3)+'–'+4*block)
  }

  await chapter('rolls')
  const deadlines=edition=>intel.filter(t=>t.edition==='Volca Revival Studio '+edition&&t.case==='deadline')
  const archived=deadlines('2.21'),candidate=deadlines('2.22')
  assert.deepEqual([archived.length,candidate.length],[6,6])
  for(const [i,incident] of incidents.entries()){
    await select('incident',{index:i})
    const r=replay(incident)
    verify(r,false)
    const {marginMs:prior,misses}=archived[i]
    verify(archived[i],true)
    assert.deepEqual(candidate[i],{edition:'Volca Revival Studio 2.22',case:'deadline',...r})
    const text=ms=>Math.abs(ms).toFixed(3)+(ms<0?' ms late':' ms left')
    assert.equal(await get('priorMargin'),text(prior))
    assert.equal(await get('currentMargin'),text(r.marginMs))
    assert.equal(await ref('priorMeasure').evaluate(el=>el.classList.contains('miss')),prior<0)
    assert.match(await get('margin'),misses?new RegExp(misses+' → 0 across '+r.voices):/Both schedules/)
    assert.ok((await get('entry')).includes(r.entryMs.toFixed(3)+' ms'))
  }
  await page.locator('[data-page="rolls"] summary').click()
  for(const route of ['local','midi','overdub','scene']){
    await select('route',route)
    const edit=intel.find(t=>t.edition==='Volca Revival Studio 2.22'&&t.case==='edit'&&t.mode===route)
    assert.equal(await get('windows'),edit.windows.join(' · ')+' ms')
    if(route==='midi')assert.deepEqual([edit.notes,edit.clocks.length],[[149],6])
    if(route==='local')assert.deepEqual([edit.decision,edit.chordDecision],['Queued','Queued'])
  }
  await chapter('record')
  for(const kind of ['cold','playing','follow','missing','quiet']){
    await select('take',kind)
    for(const n of [0,127,128,240]){
      if(kind!=='quiet')await range('silence',n)
      const signal=kind==='quiet'?null:{sample:n,frame:kind==='missing'?null:4800+n,armFrame:4800,armMs:20}
      const r=TakeRecorder.openingEvidence(signal,48000)
      const expected={observed:'First audio ≈ '+Math.round(r.ms)+' ms',unobserved:'Audio present · onset unconfirmed',
        quiet:'No signal detected',unavailable:'Audio present · clock unavailable'}
      assert.equal(await get('onset'),['playing','follow'].includes(kind)?'No timing label':expected[r.state])
    }
  }
  assert.ok(await ref('silence').isDisabled())

  const hostsWithClicks=['Apple silicon 15','Apple silicon 26','Intel 15','Windows']
  const coldVersion=edition=>'Volca Revival Studio '+edition
  const extract=(host,button,version)=>{
    const rows=clicks.filter(r=>r.host===host&&r.measurement.button===button&&r.edition===version)
    assert.equal(rows.length,80)
    for(const {measurement:m} of rows){
      assert.equal(m.edition,coldVersion(version))
      assert.deepEqual([m.status,m.opening.late,m.opening.voices],['observed',0,12])
      if(button==='Record')assert.equal(m.wav.deltaFrames,0)
    }
    return rows.map(r=>r.measurement.audioMs).sort((a,b)=>a-b)
  }
  const embedded=await page.evaluate(()=>coldStarts)
  const summary=await ref('coldPanel').innerText()
  assert.match(summary,/19\.35 ms sooner on Intel/)
  assert.match(summary,/12\.55 ms sooner on Apple silicon with macOS 26/)
  assert.match(summary,/95th percentile rose by 17\.20 ms and the maximum by 190\.40 ms/)
  assert.match(summary,/1\.45 ms later on Apple silicon with macOS 15 and 0\.05 ms later on Windows/)
  for(const host of hostsWithClicks)for(const button of ['Play','Record']){
    await select('coldHost',host);await select('coldButton',button)
    const v=['2.21','2.22'].map(edition=>extract(host,button,edition))
    const offset=button==='Play'?0:2
    assert.deepEqual(embedded[host].slice(offset,offset+2),v)
    const stats=v.map(a=>[(a[39]+a[40])/2,a[Math.ceil(.95*a.length)-1],a.at(-1)])
    if(button==='Record'){
      const deltas=stats[0].map((v,i)=>+(stats[1][i]-v).toFixed(2))
      assert.equal(deltas[0],{'Apple silicon 15':1.45,'Apple silicon 26':-12.55,'Intel 15':-19.35,Windows:.05}[host])
      if(host==='Apple silicon 26')assert.deepEqual(deltas.slice(1),[17.2,190.4])
    }
    const cells=await ref('coldStats').locator('tr').evaluateAll(rows=>
      rows.map(row=>Array.from(row.cells,cell=>cell.textContent).slice(1)))
    assert.deepEqual(cells,[0,1,2].map(i=>stats.map(r=>r[i].toFixed(3))))
    for(const [i,v0] of stats[0].entries()){
      const shift=stats[1][i]-v0
      const expected=Math.abs(shift).toFixed(3)+' ms '+(shift>0?'later':'sooner')
      assert.ok((await get(i?'tailShift':'centerShift')).includes(expected))
    }
    for(const n of [1,40,41,76,80]){
      await range('rank',n)
      assert.equal(await get('rankText'),n+' / 80')
      assert.equal(await get('rankPrior'),'2.21 · '+v[0][n-1].toFixed(3)+' ms')
      assert.equal(await get('rankCurrent'),'2.22 · '+v[1][n-1].toFixed(3)+' ms')
      for(const [i,id] of ['rankOldDot','rankNewDot'].entries()){
        assert.equal(Number(await ref(id).getAttribute('cy')),240-v[i][n-1]/3)
      }
    }
  }
  await ref('factorDetails').locator('summary').click()
  await ref('factorPanel').waitFor()
  for(const host of ['15','26'])for(const writer of [0,1])for(const opening of [0,2]){
    await select('recordHost',host);await select('writer',String(writer));await select('opening',String(opening))
    const group=factors.filter(r=>r.host==='Apple silicon '+host&&r.arm===writer+opening)
    assert.equal(group.length,80)
    for(const {measurement:m} of group){
      assert.equal(m.status,'observed')
      assert.equal(m.edition,'Volca Revival Studio 2.21')
      assert.equal(m.wav.writer.duringSetup,!!writer)
      assert.equal(m.preparation.phase,opening?'setup':'clock-wait')
    }
    const median=fn=>{
      const a=group.map(r=>fn(r.measurement)).sort((a,b)=>a-b)
      return ((a[39]+a[40])/2).toFixed(2)
    }
    assert.equal(await get('firstMedian'),median(m=>m.audioMs)+' ms to first audio')
    assert.ok((await get('waitMedian')).includes(median(m=>m.clock.waitMs)+' ms'))
    const {run,measurement:{polls}}=group[0]
    assert.equal(await get('sampleRun'),'RUN '+run)
    assert.equal(await ref('poll').getAttribute('max'),String(polls.length))
    for(const [i,[wall,audio]] of polls.entries()){
      await range('poll',i+1)
      assert.equal(await get('sampleTime'),wall.toFixed(1)+' ms elapsed · '+audio.toFixed(1)+' ms audio')
      assert.equal(Number(await ref('sampleDot').getAttribute('cx')),8+484*wall/polls.at(-1)[0])
    }
  }

  await chapter('upgrade')
  assert.equal(await page.locator('a[href$="/runs/'+lockData.run+'/job/'+lockData.job+'"]').count(),1)
  assert.equal(new Set(late.map(r=>[r.package,r.stage,r.fileRole].join('/'))).size,18)
  for(const r of late){
    await select('package',r.package)
    await select('visit',r.stage)
    await select('role',r.fileRole)
    assert.equal(await get('lockFile'),{executable:'VolcaRevivalStudio.exe',editor:'studio.html',metadata:'package.json'}[r.fileRole])
    assert.ok(r.finalReady&&r.workingProfilePreserved&&r.projectPreserved&&r.retryAfterRefusal)
    assert.equal(r.restoredSha256,r.rollbackSha256)
    assert.equal(await get('rollbackTitle'),r.originalIntact?'Original intact':'Destination changed')
    assert.equal(await get('reason'),'Windows error '+r.readerCode)
    if(r.package==='setup'){
      assert.equal(await get('refusal'),'Exit '+r.exitCode)
      const done=Object.values(r.placement).filter(state=>state==='complete').length
      assert.match(await get('consequence'),[/first file/,/replaced the executable/,/both the executable and the editor/][done])
    }else{
      assert.equal(r.placement.action,'blocked')
      assert.equal(await get('refusal'),'Swap blocked')
    }
    assert.ok((await get('restored')).includes('fresh '+r.stage+' completes'))
  }
  for(const r of occupied){
    await select('package','occupied')
    await select('visit',r.stage)
    assert.ok(await ref('role').isDisabled())
    assert.ok(r.destinationPreserved&&r.candidatePreserved&&r.retiredSha256===r.rollbackSha256)
    assert.match(await get('rollbackTitle'),/Three folders kept separate/)
    assert.match(await get('restored'),/without replacing/)
  }
  await chapter('research')
  for(const model of ['Bass','Keys']){
    await select('model',model)
    assert.match(await get('modelName'),new RegExp('^'+model))
    for(const [state,prefix] of [['omitted',1],['reordered',0],['diverged',0],['extended',2],['identical',2]]){
      await select('revision',state)
      assert.equal(await get('decision'),(prefix<2?'Conflict':'History preserved')+' · '+state)
      assert.ok((await get('evidence')).startsWith(prefix+' of 2 match'))
    }
  }
  const baseAsset='https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.22.0/'
  const names=['Volca-Revival-Studio-2.22-portable.zip','Volca-Revival-Studio-2.22.0-windows-x64-setup.exe','Volca-Revival-Studio-2.22.0-windows-x64.zip','Volca-Revival-Studio-2.22.0-macos-arm64.dmg','Volca-Revival-Studio-2.22.0-macos-x64.dmg','volca-revival-studio_2.22.0_amd64.deb','Volca-Revival-Studio-2.22.0-linux-amd64.tar.gz']
  for(const [index,name] of names.entries()){
    await select('platform',{index})
    assert.equal(await ref('download').getAttribute('href'),baseAsset+name)
  }
  assert.equal(await page.locator('a[href="'+baseAsset+'SHA256SUMS.txt"]').count(),1)
  const links=page.locator('#studies a[download]')
  assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),files)
  if(!preview){
    for(const [i,name] of files.entries()){
      const [saved]=await Promise.all([page.waitForEvent('download'),links.nth(i).click()])
      assert.equal(saved.suggestedFilename(),name)
      assert.ok(fs.readFileSync(await saved.path()).equals(read(name)),'Published bytes differ for '+name)
    }
    StudioLongRehearsal.review(JSON.parse(read(files[2])))
  }else{
    for(const name of files.slice(0,2))await page.route('**/'+name,r=>r.fulfill({contentType:'application/json',body:demo()}))
  }
  await page.setViewportSize({width:320,height:820})
  for(const round of [0,1]){
    await select('round',String(round))
    assert.ok(await ref('results').isHidden())
    await ref('loadStudy').click()
    await ref('results').waitFor()
    const runs=JSON.parse(preview?demo():read(files[round]))
    for(const [mode,machine,player] of [
      ['balanced','all','all'],['stage','all','all'],['live','all','all'],['live','darwin-x64','chromium'],
      ['live','darwin-x64','electron'],['balanced','darwin-arm64','all'],['stage','win32-x64','chromium'],
      ['live','linux-x64','electron']
    ]){
      await select('mode',mode)
      await select('machine',machine)
      await select('player',player)
      const rows=await ref('results').locator('tbody tr').evaluateAll(nodes=>nodes.map(n=>Array.from(n.cells,c=>c.textContent)))
      for(const [i,edition] of ['Studio 2.21','Studio 2.22'].entries()){
        const takes=runs.filter(t=>t.edition===edition&&t[mode]&&(machine==='all'||machine===[t.platform,t.arch].join('-'))
          &&(player==='all'||player===t.browser)).map(t=>t[mode])
        assert.ok(takes.length)
        const complete=takes.filter(t=>t.status==='ok')
        const aligned=complete.filter(t=>t.traceCheck?.state==='aligned')
        const late=takes.filter(t=>Number.isInteger(t.lateVoices)),missing=takes.length-late.length
        const peaks=aligned.map(t=>t.maxResidualMs).filter(Number.isFinite)
        const gaps=takes.map(t=>t.maxGapMs).filter(Number.isFinite)
        assert.deepEqual(rows.map(row=>row[i+1]),[String(takes.length),String(complete.length),String(aligned.length),
          late.length?late.reduce((n,t)=>n+t.lateVoices,0)+(missing?' ('+missing+' unknown)':''):'—',
          peaks.length?Math.max(...peaks).toFixed(3)+' ms':'—',gaps.length?Math.max(...gaps).toFixed(1)+' ms':'—'])
      }
      await fits(mode)
    }
  }
  await page.route('**/'+files[1],r=>r.fulfill({body:'[]',contentType:'application/json'}))
  await ref('loadStudy').click()
  await page.waitForFunction(()=>!document.getElementById('loadStudy').disabled)
  assert.ok(await ref('results').isHidden())
  assert.match(await get('loaded'),/Unable to read/)
  assert.equal(await page.evaluate(()=>window.guideRequests),0)
  assert.deepEqual(errors,[])
  console.log('Studio 2.22 guide passed. Seven widths, '+restarts.length+' measured Mac starts, four restart traces, six Intel incidents, 1,280 cold starts, eight Apple silicon controls, five Record modes, 21 Windows handoffs, both instruments, seven packages and '+(preview?'synthetic comparison preview.':'three byte-checked downloads and both short-take datasets.'))
}

async function main(){
  const url=await address()
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:true})
    await check(page,url)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.close())
