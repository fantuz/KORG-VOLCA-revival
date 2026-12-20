// Feedback describes what happened in the queue. These clocks never advance by themselves.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('./mix.js')
require('./sound.js')

function rig(i=0){
  const p=Score.make(),rows=p.scenes[0],lane=rows[i],hits=[]
  const graph=Object.create(StudioMix.prototype)
  graph.ctx={state:'running',currentTime:1}
  graph.hit=(_,index,event,when)=>hits.push({index,event,when})
  const frame=(position,when,scene=0)=>({position,when,scene,
    edit:StudioMix.editWindow(p,p.scenes[scene],t=>t/240,Infinity)})
  const text=(frames,n=0,shown=null,options={})=>{
    const state=graph.editQueued(p,frames,0,i,n,true,'0:'+i+':'+n,options)
    return StudioMix.editFeedback(p,frames,shown,graph.ctx.currentTime,0,i,n,state)
  }
  return {p,lane,hits,frame,text}
}

test('a miss at the 6 ms deadline is reported even if a later queued pass accepts the note',()=>{
  const {lane,hits,frame,text}=rig()
  lane.length=1
  lane.steps[0].note=36
  assert.equal(text([frame(0,1.006),frame(1,1.106)]),'Next loop · too close to beat')
  assert.deepEqual(hits.map(h=>h.when),[1.106])
  assert.equal(text([frame(0,1.0061)]),'Queued')
  assert.equal(hits.length,2)
})

test('a late paint uses the audio playhead, including short loops, scene changes and exact beat times',()=>{
  const {frame,lane,text}=rig()
  lane.length=4
  lane.steps[1].note=43
  const shown=frame(0,.9)
  assert.equal(text([],1,shown),'In pattern · on next read')
  assert.equal(text([frame(1,1)],1,shown),'Next loop · step passed')
  assert.equal(text([frame(2,.99),frame(5,1.3)],1,shown),'Queued for next loop')
  assert.equal(text([frame(4,.99)],1,frame(3,.89)),'In pattern · on next read')
  assert.equal(text([],1,frame(3,.99,1)),'Waiting for scene return')
  assert.equal(text([],4,shown),'In pattern · outside loop')
})

test('linked Monotribe phase does not claim a missed beat on the inactive half',()=>{
  const {frame,p,text}=rig(8)
  p.linked=true
  assert.equal(text([],0,frame(6,.9)),'In pattern · on next read')
  assert.equal(text([],0,frame(8,.99)),'Next loop · step passed')
})

test('deferred edits preserve queued MIDI, changed scores, scene cuts, slides and overdub',()=>{
  const {lane,frame,hits,text}=rig()
  lane.steps[0].note=36
  const f=frame(0,1.1),defer='Next loop · queued step unchanged'
  assert.equal(text([f],0,null,{blocked:true}),defer)
  assert.equal(text([{...f,edit:null}]),defer)
  assert.equal(text([{...f,edit:{...f.edit,score:Score.make()}}]),defer)
  assert.equal(text([f,frame(0,1.2,1)]),defer)
  lane.steps[1].slide=true
  assert.equal(text([f]),defer)
  assert.deepEqual(hits,[])
})

test('conditional rests are distinguished from a missed pass or a newly queued attack',()=>{
  const {lane,frame,hits,text}=rig(12)
  Object.assign(lane.steps[0],{velocity:95,condition:'even'})
  assert.equal(text([frame(0,1.1)]),'Queued rest · pass condition')
  assert.equal(hits.length,0)
  assert.equal(text([frame(16,1.1)]),'Queued')
  assert.equal(hits.length,1)
})

test('removal counts only the selected pending attacks and is idempotent',()=>{
  const engine=Object.create(Voices.prototype)
  engine.ctx={currentTime:1}
  engine.live=new Set([.8,1,1.1,1.2].map(t=>({origin:'key',t})))
  engine.live.add({origin:'other',t:1.2})
  engine.discard=hit=>engine.live.delete(hit)
  assert.equal(engine.cancelCell('key'),2)
  assert.equal(engine.cancelCell('key'),0)
  assert.equal(engine.cancelCell(undefined),0)
  assert.equal(engine.live.size,3)
})

