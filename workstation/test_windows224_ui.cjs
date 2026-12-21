// node workstation/test_windows224_ui.cjs [published URL]
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {recovery,run,recoveryJob}=require('./lock-controls-2.24.json')

async function check(browser){
  const published=process.argv[2]
  const file=path.resolve(__dirname,'../docs/studio-2.24/windows.html')
  const target=published||pathToFileURL(file).href
  const page=await browser.newPage({offline:!published,serviceWorkers:'block'})
  page.setDefaultTimeout(5000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>requests.push(r.url()))
  const response=await page.goto(target)
  if(published)ok(response.ok())
  eq(await page.title(),'Windows recovery · Volca Revival Studio 2.24')
  eq(await page.locator('input,form,iframe').count(),0)
  eq(await page.locator('.pick [aria-pressed=true]').getAttribute('id'),'metadata')
  eq(await page.locator('.steps button').count(),5)
  eq(recovery.length,2)
  const links=await page.locator('a').evaluateAll(list=>list.map(a=>a.getAttribute('href')))
  const repo='https://github.com/fantuz/KORG-VOLCA-revival'
  for(const href of ['./','../',repo+'/actions/runs/'+run+'/job/'+recoveryJob,
    repo+'/actions/runs/50802221933/job/156778959274',repo+'/releases/tag/studio-v2.24.0',
    repo+'/blob/main/workstation/lock-controls-2.24.json',
    repo+'/blob/main/desktop/install_check.md#windows-recovery-without-the-launcher'])
    ok(links.includes(href),href)
  await page.locator('#failed summary').press('Space')
  match(await page.locator('#failed').innerText(),/error 17/)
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
      for(const i of [0,1,2,3,4]){
        const control=page.locator('.steps button').nth(i)
        await control.press('Space')
        eq(await control.getAttribute('aria-pressed'),'true')
        eq(await page.locator('.steps [aria-pressed=true]').count(),1)
        eq(await page.locator('#back').isDisabled(),i===0)
        eq(await page.locator('#position').textContent(),'0'+(i+1)+' / 05 · '+edition)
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
          match(display,/Draft and checkpoint matched/)
          ok(display.includes('All '+row.reopened.samples+' samples reopened'))
        }
        const expected=[row.snapshot.sha256,row.snapshot.project]
        if(i>=2)expected.push(row.refusedSha256)
        if(i>=3)expected.push(row.partialSha256)
        if(i===4)expected.push(row.restoredSha256,row.reopened.project)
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
  eq(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
  eq(requests,[target])
  eq(errors,[])
  console.log('Windows recovery walkthrough passed. Setup and ZIP, ten states, interrupted copy, failed test disclosure, digest comparisons, keyboard controls, ten widths, no extra requests or web storage.')
}

chromium.launch().then(async browser=>{
  try{await check(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
