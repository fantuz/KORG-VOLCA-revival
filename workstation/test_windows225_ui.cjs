// node workstation/test_windows225_ui.cjs [published URL]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {recovery,run,recoveryJob}=require('./lock-controls-2.25.json')

async function check(browser){
  const published=process.argv[2]
  const file=path.resolve(__dirname,'../docs/studio-2.25/windows.html')
  const target=published||pathToFileURL(file).href
  const page=await browser.newPage({offline:!published,serviceWorkers:'block'})
  page.setDefaultTimeout(5000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>requests.push(r.url()))
  const response=await page.goto(target)
  if(published)ok(response.ok())
  eq(await page.title(),'Windows recovery · Volca Revival Studio 2.25')
  eq(await page.locator('input,form,iframe').count(),0)
  eq(await page.locator('.pick [aria-pressed=true]').getAttribute('id'),'metadata')
  eq(await page.locator('.steps button').count(),6)
  eq(recovery.length,2)
  const links=await page.locator('a').evaluateAll(list=>list.map(a=>a.getAttribute('href')))
  const repo='https://github.com/fantuz/KORG-VOLCA-revival'
  for(const href of ['./','../',repo+'/actions/runs/'+run+'/job/'+recoveryJob,
    repo+'/actions/runs/50856289554/job/156966015386',repo+'/actions/runs/50855858117/job/156964495292',repo+'/releases/tag/studio-v2.25.0',
    repo+'/blob/main/workstation/lock-controls-2.25.json',
    repo+'/blob/main/desktop/install_check.md#windows-recovery-without-the-launcher'])
    ok(links.includes(href),href)
  await page.locator('#failed summary').press('Space')
  match(await page.locator('#failed').innerText(),/sharing violation 32/)
  await page.locator('#cut').press('Enter')
  eq(await page.locator('.steps button').nth(4).getAttribute('aria-pressed'),'true')
  ok(await page.evaluate(()=>document.activeElement===document.querySelectorAll('.steps button')[4]))
  const widths=[320,360,414,540,541,760,900,901,1080,1440]
  for(const width of widths){
    await page.setViewportSize({width,height:780})
    await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true))
    for(const row of recovery){
      const scenario=page.locator('#'+row.fileRole)
      const edition=row.edition==='setup'?'Setup installer':'Portable ZIP'
      await scenario.press('Enter')
      eq(await scenario.getAttribute('aria-pressed'),'true')
      eq(await page.locator('.pick [aria-pressed=true]').count(),1)
      const cut=row.profileInterruption
      eq(await page.locator('.route strong').allTextContents(),[row.drives.working,row.drives.snapshot,row.drives.restored])
      for(const v of row.observed){
        const ms=Math.max(...[...v.files,...v.follow].map(r=>r.samplesMs.at(-1)))
        ok((await page.locator('#observer').textContent()).includes(ms+' ms'))
      }
      const latency=Math.max(...row.exitReads.map(r=>r.samplesMs.at(-1)))
      ok((await page.locator('#exit').textContent()).includes(latency+' ms after checking began'))
      for(const i of [0,1,2,3,4,5]){
        const control=page.locator('.steps button').nth(i)
        await control.press('Space')
        eq(await control.getAttribute('aria-pressed'),'true')
        eq(await page.locator('.steps [aria-pressed=true]').count(),1)
        eq(await page.locator('#back').isDisabled(),i===0)
        eq(await page.locator('#position').textContent(),'0'+(i+1)+' / 06 · '+edition)
        const display=await page.locator('#items').innerText()
        const locked=row.refusal==='reader'
        if(i===0){
          match(display,/Saved performance/)
          match(display,row.registeredPathChecked?/Registered install path/:/Windows portable ZIP/)
          match(await page.locator('#description').innerText(),/embedded score and checksum/)
        }
        if(i===1){
          match(display,/Launcher missing/)
          match(display,locked?/Editor/:/Metadata/)
        }
        if(i===2){
          match(display,locked?/Reader blocked the editor/:/Existing contents retained/)
          if(locked)ok((await page.locator('#description').innerText()).includes('violation '+row.readerCode))
        }
        if(i===3){
          ok(display.includes('Only '+row.interruptedProjectBytes+' bytes copied'))
          match(display,/Kept as \.partial/)
          match(display,/refused to reuse/)
        }
        if(i===4){
          match(display,/No executable copied/)
          match(display,/Verification and reuse both refused/)
          ok(display.includes('Only '+cut.copiedBytes+' bytes of the selected file'))
          const text=await page.locator('#description').textContent()
          ok(text.includes(cut.sourceBytes.toLocaleString('en-US')+'-byte '+cut.store))
        }
        if(i===5){
          match(display,/Draft and checkpoint matched/)
          ok(display.includes('All '+row.reopened.samples+' samples reopened'))
        }
        const expected=[row.snapshot.sha256,row.snapshot.project]
        if(i>=2)expected.push(row.refusedSha256)
        if(i>=3)expected.push(row.partialSha256)
        if(i>=4)expected.push(cut.sha256,cut.project)
        if(i===5)expected.push(row.restoredSha256,row.reopened.project,row.reopened.draft,row.reopened.checkpoint)
        eq(await page.locator('#digests dd').allTextContents(),expected)
        eq(await page.evaluate(()=>document.documentElement.scrollWidth),width)
        eq(await page.evaluate(()=>[...document.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth)),true)
      }
      await page.locator('#forward').press('Enter')
      ok(await page.locator('#back').isDisabled())
      await page.locator('#forward').press('Enter')
      await page.locator('#back').press('Enter')
      eq(await page.evaluate(()=>document.activeElement===document.querySelector('.steps button')),true)
    }
  }
  if(!published){
    const fs=require('node:fs')
    const folder=path.resolve(__dirname,'../build/guide225')
    fs.mkdirSync(folder,{recursive:true})
    for(const width of [375,1320]){
      await page.setViewportSize({width,height:920})
      await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=false))
      await page.locator('#cut').press('Enter')
      await page.screenshot({path:path.join(folder,'windows-'+width+'.png'),fullPage:true})
    }
  }
  eq(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
  eq(requests,[target])
  eq(errors,[])
  console.log('Windows recovery walkthrough passed. Setup and ZIP, twelve states, separate volumes, project and profile interruptions, failed test disclosure, digest comparisons, keyboard controls, ten widths, no extra requests or web storage.')
}

chromium.launch().then(async browser=>{
  try{await check(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
