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
    assert.equal(await page.evaluate(()=>grants),0)
    await page.keyboard.down('a')
    await page.waitForFunction(()=>peak>.001)
    await page.keyboard.down('d');await page.keyboard.down('g')
    assert.equal(await page.textContent('#fmNotes'),'C3  E3  G3')
    if(process.argv.includes('--capture'))await page.locator('#fmPlayer').screenshot({path:'build/verified247/fm.png'})
    for(const k of 'adg')await page.keyboard.up(k)
    await click('fmEnable');await select('fmPort','a')
    await page.evaluate(()=>{receive(176,41,77);receive(176,64,127);for(const n of [50,55,59,62]){receive(144,n,110);receive(128,n,0)}})
    assert.equal(await page.textContent('#fmNotes'),'G3  B3  D4')
    assert.equal(await page.inputValue('#fmStrike'),'77')
    await page.evaluate(()=>{receive(176,64,0)})
    assert.equal(await page.textContent('#fmNotes'),'Ready')
    await page.evaluate(()=>{receive(144,60,100);disconnect();connect('b');stale()})
    assert.equal(await page.textContent('#fmNotes'),'Ready')
    assert.equal(await page.inputValue('#fmPort'),'')
    await select('fmPort','b')
    await page.evaluate(()=>receive(144,70,100))
    assert.equal(await page.textContent('#fmNotes'),'A♯4')
    await click('fmPanic')
    await select('fmPreset',1);await select('fmTarget',1)
    assert.equal(await state(),before)
    await click('fmApply')
    assert.equal(JSON.parse(await state()).mix[1].patch.operators.length,6)
    await click('fmClose')
    await page.evaluate(()=>{receive(144,65,127);stale()})
    assert.equal(await page.textContent('#fmNotes'),'Ready')
    const choose=async(first,size,dest,times)=>{
      await page.waitForSelector('#soloCommit')
      await select('soloDest',dest);await select('soloFirst',first-1)
      await select('soloSize',size-1);await select('soloTimes',times-1)
      assert.equal(await page.locator('#soloPlan .target').count(),size*times,await page.evaluate(()=>[soloDest.value,soloFirst.value,soloSize.value,soloTimes.value,soloPlan.innerHTML].join('/')))
    }
    const fm=await state()
    await load('soloFile',keys);await choose(2,2,2,2)
    assert.equal(await state(),fm)
    await click('soloCommit')
    const placed=JSON.parse(await state())
    assert.deepEqual(placed.soloPlacement.keys,[-1,-1,1,2,1,2,-1,-1])
    await select('soloParameter','cutoff')
    await page.locator('#soloBatch summary').click()
    await page.fill('#rangeFrom','1');await page.fill('#rangeTo','2')
    await page.fill('#rangeShift','1');await select('rangeSnap',4)
    await page.check('#rangeCopy')
    assert.match(await page.textContent('#rangeInfo'),/Preview/)
    assert.deepEqual(JSON.parse(await state()),placed)
    await click('rangeApply')
    const copied=JSON.parse(await state())
    assert.equal(copied.soloCurves.keys.cutoff.length,18)
    assert.deepEqual(copied.keysTake,keys)
    await click('soloUndo');assert.deepEqual(JSON.parse(await state()),placed)
    await click('soloRedo');assert.deepEqual(JSON.parse(await state()),copied)
    await click('soloPlace');await choose(1,1,7,1)
    await click('soloCommit')
    await load('soloFile',beats);await choose(1,4,0,2)
    await page.check('#soloExtend');await click('soloCommit')
    const pair=JSON.parse(await state())
    assert.deepEqual(pair.soloPlacement.keys,[-1,-1,1,2,1,2,-1,0])
    assert.deepEqual(pair.soloPlacement.beats,[0,1,2,3,0,1,2,3])
    assert.deepEqual(pair.soloCurves,copied.soloCurves)
    assert.deepEqual(pair.beatsTake,beats)
    assert.ok('ABCDEFGH'.split('').every(x=>pair.chain.includes(x)))
    const result=await page.evaluate(async()=>{
      const copy=MidiFile.decode(MidiFile.encode(p)).project
      if(JSON.stringify(copy)!==JSON.stringify(p))throw Error('Project MIDI mismatch')
      copy.chaining=true;copy.chain='ABCDEFGH'
      copy.scenes[0][1].steps[0].note=57
      const peaks=[]
      for(const g of [0,1,4]){
        const samples=new Int16Array(await (await StudioMix.render(copy,g,1,8)).arrayBuffer(),44)
        let max=0
        for(const v of samples)max=Math.max(max,Math.abs(v))
        if(max<100)throw Error('Silent part '+g)
        peaks.push(max)
      }
      // A repeated scene, a cut in a contiguous two-bar take and a tempo
      // change inside the following bar. Compare both stereo channels.
      copy.chain='CCDCDEFG'
      copy.bpm=137
      copy.timing=[{bar:5,tick:37,us:407127}]
      const blocks=[]
      for(const rate of [44100,48000])for(const kind of ['keys','beats']){
        const track=()=>new SoloTransport.Track(rate,copy,true,kind)
        const tracks=track().tracks
        const measure=async from=>{
          const map=Score.timeline(copy,from,8),steps=StudioMix.timeline(copy,from,8,map)
          const frame=(j,offset=0)=>Math.round(map.secondsAt(24*j+offset)*rate)
          const render=(a,b,t)=>StudioMix.dryBlock(copy,steps,tracks,a,b,frame,rate,null,map.secondsAt,t)
          const n=steps.length,cut=from===1?64:32
          const all=await render(0,n,track()),t=track(),a=await render(0,cut,t),b=await render(cut,n,t)
          let peak=0,max=0
          for(const ch of [0,1]){
            const x=a.getChannelData(ch),y=b.getChannelData(ch),ref=all.getChannelData(ch)
            if(x.length!==frame(cut)||ref.length!==x.length+y.length)throw Error('Block length mismatch')
            for(let i=0;i<ref.length;i++){
              const v=i<x.length?x[i]:y[i-x.length]
              max=Math.max(max,Math.abs(v-ref[i]));peak=Math.max(peak,Math.abs(v))
            }
          }
          if(max>1e-5||!(peak>.0001))throw Error('Split error '+[kind,rate,from,peak,max])
          return {all,max,cut:frame(cut)}
        }
        const full=await measure(1),mid=await measure(5)
        const a=full.all.getChannelData(0),b=mid.all.getChannelData(0)
        // A fresh seek cannot reconstruct filters, tails or oscillator phase.
        // Fractional frame rounding may also differ by one sample.
        let seek=0
        for(let i=0;i<Math.min(b.length,a.length-full.cut);i++)seek=Math.max(seek,Math.abs(a[i+full.cut]-b[i]))
        blocks.push({kind,rate,full:full.max,mid:mid.max,seek})
      }
      return {chain:p.chain,peaks,blocks}
    })
    await click('soloClose')
    await page.setViewportSize({width:375,height:730})
    await page.goto(url+'?fm-solo')
    await page.waitForSelector('#fmPlayer[open]')
    assert.ok(await page.evaluate(()=>fmPlayer.scrollWidth<=fmPlayer.clientWidth+1))
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({format:'solo-edit/1',browser:ff?'firefox':edge?'edge':'chromium',...result}))
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
