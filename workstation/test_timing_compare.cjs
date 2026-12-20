'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
require('./benchmark.js')
require('./recorder.js')
require('./timing_compare.js')
const C=StudioTimingCompare,B=StudioBenchmark
const score=[0,287.5,737.5,1125,1500,1750]

function probe({delay=0,shift=0,omit=[],middle=0,map=false,rate=48000}={}){
  const reference=score.map(ms=>({ms:ms+1,db:-10}))
  const attacks=reference.map(({ms,db},i)=>({ms:ms+24+(i===2?shift:0)+(i>=3?middle:0),db}))
    .filter((_,i)=>!omit.includes(i))
  const trace=score.map((ms,i)=>({dueMs:ms+24+delay,shiftMs:i===2?shift:0}))
  const frames=2*rate,continuity=map?{firstFrame:128,frames,jumps:1,frameChanges:[[128,3856]]}:null
  return {...B.compare({rate,attacks,trace,frames,continuity},{attacks:reference}),
    steps:14,late:0,restarts:0,leadMs:24,startupMs:89,maxGapMs:31,lateVoices:shift?1:0}
}
const pair=(live,props={})=>({format:'studio-timing/1',first:'balanced',workload:'reference',
  edition:'VOLCA REVIVAL / Web 2.3',balanced:probe(),live,...props})

test('constant trace displacement keeps every original detection and a separate clock diagnostic',()=>{
  const s=probe({delay:75,map:true})
  assert.equal(s.status,'ok')
  assert.equal(s.attacks,6)
  assert.equal(s.maxResidualMs,0)
  assert.deepEqual(s.traceCheck,{state:'offset',unmatched:6,dueMinusAttackMs:74,mappedGapMs:-1})
  assert.deepEqual(s.unmatchedMarkers,[1,2,3,4,5,6])
  assert.equal(s.markerTrace[0].attackMs,null)
  assert.equal(s.attackMs[0],25)
  assert.match(B.describe(pair(s)),/Trace misaligned/)
  // Older files have no derived classification or worklet map.
  delete s.traceCheck
  delete s.continuity.frameChanges
  const rows=C.review(pair(s))
  assert.equal(rows[0].pairs[0].live.trace.state,'offset')
  assert.equal(rows[0].pairs[0].live.trace.mappedGapMs,undefined)
})

test('the archived 19/20 Intel take retains signal evidence without assigning an onset or a cause',()=>{
  const file=require('../docs/studio-2.15/Hosted-2.14-vs-2.15.json').find(r=>
    r.edition==='Studio 2.15'&&r.arch==='x64'&&r.platform==='darwin'&&r.browser==='chromium'&&
    r.workload==='sustained'&&r.first==='live'&&r.run===4)
  const data=structuredClone(file)
  const t=C.review(data)[0].pairs[0].live
  assert.equal(t.attribution,'incomplete')
  assert.ok(t.events.every(e=>e.deviation===null))
  assert.equal(t.evidence.probes[0].beforeMs,197.37)
  assert.deepEqual(t.evidence.probes[1],{missing:true,wavPeak:.039307,quietMs:null,
    monitor:null,beforeMs:20.317,setupMs:5.805})
  assert.equal(t.evidence.jumps,57)
  assert.equal(t.evidence.frameDelta,0)
  assert.deepEqual(data,file)
  const m=data.live.markerTrace[1]
  m.monitor={peak:.06,attack:false}
  const text=C.startsCsv(C.review(data))
  assert.match(text,/probe2_meterPeak.*probe2_meterAttack/)
  assert.match(text,/"0\.06","false"/)
  for(const monitor of [{peak:'=1+1',attack:true},{peak:0,attack:true},{peak:.8,attack:'=1+1'}]){
    m.monitor=monitor
    const groups=C.review(data)
    assert.equal(groups[0].pairs[0].live.evidence.probes[1].monitor,null)
    assert.doesNotMatch(C.startsCsv(groups),/=1\+1/)
  }
})

test('middle gaps, actual missing attacks and late sources cannot become clean by shifting the trace',()=>{
  const missing=probe({delay:75,omit:[0,2]})
  assert.equal(missing.traceCheck.state,'missing')
  assert.equal(missing.status,'incomplete')
  assert.equal(missing.maxResidualMs,undefined)
  const gap=probe({middle:140})
  assert.equal(gap.traceCheck.state,'unmatched')
  assert.equal(gap.maxResidualMs,70)
  const late=probe({shift:80.5})
  assert.equal(late.traceCheck.state,'aligned')
  assert.equal(late.maxResidualMs,80.5)
  const [a]=C.review([pair(late),pair(gap),pair(missing),pair({status:'unavailable'})])
  const [b]=C.review(pair(probe()))
  const {left,delta,reason}=C.compare(a,b).modes.live
  assert.equal(left.all[0].marker,3)
  assert.equal(left.all[0].deviation,80.5)
  assert.equal(left.worst,80.5)
  assert.equal(left.good,2)
  assert.equal(left.total,4)
  assert.equal(left.attacks,16)
  assert.equal(left.expected,24)
  assert.equal(left.loose,1)
  assert.deepEqual(delta,{})
  assert.match(reason,/Incomplete/)
  assert.match(C.csv(a,b),/unavailable/)
})

