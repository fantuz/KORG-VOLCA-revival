'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const args=process.argv.slice(2)
const input=args.find(x=>!x.startsWith('--'))||'studio.html'
const engine=args.find(x=>x.startsWith('--browser='))?.split('=')[1]||'chromium'
async function main(){
  assert.ok(['chromium','firefox','msedge'].includes(engine))
  const browser=engine==='firefox'?await firefox.launch():
    await chromium.launch({channel:engine==='msedge'?'msedge':undefined,args:['--mute-audio']})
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
    assert.ok(report.audioElapsedMs>=report.seconds*1000)
    console.log(JSON.stringify({engine,browser:browser.version(),platform:process.platform,...report}))
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
