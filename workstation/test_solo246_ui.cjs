'use strict'
const {chromium,firefox}=require('playwright'),fs=require('node:fs/promises')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const root=process.argv[2]||'docs/',ff=process.argv.includes('--firefox'),edge=process.argv.includes('--edge')
const url=root.startsWith('https:')?root+'index.html':pathToFileURL(root+(process.argv.includes('--offline')?'studio.html':'index.html')).href
const K=require('../keys/voice'),B=require('../beats/voice'),C=require('../keys/capture'),D=require('../beats/capture')
function fixtures(){
  let time=0,keys,beats
  const k=C.recorder(()=>K.defaults,v=>keys=v,()=>time)
  k.arm(137,8)
  k.down('voice',60,110);k.down('other',64,82)
  const values=[38,24,56,78,68,85,50,32,20,42,69,68,28,64,75,61]
  for(const [i,value] of values.entries()){time=400+i*794;k.control('cutoff',value)}
  time=13500;k.stop()
  time=0
  const muted=B.notes.map(()=>false),r=D.recorder(()=>B.defaults,muted,v=>beats=v,()=>time)
  r.arm(120,8);r.hit(0,101)
  for(let n=0;n<32;n++){time=70+n*490;r.hit(n%3,104);if(n===4)r.control('depth',51)}
  r.stop()
  return {keys,beats}
}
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
    await load('file',keys);await click('compareTake')
    const before=await state()
    await load('soloFile',{...beats,bpm:-1})
    await page.waitForFunction(()=>document.getElementById('soloStatus').textContent.includes('unchanged'))
    assert.equal(await state(),before)
    await load('soloFile',beats);await click('soloCancel')
    assert.equal(await state(),before)
    await load('soloFile',beats);await click('soloCommit')
    const merged=JSON.parse(await state())
    assert.equal(merged.bpm,137);assert.deepEqual(merged.keysTake,keys);assert.deepEqual(merged.beatsTake,beats)
    assert.ok(merged.soloPair.keys.native&&merged.soloPair.beats.native)
    await click('soloUndo');assert.equal(await state(),before)
    await click('soloRedo');assert.deepEqual(JSON.parse(await state()),merged)
    await click('soloBeats')
    await page.selectOption('#soloParameter','depth')
    await page.fill('#soloValue','90');await click('soloUpdate')
    await page.uncheck('#soloMotion')
    await click('soloKeys')
    await page.selectOption('#soloParameter','cutoff')
    assert.ok(await page.isChecked('#soloMotion'))
    await page.fill('#soloAt','3000');await page.fill('#soloValue','15')
    await click('soloInsert')
    assert.equal(await page.locator('#soloPoint option').count(),17)
    await click('soloDelete')
    assert.equal(await page.locator('#soloPoint option').count(),16)
    await click('soloUndo')
    const box=await page.locator('#soloTrace').boundingBox()
    await page.mouse.move(box.x+.256*box.width,box.y+15)
    await page.mouse.down()
    await page.mouse.move(box.x+.26*box.width,box.y+box.height*.82,{steps:4})
    await page.mouse.up()
    const edited=await state()
    const copy=JSON.parse(edited)
    assert.deepEqual(copy.keysTake,keys)
    assert.deepEqual(copy.beatsTake,beats)
    assert.equal(copy.soloCurves.keys.cutoff.length,17)
    assert.equal(copy.soloCurves.beats.depth[0].value,90)
    assert.ok(copy.soloCurves.keys.cutoff.some(e=>e.at>3500000&&e.at<3700000&&e.value<24))
    await click('soloRestore');assert.equal(await page.locator('#soloPoint option').count(),16)
    await click('soloUndo');assert.equal(await state(),edited)
    if(process.env.SOLO246)await page.locator('#soloReview').screenshot({path:process.env.SOLO246})
    await page.check('#soloLoop')
    for(const mode of ['soloSource','soloEdited','soloFrozen','soloGrid']){
      await click(mode)
      await page.waitForFunction(id=>document.getElementById(id).getAttribute('aria-pressed')==='true',mode)
      await click('soloStop')
    }
    await load('soloFile',keys);await page.waitForSelector('#soloCommit')
    await click('soloDelete')
    assert.ok(await page.isHidden('#soloCommit'))
    await click('soloUndo');assert.equal(await state(),edited)
    await load('soloFile',beats);await click('soloCommit')
    assert.deepEqual(JSON.parse(await state()).soloCurves,{keys:copy.soloCurves.keys})
    await click('soloUndo')
    assert.equal(await state(),edited)
    await click('soloClose')
    await click('play')
    await page.waitForFunction(()=>{
      if(!playing||graph?.solo?.tracks.size!==2)return false
      const buf=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(buf)
      return buf.some(v=>Math.abs(v)>.001)
    })
    await page.evaluate(()=>halt(true))
    const result=await page.evaluate(async()=>{
      const round=MidiFile.decode(MidiFile.encode(p)).project
      if(JSON.stringify(p)!==JSON.stringify(round))throw Error('Project MIDI changed dual take')
      const render=async(song,group)=>{
        const data=new Int16Array(await (await StudioMix.render(song,group,1,2)).arrayBuffer(),44)
        let h=0
        for(const n of data)h=(Math.imul(h,31)+n)|0
        return {h,data}
      }
      function difference(a,b){
        if(a.data.length!==b.data.length)throw Error('Truncated WAV')
        let max=0,n=0
        for(let i=0;i<a.data.length;i++){
          const diff=Math.abs(a.data[i]-b.data[i])
          if(diff)n++
          max=Math.max(max,diff)
        }
        return {max,n}
      }
      const frozen=Score.clone(p);frozen.soloPair.keys.frozen=true
      const other=Score.clone(p);other.soloPair.beats.frozen=false
      const a=await render(p,1),b=await render(p,4),groups=[a.h,b.h]
      const changed=[difference(a,await render(frozen,1)),difference(b,await render(other,4))]
      const isolated=[difference(a,await render(other,1)),difference(b,await render(frozen,4))]
      if(!groups.every(Boolean)||changed.some(x=>x.max<100))throw Error('Freeze had no effect '+JSON.stringify(changed))
      if(isolated.some(x=>x.max>1))throw Error('Curve leaked to another part '+JSON.stringify(isolated))
      const zip=new DataView(await (await StudioStems.render(p,'groups',1,8)).arrayBuffer())
      let cursor=0
      const audible=[]
      for(let i=0;i<Score.groups.length;i++){
        cursor+=30+zip.getUint16(cursor+26,true)
        const size=zip.getUint32(cursor+40,true)
        const samples=new Uint8Array(zip.buffer,cursor+44,size)
        if(samples.some(v=>v))audible.push(i)
        if([1,4].includes(i)&&!samples.subarray(size*.58,size*.85).some(v=>v))throw Error('Empty second block')
        cursor+=44+size+16
      }
      return {groups,changed,isolated,audible,zip:zip.byteLength}
    })
    assert.deepEqual(result.audible,[1,4]);assert.deepEqual(errors,[])
    assert.equal(await page.evaluate(()=>grants),0)
    console.log(JSON.stringify({format:'solo-duo/1',browser:ff?'firefox':edge?'edge':'chromium',...result}))
  }finally{await browser.close()}
}
module.exports={fixtures}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1})
