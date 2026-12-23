// node monotribe/test_calibration_ui.cjs [exact URL to monotribe.html]
// Fake ports and invented offset reports, in an isolated browser profile.
'use strict'
const {chromium}=require('playwright')
const {deepStrictEqual:eq,ok,match}=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const {readFile}=require('node:fs/promises')

const fixture={
  format:'monotribe-offset/1',physical_restore:'unverified',synthetic:null,same_timebase:true,
  reference_port:'OUT',observed_port:'OUT',reference_events:16,observed_events:16,matched_events:16,
  median_us:4000,jitter_mad_us:100,p95_abs_deviation_us:100,max_abs_deviation_us:100,
  drift_us:0,outliers:0,reasons:[],suggested_offset_ms:-4
}

async function check(browser,url){
  const page=await browser.newPage({offline:!url,serviceWorkers:'block',acceptDownloads:true})
  const errors=[]
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack)})
  page.setDefaultTimeout(8000)
  await page.addInitScript(()=>{
    const grant=new EventTarget(), state={opens:[],requests:0,sends:0}
    const refresh=()=>grant.dispatchEvent(new Event('statechange'))
    function port(id){
      return {
        id,name:'Identical synth',connection:'closed',state:'connected',type:'output',
        async open(){state.opens.push(id);this.connection='open';refresh();return this},
        async close(){this.connection='closed';refresh();return this},
        send(){state.sends++},clear(){}
      }
    }
    grant.inputs=new Map()
    grant.outputs=new Map(['private-a','private-b'].map(id=>[id,port(id)]))
    Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
      if(options.sysex!==false)throw Error('Unexpected SysEx')
      state.requests++
      return grant
    }})
    window.fakeTrim={state,replace(id){
      grant.outputs.get(id).state='disconnected'
      refresh()
      grant.outputs.set(id,port(id))
      refresh()
    }}
  })
  const response=await page.goto(url||pathToFileURL(resolve(__dirname,'../docs/monotribe.html')).href,{timeout:30000})
  if(url)ok(response.ok())
  const $=id=>page.locator('#'+id)
  const state=()=>page.evaluate(()=>fakeTrim.state)
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('monotribe.output-offsets.v1')))
  const select=id=>$('notesOutput').selectOption('private-'+id)
  async function panel(){
    for(const id of ['ports','calibration']){
      if(!await $(id).evaluate(el=>el.open))await page.locator('#'+id+' > summary').click()
    }
  }
  async function review(value,expected){
    const data=typeof value==='string'?value:JSON.stringify({...fixture,...value})
    await $('trimFile').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(data)})
    await $('trimReport').filter({hasText:expected}).waitFor()
  }
  async function trim(value){
    await $('outOffset').fill(String(value))
    await $('outOffset').press('Tab')
  }
  await panel()
  eq(errors,[])
  await review({synthetic:true},/Synthetic example/)
  eq(await $('trimConfirm').isHidden(),true)
  eq((await state()).requests,0)
  eq(await stored(),null)
  eq(await $('outOffset').isDisabled(),true)
  await $('outConnect').click()
  eq((await state()).opens,[])
  eq(await $('notesOutput').locator('option').allTextContents(),
    ['No output','Identical synth (1)','Identical synth (2)'])
  await select('a')
  await trim(-9)
  await select('b')
  eq(await $('outOffset').inputValue(),'0')
  await trim(23)
  await select('a')
  eq(await $('outOffset').inputValue(),'-9')
  eq(await stored(),null)
  await $('trimAlias').fill('Blue')
  await $('trimSave').click()
  eq(await stored(),[['Blue',-9]])
  await select('b')
  eq(await $('outOffset').inputValue(),'23')
  await review({synthetic:true},/Preview only/)
  eq(await $('trimApply').isDisabled(),true)
  await review({reasons:['timing_drift']},/rejected/)
  await review({suggested_offset_ms:4},/inconsistent/)
  await review('x'.repeat(16385),/16 KiB/)
  await review('{',/UTF-8/)
  eq(await $('outOffset').inputValue(),'23')
  await review({},/Offset -4 ms/)
  eq(await $('trimApply').isDisabled(),true)
  await $('trimVerified').check()
  await select('a')
  eq(await $('trimApply').isDisabled(),true)
  eq(await $('trimConfirm').isHidden(),true)
  await review({},/Offset -4 ms/)
  await $('trimVerified').check()
  await $('trimApply').click()
  eq(await $('outOffset').inputValue(),'-4')
  eq(await stored(),[['Blue',-9]])
  eq((await state()).sends,0)
  await $('trimAlias').fill('Blue')
  await $('trimSave').click()
  match(await $('trimMessage').textContent(),/existing profile/)
  await $('trimList').selectOption('Blue')
  await $('trimSave').click()
  eq(await stored(),[['Blue',-4]])
  const [download]=await Promise.all([page.waitForEvent('download'),$('save').click()])
  const json=await readFile(await download.path(),'utf8')
  ok(!/private-|Blue|Identical synth|monotribe-offset/.test(json))
  // Neither a removed inactive port nor a replugged active port inherits a
  // previous trim, even if its driver reuses both the name and ID.
  await page.evaluate(()=>fakeTrim.replace('private-b'))
  await select('b')
  eq(await $('outOffset').inputValue(),'0')
  await trim(8)
  await page.evaluate(()=>fakeTrim.replace('private-b'))
  eq(await $('notesOutput').inputValue(),'')
  eq(await $('outOffset').inputValue(),'0')
  await select('b')
  eq(await $('outOffset').inputValue(),'0')
  await page.reload({timeout:30000})
  await panel()
  eq((await state()).requests,0)
  await $('outConnect').click()
  await select('a')
  await $('trimList').selectOption('Blue')
  eq(await $('outOffset').inputValue(),'0')
  await $('trimUse').click()
  eq(await $('outOffset').inputValue(),'-4')
  eq((await state()).sends,0)
  await $('trimDelete').click()
  eq(await stored(),null)
  eq(await $('outOffset').inputValue(),'-4')
  await page.setViewportSize({width:360,height:820})
  eq(await $('calibration').evaluate(el=>el.scrollWidth<=el.clientWidth),true)
  // Storage restrictions do not prevent temporary per-device offsets.
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Disabled')}}))
  await page.reload({timeout:30000})
  await panel()
  match(await $('trimMessage').textContent(),/unavailable/)
  await $('outConnect').click()
  await select('a')
  await trim(11)
  await select('b')
  await select('a')
  eq(await $('outOffset').inputValue(),'11')
  eq(await $('trimSave').isDisabled(),true)
  eq(errors,[])
  console.log('Monotribe output profiles, report review, duplicate names, replug, privacy and storage fallback passed.')
}

;(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']})
  try{await check(browser,process.argv[2])}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
