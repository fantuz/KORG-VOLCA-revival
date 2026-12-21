// node workstation/test_guide221_ui.cjs [URL] [--preview]
// Preview supplies synthetic comparisons in the loopback server only, before
// the packages exist. A release run checks the actual three published files.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const {events,replay415}=require('./test_intel221.cjs')
require('./recorder')
const args=process.argv.slice(2)
const preview=args.includes('--preview'),target=args.find(s=>s!=='--preview')
assert.ok(!target||(!preview&&/^https?:/.test(target)),'Use --preview locally only')
const root=path.resolve(__dirname,'../docs/studio-2.21')
const files=['Hosted-2.20-vs-2.21.json','Repeat-2.20-vs-2.21.json','Rehearsal-2.21.json']
const read=name=>fs.readFileSync(path.join(root,name))
const lockData=require('./lock-controls-2.21.json')
const late=lockData.tests.filter(t=>t.fixture==='late-reader')
assert.equal(late.length,18)
const restarts=require('./clock-restarts-2.21.json')
const hosts=['macos-15','macos-26','macos-15-intel']
assert.equal(restarts.length,24)

function trialCells(host){
  const records=restarts.filter(r=>r.host===host).sort((a,b)=>a.round-b.round)
  assert.deepEqual(records.map(r=>r.round),[1,2,3,4,5,6,7,8])
  assert.equal(new Set(records.map(r=>r.job)).size,1)
  const rows=[]
  for(const edition of ['2.20','2.21'])for(const index of [0,1]){
    const row=[[edition,'Try '+(index+1)]]
    for(const pause of [0,1500]){
      const both=records.filter(r=>r.edition===edition&&r.pauseMs===pause)
      assert.equal(both.length,2)
      const {report,partial}=both[index]
      if(report){
        assert.equal(report.status,'ok')
        assert.ok(Number.isInteger(report.lateVoices))
      }else assert.equal(partial.reason,'timeout')
      const seconds=key=>{
        const ms=report?report[key]:partial.clocks.reduce((sum,c)=>sum+c[key],partial.tail[key])
        return (ms/1000).toFixed(2)
      }
      row.push([report?'Finished':'Timeout',seconds('audioClockMs')+' / '+seconds('playbackMs'),
        report?report.lateVoices+' late':'No count'])
    }
    rows.push(row)
  }
  return rows
}

function demo(){
  return JSON.stringify(['2.20','2.21'].flatMap(edition=>Array.from({length:96},(_,i)=>{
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
  assert.match(await page.locator('[data-page="clocks"]').innerText(),/wait 1\.5 seconds/i)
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
  assert.match(await page.title(),/2\.21/)
  const widths=[320,360,540,768,826,1024,1380]
  for(const width of widths){
    await page.setViewportSize({width,height:900})
    for(const name of ['clocks','rolls','record','upgrade','research']){
      await chapter(name)
      await fits(name)
      if(name==='clocks')for(const host of hosts){
        await select('restartHost',host)
        await fits(host)
        if(width!==widths[0])continue
        const rows=await ref('restartRows').locator('tr').evaluateAll(nodes=>
          nodes.map(tr=>Array.from(tr.cells,c=>Array.from(c.childNodes,n=>n.textContent))))
        assert.deepEqual(rows,trialCells(host),host)
        const finished=column=>rows.filter(r=>r[column][0]==='Finished').length
        assert.ok((await get('restartSummary')).startsWith(
          finished(1)+' of 4 immediate restarts finished. After the pause, '+finished(2)+' of 4 finished.'))
      }
    }
  }
  await nav('clocks').focus()
  await page.keyboard.press('Enter')
  await ref('scenario').waitFor()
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
  for(let phase=0;phase<8;phase++){
    await range('phase',phase)
    const r=replay415({events,phase})
    assert.equal(await get('margin'),r.marginMs.toFixed(3)+' ms remaining')
    assert.ok((await get('entry')).includes(' '+r.entryMs+' ms'))
    assert.equal(r.misses,0)
    assert.equal(r.attacks,160)
  }
  await page.locator('[data-page="rolls"] summary').click()
  for(const [route,times] of [
    ['local',[2116,2263.8125,2411.625,2651.4375,2776.4375,2901.4375,3026.4375]],
    ['send',[2116,2266,2416,2658,2783,2908,3033]]
  ]){
    await select('route',route)
    for(const [i,time] of times.entries()){
      await range('attack',i+1)
      assert.equal(await get('when'),(i===6?'Scene G · Bar 3':'Scene B · Bar 2')+' · '+time+' ms')
    }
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

  await chapter('upgrade')
  assert.equal(await page.locator('a[href$="/runs/'+lockData.run+'/job/'+lockData.job+'"]').count(),1)
  assert.equal(new Set(late.map(r=>[r.package,r.stage,r.fileRole].join('/'))).size,18)
  for(const r of late){
    await select('package',r.package)
    await select('visit',r.stage)
    await select('role',r.fileRole)
    assert.equal(await get('lockFile'),{executable:'VolcaRevivalStudio.exe',editor:'studio.html',metadata:'package.json'}[r.fileRole])
    assert.ok(r.originalIntact&&r.workingProfilePreserved&&r.projectPreserved&&r.retryAfterRefusal)
    if(r.package==='setup'){
      assert.equal(await get('refusal'),'Exit '+r.exitCode)
      assert.deepEqual(r.initial.map(t=>t.decision),['ready','ready','ready'])
      assert.equal(r.final.at(-1).fileRole,r.fileRole)
      assert.deepEqual(r.final.at(-1).codes,Array(9).fill(32))
      assert.equal(await get('reason'),r.final.at(-1).attempts+' sharing violations')
    }else{
      assert.equal(await get('reason'),'Windows error '+r.blocked.winerror)
      assert.equal((await get('arrival')).includes('incoming'),r.blocked.action==='promote')
      assert.equal((await get('consequence')).includes('returns'),r.restoredAfterRetire)
    }
    assert.equal((await get('restored')).includes('rollback succeeds'),r.stage==='rollback')
  }
  await chapter('research')
  for(const model of ['Bass','Keys']){
    await select('model',model)
    assert.match(await get('modelName'),new RegExp('^'+model))
    for(const [key,phrase] of [['correct','main report'],['withdraw','exclude'],['shared','conflict']]){
      await select('revision',key)
      assert.ok((await get('decision')).includes(phrase))
    }
  }
  const baseAsset='https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.21.0/'
  const names=['Volca-Revival-Studio-2.21-portable.zip','Volca-Revival-Studio-2.21.0-windows-x64-setup.exe','Volca-Revival-Studio-2.21.0-windows-x64.zip','Volca-Revival-Studio-2.21.0-macos-arm64.dmg','Volca-Revival-Studio-2.21.0-macos-x64.dmg','volca-revival-studio_2.21.0_amd64.deb','Volca-Revival-Studio-2.21.0-linux-amd64.tar.gz']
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
      for(const [i,edition] of ['Studio 2.20','Studio 2.21'].entries()){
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
  console.log('Studio 2.21 guide passed. Seven widths, 24 measured Mac restarts, four restart traces, eight step 415 offsets, five Record modes, 18 Windows handoffs, both instruments, seven packages and '+(preview?'synthetic comparison preview.':'three byte-checked downloads and both short-take datasets.'))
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
