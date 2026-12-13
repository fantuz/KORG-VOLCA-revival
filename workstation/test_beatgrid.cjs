'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./beatgrid.js')
const {exportGrid}=StudioBeatgrid

function fixture(){
  const p=Score.make(true)
  p.chaining=true
  p.chain='ABCD'
  p.name='Private title'
  p.meta={artist:'Private artist',notes:'Private notes'}
  p.timing=[
    {bar:1,tick:0,meter:'3/4'},
    {bar:1,tick:72,us:600000},
    {bar:2,tick:0,meter:'4/4'},
    {bar:2,tick:48,us:400000},
    {bar:3,tick:0,us:500000},
    {bar:4,tick:0,meter:'7/8'}
  ]
  return p
}

test('selected bars inherit tempo, integrate changes within beats and restart at zero',()=>{
  const p=fixture(),before=Score.clone(p)
  const beats=[[0,1],[.5,2],[.9,3],[1.3,4],[1.7,1],[2.2,2],[2.7,3],[3.2,4]]
  const tempos=[10000,15000,15000,15000,12000,12000,12000,12000]
  const grid=beats.map(([seconds,bar],i)=>({us:Math.round(seconds*1e6),bar,bpm:tempos[i]}))
  const mix=exportGrid(p,2,3)
  assert.deepEqual(mix,{model:'volca-revival-studio',duration:5.7,count:8,first:0,last:3.2,
    beats_per_bar:4,beats,grid:{count:8,beats:grid}})
  assert.deepEqual(exportGrid(p,2,3,true),{...mix,duration:4.7})
  assert.deepEqual(p,before)
  assert.ok(!JSON.stringify(mix).includes('Private'))
})

test('fractional frames match quick WAV ceiling and dry WAV rounding without cumulative drift',()=>{
  const p=Score.make()
  p.bpm=137
  p.chaining=true
  p.chain='A'.repeat(256)
  const data=exportGrid(p,1,256,true)
  assert.throws(()=>exportGrid(p,1,256),/120 seconds/)
  assert.equal(data.count,1024)
  assert.equal(data.duration,(Math.round(1024*60/137*44100)+44100)/44100)
  assert.equal(exportGrid(p,1,5).duration,Math.ceil((20*60/137+2)*44100)/44100)
  for(const [i,[t,b]] of data.beats.entries()){
    assert.equal(t,Math.round(i*60000000/137)/1e6)
    assert.equal(b,i%4+1)
  }
  p.chaining=false
  assert.equal(exportGrid(p,1,1).count,4)
})

test('identify the first incompatible source bar without flattening meters or invalid ranges',()=>{
  const p=fixture()
  assert.throws(()=>exportGrid(p,1,4),/Bar 1 is in 3\/4/)
  assert.throws(()=>exportGrid(p,3,4),/Bar 4 is in 7\/8/)
  p.timing=[{bar:1,tick:0,meter:'8/8'}]
  assert.throws(()=>exportGrid(p,1,1),/8\/8/)
  assert.throws(()=>exportGrid(p,0,1),/range/)
  assert.throws(()=>exportGrid(p,3,2),/range/)
})

// Optional compatibility probe. Only the public reader page is fetched.
// Go offline before providing either generated file to the isolated page.
if(process.env.STUDIO_BEATGRID_LIVE==='1')test('real WAV and timed JSON round trip through the published reader',async()=>{
  const {chromium}=require('playwright')
  const {pathToFileURL}=require('node:url')
  const path=require('node:path')
  const fs=require('node:fs')
  const browser=await chromium.launch({channel:process.env.STUDIO_BROWSER||'msedge',args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const download=async selector=>{
      const file=page.waitForEvent('download')
      await page.click(selector)
      return fs.readFileSync(await (await file).path())
    }
    const project=fixture()
    await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href)
    await page.evaluate(song=>{p=song;render()},project)
    await page.click('#bounce')
    await page.click('#saveBeatgrid')
    assert.match(await page.textContent('#gridResult'),/3\/4/)
    await page.fill('#firstBar','2')
    await page.fill('#lastBar','3')
    const json=await download('#saveBeatgrid')
    const data=JSON.parse(json)
    assert.deepEqual(data,exportGrid(project,2,3))
    await page.click('#renderAudio')
    const wav=await download('#files a')
    assert.equal(wav.readUInt32LE(40)/4/44100,data.duration)
    await page.selectOption('#source','parts')
    assert.deepEqual(JSON.parse(await download('#saveBeatgrid')),exportGrid(project,2,3,true))
    assert.deepEqual(await page.evaluate(()=>p),project)
    await page.goto('https://fantuz.github.io/rekordbox-beatgrid-reconstruction/')
    await page.context().setOffline(true)
    await page.setInputFiles('#audio',{name:'demo.wav',mimeType:'audio/wav',buffer:wav})
    await page.waitForFunction(()=>document.getElementById('title').textContent==='demo.wav')
    await page.setInputFiles('#json',{name:'demo.json',mimeType:'application/json',buffer:json})
    await page.waitForFunction(()=>document.getElementById('mode').value==='beats')
    assert.equal(await page.textContent('#count'),'8')
    assert.equal(await page.textContent('#down'),'2')
    assert.doesNotMatch(await page.textContent('#status'),/Duration differs/)
    await page.selectOption('#mode','grid')
    const fitted=JSON.parse(await download('#save'))
    assert.deepEqual(fitted.beats,data.beats)
    assert.deepEqual(fitted.grid,data.grid)
    assert.deepEqual(errors,[])
    console.log('Verified reader in',browser.version())
  }finally{await browser.close()}
})
