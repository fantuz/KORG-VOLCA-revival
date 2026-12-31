'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
for(const name of ['samples','synth','project','automation','benchmark','setlist','show',
    '../recovery/preservation','../recovery/rig','../recovery/rig_refs','../recovery/transaction',
    'archive','inspection','preservation_drill'])require('./'+name)
const {matrix}=require('../monotribe/restart239.cjs')
const {restartGuard}=require('../monotribe/ports')
test('a source taking a snapshot on assignment gets the marker instead of silence',()=>{
  const context={
    sampleRate:48000,
    createBufferSource(){return {set buffer(b){this.snapshot=b.getChannelData(0).slice()}}},
    createBuffer(channels,frames,rate){
      assert.deepEqual([channels,frames,rate],[1,1,48000])
      const data=new Float32Array(1)
      return {getChannelData:()=>data}
    }
  }
  for(const id of [1,2,96,2048]){
    const source=StudioShow.markerPulse(context,id)
    assert.equal(source.snapshot[0]*65536,id)
  }
})
test('show cues retain two passes, tempo changes, repeated letters and boundaries independently',()=>{
  const list=StudioSetlist,source=list.evening(),before=JSON.stringify(source)
  const {order,markers,seconds}=StudioShow.plan(source.projects,2)
  assert.equal(order.length,6)
  assert.deepEqual(markers.filter(m=>m.bar===1).map(m=>[m.pass,m.song]),[[1,1],[1,2],[1,3],[2,1],[2,2],[2,3]])
  assert.equal(markers.length,46)
  assert.ok(markers.every((m,i)=>!i||m.seconds>markers[i-1].seconds))
  assert.equal(order[0].remaining[0],32)
  assert.equal(order[0].remaining[31],1)
  assert.equal(order[1].map.bars[1].meter,'7/8')
  assert.ok(Math.abs(2*order[3].start-seconds)<1e-6)
  order[0].score.name='Private changes'
  assert.equal(JSON.stringify(source),before)
  assert.throws(()=>StudioShow.plan([],1))
  assert.throws(()=>StudioShow.plan(source.projects,3))
})
test('a damaged middle song cannot replace a saved show or the seven instrument records',async()=>{
  const list=StudioSetlist,projects=StudioShow.fixture(),items=projects.map(list.entry)
  const bytes=list.encode('Synthetic rehearsal',items,true,true)
  const opened=list.decode(JSON.parse(bytes))
  assert.equal(list.encode(opened.title,opened.items,true,true),bytes)
  const workspace=PreservationDrill.fixture(),original=await RecoveryRig.backup(workspace,RigReferences)
  for(const {score} of opened.items){
    const state=structuredClone(workspace)
    state.studio=JSON.stringify(score)
    const file=await RecoveryRig.backup(state,RigReferences)
    const report=await PreservationDrill.run(workspace,file,['song'])
    assert.equal(report.rollbacks,10)
    assert.ok(report.instruments.every(row=>row.records==='keep'&&row.instrument==='keep'&&row.observations===1))
  }
  const corrupt=JSON.parse(bytes)
  corrupt.projects[1].bpm=-1
  assert.throws(()=>list.decode(corrupt),/song 2/)
  assert.equal((await RecoveryRig.backup(workspace,RigReferences)).pin,original.pin)
  assert.equal(list.encode(opened.title,opened.items,true,true),bytes)
})
test('reselecting the same port never shortens a retained queue deadline',()=>{
  let now=50
  const guard=restartGuard(()=>now)
  guard.remember({id:'one',until:70})
  guard.remember({id:'one',until:65})
  guard.remember({id:'two',until:100})
  assert.equal(guard.remaining('one'),20)
  assert.equal(guard.remaining('two'),50)
  now=69.9
  assert.equal(guard.remaining('one'),1)
  now=70
  assert.equal(guard.remaining('one'),0)
})
test('two clock positions with an incoming loss, Stop, cable removal and same-key restart',async()=>{
  const rows=await matrix(),trials=rows.filter(r=>!r.control)
  assert.equal(trials.length,16)
  assert.equal(trials.filter(r=>r.truncated).length,0)
  assert.equal(rows.filter(r=>r.control&&r.truncated).length,2)
  assert.deepEqual(trials.filter(r=>r.wait).map(r=>r.wait),[250,250,250,250,250,250,17,17,17])
  assert.equal(trials.filter(r=>r.manualRelease).length,7)
  assert.equal(trials.filter(r=>r.duplicates).length,1)
})
