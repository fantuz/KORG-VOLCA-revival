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

test('timing tap consumes input without a monitor and counts empty render quanta',async()=>{
  let Writer,outputs
  const env={currentFrame:0,sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={}}},
    registerProcessor(_,w){Writer=w}}
  const ctx={currentTime:0,sampleRate:48000,audioWorklet:{async addModule(url){
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),env)
  }}}
  globalThis.AudioWorkletNode=class{
    constructor(context,name,options){
      outputs=options.numberOfOutputs
      this.writer=new Writer()
      this.port={postMessage:data=>this.writer.port.onmessage({data})}
      this.writer.port.postMessage=data=>this.port.onmessage({data})
    }
    connect(){assert.fail('A timing tap must have no speaker connection')}
  }
  const recorder=new TakeRecorder(ctx,{connect(){}},()=>{})
  try{await recorder.start({timing:true})}finally{delete globalThis.AudioWorkletNode}
  assert.equal(outputs,0)
  const tap=recorder.node.writer
  tap.process([[]],[])
  env.currentFrame=128
  env.renderQuantumSize=256
  tap.process([[]],[])
  env.currentFrame=384
  tap.process([[new Float32Array(256)]],[])
  recorder.stop()
  assert.equal(recorder.continuity.emptyFrames,384)
  assert.equal(recorder.continuity.frames,640)
  assert.equal(recorder.continuity.jumps,0)
})

test('discarding a private timing tap drops PCM, ends processing and prevents an abandoned start',async()=>{
  const worklet={currentFrame:0,sampleRate:48000,
    AudioWorkletProcessor:class{constructor(){this.port={}}},
    registerProcessor:(_,source)=>{worklet.Writer=source}}
  const ctx={audioWorklet:{async addModule(url){
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),worklet)
  }}}
  const bus={connect(node){this.node=node},disconnect(node){assert.equal(this.node,node);this.node=null}}
  let finished=0,created=0,closed=0
  const recorder=()=>new TakeRecorder(ctx,bus,()=>finished++)
  globalThis.AudioWorkletNode=class{
    constructor(){
      created++
      this.writer=new worklet.Writer()
      this.port={postMessage:data=>this.writer.port.onmessage({data}),close(){closed++}}
      this.writer.port.postMessage=data=>this.port.onmessage?.({data})
    }
  }
  try{
    const r=recorder()
    await r.start({timing:true})
    const tap=r.node
    assert.equal(tap.writer.process([[new Float32Array(4097)]],[]),true)
    assert.equal(r.chunks.length,1)
    r.discardProbe()
    r.discardProbe()
    assert.equal(tap.writer.process([[]],[]),false)
    assert.equal(tap.port.onmessage,null)
    assert.equal(closed,1)
    assert.equal(bus.node,null)
    assert.equal(r.active,false)
    assert.equal(r.chunks.length,0)
    assert.equal(finished,0)
    const pending=recorder()
    const arm=pending.start({timing:true})
    pending.discardProbe()
    await assert.rejects(arm,/interrupted/)
    assert.equal(created,1)
  }finally{delete globalThis.AudioWorkletNode}
})