test('history classifies a delay by queue decision, independent of the wording',()=>{
  const {p,frame,lane}=rig()
  lane.length=4
  const decision=(outcome,n=1)=>StudioMix.editDecision(p,[],frame(1,.95),1,0,0,n,outcome)
  for(const kind of ['late','midi','unchanged','queued',undefined])
    assert.equal(decision(kind).deferred,true)
  for(const kind of ['removed','rest','off'])
    assert.equal(decision(kind).deferred,false)
  assert.equal(decision('queued',2).deferred,false)
  assert.equal(decision('queued',4).deferred,false)
  assert.equal(decision(undefined,2).deferred,false)
})

test('history snapshots the audio position without retaining frames, the score or future steps',()=>{
  const {p,frame}=rig()
  const shown={...frame(1,.9),bar:0,step:1}
  const due={...frame(2,1),bar:4,step:2}
  const next={...frame(3,1.01),bar:4,step:3}
  const log=new StudioEditHistory()
  const row=log.add(StudioMix.editDecision(p,[due,next],shown,1,0,0,2),'Step on',p.scenes[0][0].steps[2])
  due.step=12
  p.scenes[0][0].length=1
  assert.deepEqual(row,{bar:4,beat:2,scene:0,part:0,step:2,number:1,action:'Step on',
    text:'Next loop · step passed',deferred:true,route:'A',visit:'Waiting for read'})
  const lead=StudioMix.editDecision(p,[next],null,1,0,0,0,'queued')
  assert.equal(lead.bar,null)
  assert.equal(lead.beat,null)
})

test('the next read matches scene, part and lane step, once, even across a linked handoff',()=>{
  const {p,lane}=rig(8)
  p.linked=true
  lane.length=3
  lane.steps[1].note=72
  const history=new StudioEditHistory()
  const decision={scene:0,part:8,step:1,deferred:true}
  const row=history.add(decision,'Step on',lane.steps[1])
  const visit=(scene,part,position)=>{
    const n=Score.timeAt(p,part,position)
    if(n!==null)history.read({scene,bar:2,step:position%16},part,lane,n,1)
  }
  visit(0,8,1) // inactive half
  visit(1,8,9) // another scene
  visit(0,9,9) // another lane
  visit(0,8,11) // different step
  assert.equal(row.visit,'Waiting for read')
  visit(0,8,12)
  visit(0,8,15)
  history.end('Stopped before read')
  assert.deepEqual(row.visit,{bar:2,step:12,active:true,changed:false,attacks:1})
  assert.equal(history.pending.size,0)
})

test('first accepted short-loop re-read can be a rest after the deadline miss',()=>{
  const {p,lane,frame,text,hits}=rig(12)
  lane.length=1
  Object.assign(lane.steps[0],{velocity:95,condition:'odd'})
  const frames=[frame(0,1.006),frame(1,1.106),frame(2,1.206)]
  const accepted=[]
  const decision=text(frames,0,null,{onRead:(frame,count)=>accepted.push([frame.position,count])})
  assert.equal(decision,'Next loop · too close to beat')
  assert.deepEqual(accepted,[[1,0],[2,1]])
  assert.equal(hits.length,1)
  const history=new StudioEditHistory()
  const row=history.add(StudioMix.editDecision(p,frames,null,1,0,12,0,'late'),
    'Step on',lane.steps[0],{bar:0,step:1,attacks:0,active:true})
  history.read({scene:0,bar:1,step:2},12,lane,2,1)
  assert.deepEqual(row.visit,{bar:0,step:1,attacks:0,active:true})
  assert.equal(history.pending.size,0)
})

