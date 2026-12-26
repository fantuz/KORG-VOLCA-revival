// node workstation/test_stable_web.cjs studio.html [https://.../] [--browser=all]
// Auto skips missing binaries only. CI can require a specific engine and --require-audio.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium,firefox,webkit}=require('playwright')
const example=fs.readFileSync(path.join(__dirname,'../docs/Evening.set.json'))
const requireAudio=process.argv.includes('--require-audio')

async function check(browser,target){
  const web=target.startsWith('https://')
  const url=web?target:pathToFileURL(path.resolve(target)).href
  const page=await browser.newPage({viewport:{width:1280,height:920},serviceWorkers:'block'})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  await page.addInitScript(()=>{
    window.midiRequests=0
    Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{
      window.midiRequests++
      throw Error('Unexpected MIDI request')
    }})
  })
  const click=s=>page.locator(s).click()
  const open=async(name,buffer,mimeType)=>{
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('#open')])
    await chooser.setFiles({name,buffer,mimeType})
  }
  const download=async selector=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(selector)])
    return fs.readFileSync(await file.path())
  }
  const matches=async expected=>assert.deepEqual(JSON.parse(await download('#save')),expected)
  try{
    const response=await page.goto(url)
    if(web)assert.ok(response.ok(),response.statusText())
    const audio=await page.evaluate(()=>({
      realtime:typeof AudioContext==='function',offline:typeof OfflineAudioContext==='function',
      worklet:typeof AudioWorkletNode==='function'
    }))
    console.log('Web Audio capabilities',audio)
    const warning=page.locator('#audioWarning')
    assert.equal(await warning.isVisible(),!audio.realtime||!audio.offline,'Web Audio warning')
    let bytes=example
    if(web){
      const project='https://github.com/fantuz/KORG-VOLCA-revival'
      assert.equal(await page.locator('#projectHub').getAttribute('href'),project)
      assert.equal(await page.locator('#stableRelease').getAttribute('href'),project+'/releases/latest')
      const links=await page.evaluate(()=>{
        const open=window.open,click=HTMLAnchorElement.prototype.click
        const result={}
        try{
          window.open=url=>{result.desktop=url}
          HTMLAnchorElement.prototype.click=function(){result.portable=this.download}
          document.getElementById('desktop').click()
          document.getElementById('portable').click()
        }finally{
          window.open=open
          HTMLAnchorElement.prototype.click=click
        }
        return result
      })
      const version=(await page.locator('#edition').textContent()).match(/Web (\d+\.\d+(?:\.\d+)?)/)[1]
      assert.equal(links.desktop,project+'/releases/latest')
      assert.equal(links.portable,'Volca-Revival-Studio-'+version+'.html')
      const file=await page.request.get(new URL('Evening.set.json',url).href)
      assert.ok(file.ok(),file.statusText())
      bytes=await file.body()
      assert.ok(bytes.equals(example),'Hosted set differs from the repository')
    }
    const songs=JSON.parse(bytes).projects
    assert.equal(await page.locator('#grid .part').count(),23)
    await open('Evening.set.json',bytes,'application/json')
    await page.waitForSelector('#sets[open] #setRows li:nth-child(3)')
    assert.deepEqual(await page.locator('#setRows strong').allTextContents(),songs.map(s=>s.name))
    await page.setViewportSize({width:360,height:780})
    for(const selector of ['#sets','#setRows'])
      assert.ok(await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth),selector)
    await click('#setRows li:nth-child(2) .setLoad')
    for(const view of ['late','mix','early']){
      await click('.pages [data-view="'+view+'"]')
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow in '+view)
    }
    await page.setViewportSize({width:1280,height:920})
    const song=songs[1]
    await matches(song)
    await click('[aria-label="Inspect step 1"]')
    await page.fill('#velocity','83')
    await page.locator('#velocity').blur()
    await click('#undo')
    await matches(song)
    await click('#redo')
    song.scenes[0][0].steps[0].velocity=83
    await matches(song)
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    await page.reload()
    await matches(song)
    await click('#midi')
    await page.selectOption('#device','fm2')
    assert.match(await page.textContent('#preflight'),/16 steps/)
    await page.selectOption('#map','bridge')
    assert.equal(await page.inputValue('#inputChannel'),'2')
    await click('#toTest')
    await page.selectOption('#latencyMode','live')
    assert.match(await page.textContent('#timingStatus'),/Live/)
    await click('#toFiles')
    const midi=await download('#saveMidi')
    assert.equal(midi.toString('ascii',0,4),'MThd')
    await click('#io .close')
    await click('#new')
    assert.equal(await page.inputValue('#title'),'Untitled')
    await open('Cloud-Atlas.mid',midi,'audio/midi')
    await page.waitForFunction(name=>document.querySelector('#title').value===name,song.name)
    await matches(song)
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    assert.deepEqual(errors,[])
    console.log('PASS',target,'· Evening set, mobile, edit, undo/redo, reload, MIDI')
    // OfflineAudioContext only. No real-time audio output, microphone or MIDI device.
    if(requireAudio)assert.ok(audio.realtime&&audio.offline,'Web Audio contexts are unavailable')
    if(!audio.offline){
      console.log('SKIP stereo WAV · OfflineAudioContext is unavailable in this browser')
      return
    }
    await click('#bounce')
    await click('#renderAudio')
    await page.waitForFunction(()=>!document.querySelector('#renderAudio').disabled)
    assert.equal(await page.locator('#files a').count(),1,await page.textContent('#progress'))
    const wav=await download('#files a')
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    assert.equal(wav.readUInt16LE(22),2)
    assert.equal(wav.readUInt32LE(24),44100)
    assert.equal(wav.readUInt16LE(34),16)
    assert.equal(wav.length-44,4*295470) // 4.7 s + 2 s tail at 44.1 kHz, stereo PCM16
    assert.ok(wav.subarray(44).some(Boolean),'Silent mix')
    assert.equal(await page.evaluate(()=>window.midiRequests),0)
    assert.deepEqual(errors,[])
    console.log('PASS stereo WAV · 295470 frames with non-silent samples')
    // Also exercise the warning on browsers that normally provide both APIs.
    if(audio.realtime){
      for(const [api,expected] of [['AudioContext',/playback/i],['OfflineAudioContext',/WAV/i]]){
        const stub=await page.addInitScript(key=>Object.defineProperty(window,key,{value:undefined}),api)
        await page.reload()
        await stub.dispose()
        assert.ok(await warning.isVisible(),'Missing warning for '+api)
        assert.match(await warning.textContent(),expected)
        assert.equal(await page.evaluate(()=>window.midiRequests),0)
      }
      assert.deepEqual(errors,[])
      console.log('PASS Web Audio warning for each missing context')
    }
  }finally{await page.close()}
}

