'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
for(const name of ['project','latency','mix','benchmark','long_rehearsal','../recovery/rig','tribe_sync','tribe_ranges'])require('./'+name)
const set=StudioLongRehearsal.session('balanced',8,undefined,'dense')
const score=set.repeat(StudioBenchmark.denseFixture(true)),steps=Score.timeline(score).steps
const env={Score,performance:{now:()=>0}}
vm.runInNewContext(require('node:fs').readFileSync(require.resolve('./latency.js'),'utf8'),env)
test('local cold chord keeps 44 ms of lead and needs two short consecutive polls',()=>{
  for(const reason of ['ok','gap','flat','output','notes','writing','suspended','unprepared','old','muted']){
    const ctx={currentTime:0,state:'running'},t=new env.StudioTiming(),p=structuredClone(score)
    const port={mode:'internal',buses:[]}
    t.select('live')
    const g=t.startupGate(ctx,p,steps[0],port)
    ctx.currentTime=reason==='flat' ? .024 : .012
    assert.equal(g(12,false,true),null)
    if(reason==='output')port.output={}
    if(reason==='notes')port.notes=true
    if(reason==='old')t.startedClocks.add(ctx)
    if(reason==='suspended')ctx.state='suspended'
    if(reason==='muted')p.master=0
    ctx.currentTime=.024
    const result=g(reason==='gap'?80:24,reason==='writing',reason!=='unprepared')
    if(reason==='ok'){
      assert.equal(result.policy,'prepared')
      assert.equal(t.begin(ctx,p,steps[0],port),.044)
    }else assert.equal(result,null,reason)
  }
})
const traces=require('./timing-2.34.json')
for(const [mode,n,margin,study] of [['live',171,284.924,traces.otherHosts],['balanced',269,609.752,traces.secondBuild]]){
  test(mode+' step '+n+' can use the recorded callback before the gap, subject to cue and loop guards',()=>{
    const {report}=study.minutes.find(x=>x.host==='Intel Mac'&&x.source==='Electron')
    const wake=report.lateWakes.find(x=>x.step===n).wakes.find(x=>x.marginMs===margin)
    for(const reason of ['ok','stop','cue','loop','launch','write','route','edge','muted','depth']){
      const t=new StudioTiming()
      t.select(mode)
      t.steps=t.sinceRestart=n-1
      t.dense=3
      for(let i=n-4;i<n;i++)t.previewNext(score,steps[i])
      if(mode==='balanced')t.tailUntil=n+1
      t.futureSteps=Array(reason==='depth'?0:wake.depth).fill(.02)
      t.wakeGapMs=wake.gapMs
      const next={...steps[n-1]}
      if(reason==='stop')t.cancelRollPair()
      if(reason==='cue')next.queued=1
      if(reason==='loop')next.resumeBars=[0]
      if(reason==='edge')next.position=0
      const read=t.canRead(margin/1000,0,reason==='muted'?{...score,master:0}:score,next,
        reason==='route'?{mode:'follow'}:null,reason==='write',reason==='launch')
      const pass=reason==='ok'||mode==='live'&&reason==='depth'
      assert.equal(read,pass,reason)
      assert.equal(t.sceneCommit,pass)
      assert.equal(t.liveSceneReads+t.deepSceneReads,Number(pass))
      assert.ok(!t.canRead(margin/1000,0,score,next),reason)
    }
  })
}
test('first phrase covers the 84 ms step 12 reference margin without widening later reads',()=>{
  const t=new StudioTiming()
  t.wakeGapMs=20
  for(const n of [1,8,12,17]){
    t.steps=t.sinceRestart=n-1
    assert.equal(t.canRead(.084333,0,score,{position:11}),n===12)
    assert.ok(!t.canRead(.084333,0,score,{position:11},null,false,true))
  }
})
test('a missed edit identifies only the earliest pending commitment, once',()=>{
  const ctx={currentTime:0},visits=[]
  const frames=[-.002,.003,.12].map(when=>({scene:0,position:0,when,sceneCommit:when===.003}))
  const reason=StudioMix.prototype.editQueued.call({ctx},score,frames,0,0,0,true,'x',{onFirst:r=>visits.push(r)})
  assert.equal(reason,'unchanged')
  assert.deepEqual(visits,[frames[1]])
})
test('interleaved two and four input trials include both version orders',()=>{
  const {trials}=require('../desktop/order235.cjs')
  const groups=new Map()
  for(const [i,c] of trials.entries()){
    const key=JSON.stringify(c)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i%2)
  }
  assert.equal(groups.size,5)
  for(const group of groups.values())assert.equal(group.reduce((a,b)=>a+b),group.length/2)
})
test('measure frame jumps on either side of the dry crossing for both input counts',()=>{
  for(const n of [2,4]){
    let Processor
    const messages=[],env={AudioWorkletProcessor:class{},sampleRate:48000,currentFrame:0,
      registerProcessor:(name,p)=>{Processor=p}}
    vm.runInNewContext('('+require('../desktop/signal235.cjs').toString()+')()',env)
    const processor=new Processor()
    processor.port={postMessage:m=>messages.push(structuredClone(m))}
    const loud=[Float32Array.of(.01)],quiet=[Float32Array.of(0)]
    for(const frame of [0,384,512,768]){
      env.currentFrame=frame
      processor.process([frame===768?loud:quiet,frame?loud:quiet,loud,loud].slice(0,n),[[new Float32Array(128)]])
    }
    const {deltas:d}=messages[1]
    assert.deepEqual([d.blocks,d.count,d.afterDry,d.max],[4,2,1,256])
    assert.deepEqual(d.first.map(j=>j.frames),[256,128])
  }
})
test('a cut separates overlapping footage and save observations without changing v1 to v3',()=>{
  const T=TribeRanges,clip=T.example().clips[0]
  const none={save:'unknown',power:'unknown',startup:'unknown'}
  const a={...clip,segment:'One',observations:{A:{...none,save:'saving'},B:none}}
  const b={...clip,segment:'Two',observations:{A:{...none,power:'cycled'},B:none}}
  const d=T.build([a,b,{...a,start:null,end:null}])
  assert.ok(d.format.endsWith('/4'))
  const order=T.eventOrder(T.parse(JSON.stringify(d)),'A')
  assert.deepEqual(order.sources.map(r=>r.segment),['One','Two'])
  assert.equal(order.unknown[0].segment,'One')
  assert.equal(T.review(d,'A').warnings.some(w=>w.b===2),false)
  assert.equal(T.eventOrder(d,'B').sources.length,0)
  for(const segment of ['',' A','a'.repeat(49),1,'a\nb'])assert.throws(()=>T.build([{...a,segment}]))
})
