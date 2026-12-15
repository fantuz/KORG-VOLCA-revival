'use strict'
const {test}=require('node:test')
const vm=require('node:vm')
const assert=require('node:assert/strict')
require('./project.js')
require('./latency.js')
require('./recorder.js')
require('./benchmark.js')
const {fixture,denseFixture,measure,compare,run,describe}=StudioBenchmark
const score=[0,287.5,737.5,1125,1500,1750]

test('a sustained take has four complete bars of metered voices and one alignment for all 20 notes',()=>{
  const song=fixture(true),load=denseFixture(true)
  const map=Score.timeline(song),band=Score.timeline(load)
  assert.equal(map.steps.length,56)
  assert.equal(map.seconds,7.5)
  assert.equal(band.steps.length,56)
  assert.equal(band.seconds,map.seconds)
  const attacks=[]
  let extra=0
  for(const [j,{scene,position}] of map.steps.entries()){
    const when=map.secondsAt(j*24)
    assert.equal(when,band.secondsAt(j*24))
    const step=band.steps[j]
    for(const [i,lane] of load.scenes[step.scene].entries())
      extra+=Score.events(lane,i,Score.timeAt(load,i,step.position),7).length
    if(song.scenes[scene][0].steps[position].note!==null)attacks.push({ms:when*1000,db:-10})
  }
  assert.equal(attacks.length,20)
  assert.equal(extra,668)
  const take={rate:48000,attacks:attacks.map(({ms,db},i)=>({ms:ms+(i<15?25:42),db}))}
  const result=compare(take,{attacks},true)
  assert.equal(result.status,'ok')
  assert.equal(result.medianOffsetMs,25)
  assert.equal(result.maxResidualMs,17,'drift in the last bar must be visible')
  take.attacks.pop()
  assert.equal(compare(take,{attacks},true).status,'incomplete')
  assert.equal(compare(take,{attacks}).status,'incomplete')
})

test('the dense mix exercises all 23 lanes on the unchanged 14-step marker timeline',()=>{
  const song=denseFixture(),reference=Score.timeline(fixture(),1,1),map=Score.timeline(song)
  assert.equal(map.steps.length,14)
  assert.equal(map.seconds,reference.seconds)
  assert.deepEqual(map.steps.map(s=>s.scene),[...Array(7).fill(0),...Array(7).fill(1)])
  const lanes=Score.tracks.map(()=>0)
  for(const [j,{position,scene}] of map.steps.entries()){
    assert.equal(map.secondsAt(j*24),reference.secondsAt(j*24))
    for(const [i,part] of song.scenes[scene].entries())
      lanes[i]+=Score.events(part,i,Score.timeAt(song,i,position),7).length
  }
  assert.ok(lanes.every(n=>n>0))
  assert.equal(lanes.reduce((a,b)=>a+b,0),167)
  assert.equal(Score.sampleCount(song),1)
  assert.ok(StudioSamples.validate(song.mix[18].sample))
  for(const i of [1,2,3]){
    const {voice,patch}=song.mix[i]
    assert.ok(StudioSynth.validate(voice,patch))
  }
  assert.deepEqual(song.mix.slice(1,4).map(m=>m.voice),['fm','modular','fm2'])
  song.mix[1].patch.operators[0].level=0
  assert.notEqual(denseFixture().mix[1].patch.operators[0].level,0)
  assert.equal(Score.sampleCount(fixture()),0)
})

test('empty worklet input preserves silent stereo frames across chunk boundaries',async()=>{
  let Writer
  const ctx={sampleRate:48000,audioWorklet:{addModule:async url=>{
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),{
      AudioWorkletProcessor:class{constructor(){this.port={}}},sampleRate:48000,
      registerProcessor:(name,source)=>{assert.equal(name,'set-writer');Writer=source}
    })
  }}}
  const chunks=[]
  class Node{
    constructor(){
      this.writer=new Writer()
      this.port={postMessage:data=>this.writer.port.onmessage({data})}
      this.writer.port.postMessage=data=>this.port.onmessage({data})
    }
    connect(){}
  }
  const recorder=new TakeRecorder(ctx,{connect(){}},blob=>chunks.push(blob))
  globalThis.AudioWorkletNode=Node
  try{await recorder.start()}finally{delete globalThis.AudioWorkletNode}
  const processor=recorder.node.writer
  const run=(input,n)=>{
    const output=new Float32Array(n)
    processor.process([input],[[output]])
    assert.ok(output.every(v=>v===0),'monitor output must remain silent')
  }
  run([Float32Array.of(1)],1)
  run([],4099)
  run([Float32Array.of(.25),Float32Array.of(-1)],1)
  recorder.stop()
  const data=new Int16Array(await chunks[0].arrayBuffer(),44)
  assert.equal(data.length,4101*2)
  assert.deepEqual([...data.slice(0,2)],[32767,32767])
  assert.ok(data.slice(2,-2).every(v=>v===0))
  assert.deepEqual([...data.slice(-2)],[8192,-32767])
})

