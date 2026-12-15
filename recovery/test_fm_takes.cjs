'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('../workstation/project.js')
require('./rig_refs.js')
require('./rig.js')
require('./preservation.js')
require('./preview.js')
const P=Preservation
const take=()=>Object.assign(P.fmTake('fm-live',16),{title:'Private run',firmware:'1.07',program:32,
  evidence:'Recording 4',notes:'三拍子',cc41:[0,1,1,127],shortMessages:'On',active:Array(8).fill(true).concat(Array(8).fill(false)),
  warp:'On',ratio:'1/1',clock:'MIDI',tempo:'92 → 96 BPM',transport:'Positioned Continue',motion:'On',smooth:'Off',chain:'12–16'})
function book(...takes){
  return {...P.empty(),format:'revival-preservation/2',fmTakes:takes}
}
test('equal nominal durations preserve different masks, warp and ratios and avoid guessing missing settings',()=>{
  const a=take(),b={...take(),ratio:'1/2',warp:'Off'}
  assert.equal(P.periods(a),16)
  assert.equal(P.periods(b),16)
  assert.equal(P.periods({...b,ratio:'1/1'}),8)
  assert.equal(P.periods({...b,ratio:'1/4'}),32)
  for(const edit of [{warp:null},{ratio:null},{active:Array(16).fill(null)},{active:Array(16).fill(false)}])
    assert.equal(P.periods({...a,...edit}),null)
  assert.equal(P.validate(P.empty()).format,'revival-preservation/1')
  assert.deepEqual(P.validate(book(a,b)),book(a,b))
})
test('per-take evidence and raw CC order survive an independent virtual destination and digest verification',async()=>{
  const f=RecoveryRig.fixture(RigReferences)
  const blank=P.fmTake('fm-a',1),unknown={...blank,cc41:[]}
  const state={...f,format:'revival-virtual-rig/2',preservation:book(take(),blank,unknown)}
  const {data,pin}=await RecoveryRig.backup(state,RigReferences)
  const {restored}=await RecoveryRig.restore(data,pin,RigReferences)
  assert.deepEqual(restored.preservation,state.preservation)
  restored.preservation.fmTakes[0].cc41.reverse()
  assert.deepEqual(state.preservation.fmTakes[0].cc41,[0,1,1,127])
  const edited=RecoveryRig.bytes(RecoveryRig.decode(data).replace('Recording 4','Recording 5'))
  await assert.rejects(RecoveryRig.open(edited,pin,RigReferences),/SHA-256 mismatch/)
})
test('reject invalid versions, values, aliases, text and unsupported claims',()=>{
  const a=take()
  for(const edit of [{unit:'../fm'},{slot:0},{slot:17},{program:0},{program:33},{cc41:[128]},
    {cc41:[true]},{cc41:Array(129).fill(0)},{cc41:['1']},{active:Array(16).fill(0)},{active:a.active.slice(1)},
    {ratio:'1/3'},{warp:false},{smooth:true},{clock:'External'},{transport:'Reset'},{shortMessages:1},
    {title:'a\nb'},{notes:'\ud800'},{firmware:'a'.repeat(49)},{verified:true}]){
    assert.throws(()=>P.validate(book({...a,...edit})))
  }
  for(const invalid of [book(),book(...Array(129).fill(a)),{...book(a),format:'revival-preservation/1'},
    {...P.empty(),format:'revival-preservation/2'}])assert.throws(()=>P.validate(invalid))
})
test('preview counts take edits, additions and removals without exposing private evidence',()=>{
  const f=RecoveryRig.fixture(RigReferences)
  const current={song:RecoveryRig.project(f.studio),units:f.units,records:book(take())}
  const view=preservation=>RestorePreview.compare(current,{...f,format:'revival-virtual-rig/2',preservation})
  assert.equal(view(book(take())).count,0)
  assert.equal(RestorePreview.compare(current,f).count,0)
  assert.match(JSON.stringify(view(P.empty())),/1 → 0 private takes/)
  assert.match(JSON.stringify(view(book(take(),take()))),/1 → 2 private takes/)
  const diff=JSON.stringify(view(book({...take(),notes:'Confidential'})))
  assert.match(diff,/FM takes · S16/)
  assert.doesNotMatch(diff,/Confidential|Private run|Recording 4|fm-live|三拍子/)
})
