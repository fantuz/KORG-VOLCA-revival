'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['project','latency','mix','benchmark'])require('./'+name)

// #274. Use the opening of the same dense score as test_mac229. Here the
// event loop delivers an edit on time, independently of the modeled stall.
function editFourthStep(reserve,remainingMs){
  const song=StudioBenchmark.denseFixture(),grid=Score.timeline(song)
  const t=new StudioTiming(),lead=t.begin({},song,grid.steps[0])
  if(!reserve)t.earlyScene=null
  t.wake(0)
  for(let i=0;i<3;i++){
    if(i===1)t.wake(54) // reproduce the 112 ms warning window
    const when=lead+grid.secondsAt(24*i)
    t.observeStep(when,i?when-.080:0)
    t.previewNext(song,grid.steps[i+1])
  }
  const target=grid.steps[3],due=lead+grid.secondsAt(72)
  const {scene,position}=target,part=2,n=Score.timeAt(song,part,position)
  const parts=song.scenes[scene],lane=parts[part],remaining=7-position
  const events=()=>Score.playEvents(song,scene,part,n,n+remaining)
  assert.equal(events().length,0)
  assert.equal(t.horizon,reserve?.208:.112)
  const mixer=Object.create(StudioMix.prototype),frames=[],hits=[]
  mixer.hit=(_song,i,_event,when)=>hits.push([i,when])
  function read(ms){
    const now=due-ms/1000
    if(!t.canRead(due,now,song,target))return
    assert.equal(t.observeStep(due,now),false)
    const elapsed=ticks=>grid.secondsAt(72+ticks)-grid.secondsAt(72)
    const edit=StudioMix.editWindow(song,parts,elapsed,remaining)
    frames.push({...target,when:due,edit})
    for(const event of events())mixer.hit(song,part,event,due)
  }
  read(160)
  assert.equal(frames.length,Number(reserve))
  if(!frames.length&&remainingMs<100)read(100)
  mixer.ctx={state:'running',currentTime:due-remainingMs/1000}
  lane.steps[n].note=lane.steps[0].note
  const outcome=mixer.editQueued(song,frames,scene,part,n,true,[scene,part,n].join(':'))
  const decision=StudioMix.editDecision(song,frames,grid.steps[2],mixer.ctx.currentTime,scene,part,n,outcome)
  if(!frames.length)read(100)
  assert.equal(frames.length,1)
  assert.equal(events().length,1) // even a deferred edit remains in the pattern
  assert.deepEqual(hits,remainingMs<=6?[]:[[part,due]])
  return {outcome,deferred:decision.deferred}
}

for(const reserve of [false,true]){
  test('Balanced step four at '+(reserve?208:112)+' ms defers two of four additions',()=>{
    const edits=[150,7,6,5].map(ms=>editFourthStep(reserve,ms))
    assert.deepEqual(edits.map(e=>e.outcome),[reserve?'queued':undefined,'queued','late','late'])
    assert.deepEqual(edits.map(e=>e.deferred),[false,false,true,true])
  })
}

test('sparse Live starts keep their first lead and ordinary read window',()=>{
  const t=new StudioTiming(),song=StudioBenchmark.fixture(),grid=Score.timeline(song)
  t.select('live')
  const lead=t.begin({},song,grid.steps[0])
  assert.equal(lead,.024)
  t.observeStep(lead,0)
  t.previewNext(song,grid.steps[1])
  assert.equal(t.horizon,.036)
  assert.equal(t.canRead(.150,0,song,grid.steps[1]),false)
})