test('the benchmark owns a fresh score and the 7/8 phrase has the expected attacks',()=>{
  const song=fixture()
  const map=Score.timeline(song,1,1)
  assert.equal(map.steps.length,14)
  assert.equal(map.seconds,1.875)
  const steps=song.scenes[0][0].steps
  assert.deepEqual(steps.flatMap((step,i)=>step.note==null?[]:[map.secondsAt(24*i)*1000]),score)
  steps[0].note=101
  assert.equal(fixture().scenes[0][0].steps[0].note,36)
})

function recording(rate,onsets){
  const samples=new Int16Array(rate*4)
  for(const ms of onsets){
    const frame=Math.round(rate*ms/1000)
    samples[2*frame+1]=16384
    samples[2*frame+41]=-16384
  }
  return TakeRecorder.wav(rate,[samples])
}

test('fresh probe captures the first voice setup margin independently of the step clock',async()=>{
  // Simulate first-voice construction advancing the audio clock by 29 ms.
  // No browser timer, audio device or live transport is needed.
  let clock
  const wav=recording(48000,score)
  const node={connect:()=>node,gain:{}}
  const sandbox={
    Score,StudioTiming,performance,setTimeout,clearTimeout,clearInterval:clearImmediate,
    setInterval(fn,poll){
      return setImmediate(()=>{
        for(let ms=0;ms<2100;ms+=poll){clock.currentTime+=poll/1000;fn()}
      })
    },
    AudioWorkletNode:class{},OfflineAudioContext:class{},
    AudioContext:class{
      constructor(){clock=this;this.state='running';this.currentTime=1}
      createGain(){return node}
      createAnalyser(){return node}
      async close(){}
    },
    StudioMix:class{
      constructor(){this.output=node}
      hit(){if(!this.ready){clock.currentTime+=.029;this.ready=true}}
      static async render(){return wav}
    },
    TakeRecorder:class{
      constructor(ctx,meter,finish){this.finish=finish}
      async start(){}
      stop(){this.finish(wav)}
    }
  }
  vm.runInNewContext(require('node:fs').readFileSync(require.resolve('./benchmark.js'),'utf8'),sandbox)
  const pair=await sandbox.StudioBenchmark.run({first:'live'})
  assert.equal(pair.workload,'reference')
  for(const mode of ['balanced','live']){
    const take=pair[mode]
    assert.equal(take.status,'ok',take.reason)
    assert.equal(take.steps,14)
    assert.equal(take.late,0)
    assert.equal(take.voices,6)
    assert.equal(take.loadVoices,0)
    assert.equal(take.denseGuards,0)
    assert.equal(take.loadPeak,0)
    assert.equal(take.leadMs,mode==='live'?24:35)
    assert.equal(take.firstMarginMs,take.leadMs-29)
    assert.equal(take.minMarginMs,take.firstMarginMs)
    assert.equal(take.lateVoices,mode==='live'?1:0)
  }
  assert.match(describe(pair),/1\/6 late voice setups · -5 ms minimum margin/)
  Object.assign(sandbox,{StudioSynth,StudioSamples,Float32Array})
  sandbox.StudioMix.prototype.voices={stop(){}}
  // Silence on the load bus must invalidate an otherwise perfect marker run.
  node.getFloatTimeDomainData=buffer=>buffer.fill(0)
  const silent=await sandbox.StudioBenchmark.run({dense:true})
  assert.equal(silent.workload,'dense')
  assert.equal(silent.balanced.status,'incomplete')
  assert.match(silent.balanced.reason,/dense mix/)
  assert.equal(node.gain.value,0,'both monitors stay at zero gain')
  node.getFloatTimeDomainData=buffer=>buffer.fill(-.25)
  const loaded=await sandbox.StudioBenchmark.run({dense:true})
  for(const result of [loaded.live,loaded.balanced]){
    assert.equal(result.status,'ok',result.reason)
    assert.equal(result.attacks,6)
    assert.equal(result.voices,173)
    assert.equal(result.loadVoices,167)
    assert.equal(result.denseGuards,2)
    assert.equal(result.loadPeak,.25)
  }
  assert.match(describe(loaded),/Dense .*167 extra voices/)
})