test('empty worklet input preserves silent stereo frames across chunk boundaries',async()=>{
  let Writer
  const worklet={currentFrame:256,
    AudioWorkletProcessor:class{constructor(){this.port={}}},sampleRate:48000,
    registerProcessor:(name,source)=>{assert.equal(name,'set-writer');Writer=source}}
  const ctx={sampleRate:48000,audioWorklet:{addModule:async url=>{
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),worklet)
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
    worklet.currentFrame+=n
    assert.ok(output.every(v=>v===0),'monitor output must remain silent')
  }
  run([Float32Array.of(1)],1)
  run([],4099)
  worklet.currentFrame+=128
  run([Float32Array.of(.25),Float32Array.of(-1)],1)
  recorder.stop()
  assert.deepEqual({...recorder.continuity},{firstFrame:256,frames:4101,emptyFrames:4099,
    jumps:1,jumpFrames:128,driftFrames:128})
  const data=new Int16Array(await chunks[0].arrayBuffer(),44)
  assert.equal(data.length,4101*2)
  assert.deepEqual([...data.slice(0,2)],[32767,32767])
  assert.ok(data.slice(2,-2).every(v=>v===0))
  assert.deepEqual([...data.slice(-2)],[8192,-32767])
  await recorder.start()
  assert.equal(recorder.continuity,null)
  run([],128)
  run([],128)
  recorder.stop()
  assert.deepEqual({...recorder.continuity},{firstFrame:4485,frames:256,emptyFrames:256,
    jumps:0,jumpFrames:0,driftFrames:0})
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

test('Cancel releases the private clock before another rehearsal even after a delayed or failed close',async()=>{
  const logs=[],created=[],releases=[]
  let settle
  const node={connect:()=>node,gain:{},disconnect(){logs.push('disconnect')}}
  const sandbox={
    Score,StudioTiming,performance,clearTimeout,clearInterval,setInterval,
    document:{hidden:false,hasFocus:()=>true},
    // Force only the 300 ms UI wait to expire. Never resolve the device
    // promise implicitly or change any production timing limit.
    setTimeout(fn,ms){return setTimeout(fn,ms===300?1:ms)},
    AudioWorkletNode:class{},OfflineAudioContext:class{},
    AudioContext:class{
      constructor(){
        this.state='running';this.began=performance.now();this.sampleRate=48000
        this.id=1+created.length;created.push(this.id)
      }
      get currentTime(){return 1+(performance.now()-this.began)/1000}
      createGain(){return node}
      createAnalyser(){return node}
      async close(){
        logs.push('close')
        releases.push(this.id)
        if(releases.length===1)await new Promise(resolve=>{settle=resolve})
        if(releases.length===2)throw Error('Temporary device error')
        this.state='closed'
      }
    },
    StudioMix:class{
      constructor(){this.output=node}
      hit(){}
    },
    TakeRecorder:class{
      async start(){this.active=true}
      discardProbe(){logs.push('discard');this.active=false}
      stop(){logs.push('unexpected flush')}
    }
  }
  for(const file of ['./long_rehearsal.js','./benchmark.js'])
    vm.runInNewContext(require('node:fs').readFileSync(require.resolve(file),'utf8'),sandbox)
  const {rehearse}=sandbox.StudioBenchmark
  const restarted=[]
  const cancel=async()=>{
    const controller=new AbortController()
    let partial
    await assert.rejects(rehearse({mode:'live',workload:'reference',signal:controller.signal,
      onRestart:r=>restarted.push(r),
      onProgress:()=>controller.abort(),onPartial:r=>{partial=r}}),/cancelled/)
    assert.equal(partial.reason,'cancelled')
  }
  await cancel()
  assert.deepEqual(logs,['discard','disconnect','close'])
  await assert.rejects(rehearse({workload:'reference'}),/still closing/)
  assert.deepEqual(created,[1])
  const retry=cancel() // begin while the previous close is still pending
  assert.deepEqual(created,[1])
  settle()
  await retry // the retry joins the first close, then its own close fails
  await cancel() // retry it before allocating the third context
  assert.equal(restarted.length,2)
  assert.ok(restarted.every(r=>r.ready&&r.advances>=2&&r.audioClockMs>=12))
  assert.deepEqual(created,[1,2,3])
  assert.deepEqual(releases,[1,2,2,3])
})

test('fresh probe captures the first voice setup margin independently of the step clock',async()=>{
  // Simulate first-voice construction advancing the audio clock by 29 ms.
  // No browser timer, audio device or live transport is needed.
  // Drive both clocks from the fixture. A host pause between two synthetic
  // ticks must not introduce a real wake warning into the no-stall control.
  let clock,wall=0
  const wav=recording(48000,score)
  const node={connect:()=>node,gain:{}}
  const sandbox={
    Score,performance:{now:()=>wall},setTimeout,clearTimeout,clearInterval:clearImmediate,
    setInterval(fn,poll){
      return setImmediate(()=>{
        for(let ms=0;ms<2100;ms+=poll){wall+=poll;clock.currentTime+=poll/1000;fn()}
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
      hit(){if(!this.ready){wall+=29;clock.currentTime+=.029;this.ready=true}}
      static async render(){return wav}
    },
    TakeRecorder:class{
      constructor(ctx,meter,finish){this.finish=finish}
      async start(){}
      stop(){this.finish(wav)}
    }
  }
  vm.createContext(sandbox)
  for(const file of ['./latency.js','./benchmark.js'])
    vm.runInContext(require('node:fs').readFileSync(require.resolve(file),'utf8'),sandbox)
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
    assert.equal(take.markerTrace.length,6)
    const first=take.markerTrace[0]
    assert.equal(first.step,1)
    assert.equal(first.wakeMs,null)
    assert.equal(first.stepMs,take.leadMs)
    assert.equal(first.entryMs,take.leadMs)
    assert.equal(first.readyMs,take.leadMs-29)
    assert.equal(first.shiftMs,0)
    assert.ok(take.markerTrace[1].wakeMs>0)
    assert.equal(take.maxGapMs,(mode==='live'?8:20)+29)
  }
  assert.match(describe(pair),/1\/6 late voice setups · -5 ms minimum margin/)
  Object.assign(sandbox,{StudioSynth,StudioSamples,Float32Array})
  let prepared=0
  sandbox.StudioMix.prototype.voices={stop(){},prepareOpening(){prepared++}}
  // Silence on the load bus must invalidate an otherwise perfect marker run.
  node.getFloatTimeDomainData=buffer=>buffer.fill(0)
  const silent=await sandbox.StudioBenchmark.run({dense:true})
  assert.equal(prepared,0,'an already mature clock skips the optional stock')
  assert.equal(silent.workload,'dense')
  assert.equal(silent.balanced.status,'incomplete')
  assert.match(silent.balanced.reason,/dense mix/)
  assert.equal(node.gain.value,0,'both monitors stay at zero gain')
  node.getFloatTimeDomainData=buffer=>buffer.fill(-.25)
  const loaded=await sandbox.StudioBenchmark.run({dense:true})
  assert.equal(prepared,0,'never add a preparation wait to an already running clock')
  for(const result of [loaded.live,loaded.balanced]){
    assert.equal(result.status,'ok',result.reason)
    assert.equal(result.attacks,6)
    assert.equal(result.voices,173)
    assert.equal(result.leadMs,result===loaded.balanced?128:44)
    assert.equal(result.markerTrace[0].stepMs,result.leadMs)
    assert.equal(result.loadVoices,167)
    assert.equal(result.denseGuards,2)
    assert.equal(result.loadPeak,.25)
    assert.deepEqual(Array.from(result.rollTrace,row=>[row.step,row.voices]),
      [[6,20],[7,23],[13,20],[14,23]])
    assert.ok(result.rollTrace.every(row=>Number.isFinite(row.minMarginMs)&&!row.lateVoices&&!row.restarted))
    // Live now previews the second large step too, even without a wake warning.
    assert.deepEqual(Array.from(result.rollTrace.filter(row=>row.preview),row=>row.step),
      result===loaded.live?[6,7,13,14]:[6,13])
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

test('the Intel Live capture retains its unmatched first, third and tenth markers',()=>{
  // Sustained web trace in job 152944398357. Approximate due times from
  // the original 24 ms cold lead. No per-marker margins existed in 2.1.
  const offline=[6.712,293.946,743.9,1131.406,1506.281,1881.723,2168.934,2618.889,3006.395,
    3381.293,3756.667,4043.946,4493.9,4881.406,5256.281,5631.655,5918.957,6368.912,6756.395,7131.293]
  const live=[317.891,1155.397,1530.295,1905.42,2192.902,2642.88,3030.408,3780.431,4067.891,
    4517.891,4905.397,5280.295,5655.42,5942.902,6392.88,6780.408,7155.283]
  const trace=offline.map((_,i)=>({dueMs:24+Math.floor(i/5)*1875+score[i%5],shiftMs:0}))
  const result=compare({rate:44100,trace,attacks:live.map(ms=>({ms}))},
    {attacks:offline.map(ms=>({ms}))},true)
  assert.equal(result.status,'incomplete')
  assert.equal(result.medianOffsetMs,undefined)
  assert.deepEqual(result.unmatchedMarkers,[1,3,10])
  assert.deepEqual(result.markerTrace.map(m=>m.attackMs).filter(t=>t!==null),live)
  assert.match(describe({balanced:result,live:result}),/Unmatched markers 1, 3, 10/)
})

test('a shifted attack remains late and a short WAV cannot pass on attack count alone',async()=>{
  const reference=await measure(recording(48000,score))
  const rows=score.map((dueMs,i)=>({dueMs:dueMs+24,shiftMs:i===0?72:0}))
  const clock={frames:96000,jumps:2,jumpFrames:256,driftFrames:0}
  const measured=await measure(recording(48000,rows.map(r=>r.dueMs+r.shiftMs)),rows,clock)
  const result=compare(measured,reference)
  assert.deepEqual(result.unmatchedMarkers,[])
  assert.equal(result.markerTrace[0].peak,.5)
  assert.equal(result.markerTrace[0].attackMs,96)
  assert.equal(result.maxResidualMs,72)
  assert.equal(result.continuity.wavFrames,96000)
  clock.frames+=128
  const lost=compare(measured,reference)
  assert.equal(lost.status,'incomplete')
  assert.equal(lost.maxResidualMs,undefined)
  assert.match(lost.reason,/frame count/)
})

test('the opening meter reads two shifted windows only, dropping stale reads instead of reporting silence',()=>{
  const rows=[{due:1,shiftMs:100},{due:1.4,shiftMs:0},{due:2,shiftMs:0}]
  let reads=0
  const rate=48000,meter={getFloatTimeDomainData(a){
    a.fill(0)
    // 80 ms before the read, with an earlier signal close to the second probe.
    a[a.length-3840]=.25
    if(reads++)a[a.length-4800]=.125
  }}
  const sample=StudioBenchmark.observeOpening(meter,rate)
  sample(rows,1.12)
  assert.equal(reads,0)
  sample(rows,1.18)
  sample(rows,1.48)
  sample(rows,2.08)
  assert.equal(reads,2)
  assert.deepEqual(rows.map(r=>r.monitor),[{peak:.25,attack:true},{peak:.25,attack:false},undefined])
  StudioBenchmark.observeOpening(meter,rate)(rows,2)
  assert.deepEqual(rows.slice(0,2).map(r=>r.monitor),[null,null])
  assert.equal(reads,2)
  assert.equal(StudioBenchmark.observeOpening(meter,384000),undefined)
})

test('a short quiet gap, a silent window and a truncated window yield different evidence',async()=>{
  const rows=score.map((dueMs,i)=>({dueMs,shiftMs:i===0?220:0}))
  const reference=await measure(recording(48000,score))
  const clock={frames:96000,jumps:5}
  const trial=async notes=>compare(await measure(recording(48000,notes),rows,clock),reference)
  const close=await trial([220,...score.slice(1)])
  assert.equal(close.status,'incomplete')
  assert.equal(close.attacks,5)
  assert.deepEqual(close.unmatchedMarkers,[2])
  assert.equal(close.markerTrace[1].wavQuietMs,67.083)
  assert.equal(close.markerTrace[2].wavQuietMs,undefined)
  const summary=t=>StudioBenchmark.probeSummary(StudioBenchmark.probeEvidence(t))
  assert.match(summary(close),/WAV window signal · 67\.083 ms separation .*5 worklet clock jumps · WAV frame count matches/)
  const silent=await trial([220,...score.slice(2)])
  assert.match(summary(silent),/Probe 2 · WAV window zero/)
  rows[1].dueMs=1990
  const truncated=await trial([220,...score.slice(2)])
  assert.match(summary(truncated),/Probe 2 · WAV window unknown/)
  assert.equal(truncated.markerTrace[1].windowComplete,false)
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
