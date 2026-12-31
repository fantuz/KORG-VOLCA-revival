'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const input=process.argv[2]||'studio.html'
async function main(){
  const browser=await chromium.launch({args:['--mute-audio']})
  const page=await browser.newPage({serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value(){
      window.midiTried=true
      throw Error('No device access')
    }}))
    await page.goto(input.startsWith('https://')?input:pathToFileURL(input).href)
    const before=await page.evaluate(()=>JSON.stringify(p))
    const report=await page.evaluate(()=>StudioShow.study())
    assert.ok(await page.evaluate(before=>!window.midiTried&&!playing&&!ports.access&&JSON.stringify(p)===before,before))
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({browser:browser.version(),platform:process.platform,...report}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
