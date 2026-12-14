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
      window.audit={notes:0,filter:[],echo:[],cutTimes:[],releases:[]}
      navigator.requestMIDIAccess=()=>{throw Error('Unexpected MIDI access')}
      const start=OscillatorNode.prototype.start
      OscillatorNode.prototype.start=function(...a){window.audit.notes++;return start.apply(this,a)}
      const release=AudioParam.prototype.setTargetAtTime
      AudioParam.prototype.setTargetAtTime=function(v,t,...args){
        if(v===0) window.audit.releases.push(t)
        return release.call(this,v,t,...args)
      }
      for(const [method,attr,key] of [['createBiquadFilter','frequency','filter'],['createDelay','delayTime','echo']]){
        const create=AudioContext.prototype[method]
        AudioContext.prototype[method]=function(...args){
          const node=create.apply(this,args),p=node[attr],set=p.setValueAtTime
          p.setValueAtTime=function(v,t){
            window.audit[key].push(v)
            if(key==='filter') window.audit.cutTimes.push(t)
            return set.call(this,v,t)
          }
          return node
        }
      }
    })
    await page.goto(url)
    assert.equal(await page.textContent('#aCut'),'A 72')
    assert.equal(await page.textContent('#bCut'),'B 108')
    assert.equal(await page.textContent('#cCut'),'C 75')
    assert.equal(await page.textContent('#cDelay'),'C 45')
    assert.equal(await page.textContent('#dDelay'),'D 45')
    assert.equal(await page.getAttribute('[data-mode=phase]','aria-pressed'),'true')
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
      assert.equal(await page.textContent('#diff'),'Samples differing from A · B '+count+' · C '+glide+' · D '+glide+' of '+size)
      assert.deepEqual(await page.locator('#jumps span').allTextContents(),[...jumps,jumps[2]].map((v,i)=>'ABCD'[i]+' · '+v))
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
      assert.deepEqual(run.phase.notes,run.ramp.notes)
      assert.deepEqual(run.glide.motion,run.ramp.motion)
      assert.equal(run.glide_changed.length,glide)
      const [first,last]=run.resume_window
      assert.deepEqual(run.glide.motion[first].slice(3),run.glide.motion[first-1].slice(3))
      assert.deepEqual(run.glide.motion[last],run.phase.motion[last])
      assert.equal(run.changed.length,count)
    }
    await page.selectOption('#passage','seek')
    assert.match(await page.textContent('#caseNote'),/16,383/)
    assert.deepEqual(await page.locator('#entry td').allTextContents(),['A · 63','B · 30','C · 0','D · 0'])
    assert.deepEqual(await page.locator('#later td').allTextContents(),['A · 4','B · 90','C · 3','D · 3'])
    await page.click('[data-ratio="1"]')
    assert.match(await page.textContent('#window'),/two MIDI clocks/)
    assert.equal(await page.isDisabled('#peak'),false)
    assert.equal(await page.textContent('#later .glide'),'C · 3')
    assert.equal(await page.textContent('#jumpC'),'C · 58')
    assert.equal(await page.textContent('#jumpD'),'D · 5')
    await page.click('[data-mode=ramp]')
    assert.equal(await page.textContent('#dCut'),'D 54')
    assert.equal(await page.textContent('#dDelay'),'D 70')
    await page.click('#peak')
    assert.equal(await page.inputValue('#cursor'),'27')
    await page.click('#boundary')
    assert.equal(await page.inputValue('#cursor'),'32')
    assert.equal(await page.textContent('#dCut'),'D 84')
    assert.equal(await page.textContent('#dDelay'),'D 36')
    await page.evaluate(()=>{window.audit.filter=[];window.audit.echo=[]})
    await page.click('#play')
    await page.waitForFunction(()=>window.audit.filter.length===192)
    const d=await page.evaluate(()=>window.audit)
    assert.equal(d.filter[24],d.filter[23])
    assert.equal(d.echo[24],d.echo[23])
    assert.notEqual(d.filter[25],d.filter[24])
    await page.click('#play')
    await page.click('[data-mode=phase]')
    await page.click('#tryRamp')
    assert.equal(await page.inputValue('#passage'),'aligned')
    assert.equal(await page.getAttribute('[data-mode=ramp]','aria-pressed'),'true')
    assert.equal(await page.textContent('#boundary'),'Ramp rejoins Phase')
    if(process.env.KEYS_SCREENSHOT)await page.screenshot({path:'build/keys-ramp.png',fullPage:true})
    for(const [ratio,peak] of [[1,5],[2,6],[4,2]]){
      await page.click('[data-ratio="'+ratio+'"]')
      assert.equal(await page.textContent('#jumpD'),'D · '+peak)
      await page.click('#boundary')
      assert.equal(await page.inputValue('#cursor'),String(20/ratio))
      for(const lane of ['Cut','Delay'])assert.equal((await page.textContent('#a'+lane)).slice(2),
        (await page.textContent('#d'+lane)).slice(2))
    }
    await page.click('[data-mode=glide]')
    await page.click('[data-ratio="2"]')
    await page.selectOption('#passage','repeat')
    assert.equal(await page.textContent('#later .glide'),'C · 12')
    await page.click('[data-ratio="4"]')
    await page.selectOption('#passage','last')
    assert.match(await page.textContent('#window'),/one tick remains/)
    assert.match(await page.getAttribute('#cursor','aria-valuetext'),/glide cutoff \d+ delay \d+/)
    assert.equal(await page.inputValue('#cursor'),'17')
    await page.click('#peak')
    assert.equal(await page.inputValue('#cursor'),'18')
    const saved=page.waitForEvent('download')
    await page.click('#trace')
    const file=await saved
    assert.equal(file.suggestedFilename(),'virtual-keys-last-1-4.json')
    const last=JSON.parse(fs.readFileSync(await file.path(),'utf8'))
    assert.equal(last.case,'last')
    assert.equal(last.glide.later_index,18)
    assert.equal(last.glide.later_jump,10)
    for(const width of [320,390,820,1120]){
      await page.setViewportSize({width,height:800})
      for(const key of ['single','repeat','seek','aligned','last','loss']){
        await page.selectOption('#passage',key)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
            document.querySelector('.metrics').scrollWidth<=document.querySelector('.panel').clientWidth))
      }
      await page.click('#cut')
      assert.ok(Number(await page.inputValue('#cursor'))>0)
    }
    await page.selectOption('#speed','1')
    await page.evaluate(()=>{window.audit.cutTimes=[];window.audit.releases=[]})
    await page.click('#play')
    await page.waitForFunction(()=>document.querySelector('#play').textContent.includes('Play C') &&
      document.querySelector('#cursor').value==='47',{},{timeout:6000})
    assert.equal(await page.textContent('#warning'),'')
    const loss=await page.evaluate(()=>window.audit)
    assert.equal(loss.cutTimes.length,48)
    // 120 BPM, a 250 ms deadline from clock 2, then one stray and one resumed clock.
    assert.ok(Math.abs(loss.releases[0]-loss.cutTimes[2]-.25)<1e-6)
    assert.ok(Math.abs(loss.cutTimes[3]-loss.cutTimes[2]-14/48)<1e-6)
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log('PASS · 6 passages, 3 ratios, 4 programs, aligned ramps, matching notes, gap timing, jump navigation, trace downloads, 4 widths, no subrequests')
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
