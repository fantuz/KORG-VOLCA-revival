'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fixture=require('./history_fixture.cjs')
for(const f of ['../recovery/preview','./instrument_records','./archive_compare','./tribe_sync'])require(f+'.js')
const T=TribeSync,R=RecoveryRig
async function samples(){
  const {original,plain}=await fixture()
  const state=await R.open(plain.data,plain.pin,RigReferences)
  const records=state.preservation.instrumentRecords={}
  for(const id of Object.keys(Preservation.instruments)){
    const key=id+'/'+(id==='bass'?'live':'1')
    records[key]=Preservation.instrumentRecord(id,state.preservation.manual[id].alias)
  }
  records['monotribe-a/1'].masks.synth[0]=false
  records['monotribe-b/1'].masks.synth[0]=true
  Preservation.setFormat(state.preservation)
  const left=await R.backup(state,RigReferences)
  records['monotribe-b/1'].masks.synth[0]=false
  records['bass/live'].masks.slide3[15]=true
  records['keys/1'].annotations.motion[0]='<b>Private movement</b>'
  delete records['kick/1']
  state.units.fm.patterns[0].program=2
  state.units.beats.patterns[0].motion[1]=99
  const right=await R.backup(state,RigReferences)
  return {left,right,original}
}
module.exports=samples
if(require.main===module){
  test('Direct inspection stays private and groups changes by actual identity',async()=>{
    const {left,right,original}=await samples()
    const p=new StudioArchiveCompare.Pair()
    const put=(side,s)=>p.put(side,s.data,s.pin)
    await put('A',left);await put('B',right)
    const changed=()=>Object.fromEntries(p.instruments().map(x=>[x.id,x.areas]))
    const before=changed()
    assert.equal(before['monotribe-a'],undefined)
    assert.equal(before['monotribe-b'][0].rows[0].left,true)
    assert.equal(before.bass[0].position,'live')
    assert.equal(before.bass[0].rows[0].left,null)
    assert.match(before.bass[0].rows[0].field,/16/)
    assert.match(before.keys[0].rows[0].right,/Private movement/)
    assert.equal(before.kick[0].rows[0].right,'Unavailable')
    assert.equal(before.beats[0].rows[0].right,99)
    assert.equal(before.fm[0].rows[0].right,2)
    assert.doesNotMatch(JSON.stringify(p.result().report),/Private movement|slide3|monotribe/i)
    p.swap()
    assert.equal(changed()['monotribe-b'][0].rows[0].right,true)
    await put('A',original)
    assert.equal(changed().keys[0].rows[0].left,'Unavailable')
    await put('B',original)
    assert.deepEqual(p.instruments(),[])
    p.clear()
    assert.deepEqual(p.instruments(),[])
  })
  test('FM take order across slots is visible even with identical per-slot lists',async()=>{
    const {plain}=await fixture()
    const state=await R.open(plain.data,plain.pin,RigReferences)
    state.preservation.fmTakes=[1,2].map(s=>Preservation.fmTake('fm-live',s))
    Preservation.setFormat(state.preservation)
    const p=new StudioArchiveCompare.Pair()
    for(const side of ['A','B']){
      const raw=await R.backup(state,RigReferences)
      await p.put(side,raw.data,raw.pin)
      state.preservation.fmTakes.reverse()
    }
    const [fm]=p.instruments()
    assert.equal(fm.id,'fm')
    assert.deepEqual(fm.areas[0].rows[0],{field:'Take slot order',left:'1 → 2',right:'2 → 1'})
  })
  test('Repeated cycles preserve the original, share directional references and flag gaps',()=>{
    const first=T.example(),second=T.append(first)
    second.cycles[0].AB={last:2875,next:3004}
    const w=T.parse(JSON.stringify(second))
    assert.deepEqual(T.series(w)[0],{key:'AB',expected:125,valid:2,total:2,missing:0,reversed:0,
      average:127,difference:2,spread:4,worst:4})
    assert.equal(T.series(w)[1].missing,1)
    w.cycles[0].BA={last:50,next:15}
    assert.equal(T.series(w)[1].reversed,1)
    assert.equal(T.series(w)[1].spread,null)
    w.transitions.AB.expected=null
    assert.equal(T.series(w)[0].difference,null)
    assert.equal(T.series(w)[0].worst,null)
    assert.deepEqual(T.remove(second,1),first)
    assert.equal(T.remove(second,0).transitions.AB.next,3004)
    assert.equal(first.transitions.AB.next,1000)
    assert.equal(first.format,'revival-monotribe-sync/1')
    assert.equal(second.example,true)
  })
  test('Cycles reject per-row reference overrides, malformed times, empty sets and unbounded files',()=>{
    let w=T.example()
    for(let i=1;i<T.maxCycles;i++)w=T.append(w)
    assert.deepEqual(T.parse(JSON.stringify(w,null,2)),w)
    assert.throws(()=>T.append(w))
    assert.throws(()=>T.remove(w,-1))
    for(const bad of [[],null,[{}],[{AB:{last:1,next:2,expected:3},BA:{last:5,next:7}}],
      [{AB:{last:1,next:2},BA:{last:5,next:-7}}]])assert.throws(()=>T.parse(JSON.stringify({...w,cycles:bad})))
  })
}