test('superseded decisions, changed cells and MIDI removals cannot claim delivery',()=>{
  const {p,lane}=rig()
  const log=new StudioEditHistory()
  const decision=StudioMix.editDecision(p,[],null,1,0,0,0,'midi')
  const a=log.add(decision,'Step off',lane.steps[0])
  const b=log.add(decision,'Step off',lane.steps[0])
  assert.equal(a.visit,'Edited again before read')
  const clock=Score.cursor(p)
  log.read(clock,0,lane,0,0)
  assert.deepEqual(b.visit,{bar:0,step:0,attacks:0,active:false,changed:false})
  assert.equal(b.text,'In pattern · MIDI queue unchanged')
  const c=log.add(decision,'Step off',lane.steps[0])
  lane.steps[0].note=48
  log.read(clock,0,lane,0,1)
  assert.deepEqual(c.visit,{bar:0,step:0,attacks:1,active:true,changed:true})
  const d=log.add(decision,'Step off',lane.steps[0])
  log.add({...decision,deferred:false},'Step on',lane.steps[0])
  assert.equal(d.visit,'Edited again before read')
  assert.equal(log.pending.size,0)
})

test('unread entries leave the watch list on eviction, cancellation or clear',()=>{
  const {lane}=rig()
  const log=new StudioEditHistory()
  for(let i=0;i<40;i++)
    log.add({scene:Math.floor(i/16),part:0,step:i%16,deferred:true},'Step on',lane.steps[i%16])
  assert.equal(log.pending.size,32)
  assert.deepEqual([...log.pending.keys()],log.entries.slice().reverse())
  log.end('Undo before read')
  assert.equal(log.pending.size,0)
  assert.ok(log.entries.every(e=>e.visit==='Undo before read'))
  log.add({scene:0,part:0,step:0,deferred:true},'Step off',lane.steps[0])
  log.clear()
  assert.equal(log.pending.size,0)
  assert.equal(log.dirty,false)
})

test('the newest 32 decisions share one limit including deferred rows and clear together',()=>{
  const log=new StudioEditHistory()
  for(let i=1;i<=210;i++){
    const row=log.add({deferred:i%3===0},'Step on')
    assert.equal(row.number,i)
    assert.equal(log.deferred,log.entries.filter(e=>e.deferred).length)
    assert.equal(log.entries.length,Math.min(i,32))
  }
  assert.deepEqual(log.entries.map(e=>e.number),Array.from({length:32},(_,i)=>210-i))
  log.clear()
  assert.deepEqual(log.entries,[])
  assert.equal(log.deferred,0)
  assert.equal(log.add({deferred:false},'Step off').number,1)
})

test('a queued A/B/A return records the accepted A frame, excluding the protected A before the cut',()=>{
  const {p,lane,frame,text,hits}=rig()
  lane.steps[1].note=43
  const head=frame(0,.9),b=frame(1,1.2,1),a=frame(1,1.3)
  const accepted=[]
  assert.equal(text([b,a],1,head),'Queued for scene return')
  assert.equal(text([frame(1,1.1),b,frame(1,1.4)],1,head,
    {onRead:f=>accepted.push(f.when)}),'Next loop · queued step unchanged')
  assert.deepEqual(accepted,[1.4])
  assert.deepEqual(hits.map(h=>h.when),[1.3,1.4])
  const decision=StudioMix.editDecision(p,[b,a],head,1,0,0,1,'queued')
  assert.deepEqual([decision.deferred,decision.route],[true,'ABA'])
  // A stale grid does not add a phantom visit to A at the time of the edit.
  const late=StudioMix.editDecision(p,[b,a],head,1.2,0,0,1,'queued')
  assert.equal(late.route,'BA')
})

test('an actual scene cut defers an unread step, keeping the initial decision and both addresses independent',()=>{
  const {p,lane,frame}=rig()
  const log=new StudioEditHistory()
  lane.steps[1].note=43
  const a=log.add(StudioMix.editDecision(p,[],frame(0,.9),1,0,0,1),'Step on',lane.steps[1])
  assert.equal(a.deferred,false)
  log.enterScene(0)
  assert.equal(log.deferred,0)
  log.enterScene(1)
  const b=log.add(StudioMix.editDecision(p,[],frame(1,.9,1),1,1,0,1),'Step off',p.scenes[1][0].steps[1])
  log.read({scene:1,bar:1,step:1},0,p.scenes[1][0],1,0)
  assert.equal(b.visit.active,false)
  assert.equal(a.visit,'Waiting for read')
  assert.equal(a.text,'In pattern · on next read')
  assert.equal(log.deferred,2)
  log.enterScene(1)
  log.enterScene(0)
  log.read({scene:0,bar:2,step:1},0,lane,1,1)
  assert.equal(a.visit.bar,2)
  assert.equal(a.route,'ABA')
  assert.equal(b.route,'B')
  assert.equal(log.pending.size,0)
})