test('stereo thresholding handles different sample rates and separates onset offset from residuals',async()=>{
  const take=await measure(recording(48000,score.map((t,i)=>t+12+(i===1?2:0))))
  const reference=await measure(recording(44100,score))
  const result=compare(take,reference)
  assert.equal(result.status,'ok')
  assert.equal(result.attacks,6)
  assert.equal(result.rate,48000)
  assert.equal(result.firstAttackMs,12)
  assert.ok(Math.abs(result.medianOffsetMs-12)<.02)
  assert.ok(Math.abs(result.maxResidualMs-2)<.02)
  assert.ok(result.maxLevelDifferenceDb>0)
})

test('dropouts, extra attacks or a drifting reference cannot produce a convincing offset',async()=>{
  const reference=await measure(recording(48000,score))
  const missing=await measure(recording(48000,score.slice(1)))
  const extra=await measure(recording(48000,[...score,140]))
  const drifted=await measure(recording(48000,score.map((t,i)=>t+i*2)))
  for(const result of [compare(missing,reference),compare(extra,reference),compare(reference,drifted)]){
    assert.equal(result.status,'incomplete')
    assert.equal(result.medianOffsetMs,undefined)
  }
  await assert.rejects(measure(new Blob([new Uint8Array(48)])),/WAV/)
})

test('missing audio or cancellation returns clear diagnostics and no fabricated numbers',async()=>{
  const unavailable=await run()
  assert.equal(unavailable.balanced.status,'unavailable')
  assert.match(describe(unavailable),/AudioWorklet/)
  assert.doesNotMatch(describe(unavailable),/undefined|NaN/)
  const cancelled=await run({first:'live',signal:AbortSignal.abort()})
  assert.match(describe(cancelled),/cancelled/)
  assert.equal(cancelled.live.attacks,undefined)
  await assert.rejects(run({first:'fastest'}),/Choose/)
  await assert.rejects(run({alternate:'stage',first:'live'}),/Choose/)
  await assert.rejects(run({alternate:'balanced'}),/Choose/)
  const stage=await run({first:'stage',alternate:'stage',signal:AbortSignal.abort()})
  assert.match(describe(stage),/Stage · Timing check cancelled/)
  assert.equal(stage.live,undefined)
  await assert.rejects(run({dense:'yes'}),/Choose/)
  await assert.rejects(run({sustained:'yes'}),/Choose/)
})

test('timing tables keep the dense runs separate, preserve retries and still read 1.6',()=>{
  const {execFileSync}=require('node:child_process')
  const table=(file,...args)=>execFileSync(process.execPath,['timing_summary.cjs',file,...args],
    {cwd:__dirname,encoding:'utf8'}).trim().split(/\r?\n/).slice(2)
  const file='results-1.7.jsonl'
  const reference=table(file,'reference'),dense=table(file,'dense')
  assert.ok(reference.length>0&&reference.every(line=>line.includes(' | reference | ')))
  assert.ok(dense.length>0&&dense.every(line=>line.includes(' | dense | ')))
  assert.deepEqual(table(file).sort(),[...reference,...dense].sort())
  assert.ok(dense.some(line=>line.startsWith('| Windows local repeat | chrome | dense | balanced | 6/6 |')))
  assert.ok(dense.some(line=>line.startsWith('| Windows local | chrome | dense | balanced | 2/2 | 12 | 1/28 |')))
  assert.deepEqual(table('results-1.6.jsonl'),table('results-1.6.jsonl','reference'))
})
