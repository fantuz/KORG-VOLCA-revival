'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./benchmark.js')
require('./long_rehearsal.js')
const {session,parse,csv,clockState}=StudioLongRehearsal

// Walk the real synthetic score with deterministic deadlines. Recording and
// the scheduler's actual clocks are exercised separately in test_long_ui.
function simulate({miss=()=>false,cycles=1,signal=true,omit=false,stamp,displace}={}){
  const bars=[]
  const s=session('live',cycles,(bar,total)=>bars.push([bar,total]))
  s.origin=1
  const song=s.repeat(StudioBenchmark.fixture(true)),band=s.repeat(StudioBenchmark.denseFixture(true))
  const a=Score.timeline(song),b=Score.timeline(band)
  assert.equal(a.steps.length,56*cycles)
  assert.equal(b.steps.length,a.steps.length)
  assert.equal(a.seconds,cycles*7.5)
  assert.equal(b.seconds,a.seconds)
  const m={steps:a.steps.length,lateVoices:0,loadVoices:0,voices:0,late:0,
    sustainedGuards:0,restarts:0,minMarginMs:10,maxGapMs:12}
  const live={attacks:[],trace:[],rate:48000},reference={attacks:[]}
  if(stamp)s.arm(1,0)
  let prev=0
  for(const [j,step] of b.steps.entries()){
    const base=a.secondsAt(j*24)
    assert.equal(base,b.secondsAt(j*24))
    let voice=0
    const event=(i,hit,source)=>{
      const due=s.origin+a.secondsAt(j*24+hit.offset)
      const late=miss(j+1,source,++voice)
      const ready=due+(late ? .002 : -.010)
      s.voice(j,voice,source,i,hit,due,ready,late?due+.001:due,10,j?12:null)
      if(late){m.lateVoices++;m.minMarginMs=-2}
      if(source!=='probe')m.loadVoices++
      m.voices++
    }
    for(const [i,part] of band.scenes[step.scene].entries()){
      for(const hit of Score.events(part,i,Score.timeAt(band,i,step.position),7))
        event(i,hit,step.position>=5?'roll':'ordinary')
    }
    const level=typeof signal==='function'?signal(j):signal
    s.step(j,false,[level?1:0],1+base,1+base-.12,48000)
    if(stamp){
      const time=stamp(base*1000)
      s.observeClock(1+base,time,j!==102,j!==205)
      m.maxGapMs=Math.max(m.maxGapMs,Math.round(time-prev))
      prev=time
    }
    const {scene,position}=a.steps[j]
    const note=song.scenes[scene][0].steps[position].note
    if(note!=null){
      event(0,{note,offset:0},'probe')
      const ms=base*1000+25+(j>=56*7?17:0)
      live.trace.push({step:j+1,dueMs:ms,shiftMs:0})
      live.attacks.push({ms,db:-10})
      reference.attacks.push({ms:base*1000,db:-10})
    }
  }
  assert.equal(bars.length,4*cycles)
  assert.deepEqual(bars.at(-1),[4*cycles,4*cycles])
  if(omit)live.attacks.pop()
  if(displace)live.trace[displace-1].dueMs+=90
  if(stamp)s.elapsed(0,stamp(a.seconds*1000),1,1+a.seconds)
  return s.finish(m,StudioBenchmark.compare(live,reference,true,cycles))
}

test('a full attack count preserves the first unmatched marker and withholds block peaks',()=>{
  const r=simulate({cycles:8,displace:61})
  assert.deepEqual([r.attacks,r.trace,r.firstUnmatched,r.status],[160,'unmatched',61,'incomplete'])
  assert.ok(r.blocks.every(b=>b.peakMs===null))
  assert.deepEqual(parse(JSON.stringify(r)),r)
  for(const n of [0,-1,1.1,161,'61',null])assert.throws(()=>parse(JSON.stringify({...r,firstUnmatched:n})))
  assert.throws(()=>parse(JSON.stringify({...simulate(),firstUnmatched:1})))
  delete r.firstUnmatched
  assert.deepEqual(parse(JSON.stringify(r)),r)
})

test('one 60-second score, 448 steps, 5344 load voices and 160 probes share one offset',()=>{
  const report=simulate({cycles:8})
  assert.equal(report.status,'ok')
  assert.equal(report.voices,5504)
  assert.equal(report.attacks,160)
  assert.equal(report.maxResidualMs,17,'a slip in the last four bars stays visible')
  assert.deepEqual(report.blocks.map(b=>b.peakMs),[0,0,0,0,0,0,0,17])
  assert.deepEqual(parse(JSON.stringify(report)),report)
})

