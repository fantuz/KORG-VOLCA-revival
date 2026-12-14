// Muted browser. The MIDI input is synthetic and the browser profile is disposable.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function main(){
  const env=process.env.STUDIO_BROWSER||'msedge'
  const browser=await chromium.launch({channel:env==='chromium'?undefined:env,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780},serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      const input={id:'private-id',name:'Private controller',state:'connected',type:'input',connection:'closed',
        async open(){this.connection='open';return this},async close(){this.connection='closed';return this}}
      window.mock={requests:0,cc(n,v){
        input.onmidimessage({data:[0xbf,n,v],timeStamp:performance.now()})
      }}
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async options=>{
        if(options.sysex!==false)throw Error('Unexpected SysEx request')
        mock.requests++
        return {inputs:new Map([[input.id,input]]),outputs:new Map()}
      }})
    })
    const file=process.argv[2]||path.join(__dirname,'index.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const click=id=>page.locator('#'+id).click()
    const select=(id,value)=>page.selectOption('#'+id,value)
    const rows=page.locator('#mapRows li')
    async function connect(){
      await click('grant')
      await select('midiIn','private-id')
      await page.check('#receiveCC')
      await click('connect')
      await page.waitForFunction(()=>ports.player&&recordTone)
    }
    async function learn(target,kind,n){
      await select('learnTarget',target)
      await select('learnKind',kind)
      await page.focus('#learn')
      await page.keyboard.press('Enter')
      await page.evaluate(n=>mock.cc(n,32),n)
    }
    await click('midi')
    await connect()
    await page.click('#learnPanel summary')
    await learn('cutoff','direct',27)
    await learn('decay','twos',28)
    await learn('color','pickup',27)
    assert.match(await page.textContent('#assignment'),/already controls cutoff/)
    assert.equal(await rows.count(),2)
    await learn('color','pickup',29)
    assert.equal(await rows.count(),3)
    await page.fill('#mapName','Stage rig')
    await click('mapSave')
    assert.match(await page.textContent('#mapNotice'),/Saved/)
    const json=await page.evaluate(()=>localStorage.getItem('volca-revival-controller-maps-v1'))
    assert.doesNotMatch(json,/private-id|Private controller/)
    assert.equal(JSON.parse(json)[0].bindings.length,3)
    assert.ok(await page.evaluate(()=>[$('io'),$('learnPanel'),$('mapRows')].every(el=>el.scrollWidth<=el.clientWidth+1)))
    await click('forget')
    assert.equal(await rows.count(),2)
    page.once('dialog',dialog=>dialog.dismiss())
    await click('mapSave')
    assert.equal(await page.evaluate(()=>localStorage.getItem('volca-revival-controller-maps-v1')),json)
    await page.reload()
    await click('midi')
    await page.click('#learnPanel summary')
    await page.waitForSelector('#mapList option[value="Stage rig"]',{state:'attached'})
    assert.equal(await rows.count(),0)
    await select('mapList','Stage rig')
    await click('mapLoad')
    assert.match(await page.textContent('#assignment'),/Preview/)
    assert.equal(await rows.count(),3)
    assert.equal(await page.evaluate(()=>mock.requests),0)
    assert.ok(await page.evaluate(()=>!ports.input&&!ports.output&&!ports.player))
    await connect()
    assert.equal(await page.evaluate(()=>ports.player.bindings.size),3)
    await page.click('#io .close')
    await click('write')
    const values=await page.evaluate(()=>{
      const color=readKnobState('color').value,decay=readKnobState('decay').value
      mock.cc(27,60)
      mock.cc(28,decay<127?1:127)
      mock.cc(29,color<64?127:0)
      const same=readKnobState('color').value===color
      mock.cc(29,color<64?0:127)
      const lock=lane().locks[selected]
      return [same,lock.color===(color<64?0:127),lock.cutoff===60,lock.decay===(decay<127?decay+1:decay-1),
        !JSON.stringify(p).includes('Stage rig'),!ports.output]
    })
    assert.ok(values.every(Boolean))
    await click('write')
    await click('midi')
    page.once('dialog',dialog=>dialog.accept())
    await click('mapDelete')
    assert.equal(await rows.count(),3)
    await click('off')
    assert.equal(await rows.count(),0)
    assert.equal(await page.evaluate(()=>localStorage.getItem('volca-revival-controller-maps-v1')),'[]')
    assert.deepEqual(errors,[])
    console.log('Three learned controls, conflict, mobile layout, local save, offline preview, explicit activation, pickup and deletion passed')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
