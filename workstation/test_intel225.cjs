'use strict'
const assert=require('node:assert/strict')
const test=require('node:test')
const vm=require('node:vm')
const fs=require('node:fs')
require('./project.js')
require('./latency.js')
require('./recorder.js')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare,B=StudioBenchmark
const repeat=require('../docs/studio-2.24/Repeat-2.23-vs-2.24.json')
const original=require('../docs/studio-2.24/Hosted-2.23-vs-2.24.json')
const intel=repeat.find(t=>t.job===156781773242&&t.live?.lateVoices)
const apple=original.find(t=>t.edition==='Studio 2.24'&&t.balanced.reason?.includes('timed out'))
const timeout='Audio timed out. Keep Studio active and try again.'
const fixture=()=>({phase:'schedule',elapsedMs:13004,clockMs:1024,steps:3,probes:2,
  voices:25,lateVoices:1,restarts:0,maxGapMs:171.25,firstReadyMs:4.125})
module.exports={intel,apple,fixture}

// Fast deterministic clock. Leave exactly one promise hanging, simulate the
// actual timeout and require the subsequent mode to close independently.
async function expire(phase){
  let clock,discarded=0,closed=0
  const pending=()=>new Promise(()=>{})
  const node={gain:{},connect:()=>node,getFloatTimeDomainData:a=>a.fill(.2)}
  const fake={
    Score,StudioTiming,performance,setTimeout(fn,ms){
      return setTimeout(fn,ms===300?300:ms<100?ms:30)
    },clearTimeout,clearInterval:clearImmediate,
    setInterval(fn,poll){
      return setImmediate(()=>{
        if(phase!=='schedule')for(let ms=0;ms<2500;ms+=poll){clock.currentTime+=poll/1000;fn()}
      })
    },
    AudioWorkletNode:class{},OfflineAudioContext:class{},
    AudioContext:class{
      constructor(){
        clock=this;this.sampleRate=44100
        this.state=phase==='resume'?'suspended':'running'
        this.currentTime=phase==='clock'?0:1
      }
      createGain(){return node}
      createAnalyser(){return node}
      resume(){return pending()}
      async close(){closed++}
    },
    StudioMix:class{
      constructor(){this.output=node;this.voices={stop(){},prepareOpening(){}}}
      hit(){if(!this.ready){clock.currentTime+=.03483;this.ready=true}}
      static render(){return pending()}
    },
    TakeRecorder:class{
      constructor(ctx,meter,finish){this.finish=finish}
      async start(){if(phase==='arm')return pending()}
      stop(){if(phase!=='flush')this.finish({})}
      discardProbe(){discarded++}
    }
  }
  vm.runInNewContext(fs.readFileSync(require.resolve('./benchmark.js'),'utf8'),fake)
  const pair=await fake.StudioBenchmark.run({first:'live'})
  assert.deepEqual([discarded,closed],[2,2])
  return JSON.parse(JSON.stringify(pair))
}
if(require.main===module){
  test('Bass node allocation fits inside the first local wait and leaves cue, modes and leads unchanged',async()=>{
    const score=B.fixture(),first=Score.cursor(score),clock={state:'running',currentTime:.005}
    const t=new StudioTiming(),calls=[]
    const ports={mode:'internal',buses:[],input:null,output:null}
    const voices={prepareBass:()=>calls.push('bass')}
    const choose=(settings=ports,write=false,s=score)=>t.bassStock(voices,clock,s,first,settings,write)
    assert.equal(typeof choose().prepareOpening,'function','Balanced shares the isolated Bass reserve from 2.27')
    t.select('stage')
    assert.equal(choose(),undefined)
    t.select('live')
    for(const extra of [{mode:'follow'},{input:{}},{output:{}},{buses:[{}]},{notes:true}])
      assert.equal(choose({...ports,...extra}),undefined)
    assert.equal(choose(ports,true),undefined)
    for(const mutate of [
      s=>s.master=0,s=>s.mix[0].level=0,s=>s.mix[0].mute=true,s=>s.mix[0].voice='nubass',
      s=>s.scenes[0][0].steps[0].note=null,
      s=>s.scenes[0][1].steps[0].note=40
    ]){
      const song=structuredClone(score)
      mutate(song)
      assert.equal(choose(ports,false,song),undefined)
    }
    assert.equal(choose(ports,false,B.denseFixture()),undefined)
    const stock=choose()
    assert.deepEqual(calls,[])
    await t.startupPoll(stock)
    assert.deepEqual(calls,['bass'])
    assert.equal(t.warmup(clock,score,first,ports),.060)
    assert.equal(t.begin(clock,score,first,ports),.024)
    assert.equal(choose(),undefined)
    assert.equal(t.begin(clock,score,first,ports),.012)
    assert.equal(t.begin({},B.denseFixture(),first,ports),.044)
  })

  test('first Intel deadline reproduces the lost budget without moving the recording',()=>{
    const saved=structuredClone(intel)
    const [b,l]=C.starts(C.review(intel))
    assert.equal(b.replay,undefined)
    assert.deepEqual([l.step,l.entry,l.ready,l.shift],[24,24,-10.83,10.83])
    assert.deepEqual(l.replay,{work:34.83,reference:-10.83,dense:9.17})
    assert.deepEqual([l.take.rate,l.take.attacks,l.take.lateVoices,l.take.worst],[44100,6,1,13.356])
    assert.equal(l.take.trace.state,'aligned')
    assert.deepEqual(intel,saved)
    for(const mutate of [
      v=>v.restarts++,v=>v.leadMs=10,v=>delete v.markerTrace[0].entryMs,
      v=>v.markerTrace[0].stepMs=27,v=>v.markerTrace[0].entryMs=-30,
      v=>v.markerTrace[0].step=4,v=>v.status='incomplete'
    ]){
      const p=structuredClone(intel)
      mutate(p.live)
      assert.equal(C.starts(C.review(p))[1].replay,undefined)
    }
    assert.equal(C.starts(C.review(apple))[0].take.progress,undefined)
    assert.equal(apple.balanced.reason,timeout)
  })
  for(const phase of ['resume','clock','arm','schedule','flush','reference']){
    test('timeout during '+phase+' retains only private scheduler counters and frees the context',async()=>{
      const pair=await expire(phase),count=['flush','reference'].includes(phase)?14:phase==='schedule'?1:0
      for(const t of [pair.live,pair.balanced]){
        assert.deepEqual(Object.keys(t).sort(),['progress','reason','status'])
        assert.equal(t.status,'unavailable')
        assert.equal(t.reason,timeout)
        assert.deepEqual(Object.keys(t.progress),B.timeoutFields)
        assert.equal(t.progress.phase,phase)
        assert.equal(t.progress.steps,count)
        assert.equal(t.progress.probes,count===14?6:count)
        assert.equal(t.progress.voices,t.progress.probes)
        if(count)assert.equal(t.progress.firstReadyMs,t===pair.live?-10.83:.17)
      }
      const groups=C.parse(JSON.stringify(pair))
      assert.deepEqual(C.starts(groups)[1].take.progress,pair.live.progress)
      assert.equal(C.starts(groups)[1].take.attacks,undefined)
      assert.match(B.describe(pair),/No attack count/)
      assert.match(C.startsCsv(groups),/timeout_firstReadyMs/)
      assert.deepEqual(C.compare(groups[0],groups[0]).modes.live.delta,{})
    })
  }
  test('unavailable progress stays with its own pair and cannot supply measurements or arbitrary text',()=>{
    const first=structuredClone(apple),second=structuredClone(apple)
    second.balanced.progress=fixture()
    const grouped=C.review([first,intel,second])
    const [a,b]=grouped[0].pairs
    assert.equal(a.balanced.progress,undefined)
    assert.deepEqual(b.balanced.progress,fixture())
    assert.equal(grouped[1].pairs[0].live.progress,undefined)
    for(const change of [{phase:'=4+5'},{phase:'resume'},{firstReadyMs:'=1+1'},{steps:-1},
      {steps:3,probes:1},{probes:20},{voices:0},{lateVoices:73},{elapsedMs:10},{restarts:6},
      {phase:'flush'},{elapsedMs:Infinity},{clockMs:-1},{maxGapMs:-1}]){
      second.balanced.progress={...fixture(),...change}
      const t=C.review(second)
      assert.equal(C.starts(t)[0].take.progress,undefined)
      assert.doesNotMatch(C.startsCsv(t),/timeout_|=1\+1|=4\+5/)
    }
    second.balanced.progress={...fixture(),note:'=ignore'}
    const [t]=C.starts(C.review(second))
    assert.deepEqual(t.take.progress,fixture())
  })
}
