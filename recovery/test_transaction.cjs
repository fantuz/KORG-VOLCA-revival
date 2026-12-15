'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('../workstation/project.js')
require('./rig_refs.js')
require('./rig.js')
require('./preservation.js')
require('./transaction.js')
const T=RecoveryTransaction,R=RecoveryRig,refs=RigReferences
function fixture(){
  const state=R.fixture(refs)
  const book=Preservation.empty()
  book.format='revival-preservation/2'
  book.fmTakes=[{...Preservation.fmTake('my-fm',16),cc41:[0,1,127],warp:'On'}]
  state.format='revival-virtual-rig/2'
  state.preservation=book
  state.studio='\ufeff'+JSON.stringify(Score.prism(),null,1)+'\r\n'
  return state
}
test('rebuild keeps field order, independent objects and original project bytes',async()=>{
  const reverse=o=>Object.fromEntries(Object.entries(o).reverse())
  const source=reverse(fixture())
  source.units=reverse(source.units)
  const target=await R.backup(source,refs)
  const restored=await T.stage(target,refs)
  assert.deepEqual(restored,source)
  assert.equal(await T.verify(restored,target,refs),true)
  restored.units.bass.live.steps[0]^=1
  await assert.rejects(T.verify(restored,target,refs),/Bass/)
  assert.deepEqual(await T.stage(target,refs),source)
  await assert.rejects(T.verify(reverse(source),target,refs),/destination SHA-256/)
  const changed={...source,studio:source.studio.trim()}
  await assert.rejects(T.verify(changed,target,refs),/Studio file/)
})
test('reject changes at the actual workspace including private take data and hidden edits',()=>{
  const source=fixture()
  const current={song:R.project(source.studio),units:Score.clone(source.units),records:Score.clone(source.preservation)}
  current.song=Object.fromEntries(Object.entries(current.song).reverse())
  T.assertWorkspace(current,source)
  for(const [modify,section] of [
    [s=>s.song.scenes[7][0].steps.at(-1).slide=true,/Studio song/],
    [s=>s.song.mix.find(m=>m.sample).sample.pcm='',/Studio song/],
    [s=>s.units.fm.programs.reverse(),/instrument set/],
    [s=>s.units['monotribe-b'].patterns=[],/instrument set/],
    [s=>s.records.fmTakes[0].cc41.shift(),/private records/]
  ]){
    const other=Score.clone(current)
    modify(other)
    assert.throws(()=>T.assertWorkspace(other,source),section)
  }
})
test('v1 archive leaves prior records intact',async()=>{
  const source=R.fixture(refs),prior=fixture().preservation
  const target=await R.backup(source,refs)
  const state=await T.stage(target,refs)
  const workspace={song:R.project(state.studio),units:state.units,records:Score.clone(prior)}
  T.assertWorkspace(workspace,state,prior)
  workspace.records.fmTakes.length=0
  assert.throws(()=>T.assertWorkspace(workspace,state,prior),/private records/)
  assert.deepEqual(await T.rehearse(target,refs),{interruptions:10,rollbacks:10})
})
test('every interrupted write is discarded including after activation, then a clean retry succeeds',async()=>{
  const source=fixture()
  const target=await R.backup(source,refs)
  for(const key of ['bass','keys','beats','kick','fm','monotribe-a','monotribe-b','song','records','activation']){
    await assert.rejects(T.stage(target,refs,key),new RegExp('interrupted after '+key))
  }
  assert.deepEqual(await T.rehearse(target,refs),{interruptions:10,rollbacks:10})
  assert.deepEqual(await T.stage(target,refs),source)
  assert.deepEqual(await R.backup(source,refs),target)
})
test('damaged backup, invalid checkpoint and unknown interruptions fail closed',async()=>{
  const source=R.fixture(refs)
  const target=await R.backup(source,refs)
  await assert.rejects(T.stage(target,refs,'other'),/Unknown interruption/)
  const original=R.backup
  try{
    R.backup=async(...args)=>({...await original(...args),pin:'f'.repeat(64)})
    await assert.rejects(T.rehearse(target,refs),/SHA-256 mismatch/)
  }finally{R.backup=original}
  target.data[3]^=1
  await assert.rejects(T.verify(source,target,refs),/SHA-256 mismatch/)
  await assert.rejects(T.stage(target,refs),/SHA-256 mismatch/)
  await assert.rejects(T.rehearse(target,refs),/SHA-256 mismatch/)
})
