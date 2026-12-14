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
    assert.equal(await page.textContent('#cCut'),'C 75')
    assert.equal(await page.textContent('#cDelay'),'C 45')
    assert.equal(await page.evaluate(()=>window.audit.notes),0)
    if(process.env.KEYS_SCREENSHOT) await page.screenshot({path:'build/keys-motion.png',fullPage:true})
    await page.selectOption('#speed','.25')
    await page.click('#play')
    await page.waitForFunction(()=>window.audit.notes>0)
    const a=await page.evaluate(()=>window.audit)
    await page.click('[data-mode=hold]')
    const b=await page.evaluate(()=>window.audit)
    await page.click('[data-mode=glide]')
    const c=await page.evaluate(()=>window.audit)
    assert.equal(b.notes,a.notes*2)
    assert.equal(c.notes,a.notes*3)
    for(const key of ['filter','echo']){
      assert.equal(a[key].length,192)
      assert.equal(b[key].length,384)
      assert.notDeepEqual(a[key],b[key].slice(192))
      assert.equal(c[key].length,576)
      assert.equal(c[key][384+11],c[key][384+12])
      assert.notDeepEqual(a[key],c[key].slice(384))
      assert.notDeepEqual(b[key].slice(192),c[key].slice(384))
    }
    await page.click('#play')
    assert.match(await page.textContent('#play'),/Play C/)
    for(const [ratio,count,size,glide,jumps] of [[1,12,192,11,[3,72,4]],[2,12,96,12,[4,96,10]],[4,18,48,18,[4,90,6]]]){
      await page.click('[data-ratio="'+ratio+'"]')
      assert.equal(await page.textContent('#diff'),'Samples differing from A · B '+count+' / '+size+' · C '+glide+' / '+size)
      assert.deepEqual(await page.locator('#jumps span').allTextContents(),jumps.map((v,i)=>'ABC'[i]+' · '+v))
      await page.click('#boundary')
      assert.equal((await page.textContent('#aCut')).slice(2),(await page.textContent('#bCut')).slice(2))
      assert.equal((await page.textContent('#aCut')).slice(2),(await page.textContent('#cCut')).slice(2))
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
      assert.deepEqual(run.phase.notes,run.glide.notes)
      assert.equal(run.glide_changed.length,glide)
      const [first,last]=run.resume_window
      assert.deepEqual(run.glide.motion[first].slice(3),run.glide.motion[first-1].slice(3))
      assert.deepEqual(run.glide.motion[last],run.phase.motion[last])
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
    await page.waitForFunction(()=>document.querySelector('#play').textContent.includes('Play C') &&
      document.querySelector('#cursor').value==='47',{},{timeout:6000})
    assert.equal(await page.textContent('#warning'),'')
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log('PASS · playback and motion differ, matching notes, 3 ratios, trace downloads, 4 widths, no subrequests')
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
