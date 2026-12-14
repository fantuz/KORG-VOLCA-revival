'use strict'
const {test}=require('node:test')
const vm=require('node:vm')
const assert=require('node:assert/strict')
require('./project.js')
require('./latency.js')
require('./recorder.js')
require('./benchmark.js')
const {fixture,measure,compare,run,describe}=StudioBenchmark
const score=[0,287.5,737.5,1125,1500,1750]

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
  for(const mode of ['balanced','live']){
    const take=pair[mode]
    assert.equal(take.status,'ok',take.reason)
    assert.equal(take.steps,14)
    assert.equal(take.late,0)
    assert.equal(take.voices,6)
    assert.equal(take.leadMs,mode==='live'?24:35)
    assert.equal(take.firstMarginMs,take.leadMs-29)
    assert.equal(take.minMarginMs,take.firstMarginMs)
    assert.equal(take.lateVoices,mode==='live'?1:0)
  }
  assert.match(describe(pair),/1\/6 late voice setups · -5 ms minimum margin/)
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
})
