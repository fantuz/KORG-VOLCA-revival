'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./latency.js')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare,B=StudioBenchmark
const study=require('../docs/Studio-2.4-matched.json')

test('Windows matched study preserves both orders across Studio releases',()=>{
  const groups=C.review(study)
  assert.deepEqual(groups.map(g=>g.edition),['Studio 2.3','Studio 2.4'])
  const rows=C.matched(...groups)
  assert.equal(rows.length,4)
  for(const {left,right,reason,delta,warning} of rows){
    assert.equal(reason,'')
    assert.equal(warning,false)
    assert.equal(left.rate,48000)
    assert.equal(left.total,2)
    assert.equal(left.attacks,40)
    assert.equal(right.attacks,40)
    assert.equal(delta.worst,0)
    assert.equal(left.worst,left.mode==='live'?.289:left.first==='balanced'?.295:.291)
  }
  assert.equal(C.matchedCsv(...groups).trim().split('\r\n').length,5)
})

function sample(edition,shift=0,missing=false,delay=0){
  const times=[0,287.5,737.5,1125,1500,1750]
  function probe(shift,missing,delay){
    const trace=times.map((ms,i)=>({dueMs:ms+24+delay,shiftMs:i===2?shift:0}))
    const attacks=times.map((ms,i)=>({ms:ms+24+(i===2?shift:0),db:-10}))
    if(missing)attacks.pop()
    return {...B.compare({rate:44100,trace,attacks},{attacks:times.map(ms=>({ms,db:-10}))}),
      steps:14,late:0,restarts:0,leadMs:24,startupMs:89,maxGapMs:31,lateVoices:shift?1:0}
  }
  return {format:'studio-timing/1',edition,first:'live',balanced:probe(0,false,0),live:probe(shift,missing,delay)}
}

test('match all workloads without pooling orders, rates or runtimes',()=>{
  const first=sample('Web 2.4',20),last=sample('Web 2.5',3,false,75)
  const older=C.review([first,{...first,workload:'dense'}])
  const newer=C.review([{...last,workload:'dense'},last,{...last,first:'balanced'}])
  const rows=C.matched(older,newer)
  assert.equal(rows.length,6)
  const live=rows.find(r=>r.left?.mode==='live')
  assert.equal(live.delta.worst,-17)
  assert.equal(live.delta.median,-17)
  assert.equal(live.right.offsets,1)
  assert.equal(live.warning,true)
  assert.equal(rows.filter(r=>r.reason==='Only B').length,2)
  for(const change of [{browser:'firefox'},{version:'alternate'},{arch:'x64'},{platform:'win32'},
    {host:'Other'},{edition:'Desktop 2.5'},{gapMs:10},{workload:'dense'},{first:'balanced'}]){
    assert.ok(C.matched(C.review(first),C.review({...last,...change})).every(r=>!Object.keys(r.delta).length))
  }
  const changedRate=C.review({...last,live:{...last.live,rate:48000}})
  assert.equal(C.matched(C.review(first),changedRate).filter(r=>!r.reason).length,1)
  assert.ok(C.matched(C.review([first,last]),C.review(first)).every(r=>r.reason==='Multiple sources'))
})

test('incomplete and unequal runs stay visible with blank differences and safe CSV',()=>{
  const a=sample('=edition "A"',7),b=sample('B',0,true)
  const missing=C.matched(C.review(a),C.review(b)).find(r=>r.left.mode==='live')
  assert.equal(missing.left.worst,7)
  assert.equal(missing.right.missing,1)
  assert.equal(missing.reason,'Incomplete takes')
  assert.deepEqual(missing.delta,{})
  assert.ok(C.matched(C.review([a,a]),C.review(a)).every(r=>r.reason==='Different trial counts'))
  const lost={...b,live:{status:'unavailable'}}
  assert.ok(C.matched(C.review(lost),C.review(lost)).some(r=>r.reason==='Unknown sample rate'))
  assert.match(C.matchedCsv(C.review(a),C.review(b)),/"Studio · =edition ""A"""/)
  assert.match(C.matchedCsv(C.review(a),C.review(b)),/"Incomplete takes","true"/)
})

