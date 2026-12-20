// node workstation/test_probe_spacing_ui.cjs [studio.html] [--evidence=two-archived-pairs.json]
// Synthetic offline controls only. Never mix these results with hosted measurements.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const args=process.argv.slice(2)
const file=args.find(a=>!a.startsWith('--'))||path.join(__dirname,'../studio.html')
const evidence=args.find(a=>a.startsWith('--evidence='))?.slice('--evidence='.length)
const cases=[
  {version:'2.15',previous:'2.14',browser:'chromium',mode:'live',run:4,workload:'sustained',shift:153.37},
  {version:'2.16',previous:'2.15',browser:'electron',mode:'balanced',run:1,workload:'dense',shift:141.932}
]

function readCase({version,previous,browser,mode,run,workload,shift}){
  const source=evidence||path.join(__dirname,'../docs/studio-'+version,'Hosted-'+previous+'-vs-'+version+'.json')
  const pairs=JSON.parse(fs.readFileSync(source,'utf8')).filter(r=>
    r.edition==='Studio '+version&&r.platform==='darwin'&&r.arch==='x64'&&r.browser===browser&&
    r.run===run&&r.workload===workload&&r.first===mode&&r[mode]?.status==='incomplete')
  assert.equal(pairs.length,1,'Expected one archived miss for Studio '+version)
  const pair=pairs[0],t=pair[mode],expected=workload==='sustained'?20:6
  assert.equal(pair.format,'studio-timing/1')
  assert.equal(t.rate,44100)
  assert.equal(t.attacks,expected-1)
  assert.equal(t.referenceAttacks,expected)
  assert.deepEqual(t.unmatchedMarkers,[2])
  const [a,b]=t.markerTrace
  assert.deepEqual(t.markerTrace.map(m=>m.shiftMs),[shift,...Array(expected-1).fill(0)])
  assert.equal(b.dueMs-a.dueMs,287.5)
  assert.deepEqual([a.step,b.step],[1,3])
  assert.equal(t.markerTrace[2].attackMs,t.attackMs[1])
  assert.equal(b.attackMs,null)
  assert.ok(b.peak>=.002)
  assert.equal(t.continuity.wavFrames,t.continuity.frames)
  // Older receipts recorded a peak only. Neither the peak nor the next
  // detection (probe 3) can supply a missing probe 2 separation.
  assert.equal(b.wavQuietMs,version==='2.15'?undefined:91.95)
  assert.equal(b.monitor?.attack,version==='2.15'?undefined:false)
  return {version,browser,mode,workload,run,expected,shiftMs:a.shiftMs,attacks:t.attacks,
    secondPeak:b.peak,secondQuietMs:b.wavQuietMs??null,secondMeterAttack:b.monitor?.attack??null,
    workletJumps:t.continuity.jumps}
}

async function render({workload,shiftMs}){
  const before=JSON.stringify(p)
  const sustained=workload==='sustained'
  const score=StudioBenchmark.fixture(sustained),bars=sustained?4:1
  const steps=StudioBenchmark.markerSteps(sustained)
  const reference=await StudioBenchmark.measure(await StudioMix.render(score,-1,1,bars))
  async function trial(delay){
    const markers=[]
    let origin,wav
    const hit=StudioMix.prototype.hit
    StudioMix.prototype.hit=function(song,track,event,start,...rest){
      if(!(this.ctx instanceof OfflineAudioContext)||song!==score||track!==0||event.offset!==0)
        throw Error('Unexpected source in the marker-only render.')
      // The exporter trims its compressor pre-roll. Use the first unshifted
      // due time as zero in both trials and preserve every later deadline.
      origin??=start
      const shift=markers.length?0:delay
      markers.push({step:steps[markers.length],dueMs:1000*(start-origin),shiftMs:shift})
      return hit.call(this,song,track,event,start+shift/1000,...rest)
    }
    try{wav=await StudioMix.render(score,-1,1,bars)}
    finally{StudioMix.prototype.hit=hit}
    const take=await StudioBenchmark.measure(wav,markers)
    const result=StudioBenchmark.compare(take,reference,sustained)
    const [a,b]=result.markerTrace
    // Independently read the full inter-sample distance. The short report
    // deliberately caps its look-back at 100 ms. Never change detection.
    const pcm=new Int16Array(await wav.arrayBuffer(),44)
    const above=i=>Math.max(Math.abs(pcm[2*i]),Math.abs(pcm[2*i+1]))/32768>=.002
    const start=Math.round(b.dueMs*take.rate/1000)
    let previous=start-1,next=start
    while(previous>=0&&!above(previous))previous--
    while(next<take.frames&&!above(next))next++
    if(previous<0||next>=start+Math.round(.06*take.rate))
      throw Error('No threshold samples bracketing the second source.')
    const ms=n=>Math.round(n*1000)/1000
    return {rate:take.rate,frames:take.frames,shiftMs:delay,sourceGapMs:ms(b.dueMs-a.dueMs-delay),
      thresholdFrames:next-previous,thresholdGapMs:ms((next-previous)*1000/take.rate),
      secondQuietMs:b.wavQuietMs,secondPeak:b.peak,secondAttackMs:b.attackMs,
      attacks:result.attacks,unmatched:result.unmatchedMarkers,status:result.status}
  }
  const control=await trial(0),shifted=await trial(shiftMs)
  if(ctx||playing||ports.access||JSON.stringify(p)!==before)throw Error('Unexpected editor activity.')
  return {control,shifted}
}

async function main(){
  const inputs=cases.map(readCase)
  const browser=await chromium.launch({args:['--mute-audio']})
  try{
    const page=await browser.newPage({serviceWorkers:'block',offline:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{
      value(){throw Error('Unexpected MIDI request.')}
    }))
    await page.goto(pathToFileURL(file).href)
    for(const archived of inputs){
      const {control,shifted}=await page.evaluate(render,archived)
      console.log(JSON.stringify({test:'offline probe spacing',chromium:browser.version(),archived,control,shifted}))
      for(const r of [control,shifted]){
        assert.equal(r.rate,44100)
        assert.ok(r.secondPeak>=.002)
        assert.equal(r.secondQuietMs,Math.min(100,r.thresholdGapMs))
        assert.equal(r.secondAttackMs!==null,r.thresholdFrames>=4410)
      }
      assert.equal(control.frames,shifted.frames)
      assert.equal(control.sourceGapMs,287.5)
      assert.equal(control.status,'ok')
      assert.equal(control.attacks,archived.expected)
      assert.deepEqual(control.unmatched,[])
      assert.equal(shifted.sourceGapMs,+(287.5-archived.shiftMs).toFixed(3))
      assert.equal(shifted.status,'incomplete')
      assert.equal(shifted.attacks,archived.expected-1)
      assert.deepEqual(shifted.unmatched,[2])
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
