// Optional software timing probe. Run with Playwright and a local Studio page.
// node workstation/test_timing.cjs [studio.html] [--cold] [--map] [--live]
// The browser is muted. Only the internal post-master recorder receives audio.
'use strict'
const {chromium,firefox}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
require('./project.js')

// Lead-in for Web Audio startup, six separated Bass notes, clean silent stop.
const phrase=[[1,36,122],[3,48,73],[6,43,99],[9,51,60],[12,55,109],[14,39,86]]
const args=process.argv.slice(2)
const leadBars=args.includes('--cold')?0:1
const mapped=args.includes('--map')
const song=Score.make()
Object.assign(song,{name:'Timing probe',bpm:117,chaining:true,chain:leadBars?'BAB':'AB'})
if(mapped){
  song.bpm=120
  song.timing=[
    ...(leadBars?[{bar:1,tick:0,meter:'3/4'}]:[]),
    {bar:leadBars+1,tick:0,meter:'7/8'},
    {bar:leadBars+1,tick:12,us:600000},
    {bar:leadBars+1,tick:132,us:500000},
    {bar:leadBars+2,tick:0,meter:'5/8'}
  ]
}
song.mix[0].decay=0
for(const [step,note,velocity] of phrase)
  Object.assign(song.scenes[0][0].steps[step-1],{note,velocity,gate:2})

async function main(){
  const channel=process.env.STUDIO_BROWSER||'msedge'
  const browser=channel==='firefox'
    ?await firefox.launch({headless:true,firefoxUserPrefs:{'media.volume_scale':'0.0'}})
    :await chromium.launch({channel:channel==='chromium'?undefined:channel,headless:true,args:['--mute-audio']})
  try{
    const page=await browser.newPage({offline:true})
    const errors=[]
    page.setDefaultTimeout(15000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
    page.on('dialog',dialog=>dialog.accept())
    const file=args.find(arg=>!arg.startsWith('--'))||path.join(__dirname,'index.html')
    await page.goto(pathToFileURL(path.resolve(file)).href)
    if(args.includes('--live'))assert.ok(await page.evaluate(()=>setTimingMode('live')))
    await page.setInputFiles('#file',{name:'probe.volca.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(song))})
    await page.waitForFunction(()=>p.name==='Timing probe')
    // Keep the actual recorder output for local analysis without fetching URLs.
    await page.evaluate(()=>{
      const create=URL.createObjectURL.bind(URL)
      globalThis.timingBlobs=new Map()
      URL.createObjectURL=blob=>{
        const url=create(blob)
        timingBlobs.set(url,blob)
        return url
      }
    })
    await page.click('#rec')
    await page.waitForFunction(bar=>recorder?.active&&shown?.bar===bar&&shown.step>=1,leadBars+1)
    await page.click('#stop')
    await page.waitForFunction(()=>takeURL&&!recorder.active)

    const {take,render}=await page.evaluate(async bars=>{
      async function measure(blob){
        const view=new DataView(await blob.arrayBuffer())
        const rate=view.getUint32(24,true), frames=(view.byteLength-44)/4
        if(view.getUint32(0)!==0x52494646||view.getUint16(22,true)!==2||
           view.getUint16(34,true)!==16||view.getUint32(40,true)!==frames*4||!rate)
          throw Error('Expected the Studio stereo PCM WAV format')
        const sample=(i,ch)=>view.getInt16(44+i*4+ch*2,true)/32768
        const attacks=[]
        let last=-Infinity
        // Detect independently at each rate, then compare in milliseconds.
        // A note needs 100 ms below threshold before another attack can register.
        for(let i=0;i<frames;i++){
          if(Math.max(Math.abs(sample(i,0)),Math.abs(sample(i,1)))<.002)continue
          if(i-last>=rate*.1){
            const end=Math.min(frames,i+Math.round(rate*.12))
            let power=0
            for(let j=i;j<end;j++)power+=sample(j,0)**2+sample(j,1)**2
            attacks.push({ms:i*1000/rate,rmsDb:10*Math.log10(power/(2*(end-i)))})
          }
          last=i
        }
        return {rate,attacks}
      }
      return {
        take:await measure(timingBlobs.get(takeURL)),
        render:await measure(await StudioMix.render(p,-1,1,bars))
      }
    },leadBars+1)
    assert.deepEqual(errors,[])
    const round=n=>Math.round(n*1000)/1000
    // With all hits present, compare in order even after a transport re-time.
    // For dropouts, vote on the alignment with most score matches.
    // Independent reference. Five extra 25 ms intervals stretch the middle
    // of the phrase between the changes at ticks 12 and 132.
    const expected=phrase.map(([step])=>mapped?
      leadBars*1500+(step-1)*125+Math.max(0,Math.min(5,step-1.5))*25:
      (16*leadBars+step-1)*Score.duration(song)*1000)
    function align({attacks}){
      if(attacks.length===expected.length)return attacks
      const offsets=attacks.flatMap(a=>expected.map(ms=>a.ms-ms))
      const matches=offset=>expected.map(ms=>attacks.find(a=>Math.abs(a.ms-ms-offset)<110))
      const hits=offset=>matches(offset).filter(Boolean).length
      offsets.sort((a,b)=>hits(b)-hits(a)||Math.abs(a)-Math.abs(b))
      return matches(offsets[0]||0)
    }
    const live=align(take),offline=align(render)
    const rows=phrase.map(([step,note],i)=>{
      const a=live[i],b=offline[i]
      return {step,note,expectedMs:round(expected[i]),takeMs:a?round(a.ms):null,renderMs:b?round(b.ms):null,
        offsetMs:a&&b?round(a.ms-b.ms):null,
        takeDb:a?round(a.rmsDb):null,renderDb:b?round(b.rmsDb):null,
        deltaDb:a&&b?round(a.rmsDb-b.rmsDb):null}
    })
    const offsets=rows.flatMap(r=>r.offsetMs===null?[]:[r.offsetMs]).sort((a,b)=>a-b)
    const mid=Math.floor(offsets.length/2)
    const median=offsets.length?round((offsets[mid]+offsets[Math.floor((offsets.length-1)/2)])/2):null
    for(const row of rows)row.residualMs=row.offsetMs===null?null:round(row.offsetMs-median)
    function counts(record,key){
      const missing=rows.filter(r=>r[key]===null).map(r=>r.step)
      return {rate:record.rate,attacks:record.attacks.length,missingSteps:missing,
        attackMs:record.attacks.map(a=>round(a.ms)),
        unmatched:record.attacks.length-rows.length+missing.length}
    }
    const report={browser:browser.version(),mode:args.includes('--live')?'live':'balanced',
      leadBars,expected:rows.length,take:counts(take,'takeMs'),render:counts(render,'renderMs'),
      medianOffsetMs:median,maxResidualMs:median===null?null:round(Math.max(...offsets.map(x=>Math.abs(x-median)))),
      maxLevelDifferenceDb:median===null?null:Math.max(...rows.map(r=>Math.abs(r.deltaDb))),rows}
    console.log(JSON.stringify(report,null,2))
    if(mapped){
      assert.equal(offsets.length,phrase.length)
      assert.equal(report.take.unmatched+report.render.unmatched,0)
      const deviations=rows.map(r=>r.renderMs-r.expectedMs)
      assert.ok(Math.max(...deviations)-Math.min(...deviations)<4,'Renders drifted from score')
      assert.ok(report.maxResidualMs<15,'Live attacks drifted from rendered attacks')
    }
    // Report timing and level variation for review. Only unusable runs fail.
    assert.ok(offsets.length>=2,'Too few matching attacks for a timing comparison')
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
