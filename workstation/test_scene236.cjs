'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal','../recovery/rig','tribe_sync','tribe_ranges'])require('./'+name)
const old=require('./timing-2.35.json')
const paired=Object.values(require('./paired-2.35.json').jobs).flat()
const set=StudioLongRehearsal.session('balanced',8,undefined,'dense')
const score=set.repeat(StudioBenchmark.denseFixture(true)),grid=Score.timeline(score)
const sparse=set.repeat(StudioBenchmark.fixture(true))
const trace4=old.minutes.find(x=>x.report.restarts).report.restartLog.wakes[0]
const trace228=old.otherHosts.minutes.find(x=>x.report.lateWakes?.some(w=>w.step===228)).report.lateWakes.find(w=>w.step===228).wakes
const trace322=paired.find(x=>x.version==='2.35'&&x.report?.restarts).report.restartLog.wakes[0]
for(const [step,trace,index,key] of [[4,trace4,2,'openingReads'],[228,trace228,1,'fourthReads'],[322,trace322,2,'rollReads']]){
  test('2.35 step '+step+' · last opportunities, edit boundaries and route changes',()=>{
    const p=step===4?sparse:score
    const map=step===4?Score.timeline(p):grid
    const due=map.secondsAt((step-1)*24),cursor=map.steps[step-1]
    const sample=trace[index]
    assert.equal(sample.nextStep,step)
    for(const reason of ['ok','launch','queued','resume','edge','MIDI','write','muted','calm','stop']){
      const t=new StudioTiming()
      t.steps=t.sinceRestart=step-1
      t.previousWake=0
      if(step===322){t.gapCoverUntil=1000;t.clockAnchor=t.clockStart={audio:0,now:0}}
      if(step!==4)for(let k=step-2-cursor.position;k<step;k++)t.previewNext(p,map.steps[k])
      t.futureSteps=Array(sample.depth).fill(due-.001)
      const next={...cursor}
      for(const w of trace.slice(0,index+1)){
        const audio=due-w.marginMs/1000
        t.wake(t.previousWake+(reason==='calm'?10:w.gapMs),due,audio)
        if(w!==sample&&w.nextStep===step)assert.ok(!t.canRead(due,audio,p,next))
      }
      if(reason==='stop'){t.cancelRollPair();t.resetGaps()}
      if(reason==='queued')next.queued=0
      if(reason==='resume')next.resumeBars=[{}]
      if(reason==='edge')next.step=0
      const now=due-sample.marginMs/1000
      const read=t.canRead(due,now,reason==='muted'?{...p,master:0}:p,next,
        reason==='MIDI'?{mode:'external'}:null,reason==='write',reason==='launch')
      assert.equal(read,reason==='ok',reason)
      assert.equal(t[key],Number(read))
      if(read){
        assert.equal(t.sceneCommit,step===228)
        assert.equal(t.canRead(due,now,p,next),false)
        assert.equal(t.observeStep(due,now),false)
      }
    }
  })
}
test('a 2.35 pause inside step 228 could still consume an entire early window',()=>{
  assert.ok(trace228[1].marginMs<121.904)
  assert.equal(trace322[3].marginMs,-95.946)
  assert.equal(trace4[3].marginMs,-114.167)
})
test('a re-used reference across cuts does not prove a shared moment or a save',()=>{
  const T=TribeRanges,clip=T.example().clips[0]
  const blank={save:'unknown',power:'unknown',startup:'unknown'}
  const a={...clip,segment:'take1',observations:{A:{...blank,save:'ready'},B:blank}}
  const b={...a,segment:'take2',observations:{A:{...blank,save:'confirmed'},B:blank}}
  const data=T.build([a,b,{...b,source:'Other camera',start:null,end:null}])
  const copy=T.parse(JSON.stringify(data))
  assert.equal(copy.format,'revival-monotribe-timeline/5')
  assert.equal(T.review(copy,'A').continuity.length,3)
  assert.equal(T.review(copy,'A').warnings.length,0)
  assert.equal(T.eventOrder(data,'A').unknown[0].start,null)
  assert.equal(T.eventOrder(data,'A').sources.length,2)
  assert.deepEqual(T.eventOrder(data,'B'),{sources:[],unknown:[]})
  assert.throws(()=>T.parse(JSON.stringify({...data,format:'revival-monotribe-timeline/4'})))
  assert.deepEqual(T.review(T.build([a,{...b,segment:'take1'}]),'A').warnings[0].observations,
    [{key:'save',left:'ready',right:'confirmed'}])
})
