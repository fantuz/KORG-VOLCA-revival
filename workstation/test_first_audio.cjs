'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
require('./recorder.js')
require('./benchmark.js')
require('./timing_compare.js')
const C=StudioTimingCompare
const archived=require('../docs/studio-2.8/Intel-2.7-vs-2.8.json')
const example=()=>structuredClone(archived[0])

test('the first detected PCM frame is independent of port delivery, silence, interleaving and chunk boundaries',async()=>{
  let Writer,loads=0
  const env={currentFrame:4800,sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={}}},
    registerProcessor(_,w){Writer=w}}
  const ctx={currentTime:.1,sampleRate:48000,audioWorklet:{async addModule(url){
    loads++
    vm.runInNewContext(decodeURIComponent(url.slice(url.indexOf(',')+1)),env)
  }}}
  globalThis.AudioWorkletNode=class{
    constructor(){
      this.writer=new Writer()
      this.port={postMessage:data=>this.writer.port.onmessage({data})}
      this.writer.port.postMessage=data=>this.port.onmessage({data})
    }
    connect(){}
  }
  let wav
  const rec=new TakeRecorder(ctx,{connect(){}},b=>{wav=b})
  try{
    const pending=rec.prepare()
    assert.equal(rec.active,undefined)
    assert.equal(rec.node,undefined)
    await pending
    await rec.start({actionAt:performance.now(),timing:true})
    const write=(input,n)=>rec.node.writer.process([input],[[new Float32Array(n)]])
    write([],4094)
    env.currentFrame+=4094+128
    write([new Float32Array(4),Float32Array.from([65,-66,300,0],n=>n/32767)],4)
    const signal=rec.firstSignal
    assert.equal(signal.sample,4095)
    assert.equal(signal.frame,4800+4095+128)
    assert.equal(signal.armFrame,4800)
    assert.equal(TakeRecorder.firstMs({...signal,deliveryMs:9999,armMs:10},48000),97.979)
    env.currentFrame+=4
    write([Float32Array.from([.8])],1)
    assert.equal(rec.firstSignal,signal)
    rec.stop()
    const take=await StudioBenchmark.measure(wav)
    assert.equal(Math.round(take.attacks[0].ms*48),signal.sample)
    await rec.start()
    write([Float32Array.from([.6])],1)
    rec.stop()
    assert.equal(rec.firstSignal,null)
    assert.equal(loads,1)
  }finally{delete globalThis.AudioWorkletNode}
})
test('failed preload can be retried and no frame is invented',async()=>{
  let n=0
  const rec=new TakeRecorder({audioWorklet:{async addModule(){if(!n++)throw Error('load')}}})
  await assert.rejects(rec.prepare(),/load/)
  await rec.prepare()
  assert.equal(n,2)
  for(const frame of [null,undefined,10,Infinity,-1])assert.equal(TakeRecorder.firstMs({armFrame:20,frame,armMs:25},48000),null)
})
function withClock(){
  const p=example(),t=p.balanced
  const sample=Math.round(t.attackMs[0]*t.rate/1000)
  t.firstSignal={sample,armFrame:1000,frame:1000+sample,armMs:20,deliveryMs:870}
  t.actionToAudioMs=TakeRecorder.firstMs(t.firstSignal,t.rate)
  t.actionToNoticeMs=870
  t.sustainedGuards=0
  return p
}
test('review validates new readings without adding lead or interpolating historical starts',()=>{
  const p=withClock(),review=x=>C.starts(C.review(x))[0].take
  assert.equal(review(p).audio,p.balanced.actionToAudioMs)
  assert.equal(review(p).notice,870)
  assert.equal(review(example()).audio,undefined)
  for(const field of ['sample','frame','armFrame','armMs']){
    const invalid=withClock()
    invalid.balanced.firstSignal[field]++
    assert.equal(review(invalid).audio,undefined,field)
  }
  p.balanced.actionToNoticeMs='=1+1'
  assert.equal(review(p).notice,undefined)
  const csv=C.startsCsv(C.review(p))
  assert.match(csv,/actionToAudioMs.*actionToNoticeMs.*sustainedGuards/)
  assert.doesNotMatch(csv,/=1\+1|null|undefined|NaN/)
})
