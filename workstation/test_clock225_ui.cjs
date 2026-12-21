// node workstation/test_clock225_ui.cjs studio.html
'use strict'
const {ok,match,deepStrictEqual:eq}=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
const {source,replay}=require('./replay_clock225.cjs')
const {first,partial}=replay()
const complete={...source,stall:partial.stall}
async function main(){
  const target=process.argv[2]||'studio.html'
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',offline:!target.startsWith('https://')})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'requestMIDIAccess',{value(){throw Error('Unexpected MIDI request')}})
    })
    await page.goto(target.startsWith('https://')?target:pathToFileURL(target).href)
    const state=()=>page.evaluate(()=>JSON.stringify([p,localStorage,ports.access,!!ctx,playing]))
    const initial=await state()
    const wait=(key,word)=>page.waitForFunction(([key,word])=>{
      const x=document.querySelector('#tcLong'+key)
      return !x.hidden&&x.textContent.includes(word)
    },[key,word])
    const open=async data=>page.setInputFiles('#tcLongFile',{
      name:'timing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    const download=async key=>{
      const [file]=await Promise.all([page.waitForEvent('download'),page.click('#tcLong'+key)])
      return fs.readFileSync(await file.path(),'utf8')
    }
    for(const key of ['midi','toTest','tcLong summary'])await page.click('#'+key)
    // Reopen the actual archive before injecting any data into a run.
    await open(source)
    await wait('Windows','Scheduling stall')
    const label=await page.textContent('#tcLongWindows')
    match(label,/step 227.*249.6 ms.*7 late voices.*entry 3.5 ms.*least margin -28.5 ms.*grid offset 0 ms/)
    match(label,/No sustained slowdown observed in bars 1–20/)
    match(label,/No sustained slowdown observed after bar 20/)
    ok(!label.includes('Next sounding step'))
    eq(JSON.parse(await download('Save')),source)
    // Deterministic messages exercise the real running UI, cancellation
    // and stale-report separation. No fake wall-clock measurements escape.
    await page.evaluate(input=>{
      window.StudioBenchmark={...StudioBenchmark,rehearse:({onClock,onPartial,signal})=>
        new Promise((resolve,reject)=>{
          const publish=r=>onClock({...r,reason:'running'})
          window.publishNext=()=>publish(input.partial)
          signal.addEventListener('abort',()=>{
            onPartial({...input.partial,reason:'cancelled'})
            reject(Error('Rehearsal cancelled.'))
          },{once:true})
          publish(input.first)
        })}
    },{first,partial})
    await page.click('#tcLongRun')
    await wait('Now','7 late voices')
    ok(await page.locator('#tcLongNow').evaluate(n=>n.classList.contains('tcWarning')))
    ok(!((await page.textContent('#tcLongNow')).includes('Next sounding step')))
    await page.evaluate(()=>publishNext())
    await wait('Now','Next sounding step 228')
    match(await page.textContent('#tcLongNow'),/entry 111.5 ms · least margin 103.5 ms · grid offset 0 ms/)
    await page.click('#tcLongCancel')
    await wait('PartialWindows','7 late voices')
    eq(JSON.parse(await download('PartialSave')),{...partial,reason:'cancelled'})
    await open(complete)
    await wait('Windows','Next sounding step 228')
    eq(await download('Csv'),StudioLongRehearsal.csv(complete))
    await open({...complete,stall:{...complete.stall,step:225}})
    await wait('Status','Cannot open')
    eq(JSON.parse(await download('Save')),complete)
    for(const width of [320,360,434,768,1024]){
      await page.setViewportSize({width,height:820})
      ok(await page.evaluate(()=>$('tcLongWindows').scrollWidth<=$('tcLongWindows').clientWidth+1))
    }
    eq(await state(),initial)
    eq(errors,[])
    console.log('Studio scheduling stall warning passed archived, active, interrupted and recovered-step checks.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
