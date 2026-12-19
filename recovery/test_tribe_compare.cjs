'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('../workstation/project.js')
require('./rig.js')
require('./preservation.js')
require('../workstation/instrument_records.js')
const P=Preservation,{compare,positions}=InstrumentRecords
const units=['monotribe-a','monotribe-b']

test('Only the selected Monotribe can provide the comparison, independent of aliases',()=>{
  const book=P.empty(),records=book.instrumentRecords={}
  for(const id of units){
    records[id+'/live']=P.instrumentRecord(id,'previous-name')
    records[id+'/1']=P.instrumentRecord(id,book.manual[id].alias)
    records[id+'/live'].evidence='Private '+id
  }
  P.setFormat(book)
  P.validate(book)
  assert.equal(book.format,'revival-preservation/3')
  for(const id of units){
    const all=positions(id,records)
    assert.deepEqual(Object.keys(all),[id+'/1',id+'/live'])
    assert.deepEqual(Object.keys(positions(id,records,id+'/1')),[id+'/live'])
    assert.deepEqual(Object.keys(positions(id,records,id+'/live')),[id+'/1'])
    assert.equal(all[id+'/live'].evidence,'Private '+id)
    const other=units.find(x=>x!==id)
    assert.deepEqual(positions(id,positions(other,records)),{})
    assert.deepEqual(positions(id,{[id+'/2']:records[id+'/1']}),{})
    assert.deepEqual(positions(id,Object.create(records)),{})
  }
  assert.throws(()=>positions('monotribe',records),/model/)
})

for(const id of units){
  test(id+' separates active, skipped and unknown pads on all eight steps and four parts',()=>{
    const a=P.instrumentRecord(id,'unit'),b=structuredClone(a)
    const lanes=['synth','bd','sd','hh']
    assert.ok(compare(id,a,b).steps.every(s=>s.state==='unknown'&&s.rows.length===4))
    for(const [i,k] of lanes.entries()){
      const second=lanes[(i+1)%4]
      a.masks[k].fill(true)
      b.masks[k].fill(false)
      b.masks[second][7]=false
      const before=JSON.stringify([a,b])
      const full=compare(id,a,b)
      assert.equal(full.steps.length,8)
      assert.equal(full.activity.length,4)
      assert.deepEqual(full.steps[7].counts,{changed:1,gap:1,same:0,unknown:2})
      const lane=compare(id,a,b,k)
      assert.equal(lane.activity.length,1)
      assert.deepEqual(lane.activity[0],{
        title:P.instruments[id].lanes[k],
        left:{on:8,off:0,unknown:0},right:{on:0,off:8,unknown:0}
      })
      assert.ok(lane.steps.every(step=>step.counts.changed===1&&step.rows.length===1))
      assert.ok(compare(id,b,b,k).steps.every(step=>step.state==='same'))
      const gap=compare(id,b,a,second)
      assert.equal(gap.steps[7].state,'gap')
      assert.deepEqual(gap.activity[0].left,{on:0,off:1,unknown:7})
      assert.deepEqual(gap.activity[0].right,{on:0,off:0,unknown:8})
      assert.equal(JSON.stringify([a,b]),before)
      a.masks[k].fill(null)
      b.masks[k].fill(null)
      b.masks[second][7]=null
    }
    // Identical lane totals can still place skipped pads differently.
    a.masks.hh[0]=true
    b.masks.hh[7]=true
    const hats=compare(id,a,b,'hh')
    assert.deepEqual(hats.activity[0].left,hats.activity[0].right)
    assert.deepEqual(hats.steps.map(s=>s.state),['gap',...Array(6).fill('unknown'),'gap'])
    assert.throws(()=>compare(id,a,b,'kick'),/Unknown lane/)
    assert.throws(()=>compare(id,a,P.instrumentRecord('beats','unit')),/model/)
  })
  test(id+' retains source, startup, timing and link evidence with every lane selected',()=>{
    const a=P.instrumentRecord(id,'original'),b=P.instrumentRecord(id,'renamed')
    Object.assign(a,{handoff:'First',partner:'Source 1',syncIn:'Rising',syncOut:'Falling',
      startup:'Saved',automation:'Present',substeps:'Private between-pad note',flux:'On'})
    Object.assign(b,{handoff:'Following',partner:'Source 2',syncIn:'Falling',syncOut:'Rising',
      startup:'Demo',automation:'Absent',flux:'Off',tempo:'90, external half tempo'})
    const {settings,steps}=compare(id,a,b)
    assert.equal(settings.counts.changed,8)
    assert.deepEqual(settings.rows.filter(r=>r.state==='gap').map(r=>r.title),
      ['Tempo or clock','Between-step notes and rolls'])
    assert.ok(steps.every(s=>s.state==='unknown'))
    for(const key of Object.keys(P.instruments[id].lanes)){
      assert.deepEqual(compare(id,a,b,key).settings,settings)
    }
  })
}
