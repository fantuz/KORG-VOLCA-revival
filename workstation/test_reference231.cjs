'use strict'
// Replay the unloaded #279 wake trace without opening an audio or MIDI device.
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark','long_rehearsal'])require('./'+name)
const {report}=require('./timing-2.31.json').minutes.find(t=>
  t.host==='Apple silicon'&&t.source==='Chromium'&&t.report.workload==='reference')
const [wakes]=report.restartLog.wakes
const song=StudioLongRehearsal.session('balanced',8,undefined,'reference').repeat(StudioBenchmark.fixture(true))
const grid=Score.timeline(song)
const step=n=>grid.steps[n-1]
const due=n=>grid.secondsAt((n-1)*24)
const ms=s=>Math.round(s*1e6)/1000
function count(n){
  const {scene,position}=step(n)
  return song.scenes[scene].reduce((total,part,i)=>{
    const pos=Score.timeAt(song,i,position)
    if(pos===null)return total
    const hits=Score.events(part,i,pos,pos+grid.steps.length-n+1,{linked:song.linked})
    assert.ok(hits.every(h=>h.offset===0))
    return total+hits.length
  },0)
}

// Only four callbacks survived. Prime an on-time prefix and the observed
// 112 ms window. Keep wall gaps separate from audio-clock readings. A move
// to rest 60 is synthetic and uses the same margins at both rests' entry.
function replay({rest=58,policy='prior',warning=wakes[2].gapMs}={}){
  const t=new StudioTiming()
  t.restWarning=policy==='active'
  let next=1,wall=0
  const target=rest===58?59:62
  const markers=[],advanced=[]
  function read(now){
    const n=next++,planned=due(n)+t.gridOffset
    const at=t.observeStep(planned,now)?t.restartAt(planned,now):planned
    for(let i=0;i<count(n);i++){
      t.observeVoice(at,now)
      if(n>=rest)markers.push({step:n,at:ms(at),margin:ms(at-now)})
    }
  }
  while(next<rest-1)read(due(next)-.070)
  t.previousWake=0
  t.protect()
  for(const [index,w] of wakes.entries()){
    wall+=index===2?warning:w.gapMs
    const audio=due(w.nextStep+rest-58)-w.marginMs/1000
    t.wake(wall,due(next),audio)
    // Study only. On a delayed callback approaching a rest, compare
    // covering just the rests with including one following marker.
    let cover=['through','rests'].includes(policy)&&t.wakeGapMs>=50&&t.wakeGapMs<112&&count(next)===0
    for(let budget=4;budget>0&&next<=target;budget--){
      const when=due(next)+t.gridOffset
      if(!t.canRead(when,audio,song,step(next))){
        if(!cover||when-audio>=.400||count(next)&&policy!=='through')break
        advanced.push(next)
      }
      if(count(next))cover=false
      read(audio)
    }
  }
  // If a restart pushes the marker past this callback, resume normal
  // 20 ms polls with the two simulated clocks moving at the same speed.
  const end=due(rest)-wakes.at(-1).marginMs/1000
  for(let i=1;next<=target&&i<=20;i++){
    const now=end+i*.020,when=due(next)+t.gridOffset
    t.wake(wall+i*20,when,now)
    if(t.canRead(when,now,song,step(next)))read(now)
  }
  assert.deepEqual(markers.map(m=>m.step),[target])
  assert.equal(t.lateVoices,0)
  return {t,advanced,marker:markers[0]}
}

test('the original four callbacks reproduce the silent restart and move the next marker',()=>{
  StudioLongRehearsal.parse(JSON.stringify(report))
  assert.deepEqual([report.attacks,report.referenceAttacks,report.loadVoices,report.lateVoices,report.restarts],
    [160,160,0,0,1])
  assert.deepEqual([report.playbackMs,report.audioClockMs,report.maxResidualMs],[63504.2,60410.667,288.115])
  assert.deepEqual([57,58,59,60,61,62].map(count),[1,0,1,0,0,1])
  const {t,marker}=replay()
  assert.deepEqual(t.restartLog(true),report.restartLog)
  assert.deepEqual([ms(due(59)),marker.at],[7787.5,8075.333])
})

test('2.32 covers the actual warning and the adjacent rests without moving the grid',()=>{
  for(const [rest,at] of [[58,7787.5],[60,8237.5]]){
    const {t,marker}=replay({rest,policy:'active'})
    assert.deepEqual([t.restarts,marker.at,t.restReads],[0,at,2])
  }
  assert.equal(replay({policy:'active',warning:49.9}).marker.at,8075.333)
})

test('a rest-only window moves the restart onto the marker, covering both retains the grid',()=>{
  const rests=replay({policy:'rests'}),both=replay({policy:'through'})
  assert.deepEqual(rests.advanced,[58])
  const [restart]=rests.t.restartLog().events
  assert.deepEqual([restart.step,restart.lateMs,restart.shiftMs,rests.marker.at],[59,102.833,137.833,7925.333])
  assert.deepEqual(both.advanced,[58,59])
  assert.deepEqual([both.t.restarts,both.marker.at,both.marker.margin],[0,7787.5,318.5])
})

test('two consecutive rests need no early marker, and a shorter warning can miss the guard',()=>{
  const two=replay({rest:60,policy:'through'})
  assert.deepEqual(two.advanced,[60,61])
  assert.deepEqual([two.t.restarts,two.marker.at,two.marker.margin],[0,8237.5,47.167])
  assert.equal(replay({rest:60}).marker.at,8525.333)
  for(const warning of [32.6,49.9,50,51.3]){
    const {marker}=replay({policy:'through',warning})
    assert.equal(marker.at,warning<50?8075.333:7787.5)
  }
})

test('reading the rest ahead trades ordinary editing for the queued 6 ms cutoff',()=>{
  const {advanced}=replay({policy:'through'})
  for(const lead of [5,6,7]){
    const p=structuredClone(song),mixer=Object.create(StudioMix.prototype)
    const frames=advanced.map(n=>{
      const s=step(n),elapsed=ticks=>grid.secondsAt((n-1)*24+ticks)-due(n)
      return {...s,when:due(n),edit:StudioMix.editWindow(p,p.scenes[s.scene],elapsed,grid.steps.length-n+1)}
    })
    const {scene,position,when}=frames[0],lane=p.scenes[scene][0],hits=[]
    lane.steps[position].note=lane.steps[0].note
    mixer.ctx={state:'running',currentTime:when-lead/1000}
    mixer.hit=(_p,_i,_e,at)=>hits.push(at)
    const result=mixer.editQueued(p,frames,scene,0,position,true,'0:0:'+position)
    assert.equal(result,lead>6?'queued':'late')
    assert.deepEqual(hits,lead>6?[when]:[])
  }
})
