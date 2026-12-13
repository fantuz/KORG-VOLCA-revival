// Compare the source timing with Studio's fit, without enabling live ports.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

// Nine distinct source bars at 480 PPQ. Bar 1 has ten changes within it.
// The last bar has a new meter and tempo, beyond the eight available scenes.
function source(){
  const data=[]
  let last=0
  function at(t,...bytes){
    let delta=t-last
    const vlq=[delta&127]
    while(delta>>=7)vlq.unshift(128|(delta&127))
    data.push(...vlq,...bytes)
    last=t
  }
  const tempo=(t,us)=>at(t,255,81,3,us>>16,(us>>8)&255,us&255)
  at(0,255,88,4,9,2,24,8)
  tempo(0,200000)
  for(let i=0;i<9;i++){
    const t=i*4320
    if(i===8){
      at(t,255,88,4,3,2,24,8)
      tempo(t,500000)
    }
    at(t,144,36+i,90)
    at(t+24,128,36+i,0)
    if(!i)for(let j=1;j<=10;j++)tempo(j*48,500000+12500*j)
  }
  at(8*4320+1440,255,47,0)
  const header=Buffer.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,0])
  header.writeUInt32BE(data.length,18)
  return Buffer.concat([header,Buffer.from(data)])
}

async function test(){
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:780}})
    const errors=[]
    page.setDefaultTimeout(8000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      window.requests=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:()=>{requests++;throw Error('Unexpected MIDI request')}})
    })
    const file=process.argv[2]||path.join(__dirname,'index.html')
    await page.goto(file.startsWith('https://')?file:pathToFileURL(path.resolve(file)).href)
    const original=await page.evaluate(()=>p)
    await page.click('#midi')
    await page.click('#fileGuide summary')
    const rows=await page.locator('#fileRoutes tr').evaluateAll(rs=>rs.map(r=>[...r.cells].map(c=>c.textContent)))
    assert.deepEqual(rows.map(r=>+r[0]),[1,2,3,4,5,6,7,8,9,11,12,13,...Array(10).fill(10),14])
    assert.deepEqual(rows[3],['4','Volca Keys Chords','Varies','74 71 75'])
    assert.deepEqual(rows[12],['10','Volca Beats Kick','36','20 102 112'])
    assert.deepEqual(rows[21],['10','Volca Beats Crash','49','29 111 86'])
    assert.ok(await page.locator('#io').evaluate(d=>d.scrollWidth<=d.clientWidth))
    await page.click('#io .close')
    await page.setInputFiles('#file',{name:'source.mid',mimeType:'audio/midi',buffer:source()})
    await page.waitForSelector('#range[open]')
    const text=id=>page.innerText('#'+id)
    assert.match(await text('sourceStart'),/300 BPM · 9\/4 · 480 PPQ/)
    assert.match(await text('mapInfo'),/240 BPM · 8\/4 · 96 PPQ/)
    await page.click('#sourceStart')
    assert.match(await text('sourceEvents'),/Bar 1 · tick 48 · 117.0732 BPM/)
    assert.equal(await text('mapPage'),'1–8 of 12')
    await page.click('#mapMore')
    assert.match(await text('sourceEvents'),/Bar 9 · tick 34560 · 3\/4 · outside fit/)
    assert.match(await text('sourceEvents'),/Bar 9 · tick 34560 · 120 BPM · outside fit/)
    assert.ok(await page.locator('#range').evaluate(d=>d.scrollWidth<=d.clientWidth))
    await page.click('#mapBack')
    assert.equal(await text('mapPage'),'1–8 of 12')
    await page.fill('#fromBar','2')
    assert.ok(await page.isHidden('#sourceMap'))
    await page.click('#previewMidi')
    assert.match(await text('sourceStart'),/96 BPM · 9\/4/)
    assert.match(await text('sourceRange'),/from 4320/)
    assert.doesNotMatch(await text('sourceEvents'),/outside fit/)
    await page.fill('#fromBar','9')
    await page.click('#previewMidi')
    assert.match(await text('sourceStart'),/120 BPM · 3\/4/)
    assert.match(await text('sourceRange'),/no later changes/)
    assert.ok(await page.isHidden('#sourcePages'))
    await page.click('#range .close')
    assert.deepEqual(await page.evaluate(()=>p),original)
    assert.equal(await page.evaluate(()=>requests),0)
    assert.deepEqual(errors,[])
    console.log('Source and fitted MIDI timing, range boundaries, file assignments and offline preview passed')
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
