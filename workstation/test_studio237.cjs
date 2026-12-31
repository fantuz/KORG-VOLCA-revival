'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal','../recovery/rig','tribe_sync','tribe_ranges'])require('./'+name)
const prior=require('./timing-2.36.json')
const score=StudioBenchmark.denseFixture(true),grid=Score.timeline(score)
for(const [group,step,index] of [[prior,3,2],[prior.otherHosts,47,1],[prior.secondBuild,53,2]]){
  const trials=group.jobs.find(j=>j.host==='Intel Mac').trials
  const item=trials.find(r=>r.mode==='live'&&(r.restarts||r.lateWakes?.length||r.lateHistory?.length))
  const trace=item.restartLog?.wakes?.[0]??(item.lateWakes||item.lateHistory)[0].wakes
  test('Live step '+step+' · replay 2.36 Intel polls and invalidate a changed cursor',()=>{
    const due=grid.secondsAt((step-1)*24),sample=trace[index]
    assert.equal(sample.nextStep,step)
    for(const reason of ['ok','calm','launch','restart','route','record','edge','loop','replace','moved','mute']){
      const next={...grid.steps[step-1]},t=new StudioTiming()
      t.select('live')
      t.steps=t.sinceRestart=step-1
      t.previousWake=0
      if(step===3)t.guard=4
      else t.dense=1
      t.futureSteps=Array(sample.depth).fill(due-.001)
      t.previewNext(score,next)
      for(const row of trace.slice(0,index+1)){
        const audio=due-row.marginMs/1000
        t.wake(t.previousWake+(reason==='calm'?10:row.gapMs),due,audio)
        assert.equal(t.horizon*1000,row.windowMs)
        if(row!==sample)assert.equal(t.canRead(due,audio,score,next),false)
      }
      if(reason==='restart')t.cancelRollPair()
      if(reason==='moved')next.position++
      if(reason==='loop')next.resumeBars=[{}]
      if(reason==='edge')next.step=0
      const now=due-sample.marginMs/1000
      const p=reason==='mute'?{...score,master:0}:reason==='replace'?{...score}:score
      const read=t.canRead(due,now,p,next,reason==='route'?{mode:'external'}:null,reason==='record',reason==='launch')
      assert.equal(read,reason==='ok',reason)
      assert.equal(t.liveEarlyReads,Number(read))
      if(read){
        assert.equal(t.canRead(due,now,score,next),false)
        assert.ok(sample.marginMs>0)
        assert.equal(t.observeStep(due,now),false)
      }
    }
  })
}
test('Stage prepares only fresh local chords with the normal wait and lead',()=>{
  const t=new StudioTiming(),ctx={},next=grid.steps[0]
  t.select('stage')
  assert.ok(t.prepareChord(ctx,score,next))
  assert.ok(!t.prepareChord(ctx,score,next,{mode:'external'}))
  assert.ok(!t.prepareChord(ctx,score,next,null,true))
  assert.equal(t.warmup(ctx,score,next),.400)
  assert.equal(t.begin(ctx,score,next),.100)
  assert.ok(!t.prepareChord(ctx,score,next))
})
test('on the three early reads, a local drum edit still needs more than 6 ms',()=>{
  for(const step of [3,47,53])for(const lead of [.005,.006,.007,.012]){
    const {scene,position}=grid.steps[step-1]
    const parts=score.scenes[scene]
    const i=parts.findIndex((part,i)=>{
      const n=Score.timeAt(score,i,position)
      return i>=12&&n!==null&&Score.playEvents(score,scene,i,n,n+1).length
    })
    assert.ok(i>=12)
    const edit=StudioMix.editWindow(score,parts,ticks=>ticks/192,1)
    const frames=[{when:1+lead,scene,position,edit}]
    const n=Score.timeAt(score,i,position)%parts[i].length
    edit.occupied.add(i)
    let hits=0
    const mixer={ctx:{currentTime:1,state:'running'},voices:{live:[]},hit(){hits++}}
    const result=StudioMix.prototype.editQueued.call(mixer,score,frames,scene,i,n,true,'test',{replace:true})
    assert.equal(result,lead>.006?'queued':'late')
    assert.equal(hits>0,lead>.006)
  }
})
test('two independent poll windows keep two neighbors and stop at discontinuities',()=>{
  const t=new StudioTiming()
  for(const [n,v] of [[0,0],[5,.005],[10,.010],[90,.010],[99,.019],[200,.120],[211,.131],[226,.146],[231,.151]])t.wake(n,1,v)
  const {flat,advancing}=t.pollWindows
  assert.deepEqual(flat.before.map(x=>x.gapMs),[5,5])
  assert.deepEqual(flat.peak,{gapMs:80,audioMs:0})
  assert.deepEqual(flat.after.map(x=>x.gapMs),[9,101])
  assert.deepEqual(advancing.peak,{gapMs:101,audioMs:101})
  assert.deepEqual(advancing.after.map(x=>x.gapMs),[11,15])
  t.wake(500,1,.1)
  t.wake(900,1,.3,{mode:'external'})
  assert.equal(t.pollWindows.advancing,advancing)
  t.resetGaps()
  assert.deepEqual(t.pollWindows,{flat:null,advancing:null})
})
test('overlap spans follow active observations, never bridge cuts or merge the two units',()=>{
  const T=TribeRanges,base=T.example().clips[0]
  const blank={save:'unknown',startup:'unknown',power:'unknown'}
  const make=(start,end,save,startup='unknown')=>({...base,start,end,observations:{A:{...blank,save},B:{...blank,startup}}})
  const a=make(0,10,'ready','initial'),b=make(4,11,'confirmed','demo'),c=make(8,15,'saving')
  const clips=[a,{...b,source:' SET CAMERA '},c,make(15,25,'confirmed'),make(null,null,'confirmed'),{...a,segment:'cut'},base]
  for(const order of [clips,clips.slice().reverse()]){
    const data=T.build(order),before=JSON.stringify(data)
    const spans=u=>T.conflicts(T.parse(before),u).map(r=>[r.start,r.end,r.field,r.entries.length])
    assert.deepEqual(spans('A'),[[4,8,'save',2],[8,10,'save',3],[10,11,'save',2]])
    assert.deepEqual(spans('B'),[[4,10,'startup',2]])
    assert.equal(JSON.stringify(data),before)
  }
  for(const [i,rows] of [[base],[b],[c],[{...b,segment:'cut'}],[a]].entries()){
    const packet=T.build(rows)
    assert.ok(packet.format.endsWith('/'+(i+1)))
    assert.deepEqual(T.conflicts(T.parse(JSON.stringify(packet)),'A'),[])
  }
})
