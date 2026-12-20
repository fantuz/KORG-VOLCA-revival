'use strict'
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
async function run(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      const Base=window.AudioContext
      window.created=[]
      window.AudioContext=class extends Base{
        constructor(options){super(options);created.push([options.latencyHint,this])}
      }
      Object.defineProperty(navigator,'mediaDevices',{value:new EventTarget()})
    })
    const file=process.argv[2]||'studio.html'
    await page.goto(file.startsWith('https:')?file:pathToFileURL(file).href)
    const click=id=>page.click('#'+id),read=fn=>page.evaluate(fn),wait=fn=>page.waitForFunction(fn)
    const before=await read(()=>JSON.stringify(p))
    await click('midi');await click('toTest')
    await page.click('#outputPanel summary')
    for(const control of ['grant','connect','restoreAudio']){
      await page.evaluate(id=>{$(id).disabled=true},control)
      await click('checkOutput')
      assert.equal(await read(()=>created.length),0)
      await page.evaluate(id=>{$(id).disabled=false},control)
    }
    await click('checkOutput')
    await read(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
    await wait(()=>$('stopOutput').hidden)
    assert.match(await page.textContent('#outputStatus'),/Devices changed/)
    await click('checkOutput')
    await wait(()=>!$('stopOutput').hidden)
    assert.ok(await page.isDisabled('#runTiming'))
    assert.ok(await page.isDisabled('#play'))
    assert.equal(await read(()=>$('ccEditor').inert),true)
    await click('stopOutput')
    await wait(()=>$('stopOutput').hidden)
    assert.equal(await read(()=>created.at(-1)[1].state),'closed')
    await click('checkOutput')
    await wait(()=>$('stopOutput').hidden)
    assert.equal(await read(()=>$('outputRows').children.length),3)
    assert.equal(await read(()=>created.filter(([,ctx])=>ctx.state!=='closed').length),0)
    const [fileOut]=await Promise.all([page.waitForEvent('download'),click('saveOutput')])
    const report=JSON.parse(require('node:fs').readFileSync(await fileOut.path()))
    assert.deepEqual(report.rows.map(r=>r.hint),['interactive','balanced','playback','playback','balanced','interactive'])
    assert.ok(report.rows.every(r=>r.elapsedMs>=1900&&r.audioMs>0))
    assert.equal(await read(()=>StudioOutput.current),'interactive')
    await read(()=>navigator.mediaDevices.dispatchEvent(new Event('devicechange')))
    assert.equal(await read(()=>$('outputRows').children.length),0)
    await page.selectOption('#outputHint','playback');await click('useOutput')
    await read(()=>$('io').close())
    await click('play');await wait(()=>playing)
    assert.equal(await read(()=>created.at(-1)[0]),'playback')
    await click('midi');await click('toTest')
    await page.selectOption('#outputHint','balanced');await click('useOutput')
    assert.equal(await read(()=>StudioOutput.current),'playback')
    await read(()=>$('io').close())
    await click('stop');await click('midi');await click('toTest');await click('useOutput')
    await wait(()=>!$('audioRecovery').hidden)
    await click('restoreAudio')
    await wait(()=>$('audioRecovery').hidden)
    assert.deepEqual(await read(()=>[created.at(-1)[0],playing,write,!!ports.access,JSON.stringify(p)]),['balanced',false,false,false,before])
    assert.deepEqual(errors,[])
    console.log(JSON.stringify(report))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