test('a normal read ends the watch, while long waits keep a bounded trail and never imply playback',()=>{
  const {p,lane,frame}=rig()
  const log=new StudioEditHistory()
  const add=()=>log.add(StudioMix.editDecision(p,[],frame(0,.9),1,0,0,1),'Step on',lane.steps[1])
  const done=add()
  log.read({scene:0,bar:0,step:1},0,lane,1,0)
  assert.equal(log.pending.size,0)
  const waiting=add()
  for(let n=0;n<200;n++)log.enterScene(n%2?1:2)
  assert.equal(waiting.route,'…BCBCB')
  assert.equal(log.deferred,1)
  assert.equal(done.deferred,false)
  log.end('Paused before read')
  log.enterScene(0)
  assert.equal(waiting.visit,'Paused before read')
  assert.equal(waiting.route,'…BCBCB')
})

test('the two archived misses leave 14.7 ms for scheduling, but not after a simulated 10 ms copy',()=>{
  const missed=require('./edits-2.17.json').minutes.filter(m=>m.edition.endsWith('2.17'))
    .flatMap(m=>m.rows.filter(r=>r.add&&r.onsetMs===null))
  assert.deepEqual(missed.map(r=>[r.bar,r.step,r.readMs,r.clickMs,r.readBeforeClick]),
    [[4,15,73.3,14.7,true],[16,15,33.3,14.7,true]])
  for(const r of missed){
    const {lane,hits,frame,text}=rig()
    const log=new StudioEditHistory(),n=r.step-1
    const f={...frame(n,1+r.clickMs/1000),bar:r.bar-1,step:n}
    log.read(f,0,lane,n,0,f.when-r.readMs/1000,f.when)
    const previous=log.previous(0,0,n,1)
    assert.deepEqual(previous,{bar:r.bar-1,step:n,ageMs:r.bar===4?58.6:18.6,leadMs:14.7})
    lane.steps[n].note=36
    assert.equal(text([frame(n,f.when-.010)],n),'Next loop · too close to beat')
    assert.equal(text([f],n),'Queued')
    assert.deepEqual(hits.map(h=>h.when),[f.when])
  }
})

test('latest read is specific to the address and survives only as a scalar snapshot',()=>{
  const {lane,frame}=rig()
  const log=new StudioEditHistory()
  lane.length=2
  const first={...frame(0,2),bar:0,step:0},later={...frame(2,2.25),bar:0,step:2}
  log.read(first,0,lane,0,0,1.85,first.when)
  log.read(later,0,lane,2,0,1.87,later.when)
  const saved=log.previous(0,0,0,1.9)
  assert.deepEqual(saved,{bar:0,step:2,ageMs:30,leadMs:350})
  for(const address of [[1,0,0],[0,1,0],[0,0,1]])assert.equal(log.previous(...address,1.9),null)
  assert.equal(log.previous(0,0,0,1.86),null)
  assert.equal(log.previous(0,0,0,2.25).leadMs,0)
  assert.equal(log.previous(0,0,0,2.3).leadMs,-50)
  log.markRead(first,0,0,1.92,first.when)
  assert.deepEqual(log.previous(0,0,0,1.93),{bar:0,step:0,ageMs:10,leadMs:70})
  assert.equal(log.reads.size,1)
  log.end('Paused before read')
  assert.equal(log.previous(0,0,0,2),null)
  assert.equal(saved.ageMs,30)
  log.markRead(first,0,0,0,0)
  assert.equal(log.previous(0,0,0,0).ageMs,0)
  log.clear()
  assert.equal(log.reads.size,0)
})
