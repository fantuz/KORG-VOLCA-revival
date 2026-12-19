'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fixture=require('./history_fixture.cjs')
for(const name of ['../recovery/preview','./archive_compare','./tribe_sync'])require(name+'.js')
const T=TribeSync,C=StudioArchiveCompare,R=RecoveryRig,P=Preservation
async function samples(){
  const {plain,original}=await fixture()
  const state=await R.open(plain.data,plain.pin,RigReferences)
  const t=P.fmTake('rehearsal',4),blank=P.fmTake('rehearsal',5)
  t.title='Original title'
  t.cc41=[41,41,0,127]
  t.active[3]=false
  t.program=11
  t.clock='MIDI'
  t.motion='Off'
  const b=structuredClone(t)
  b.active[3]=true
  b.active[7]=false
  b.cc41=[41,0,41]
  state.preservation.fmTakes=[t,b,blank]
  P.setFormat(state.preservation)
  const left=await R.backup(state,RigReferences)
  const copy={...t,unit:'studio',title:'Renamed take',slot:15,firmware:'Recorded version',
    evidence:'<img src=bad> '+('e'.repeat(120)),notes:'private notes'}
  state.preservation.fmTakes=[b,copy,structuredClone(b),blank]
  const right=await R.backup(state,RigReferences)
  return {left,right,original}
}
module.exports=samples
if(require.main===module){
  test('FM archived content across labels, positions and duplicate takes is read-only',async()=>{
    const {left,right,original}=await samples()
    const p=new C.Pair()
    await p.put('A',left.data,left.pin)
    const pass='Generated phrase only',sealed=await StudioArchive.seal(right,pass)
    await p.put('B',sealed.data,sealed.pin,pass)
    const {a,b}=p.takes()
    assert.deepEqual(C.matchTakes(a,b),[
      {observed:true,candidates:[1],unique:true},
      {observed:true,candidates:[0,2],unique:false},
      {observed:false,candidates:[],unique:false}])
    assert.deepEqual(C.takeChanges(a[0],b[1]),[])
    assert.deepEqual(C.takeChanges(a[0],b[0]).map(r=>[r.label,r.left,r.right,r.uncertain]),[
      ['Step 4',false,true,false],['Step 8',null,false,true],['CC41 count',4,3,false],
      ['CC41 event 2',41,0,false],['CC41 event 3',0,41,false],['CC41 event 4',127,'End',false]])
    assert.doesNotMatch(JSON.stringify(p.result().report),/Renamed|private notes|Original title|img src/)
    a[0].cc41[0]=100
    assert.equal(p.takes().a[0].cc41[0],41)
    p.swap()
    assert.deepEqual(C.matchTakes(p.takes().a,p.takes().b).map(m=>m.unique),[false,true,false,false])
    await p.put('B',original.data,original.pin)
    assert.equal(p.takes().b,null)
    p.clear()
    assert.deepEqual(p.takes(),{a:null,b:null})
  })
  test('No inferred Active Step, CC event or performance setting for incomplete observations',()=>{
    const x=P.fmTake('old',1),y=P.fmTake('new',2)
    y.cc41=[]
    assert.deepEqual(C.takeChanges(x,y),[{label:'CC41 count',left:null,right:0,uncertain:true}])
    x.cc41=[]
    assert.ok(C.matchTakes([x],[y])[0].unique)
    for(const [k,v] of Object.entries({tempo:'118',chain:'112',clock:'SYNC IN',warp:'On',ratio:'1/2',
      transport:'Start',shortMessages:'Off',smooth:'On',motion:'Off',program:1,active:Array(16).fill(false)})){
      const different={...y,[k]:v}
      assert.deepEqual(C.matchTakes([x],[different])[0].candidates,[],k)
      assert.ok(C.takeChanges(x,different).every(r=>r.uncertain))
    }
  })
  test('Consecutive changes stay directional, preserving holes and endpoint evidence',()=>{
    const w=T.append(T.append(T.append(T.append(T.example()))))
    w.transitions.AB.expected=null
    w.cycles[0].AB={last:2875,next:3004.25}
    w.cycles[1].AB={last:4875,next:4874}
    w.cycles[2].AB={last:6875,next:7000}
    w.cycles[3].AB={last:8875,next:8997}
    w.cycles[0].BA={last:3875,next:4003}
    w.cycles[1].BA={last:5875,next:6002}
    const before=JSON.stringify(w)
    assert.deepEqual(T.changes(w),[
      {key:'AB',deltas:[4.25,null,null,-3],compared:2,changed:2,largest:{from:1,to:2,delta:4.25},endpoints:-3},
      {key:'BA',deltas:[0,-1,null,null],compared:2,changed:1,largest:{from:2,to:3,delta:-1},endpoints:null}])
    assert.equal(JSON.stringify(w),before)
    assert.equal(T.changes(T.example())[0].largest,null)
    assert.equal(T.changes(T.append(T.example()))[1].compared,0)
    assert.throws(()=>T.changes({...w,unexpected:true}))
  })
  test('All 32 cycles can be audited with a change only at the end',()=>{
    let w=T.example()
    for(let i=1;i<32;i++){
      w=T.append(w)
      w.cycles.at(-1).AB={last:2000*i+875,next:2000*i+(i===31?1002:1000)}
    }
    const [a,b]=T.changes(T.parse(JSON.stringify(w)))
    assert.deepEqual([a.compared,a.changed,a.largest],[31,1,{from:31,to:32,delta:2}])
    assert.equal(b.compared,0)
  })
}
