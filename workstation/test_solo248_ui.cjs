'use strict'
const {chromium,firefox}=require('playwright')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const root=process.argv[2]||'docs/',ff=process.argv.includes('--firefox'),edge=process.argv.includes('--edge')
const url=root.startsWith('https:')?root+'index.html':pathToFileURL(root+(process.argv.includes('--offline')?'studio.html':'index.html')).href
const {fixtures}=require('./test_solo246_ui.cjs')
async function run(){
  const browser=await (ff?firefox:chromium).launch(ff?{}:{channel:edge?'msedge':undefined,args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1320,height:1130},serviceWorkers:'block'})
    if(process.argv.includes('--offline'))await page.context().setOffline(true)
    const errors=[]
    page.on('dialog',d=>d.accept())
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
    await page.addInitScript(require('../monotribe/solo_ports.cjs'))
    page.setDefaultTimeout(18000)
    await page.goto(url)
    const {keys,beats}=fixtures()
    const click=id=>page.click('#'+id)
    const load=(target,data)=>page.setInputFiles('#'+target,{name:'test.take.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    const state=()=>page.evaluate(()=>JSON.stringify(p))
    const select=(id,n)=>page.selectOption('#'+id,{value:String(n)})
    const before=await state()
    await click('playFM')
    await click('fmEnable');await select('fmPort','a')
    await click('fmArm')
    await page.evaluate(()=>{receive(176,41,94);receive(176,64,127);receive(144,60,116);receive(144,64,80)})
    await page.waitForFunction(()=>fmWatch.textContent.includes('CC 64 = 127'))
    await page.waitForTimeout(88)
    await page.evaluate(()=>{receive(144,60,0);receive(128,64,0)})
    await page.waitForTimeout(75)
    await page.evaluate(()=>{receive(176,64,0);receive(144,67,127)})
    await page.waitForTimeout(60)
    await page.evaluate(()=>{disconnect();connect('b');stale()})
    assert.match(await page.textContent('#fmReport'),/Input disconnected/)
    assert.equal(await state(),before)
    await click('fmListen')
    await page.waitForFunction(()=>peak>.001)
    await click('fmListen')
    const download=page.waitForEvent('download')
    await click('fmExport')
    const source=JSON.parse(await require('node:fs/promises').readFile(await (await download).path()))
    assert.equal(source.notes.length,3)
    assert.equal(source.notes[0].velocity,94)
    assert.equal(source.notes[0].raw,116)
    assert.ok(source.notes[0].up<source.notes[0].end)
    assert.equal(source.notes[2].up,null)
    await select('fmPart',0);await select('fmScene',0)
    await click('fmPlace')
    assert.deepEqual(JSON.parse(await state()).fmTakes[0].take,source)
    await load('fmTakeFile',source)
    await page.waitForFunction(()=>fmList.value==='new')
    assert.ok(await page.isDisabled('#fmPlace'))
    await select('fmScene',1);await click('fmPlace')
    assert.equal(JSON.parse(await state()).fmTakes.length,2)
    await select('fmPort','b')
    await page.evaluate(()=>receive(176,41,94))
    if(process.argv.includes('--capture')){
      await page.setViewportSize({width:1320,height:1610})
      await click('fmArm')
      for(const note of [48,55,60,52,55,62]){
        await page.evaluate(n=>receive(144,n,90),note)
        await page.waitForTimeout(202)
        await page.evaluate(n=>receive(128,n,0),note)
      }
      await click('fmArm')
      await select('fmScene',2)
      await page.evaluate(()=>[48,52,55].forEach(n=>receive(144,n,94)))
      await page.waitForTimeout(76)
      await page.locator('#fmPlayer').screenshot({path:'build/verified248/fm.png'})
      await page.evaluate(()=>[48,52,55].forEach(n=>receive(128,n,0)))
      await select('fmList',1)
    }
    await click('fmRemove')
    assert.equal(JSON.parse(await state()).fmTakes.length,1)
    await click('fmClose')
    for(const at of [0,2]){
      await load('soloFile',keys);await page.waitForSelector('#soloCommit')
      await select('soloDest',at);await select('soloSize',0)
      if(at)assert.ok(await page.isChecked('#soloKeep'))
      await click('soloCommit')
    }
    assert.equal(JSON.parse(await state()).soloBank.keys.length,2)
    await select('soloSlot',0)
    assert.equal(JSON.parse(await state()).soloPlacement.keys[0],0)
    await click('soloRemove')
    assert.ok(!JSON.parse(await state()).soloBank)
    const audio=await page.evaluate(async({keys,beats})=>{
      const song=SoloParts.merge(KeysCapture.project(keys,Score),beats,{native:true}).project
      Object.assign(song,{bpm:120,chain:'ABCDEFGH',chaining:true})
      const wav=async(from,leadIn)=>new Int16Array(await (await StudioMix.render(song,1,from,5,{leadIn})).arrayBuffer(),44)
      const full=await wav(1,0),warm=await wav(5,'all'),cold=await wav(5,0)
      const diff=(a,b)=>{
        if(a.length!==b.length)throw Error('Length changed '+a.length+' / '+b.length)
        let n=0
        for(let i=0;i<a.length;i++)n=Math.max(n,Math.abs(a[i]-b[i]))
        return n
      }
      const keysStem=async(from,leadIn)=>{
        const z=new DataView(await (await StudioStems.render(song,'groups',from,5,{leadIn})).arrayBuffer())
        let at=0
        for(let i=0;i<2;i++){
          at+=30+z.getUint16(at+26,true)
          const size=z.getUint32(at+40,true)
          if(i===1)return new Int16Array(z.buffer.slice(at+44,at+44+size))
          at+=44+size+16
        }
      }
      const a=await keysStem(1,0),b=await keysStem(5,'all')
      return {frames:warm.length/2,stemFrames:b.length/2,
        wav:diff(full.subarray(8*44100*2),warm),cold:diff(cold,warm),stem:diff(a.subarray(8*44100*2),b)}
    },{keys,beats})
    console.log(JSON.stringify({format:'solo-takes/1',browser:ff?'firefox':edge?'edge':'chromium',...audio}))
    assert.ok(audio.wav<=2&&audio.stem<=2&&audio.cold>100)
    assert.equal(audio.frames,4*44100)
    assert.equal(audio.stemFrames,3*44100)
    for(const [file,ch,cc,id] of [['keys-solo',1,44,'cutoff'],['bass',1,41,'rate'],['solo',1,16,'rate'],['beats',10,40,'level0']]){
      await page.goto(new URL(file+'.html',url).href)
      await click('enable');await page.waitForFunction(()=>!document.getElementById('input').disabled)
      await select('input','a')
      await page.waitForFunction(()=>document.getElementById('input').value==='a')
      await page.evaluate(([ch,cc])=>{receive(177,cc,20);receive(248)},[ch,cc])
      await page.waitForFunction(()=>midiWatch.textContent.includes('different channel'))
      await page.evaluate(([ch,cc])=>{receive(175+ch,cc,127);receive(248)},[ch,cc])
      await page.waitForFunction(id=>document.getElementById(id).value==='100',id)
      await page.waitForFunction(()=>midiWatch.textContent.includes('→'))
      await page.evaluate(ch=>receive(175+ch,90,60),ch)
      await page.waitForFunction(()=>midiWatch.textContent.includes('unmapped'))
      await page.evaluate(()=>disconnect())
      await page.waitForFunction(()=>midiWatch.hidden)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
