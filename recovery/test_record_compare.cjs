'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./preservation.js')
require('../workstation/instrument_records.js')
const {instrumentRecord,instruments}=Preservation,{compare}=InstrumentRecords

test('Unobserved steps do not imply agreement or silence',()=>{
  const a=instrumentRecord('bass','bass-1'),b=structuredClone(a)
  const blank=compare('bass',a,b)
  assert.equal(blank.steps.length,16)
  assert.ok(blank.steps.every(s=>s.state==='unknown'&&s.counts.unknown===12))
  a.masks.note1[0]=false
  assert.equal(compare('bass',a,b).steps[0].state,'gap')
  b.masks.note1[0]=false
  assert.equal(compare('bass',a,b).steps[0].state,'same')
  b.masks.note1[0]=true
  a.annotations.pitch1[0]='E2'
  const mixed=compare('bass',a,b).steps[0]
  assert.equal(mixed.state,'changed')
  assert.deepEqual(mixed.counts,{changed:1,gap:1,same:0,unknown:10})
  assert.deepEqual(mixed.rows.find(r=>r.title==='VCO 1 note'),{
    title:'VCO 1 note',left:false,right:true,state:'changed'})
})

test('Bass keeps all three VCOs separate across grouping, mute, wave and step edits',()=>{
  const a=instrumentRecord('bass','a'),b=instrumentRecord('bass','b')
  a.vcoGroup='1+2+3'
  b.vcoGroup='1+2 / 3'
  b.wave3='Square'
  a.mute2='Off'
  b.mute2='On'
  a.masks.slide3[15]=true
  b.masks.slide3[15]=false
  a.annotations.pitch1[15]='E2 · 60 ms'
  b.annotations.pitch1[15]='E2 · 50 ms'
  const before=JSON.stringify([a,b]),result=compare('bass',a,b)
  assert.deepEqual(result.settings.rows.filter(r=>r.state==='changed').map(r=>r.title),
    ['Recorded alias','VCO grouping','VCO 2 mute'])
  assert.equal(result.settings.counts.gap,1)
  assert.deepEqual(result.steps[15].rows.filter(r=>r.state==='changed').map(r=>r.title),
    ['VCO 3 slide','VCO 1 pitch and gate'])
  assert.ok(result.steps.slice(0,15).every(s=>s.state==='unknown'))
  assert.equal(JSON.stringify([a,b]),before)
})

test('Keys distinguishes global motion, local motion and timing references',()=>{
  const a=instrumentRecord('keys','keys-1'),b=structuredClone(a)
  a.motion='On'
  b.motion='Off'
  a.flux='On'
  b.ratio='1/4'
  a.masks.motion[6]=b.masks.motion[6]=false
  a.annotations.motion[6]='Cutoff +23 ms'
  b.annotations.motion[6]='Cutoff +24 ms'
  a.annotations.chord[6]='D3 F3 A3'
  const {settings,steps}=compare('keys',a,b)
  assert.equal(settings.counts.gap,2)
  assert.equal(settings.counts.changed,1)
  assert.deepEqual(steps[6].counts,{changed:1,gap:1,same:1,unknown:2})
  assert.equal(steps[6].rows.find(r=>r.title==='Knobs and offsets').right,'Cutoff +24 ms')
})

test('All masks and transcriptions compare at exact step positions in both directions',()=>{
  for(const id of ['bass','keys']){
    const profile=instruments[id]
    for(const field of ['masks','annotations']){
      for(const k of Object.keys(field==='masks'?profile.lanes:profile.annotations)){
        const a=instrumentRecord(id,'a'),b=structuredClone(a)
        for(let i=0;i<profile.steps;i++){
          a[field][k][i]=field==='masks'?false:'reference'
          b[field][k][i]=field==='masks'?true:'edited'
          const result=compare(id,a,b),reverse=compare(id,b,a)
          assert.equal(result.steps.filter(s=>s.counts.changed===1).length,i+1)
          const changed=reverse.steps[i].rows.find(r=>r.state==='changed')
          assert.equal(changed.left,b[field][k][i])
          assert.equal(changed.right,a[field][k][i])
        }
      }
    }
  }
})

test('Comparison refuses absent, unsupported and mismatched models',()=>{
  const a=instrumentRecord('bass','a'),b=instrumentRecord('keys','b')
  assert.throws(()=>compare('bass',a,null),/required/)
  assert.throws(()=>compare('bass',a,b),/model/)
  assert.throws(()=>compare('keys',a,b),/model/)
  assert.throws(()=>compare('beats',a,a),/model/)
  assert.throws(()=>compare('monotribe-a',a,a),/model/)
  assert.throws(()=>compare('fm',a,a),/model/)
})