test('a second detection masked by short separation stays incomplete and uncertain readings stay separate',()=>{
  const data=structuredClone(require('../docs/studio-2.16/Hosted-2.15-vs-2.16.json').find(r=>
    r.edition==='Studio 2.16'&&r.arch==='x64'&&r.platform==='darwin'&&r.browser==='electron'&&
    r.workload==='dense'&&r.first==='balanced'&&r.balanced.status==='incomplete'))
  const t=data.balanced,m=t.markerTrace[1]
  const text=()=>C.startsCsv(C.review(data))
  assert.match(text(),/probeSpacing/)
  assert.match(text(),/Probe 1 source shifted 141\.932 ms later. WAV separation below 100 ms.*tail could mask probe 2/)
  assert.match(B.describe(data),/tail could mask probe 2/)
  assert.deepEqual(t.unmatchedMarkers,[2])
  m.monitor.attack=true
  assert.match(text(),/Meter evidence is inconclusive/)
  delete m.monitor
  assert.doesNotMatch(text(),/tail could mask/)
  m.wavQuietMs=100
  assert.match(text(),/met the 100 ms separation rule/)
  m.windowComplete=false
  assert.match(text(),/Probe 2 spacing is inconclusive/)
  m.windowComplete=true
  t.continuity.frames++
  assert.match(text(),/Probe 2 spacing is inconclusive/)
})

test('only comparable samples receive time deltas, with mixed files kept in separate groups',()=>{
  const base=pair(probe({shift:82}))
  const [before]=C.review(base)
  const [after]=C.review(pair(probe({shift:2})))
  assert.equal(C.compare(before,after).modes.live.delta.worst,-80)
  for(const [change,message] of [[{workload:'dense'},/workloads/],[{gapMs:250},/delays/],
      [{live:probe({rate:44100})},/rates/],[{stage:probe(),live:undefined},/mode pairs/]]){
    const [next]=C.parse(JSON.stringify({...base,...change}))
    const row=C.compare(before,next).modes.live
    assert.deepEqual(row.delta,{})
    assert.match(row.reason,message)
  }
  const list=[base,{...base,edition:'Web 2.2'},{...base,workload:'dense'},base]
  const raw=JSON.stringify(list)
  assert.deepEqual(C.parse(raw).map(g=>g.pairs.length),[2,1,1])
  assert.deepEqual(C.parse(list.map(r=>JSON.stringify(r)).join('\n')),C.parse(raw))
  assert.equal(JSON.stringify(list),raw)
})

test('historical JSONL editions remain readable and do not invent unknown trace information',()=>{
  for(const version of ['1.5','1.6','1.7','1.8']){
    const raw=fs.readFileSync(require.resolve('./results-'+version+'.jsonl'),'utf8')
    const groups=C.parse(raw)
    assert.ok(groups.length>1)
    assert.equal(groups[0].pairs[0].balanced.trace.state,'unknown')
    assert.equal(groups.reduce((total,g)=>total+g.pairs.length,0),raw.trim().split('\n').length)
  }
})

test('the two portable Intel Mac examples retain both the incomplete take and the late marker',()=>{
  const [a,b]=['2.1','2.2'].map(v=>C.review(require('../docs/Studio-'+v+'-timing.json'))[0])
  const {balanced,live}=C.compare(a,b).modes
  assert.equal(live.left.attacks,17)
  assert.equal(live.left.good,0)
  assert.equal(live.left.worst,null)
  assert.equal(live.right.attacks,20)
  assert.equal(live.right.worst,80.59)
  assert.equal(live.right.all[0].marker,16)
  assert.equal(live.left.all[0].trace.state,'missing')
  assert.deepEqual(live.delta,{})
  assert.equal(balanced.delta.worst,0)
})

test('malformed and misleading input cannot generate a fabricated comparison',()=>{
  const row=pair(probe())
  for(const bad of [{},[row,{}],[],Array(257).fill(row),{...row,stage:probe()},
      {...row,first:'unknown'},{...row,workload:'unexpected'},{...row,format:'other'}])assert.throws(()=>C.review(bad))
  for(const field of [{attacks:5},{maxResidualMs:45},{rate:0},{markerTrace:[null]},
      {restarts:Infinity},{attackMs:[1,2,3,4,5,-1]},{status:'pass'}, {unmatchedMarkers:[99]}])
    assert.throws(()=>C.review(pair({...probe(),...field})))
  assert.throws(()=>C.parse('"bad"'))
  assert.throws(()=>C.parse(' '.repeat(2*1024*1024+1)))
  const [g]=C.review({...row,edition:'=1+1,"raw"'})
  assert.match(C.csv(g,null),/"Studio · =1\+1,""raw"""/)
})

test('clock map is opt-in, bounded and records both backward and forward movement',async()=>{
  let Writer
  const env={currentFrame:256,AudioWorkletProcessor:class{constructor(){this.port={}}},
    sampleRate:48000,registerProcessor:(_,source)=>{Writer=source}}
  const ctx={sampleRate:48000,audioWorklet:{addModule:async url=>
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),env)}}
  class Node{
    constructor(){
      this.writer=new Writer()
      this.port={postMessage:data=>this.writer.port.onmessage({data})}
      this.writer.port.postMessage=data=>this.port.onmessage({data})
    }
    connect(){}
  }
  const rec=new TakeRecorder(ctx,{connect(){}},()=>{})
  globalThis.AudioWorkletNode=Node
  try{await rec.start({timing:true})}finally{delete globalThis.AudioWorkletNode}
  const quantum=()=>rec.node.writer.process([[]],[[new Float32Array(128)]])
  quantum()
  env.currentFrame=640
  quantum()
  env.currentFrame=512
  quantum()
  for(let i=0;i<513;i++)quantum()
  rec.stop()
  const c=rec.continuity
  assert.equal(c.jumps,515)
  assert.equal(c.frameChanges.length,512)
  assert.deepEqual(Array.from(c.frameChanges[0]),[128,640])
  assert.deepEqual(Array.from(c.frameChanges[1]),[256,512])
  await rec.start()
  quantum()
  rec.stop()
  assert.equal(rec.continuity.frameChanges,undefined)
})