async function main(){
  const args=process.argv.slice(2)
  const choice=args.find(s=>s.startsWith('--browser='))?.slice(10)||process.env.STUDIO_BROWSER||'auto'
  const targets=args.filter(s=>!s.startsWith('--browser=')&&s!=='--require-audio')
  if(!targets.length)targets.push(path.join(__dirname,'../studio.html'))
  const engines={chromium,firefox,webkit,chrome:chromium,msedge:chromium}
  const names=choice==='all'?['chromium','firefox','webkit']:choice==='auto'?Object.keys(engines):[choice]
  let passed=0
  for(const name of names){
    const engine=engines[name]
    if(!engine)throw Error('Unknown browser '+name)
    const options=engine===chromium?{args:['--mute-audio'],channel:name==='chromium'?undefined:name}:{}
    let browser
    try{browser=await engine.launch(options)}
    catch(error){
      if(choice!=='auto'||!/executable doesn't exist|distribution .* is not found/i.test(error.message))throw error
      console.log('SKIP',name,'· browser unavailable')
      continue
    }
    try{
      console.log(name,browser.version())
      for(const target of targets)await check(browser,target)
      passed++
    }finally{await browser.close()}
  }
  assert.ok(passed,'Install a Playwright browser, Chrome or Edge.')
}
main().catch(error=>{console.error(error);process.exitCode=1})
