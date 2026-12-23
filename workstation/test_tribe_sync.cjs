'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('../recovery/preservation.js')
require('../recovery/rig.js')
require('./tribe_sync.js')
const T=TribeSync,P=Preservation
test('Every ternary note mask and aggregate light preserve exactly the compatible combinations',()=>{
  const states=[null,false,true]
  for(let n=0;n<81;n++)for(const lamp of ['Unknown','Lit','Blinking','Dark']){
    const values=Array.from({length:4},(_,i)=>states[Math.floor(n/3**i)%3])
    const {count,implied}=T.possibilities(values,lamp)
    const on=values.includes(true),off=values.includes(false),unknown=values.filter(v=>v===null).length
    const all=2**unknown
    assert.equal(count,{Unknown:all,Lit:+!off,Dark:+!on,Blinking:all-!off-!on}[lamp])
    assert.equal(implied.length,count===1?unknown:0)
    if(lamp==='Blinking'&&implied.length)assert.equal(implied[0].active,!on)
  }
})
test('Unit and source snapshots survive repeated cycles without exposing record notes',()=>{
  const a=P.instrumentRecord('monotribe-a','Secret')
  a.masks.hh[4]=true
  const records={'monotribe-a/live':a}
  const before=T.sheet(records,'live','1'),bytes=JSON.stringify(before)
  const panel=T.snapshot(before,records),w=T.withLights(before,panel)
  panel.A.lanes[3][4]=false
  assert.equal(w.panel.A.lanes[3][4],true)
  assert.equal(w.panel.B.lanes[3][4],null)
  assert.equal(JSON.stringify(before),bytes)
  w.panel.B.lights[4]='Blinking'
  const saved=JSON.stringify(T.append(w))
  assert.ok(!saved.includes('Secret'))
  const copy=T.parse(saved)
  assert.deepEqual(T.remove(copy,1),w)
  assert.equal(T.series(copy)[0].total,2)
  assert.equal(T.parse(JSON.stringify(w)).format,'revival-monotribe-sync/3')
  const noHistory=T.withLights(T.parse(bytes),T.snapshot(before))
  assert.equal(noHistory.panel.A.lanes[3][4],null)
  for(const bad of [
    s=>s.panel.B.lanes[1][3]=true,s=>s.panel.A.lanes[2].pop(),
    s=>s.panel.A.lights[1]='Maybe',s=>s.panel.A.lanes[0][1]=0,
    s=>s.panel.B.notes='Secret',s=>s.cycles=null,s=>s.format='revival-monotribe-sync/2'
  ]){
    const v=structuredClone(w);bad(v);assert.throws(()=>T.parse(JSON.stringify(v)))
  }
})
test('A and B retain distinct identities even with identical aliases and mixed sources',()=>{
  const records={}
  for(const side of ['a','b']){
    const id='monotribe-'+side
    records[id+'/1']=P.instrumentRecord(id,'same')
    records[id+'/live']=P.instrumentRecord(id,'same')
  }
  Object.assign(records['monotribe-a/live'],{handoff:'Following',syncIn:'Falling',syncOut:'Rising',notes:'keep private'})
  Object.assign(records['monotribe-b/1'],{handoff:'First',syncIn:'Rising',syncOut:'Rising'})
  const before=JSON.stringify(records)
  const sheet=T.sheet(records,'live','1')
  const {order,directions}=T.review(sheet)
  assert.equal(order,'BA')
  assert.deepEqual(directions.map(x=>x.edge),['Same edge','Opposite edges'])
  assert.ok(!JSON.stringify(sheet).includes('keep private'))
  sheet.units.B.handoff='Following'
  assert.match(T.review(sheet).problem,/Conflicting/)
  sheet.units.A.handoff='Unlinked'
  assert.match(T.review(sheet).problem,/Unlinked/)
  assert.equal(JSON.stringify(records),before)
  assert.equal(T.review(T.sheet()).order,null)
})
test('Intervals and signed differences use explicit times without inferring unknowns or dividing twice',()=>{
  const w=T.parse(JSON.stringify(T.example()))
  assert.equal(w.example,true)
  assert.deepEqual(T.review(w).directions.map(r=>r.offset),[0,3])
  w.units.B.half='On'
  w.transitions.BA.next=1999.125
  assert.equal(T.review(w).directions[1].offset,-.875)
  w.transitions.AB.next=null
  assert.equal(T.review(w).directions[0].delta,null)
  w.transitions.BA.last=2000
  assert.equal(T.review(w).directions[1].reversed,true)
  assert.equal(T.review(w).directions[1].offset,null)
  for(const v of [Infinity,-1,'123',0,86400001]){
    w.transitions.AB.expected=v
    assert.throws(()=>T.review(w))
  }
})
test('A worksheet accepts no extra fields, duplicated keys or invented role codes',()=>{
  const text=JSON.stringify(T.example())
  for(const bad of [text.replace('"First"','"Lead"'),text.replace('"On"','"Bad"').replace('"Off"','"Other"'),
    text.replace('{"format"','{"extra":1,"format"'),text.replace('{"format"','{"format":1,"format"'),text.replace('"present":true','"present":false')])
    assert.throws(()=>T.parse(bad))
})