test('block clocks distinguish a slow audio clock from a missing attack and preserve focus observations',()=>{
  const r=simulate({cycles:8,stamp:t=>t+Math.min(7500,Math.max(0,t-15000))})
  assert.equal(r.status,'ok')
  assert.equal(clockState(r),'slow')
  assert.equal(r.audioClockMs,60000)
  assert.equal(r.playbackMs,67500)
  assert.deepEqual(r.clocks.map(c=>c.playbackMs),[7500,7500,15000,7500,7500,7500,7500,7500])
  assert.ok(r.clocks.every(c=>c.audioClockMs===7500))
  assert.deepEqual(r.clocks.map(c=>c.visible),[true,false,true,true,true,true,true,true])
  assert.deepEqual(r.clocks.map(c=>c.focused),[true,true,true,false,true,true,true,true])
  assert.equal(r.clocks[2].maxGapMs,300)
  assert.deepEqual(parse(JSON.stringify(r)),r)
  const rows=csv(r).trim().split('\r\n')
  assert.ok(rows.every(row=>row.split(',').length===35))
  assert.match(rows[3],/"dense","slow","15000","7500","300","true","true"/)
  const even=simulate({cycles:8,stamp:t=>t})
  assert.equal(clockState(even),'steady')
  const uneven=simulate({cycles:8,stamp:t=>t+Math.min(300,Math.max(0,t-15000)/25)})
  assert.equal(clockState(uneven),'uneven','a single bad block is visible below the overall threshold')
  assert.equal(clockState(simulate({})),'unknown')
})

test('probes alone have separate counts, and invalid clock measurements cannot be imported',()=>{
  const r=simulate({cycles:8,stamp:t=>t})
  for(const change of [
    x=>x.clocks.pop(),x=>delete x.workload,x=>x.clocks[4].playbackMs++,
    x=>x.clocks[3].maxGapMs=999,x=>x.clocks[2].focused='true',
    x=>x.clocks[0].device='private',x=>x.workload='reference',x=>x.workload='=2+2'
  ]){
    const bad=structuredClone(r)
    change(bad)
    assert.throws(()=>csv(bad),/valid Studio/)
  }
  Object.assign(r,{workload:'reference',voices:160,loadVoices:0})
  for(const b of r.blocks)b.signal=false
  assert.deepEqual(parse(JSON.stringify(r)),r)
  assert.match(csv(r),/"reference","steady"/)
  r.blocks[3].signal=true
  assert.throws(()=>csv(r),/valid Studio/)
})

test('first and last 15 seconds keep clock speed, wake gaps, offset and jump counts independent',()=>{
  const {clockWindows,clockCsv,review}=StudioLongRehearsal
  const r=simulate({cycles:8,stamp:t=>t+Math.max(0,t-45000)})
  Object.assign(r,{status:'incomplete',trace:'offset',recorder:{frames:2880000,wavFrames:2880000,jumps:12}})
  r.blocks.forEach(b=>{b.peakMs=null})
  const parsed=parse(JSON.stringify(r))
  assert.deepEqual(parsed,r)
  const {first,last,change}=clockWindows(parsed)
  assert.equal(first.speed,100)
  assert.equal(last.speed,50)
  assert.equal(change,-50)
  assert.equal(first.visible,false)
  assert.equal(last.maxGapMs,300)
  const rows=clockCsv(parsed).trim().split('\r\n')
  assert.equal(rows.length,13)
  assert.ok(rows.every(row=>row.split(',').length===19))
  assert.match(rows[1],/"first","1","8","true","live","dense","incomplete","offset"/)
  assert.match(rows[2],/"last","25","32".*"30000","15000","50","300".*"12","2880000","2880000"/)
  assert.equal(clockWindows(simulate({})),null)
  for(const bad of [{frames:-1},{jumps:1.5},{frames:2,wavFrames:2},{wavFrames:2880001},
    {jumps:'=1+1'},{private:'device'}]){
    const input={...r,recorder:{...r.recorder,...bad}}
    assert.throws(()=>review(input))
    assert.throws(()=>clockCsv(input))
    assert.throws(()=>csv(input))
  }
  const lost={...r,trace:'frame-loss',maxResidualMs:null,recorder:{...r.recorder,wavFrames:2879872}}
  assert.deepEqual(review(lost),lost)
  assert.throws(()=>review({...lost,recorder:r.recorder}))
})

test('late voices include ordinary steps away from probes and rolls, with per-voice audio timestamps',()=>{
  const r=simulate({miss:(step,source,n)=>step===47&&n===1||step===6&&source==='probe'||step===7&&n===1})
  assert.deepEqual(r.late.map(e=>[e.source,e.step,e.marginMs,e.shiftMs]),
    [['probe',6,-2,1],['roll',7,-2,1],['ordinary',47,-2,1]])
  assert.equal(r.late.at(-1).voice,1)
  assert.equal(r.late.at(-1).readyMs-r.late.at(-1).dueMs,2)
  assert.equal(r.lateSteps,0)
  assert.equal(r.lateVoices,3)
  assert.equal(r.status,'ok','capture validity and lateness are separate')
  const rows=csv(r).trim().split('\r\n')
  assert.equal(rows.length,5)
  for(const row of rows)assert.equal(row.split(',').length,28)
  assert.match(rows.at(-1),/"47","1","ordinary"/)
})

test('bounded late detail retains complete totals in all eight blocks',()=>{
  const r=simulate({miss:()=>true,cycles:8})
  assert.equal(r.late.length,128)
  assert.equal(r.lateVoices,5504)
  for(const b of r.blocks)assert.deepEqual([b.ordinary,b.roll,b.probe],[324,344,20])
  const text=JSON.stringify(r,null,2)
  assert.ok(text.length<128*1024)
  assert.deepEqual(parse(text),r)
})

