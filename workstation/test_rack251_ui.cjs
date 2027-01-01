// node workstation/test_rack251_ui.cjs docs/ [--firefox|--edge] [--offline]
'use strict'
const {chromium,firefox}=require('playwright'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict'),fs=require('node:fs')
const root=process.argv[2]||'docs/',offline=process.argv.includes('--offline')
const address=f=>root.startsWith('https:')?new URL(f,root).href:pathToFileURL(root+f).href
async function run(){
  const ff=process.argv.includes('--firefox'),edge=process.argv.includes('--edge')
  const browser=await (ff?firefox:chromium).launch(ff?{}:{channel:edge?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:1160},serviceWorkers:'block',offline})
    await page.addInitScript(require('../monotribe/solo_ports.cjs'))
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.setDefaultTimeout(20000)
    const visit=async name=>{await page.goto(address(name));assert.equal(await page.evaluate(()=>grants),0)}
    const click=id=>page.click('#'+id)
    const json=async selector=>{
      const [d]=await Promise.all([page.waitForEvent('download'),page.click(selector)])
      return JSON.parse(fs.readFileSync(await d.path(),'utf8'))
    }
    const load=(id,v)=>page.setInputFiles(id,{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))})
    const select=(selector,value)=>page.selectOption(selector,String(value))
    const tap=()=>page.locator('.rackRecorder summary').click()
    const arm=async()=>{
      await click('rackRecord')
      await page.waitForFunction(()=>rackRecord.getAttribute('aria-pressed')==='true')
    }
    const enable=async()=>{await click('rackMidi');await page.waitForFunction(()=>rackMidi.textContent==='Disable MIDI')}
    const fit=async()=>{
      for(const width of [320,375,480,550,551,850,851,920,921,1280]){
        await page.setViewportSize({width,height:950})
        const issues=await page.evaluate(()=>[rackPlayer.scrollWidth-rackPlayer.clientWidth,
          ...[...rackPlayer.querySelectorAll('button')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(e=>e.innerText)])
        assert.deepEqual(issues,[0],'Controls at '+width+' px '+JSON.stringify(issues))
      }
    }
    await visit('fm-solo.html')
    if(process.argv.includes('--capture')){
      await page.locator('.rackPanel b').click()
      await page.locator('#rackPlayer').screenshot({path:'build/verified251/independent.png'})
    }
    await select('.fmRouting','fan6')
    await page.click('.fmEditor summary')
    await page.fill('[aria-label="OP 1 Ratio"]','2.54')
    await page.press('[aria-label="OP 1 Ratio"]','Tab')
    const patch=await json('.kickSave')
    assert.equal(patch.format,'studio-fm-solo/1');assert.equal(patch.patch.algorithm,'fan6')
    assert.equal(patch.patch.operators[0].ratio,2.54)
    await select('.rackPreset',1);await load('.kickFile',patch)
    await page.waitForFunction(()=>rackStatus.textContent.includes('patch opened'))
    await select('[aria-label="Keyboard octave"]',4)
    await tap();await fit()
    await click('rackStage')
    assert.equal(await page.getAttribute('#rackStage','aria-pressed'),'true')
    await click('rackStage')
    await page.waitForFunction(()=>!document.fullscreenElement&&!rackStage.disabled&&rackStage.getAttribute('aria-pressed')==='false')
    await arm()
    assert.ok(await page.isDisabled('.fmRouting'))
    const pad=page.locator('.rackPads button').first()
    // Observe actual audio before releasing. The 30 Hz scope can miss a
    // fixed-duration click when frames are skipped during a resize.
    await pad.hover()
    await page.mouse.down()
    try{await page.waitForFunction(()=>peak>.0001)}finally{await page.mouse.up()}
    await page.waitForFunction(()=>!document.querySelector('.rackPads button.lit'))
    await click('rackRecord')
    const fm=await json('#tapeSave')
    const events=fm.tracks[0].events
    assert.deepEqual(events.map(e=>e.type),['on','off'])
    assert.equal(events[0].note,60)
    assert.equal(events[0].key,events[1].key)
    assert.ok(events[1].at-events[0].at>=30000,'The FM pad needs an audible minimum gate.')
    assert.deepEqual(fm.tracks[0].patch,patch.patch)
    await click('tapePlay')
    await page.waitForFunction(()=>tapeNote.textContent.includes('Playing recorded'))
    await click('rackPanic')
    await visit(offline?'studio.html':'index.html')
    await page.evaluate(()=>{
      p=Object.assign(Score.make(),{chain:'ABA',chaining:true,timing:[
        {bar:1,tick:0,meter:'3/4',us:500000},{bar:2,tick:0,meter:'7/8',us:600000},{bar:3,tick:96,us:300000}]})
      render()
    })
    await click('openRack')
    await enable()
    const port=i=>'[data-slot="'+i+'"] .rackPort'
    await page.click('[data-slot="8"] .rackTab');await select(port(0),'a');await select(port(8),'a')
    await click('splitDrum')
    assert.equal(await page.isChecked('#splitDrum'),false)
    await select(port(0),'');await click('splitDrum')
    assert.ok(await page.isChecked('#splitDrum'))
    const setup=await json('#rackSave')
    assert.equal(setup.format,'studio-midi-rack/3')
    await click('splitDrum');await load('#rackFile',setup)
    await page.waitForFunction(()=>splitDrum.checked)
    await select(port(8),'a');await tap();await arm()
    await page.evaluate(()=>{for(let n=0;n<6;n++)receive(144+n,35,99);receive(150,48,110);receive(181,28,127)})
    await click('rackRecord')
    const drum=await json('#tapeSave')
    assert.deepEqual(drum.tracks[0].events.filter(e=>e.type==='on').map(e=>e.note),[48,50,52,53,55,57])
    assert.equal(drum.tracks[0].events.at(-1).id,'pitch6')
    const three=await page.evaluate(fm=>{
      const hit={type:'on',key:4,note:48,at:50000,velocity:110,midi:true}
      const row=slot=>({slot,velocity:100,channel:slot+1,patch:RackTape.voice(slot).defaults,
        events:[hit,{type:'off',key:4,at:180000}]})
      const kick=row(3)
      kick.events.unshift({type:'set',id:'pitch',value:43,at:0})
      kick.events.push({type:'set',id:'pitch',value:67,at:520000})
      return {...fm,duration:Math.max(650000,fm.duration),tracks:[row(0),kick,...fm.tracks]}
    },fm)
    await load('#tapeFile',three)
    await page.waitForFunction(()=>rackLanes.children.length===3)
    await select('#kickPoint',0);await click('kickRamp')
    await select('#rackBar',3);await click('rackPlace')
    await page.waitForFunction(()=>p.rackClips?.length===1)
    await page.locator('#rackLanes input').first().uncheck()
    await page.locator('#rackLanes input').last().uncheck()
    await select('#rackBar',1);await click('rackPlace')
    await page.waitForFunction(()=>p.rackClips?.length===2)
    await fit()
    await page.click('[aria-label="Remove clip 2"]')
    assert.equal(await page.evaluate(()=>p.rackClips.length),1)
    await click('rackClose');await click('undo')
    const results=await page.evaluate(async()=>{
      const file=MidiFile.encode(p),next=MidiFile.decode(file).project
      const midi=MidiFile.inspect(MidiFile.encode(next,{embed:false,ppq:960}))
      const energy=async bar=>{
        const pcm=new Int16Array(await (await StudioMix.render(next,-1,bar,bar)).arrayBuffer(),44)
        return pcm.some(v=>Math.abs(v)>50)
      }
      const groups=new DataView(await (await StudioStems.render(next,'groups',3,3)).arrayBuffer())
      let at=0,sounding=[]
      for(let i=0;i<6;i++){
        at+=30+groups.getUint16(at+26,true)
        const size=groups.getUint32(at+40,true)
        const pcm=new Int16Array(groups.buffer.slice(at+44,at+44+size))
        if(pcm.some(x=>Math.abs(x)>30))sounding.push(i)
        at+=44+size+16
      }
      return {clips:next.rackClips.map(c=>c.take.tracks.length),raw:next.rackRecording.tracks.length,
        tracks:midi.tracks,notes:midi.notes,meters:midi.meters.map(m=>m.meter),tempos:midi.tempos.map(e=>e.tick),
        starts:[await energy(1),await energy(2),await energy(3)],sounding}
    })
    assert.deepEqual(results,{clips:[3,1],raw:3,tracks:28,notes:4,meters:['3/4','7/8'],tempos:[0,2880,7200],starts:[true,false,true],sounding:[0,1,5]})
    await click('arrange')
    assert.equal(await page.locator('#songLayers .layerRow').count(),2)
    await page.locator('#songLayers .layerRow').first().click()
    assert.equal(await page.inputValue('#editBar'),'3')
    if(process.argv.includes('--capture'))await page.locator('#song').screenshot({path:'build/verified251/arranged.png'})
    await page.click('#song [data-close]')
    await page.evaluate(()=>{peak=0})
    await click('play')
    await page.waitForFunction(()=>playing&&peak>.0001)
    await click('stop')
    const saved=await page.evaluate(()=>JSON.stringify(p))
    await page.reload()
    assert.equal(await page.evaluate(()=>JSON.stringify(p)),saved)
    assert.ok(await page.isHidden('#draftWarning'))
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({format:'rack-layers/1',engine:ff?'firefox':edge?'edge':'chromium',...results,live:true}))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
