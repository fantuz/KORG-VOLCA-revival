// Exercise the public synthetic session without routing sound to a physical output.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../docs/keys.html')).href
async function test(){
  const browser=await chromium.launch({args:['--mute-audio']})
  try {
    const page=await browser.newPage({viewport:{width:1120,height:910}})
    const errors=[],network=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.url()!==url) network.push(r.url())})
    await page.addInitScript(()=>{
      window.audit={notes:0,filter:[],echo:[]}
      navigator.requestMIDIAccess=()=>{throw Error('Unexpected MIDI access')}
      const start=OscillatorNode.prototype.start
      OscillatorNode.prototype.start=function(...a){window.audit.notes++;return start.apply(this,a)}
      for(const [method,attr,key] of [['createBiquadFilter','frequency','filter'],['createDelay','delayTime','echo']]){
        const create=AudioContext.prototype[method]
        AudioContext.prototype[method]=function(...args){
          const node=create.apply(this,args),p=node[attr],set=p.setValueAtTime
          p.setValueAtTime=function(v,t){window.audit[key].push(v);return set.call(this,v,t)}
          return node
        }
      }
    })
    await page.goto(url)
    assert.equal(await page.textContent('#aCut'),'A 72')
    assert.equal(await page.textContent('#bCut'),'B 108')
    assert.equal(await page.evaluate(()=>window.audit.notes),0)
    if(process.env.KEYS_SCREENSHOT) await page.screenshot({path:'build/keys-motion.png',fullPage:true})
    await page.selectOption('#speed','.25')
    await page.click('#play')
    await page.waitForFunction(()=>window.audit.notes>0)
    const a=await page.evaluate(()=>window.audit)
    await page.click('[data-mode=hold]')
    const b=await page.evaluate(()=>window.audit)
    assert.equal(b.notes,a.notes*2)
    for(const key of ['filter','echo']){
      assert.equal(a[key].length,192)
      assert.equal(b[key].length,384)
      assert.notDeepEqual(a[key],b[key].slice(192))
    }
    await page.click('#play')
    assert.match(await page.textContent('#play'),/Play B/)
    for(const [ratio,count,size] of [[1,12,192],[2,12,96],[4,18,48]]){
      await page.click('[data-ratio="'+ratio+'"]')
      assert.equal(await page.textContent('#diff'),count+' / '+size+' motion values differ')
      await page.click('#boundary')
      assert.equal((await page.textContent('#aCut')).slice(2),(await page.textContent('#bCut')).slice(2))
      await page.click('#jump')
      assert.match(await page.textContent('#read'),/Clock 3 ·/)
      await page.locator('#cursor').press('Home')
      assert.equal(await page.inputValue('#cursor'),'0')
      const dl=page.waitForEvent('download')
      await page.click('#trace')
      const file=await dl
      const run=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
      assert.equal(run.divisor,ratio)
      assert.deepEqual(run.phase.notes,run.hold.notes)
      assert.equal(run.changed.length,count)
    }
    for(const width of [320,390,820,1120]){
      await page.setViewportSize({width,height:800})
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.click('#cut')
      assert.ok(Number(await page.inputValue('#cursor'))>0)
    }
    await page.selectOption('#speed','1')
    await page.click('#play')
    await page.waitForFunction(()=>document.querySelector('#play').textContent.includes('Play B') &&
      document.querySelector('#cursor').value==='47',{},{timeout:6000})
    assert.equal(await page.textContent('#warning'),'')
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log('PASS · playback and motion differ, matching notes, 3 ratios, trace downloads, 4 widths, no subrequests')
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