test('missing probes and silent load cannot masquerade as a complete capture',()=>{
  const missing=simulate({omit:true})
  assert.equal(missing.trace,'missing')
  assert.equal(missing.status,'incomplete')
  assert.equal(missing.blocks[0].peakMs,null)
  const silent=simulate({signal:false})
  assert.equal(silent.status,'incomplete')
  assert.equal(silent.blocks[0].signal,false)
})

test('slow progress and a frozen clock have distinct outcomes',()=>{
  const trial=session('balanced',8)
  for(let i=0;i<12;i++)trial.observeClock(i*.5,i*7500)
  assert.throws(()=>trial.observeClock(5.5,92500),/clock stopped/)
  const r=simulate({})
  assert.throws(()=>csv({...r,playbackMs:8000}),/valid Studio/)
  assert.throws(()=>csv({...r,playbackMs:8000,audioClockMs:-10}),/valid Studio/)
  const slow={...r,playbackMs:11000,audioClockMs:7700}
  assert.deepEqual(parse(JSON.stringify(slow)),slow)
  assert.ok(csv(slow).includes('"11000","7700"'))
})

test('a previous mixer tail during scheduler lookahead does not credit a silent block',()=>{
  const r=simulate({cycles:8,signal:j=>j<59||j>=112})
  assert.equal(r.status,'incomplete')
  assert.deepEqual(r.blocks.map(b=>b.signal),[true,false,true,true,true,true,true,true])
})

test('rejects wrong report type, oversize input and inconsistent totals, labels or times',()=>{
  const r=simulate({miss:(step,source,n)=>step===47&&n===1})
  for(const change of [
    x=>x.format='studio-timing/1', x=>x.voices--, x=>x.project='private', x=>x.trace='missing',
    x=>x.status='incomplete', x=>x.late[0].source='=1+1', x=>x.late[0].track=0,
    x=>x.late[0].dueMs-=2, x=>x.blocks[0].ordinary=0, x=>x.late[0].step=56,
    x=>x.blocks[0].peakMs='0', x=>x.late[0].shiftMs=Infinity, x=>x.blocks[0].minMarginMs=1
  ]){
    const copy=structuredClone(r)
    change(copy)
    assert.throws(()=>csv(copy),/valid Studio/)
  }
  assert.throws(()=>parse(' '.repeat(131073)+JSON.stringify(r)),/valid Studio/)
  assert.throws(()=>session('live',40),/valid mode/)
  assert.throws(()=>session('random',8),/valid mode/)
})

test('pre-cancelled and unavailable audio checks fail without creating a context',async()=>{
  await assert.rejects(StudioBenchmark.rehearse({signal:AbortSignal.abort()}),/cancelled/)
  await assert.rejects(StudioBenchmark.rehearse(),/requires Web Audio/)
})

test('Optional test buffer stays strict and in sync with the five shared worksheet validators',()=>{
  const read=file=>require('node:fs').readFileSync(require('node:path').join(__dirname,file),'utf8').replaceAll('\r\n','\n')
  const src=read('long_rehearsal.js')
  const start=src.indexOf('  function review(r){'),end=src.indexOf('  function parse(',start)
  assert.ok(start>=0&&end>start)
  const validator=src.slice(start,end).trimEnd()
  for(let n=21;n<=25;n++)
    assert.ok(read('../docs/studio-2.'+n+'/intel.html').includes(validator),'Update shared validator in Studio 2.'+n)
  const old=simulate()
  assert.deepEqual(parse(JSON.stringify(old)),old)
  for(const buffer of ['interactive','balanced','playback'])
    assert.deepEqual(parse(JSON.stringify({...old,buffer})),{...old,buffer})
  for(const buffer of [null,'low',1,{},['interactive']])
    assert.throws(()=>parse(JSON.stringify({...old,buffer})))
})

test('Both short comparisons survive reversed minute order, retries and different rates',()=>{
  const remember=StudioLongRehearsal.bufferComparison()
  function run(buffer,cycles,gap,options={}){
    return remember({buffer,cycles,workload:'loaded',rate:48000,mode:'balanced',attacks:cycles*20,
      playbackMs:7500*cycles+gap,audioClockMs:7500*cycles,lateVoices:0,restarts:0,...options})
  }
  run('playback',1,1)
  assert.match(run('interactive',1,2),/Previous playback .*Current interactive/)
  assert.match(run('interactive',8,3),/interactive 2 \/ 3 ms/)
  const both=run('playback',8,4)
  assert.match(both,/Previous interactive .*Current playback/)
  assert.match(both,/playback 1 \/ 4 ms · interactive 2 \/ 3 ms/)
  for(const options of [{rate:44100},{workload:'reference'},{mode:'live'}]){
    assert.doesNotMatch(run('playback',8,9,options),/Previous|7.5 s/)
  }
  assert.match(run('playback',8,-2.51),/playback 1 \/ -2.5 ms · interactive 2 \/ 3 ms/)
})
