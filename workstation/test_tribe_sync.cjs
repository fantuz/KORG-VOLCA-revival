'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./project.js')
require('../recovery/preservation.js')
require('../recovery/rig.js')
require('./tribe_sync.js')
const T=TribeSync,P=Preservation
test('Every part view covers all ternary lane notes and never infers from an unknown display',()=>{
  for(const [j,view] of ['Synth','Kick','Snare','Hat','Unknown'].entries()){
    for(let pattern=0;pattern<81;pattern++){
      const values=Array.from({length:4},(_,i)=>[null,true,false][Math.floor(pattern/3**i)%3])
      const all=2**values.filter(x=>x===null).length
      for(const light of ['Unknown','Lit','Dark','Blinking']){
        const row=T.possibilities(values,light,view)
        const free=view==='Unknown'||light==='Unknown'
        const count=free?all:light==='Blinking'?0:values[j]===null?all/2:
          values[j]===(light==='Lit')?all:0
        assert.equal(row.count,count)
        if(free||!count)assert.deepEqual(row.implied,[])
      }
    }
  }
})

test('Global and individual evidence leave the sources intact across export and reload',()=>{
  const {earlier,later}=T.examplePair(),before=JSON.stringify([earlier,later])
  const a=T.comparePanel(earlier,later,'A'),b=T.comparePanel(earlier,later,'B')
  assert.deepEqual(a[1],{state:'Uncertain',common:4})
  assert.deepEqual(a[2],{state:'Changed',forced:['Hat']})
  assert.deepEqual(a[6],{state:'Uncertain',common:1})
  assert.deepEqual(b[2],{state:'Changed',forced:[]})
  assert.equal(a[0].state,'Same')
  const copy=T.openFile(JSON.stringify(T.pair(earlier,later)))
  assert.deepEqual(copy,{format:'revival-monotribe-comparison/1',earlier,later})
  copy.later.panel.A.lanes[3][2]=false
  assert.deepEqual(T.comparePanel(copy.earlier,copy.later,'A')[2],{state:'Conflict',earlier:false,later:true})
  copy.later.units.B.position='live'
  assert.equal(T.comparePanel(earlier,copy.later,'B')[2].state,'Different sources')
  assert.equal(JSON.stringify([earlier,later]),before)
  assert.deepEqual(T.remove(T.append(later),1),later)
  assert.equal(T.parse(JSON.stringify(T.selectView(later,'A','All parts'))).format,earlier.format)
  const max=w=>{for(let i=1;i<T.maxCycles;i++)w=T.append(w);return w}
  const many=T.pair(max(earlier),max(later))
  assert.deepEqual(T.openFile(JSON.stringify(many,null,2)),many)
})

test('Compare only matching evidence types and reject ambiguous or corrupt saves',()=>{
  const {earlier,later}=T.examplePair()
  assert.throws(()=>T.pair(earlier,T.example()))
  assert.throws(()=>T.pair(earlier,{...later,example:false}))
  assert.throws(()=>T.selectView(earlier,'C','Hat'))
  assert.throws(()=>T.comparePanel(earlier,later,'X'))
  for(const edit of [w=>w.later.views.A='BD',w=>delete w.later.views.B,w=>w.extra=0,
    w=>w.later.panel.B.lights.push('Unknown'),w=>w.earlier.views={A:'Hat',B:'Hat'},
    w=>w.earlier.panel.B.lanes[0][0]='on',w=>w.earlier.reference='A'.repeat(161)]){
    const w=T.examplePair()
    edit(w)
    assert.throws(()=>T.openFile(JSON.stringify(w)))
  }
  const raw=JSON.stringify(T.examplePair())
  assert.throws(()=>T.openFile(raw.replace('"views"', '"views":{},"views"')))
  assert.throws(()=>T.openFile(' '.repeat(65536)+raw))
  assert.throws(()=>T.parse(raw))
  assert.deepEqual(T.openFile(JSON.stringify(T.example())),{earlier:null,later:T.example()})
})

test('Exhaust all 256 fully observed transitions for each unit',()=>{
  for(const side of ['A','B']){
    const first=T.withLights(T.example()),second=structuredClone(first)
    first.panel[side].lights.fill('Unknown')
    second.panel[side].lights.fill('Unknown')
    for(let a=0;a<16;a++)for(let b=0;b<16;b++){
      for(let i=0;i<4;i++){
        first.panel[side].lanes[i][0]=!!(a&1<<i)
        second.panel[side].lanes[i][0]=!!(b&1<<i)
      }
      const row=T.comparePanel(first,second,side)[0]
      assert.equal(row.state,a===b?'Same':'Changed')
      if(a!==b)assert.deepEqual(row.forced,['Synth','Kick','Snare','Hat'].filter((_,i)=>(a^b)&1<<i))
    }
  }
})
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
