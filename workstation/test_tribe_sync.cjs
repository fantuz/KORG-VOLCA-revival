'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('../recovery/preservation.js')
require('../recovery/rig.js')
require('./tribe_sync.js')
const T=TribeSync,P=Preservation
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