const band=B.denseFixture(true),steps=Score.timeline(band).steps
test('an upcoming roll only widens the next internal software scheduling window',()=>{
  const t=new StudioTiming()
  for(const mode of ['live','balanced','stage']){
    t.select(mode)
    const lead=t.begin({})
    t.previewNext(band,steps[5])
    assert.equal(t.horizon,t.settings.ahead)
    t.observeStep(1,.96)
    for(const [ports,write] of [[{mode:'send',buses:[]}],[{mode:'internal',buses:[{}]}],
      [{mode:'follow',buses:[]}],[{mode:'internal',buses:[],input:{}}],[null,true]]){
      t.previewNext(band,steps[5],ports,write)
      assert.equal(t.horizon,t.settings.ahead)
    }
    t.previewNext(band,{...steps[5],queued:1,step:0})
    assert.equal(t.horizon,t.settings.ahead)
    t.previewNext(band,steps[4])
    assert.equal(t.horizon,t.settings.ahead)
    const edited=Score.clone(band)
    t.previewNext(edited,steps[5])
    assert.equal(t.horizon,mode==='stage'?.4:.208)
    assert.equal(t.previewGuards,mode==='stage'?0:1)
    assert.equal(t.startLead,lead)
    assert.equal(t.voices,0)
    t.observeStep(1.1,.96)
    assert.equal(t.horizon,t.settings.ahead)
    for(const mix of edited.mix)mix.mute=true
    t.previewNext(edited,steps[5])
    assert.equal(t.horizon,t.settings.ahead)
    t.previewNext(band,steps[5])
    t.begin()
    assert.equal(t.horizon,t.settings.ahead)
    assert.equal(t.previewGuards,0)
  }
})

// Keep the same 56 steps and all callback deadlines. Model a 92–154 ms
// setup on the first step of a roll, as observed in the 2.4 Intel traces.
// Durations here are simulated. Actual host load varies from take to take.
function sweep(mode,preview,cost,watchSetup=true,repeated=true){
  const t=new StudioTiming()
  t.select(mode)
  const map=Score.timeline(B.fixture(true))
  let due=t.begin({}),j=0,wake=0,before=0
  while(j<steps.length){
    let now=wake
    t.wake(now*1000,due,now)
    for(let budget=4;budget--&&j<steps.length&&due<now+t.horizon;){
      if(due-now>.112)before++
      if(t.observeStep(due,now))due=now+t.settings.lead
      const {scene,position}=steps[j]
      const voices=band.scenes[scene].reduce((n,part,i)=>
        n+Score.events(part,i,Score.timeAt(band,i,position),7).length,0)
      now+=j%7===5?cost:.002
      for(let n=0;n<voices;n++)t.observeVoice(due,now)
      const base=map.secondsAt(j*24)
      due+=map.secondsAt(++j*24)-base
      if(!watchSetup)t.setupSeconds=0 // Isolate the original roll preview.
      if(preview)t.previewNext(band,steps[j])
      if(!repeated)t.extraRoll=false
    }
    wake=Math.max(now,wake+t.settings.poll/1000)
  }
  return [t.late,t.lateVoices,t.restarts,t.voices,before]
}

test('advance notice protects first roll setups under modeled Intel Mac pressure',()=>{
  for(const [cost,prior,earlyBefore,earlyAfter] of [[.002,0,29,48],[.092,160,24,48],[.154,40,45,51]]){
    for(const mode of ['live','balanced','stage']){
      const old=sweep(mode,false,cost),roll=sweep(mode,true,cost,false),candidate=sweep(mode,true,cost)
      assert.equal(candidate[3],668)
      if(mode==='stage')assert.deepEqual(candidate,old)
      else{
        assert.deepEqual(old,[0,prior,0,668,earlyBefore])
        // Track the extra early reads on the sustained paired-roll score.
        // A 154 ms setup warning already covers some of these later chords.
        // The Balanced 2.30 fill reserve reads one additional step more
        // than 112 ms ahead in the 92 ms case, even without setup history.
        const fill=mode==='balanced'&&cost===.092?1:0
        assert.deepEqual(roll,[0,0,0,668,earlyAfter+fill])
        // With repeated 92 ms setup costs, Live 2.27 reads 49 steps more
        // than 112 ms ahead. The 2.28 repeat reserve also moves step 46
        // across that threshold. Both runs retain every voice.
        const earlier=mode==='live'&&cost===.092?1:0
        if(earlier)assert.deepEqual(sweep(mode,true,cost,true,false),[0,0,0,668,49])
        assert.deepEqual(candidate,[0,0,0,668,earlyAfter+fill+2*earlier])
      }
    }
  }
  const severe=sweep('live',true,.4)
  assert.ok(severe[0]&&severe[1]&&severe[2],'major stalls retain late setups, late steps and restarts')
})
