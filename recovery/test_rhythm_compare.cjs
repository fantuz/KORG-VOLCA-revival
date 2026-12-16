'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./preservation.js')
require('../workstation/instrument_records.js')
const {instrumentRecord,instruments,observationFields}=Preservation
const {compare}=InstrumentRecords

for(const id of ['kick','beats']){
  const profile=instruments[id]
  const lanes=Object.keys(profile.lanes)
  test(id+' compares each independent mask at all 16 steps, including off vs unknown',()=>{
    assert.equal(lanes.length,id==='kick'?5:11)
    const a=instrumentRecord(id,'one')
    assert.ok(compare(id,a,a).steps.every(s=>s.state==='unknown'&&s.counts.unknown===lanes.length))
    for(const [j,lane] of lanes.entries()){
      const other=lanes[(j+1)%lanes.length]
      const b=structuredClone(a),c=structuredClone(a)
      for(let i=0;i<16;i++){
        b.masks[lane][i]=false
        c.masks[lane][i]=true
        b.masks[other][i]=false
      }
      const before=JSON.stringify([b,c])
      const full=compare(id,b,c),single=compare(id,b,c,lane),gap=compare(id,b,c,other)
      assert.equal(full.steps.length,16)
      for(let i=0;i<16;i++){
        assert.deepEqual(full.steps[i].counts,{changed:1,gap:1,same:0,unknown:lanes.length-2})
        assert.deepEqual(single.steps[i].rows,[{title:profile.lanes[lane],left:false,right:true,state:'changed'}])
        assert.deepEqual(gap.steps[i].rows,[{title:profile.lanes[other],left:false,right:null,state:'gap'}])
      }
      assert.equal(JSON.stringify([b,c]),before)
      assert.ok(compare(id,b,b,lane).steps.every(s=>s.state==='same'))
    }
  })

  test(id+' preserves setting and source differences through lane selection',()=>{
    const a=instrumentRecord(id,'one'),b=instrumentRecord(id,'two')
    const fields={...observationFields,...profile.text,notes:'Notes'}
    for(const k of Object.keys(fields))a[k]='first'
    for(const [k,[,values]] of Object.entries(profile.choices)){
      a[k]=values[0]
      b[k]=values[1]
    }
    const {settings,steps}=compare(id,a,b,'active')
    assert.deepEqual(settings.counts,{changed:1+Object.keys(profile.choices).length,
      gap:Object.keys(fields).length,same:0,unknown:0})
    assert.ok(steps.every(s=>s.state==='unknown'))
    assert.deepEqual(compare(id,a,b).settings,settings)
    assert.throws(()=>compare(id,a,instrumentRecord(id==='beats'?'kick':'beats','two'),'active'),/model/)
    assert.throws(()=>compare(id,a,b,'missing'),/Unknown lane/)
  })
}
