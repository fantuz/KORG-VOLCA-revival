'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const name of ['./project','../recovery/rig','./tribe_sync','./tribe_ranges'])require(name)
const T=TribeRanges
const data=T.example()
test('event order is local to each source, including untimed and overlapping observations',()=>{
  const row=(source,start,end,save='unknown',power='unknown',startup='unknown')=>T.entry(
    data.clips[0].worksheet,source,start,end,{A:{save,power,startup},
      B:{save:'unknown',power:'unknown',startup:'unknown'}})
  const clips=[row('Cam',300,400,'unknown','cycled'),row('CAM',50,120,'saving'),
    row('cam',120,160,'confirmed'),row('Other',50,60,'saving'),row('Cam',null,null,'confirmed'),
    row('Cam',290,350,'unknown','unknown','saved'),row('Cam',390,420,'confirmed')]
  const before=JSON.stringify(clips),packet=T.build(clips)
  const a=T.eventOrder(packet,'A')
  assert.deepEqual(a.sources.map(s=>s.intervals.map(i=>i.events.map(e=>e.clip))),[[[2],[3],[6,1,7]],[[4]]])
  assert.deepEqual(a.unknown.map(e=>e.clip),[5])
  assert.deepEqual(T.eventOrder(packet,'B'),{sources:[],unknown:[]})
  assert.equal(JSON.stringify(packet.clips),before)
  assert.throws(()=>T.eventOrder(packet,'C'))
})
test('a visible save in progress is distinct from REC readiness, independent of step, startup and unit',()=>{
  const [a,b]=data.clips
  const observations={A:{save:'saving',power:'unknown',startup:'demo'},
    B:{save:'unknown',power:'unknown',startup:'unknown'}}
  const first=T.entry(a.worksheet,'Cafe\u0301',100,300,observations)
  const next=T.entry(b.worksheet,' CAFÉ ',250,400,{...observations,
    A:{...observations.A,save:'confirmed',startup:'initial'},B:{...observations.B,save:'saving'}})
  const archive=T.build([first,next])
  assert.equal(archive.format,'revival-monotribe-timeline/3')
  assert.deepEqual(T.parse(JSON.stringify(archive)),archive)
  assert.throws(()=>T.parse(JSON.stringify({...archive,format:'revival-monotribe-timeline/2'})))
  const review=(clip,unit='A')=>T.review(T.build([first,clip]),unit).warnings
  assert.deepEqual(review(next)[0].observations,[{key:'save',left:'saving',right:'confirmed'},
    {key:'startup',left:'demo',right:'initial'}])
  assert.equal(review(next,'B')[0].observations,undefined)
  assert.deepEqual(review({...next,start:300}),[])
  assert.deepEqual(review({...next,source:'Independent'}),[])
  const different={...next,source:'Independent',worksheet:a.worksheet}
  assert.deepEqual(review(different),[])
  assert.deepEqual(T.review(T.build([first,different]),'A').continuity,[{a:1,b:2}])
  assert.deepEqual(archive.clips.map(c=>c.worksheet),[a.worksheet,b.worksheet])
})
test('save, power and startup are independent per clip and unit, with no inferred settings',()=>{
  const obs={A:{save:'confirmed',power:'unknown',startup:'demo'},B:{save:'unknown',power:'cycled',startup:'saved'}}
  const [a,b,c]=data.clips
  const row=T.entry(b.worksheet,b.source,b.start,b.end,obs)
  const result=T.build([a,row,c])
  assert.equal(result.format,'revival-monotribe-timeline/2')
  for(const u of ['A','B'])assert.deepEqual(T.review(result,u),T.review(data,u))
  assert.deepEqual(T.parse(JSON.stringify(result)),result)
  assert.deepEqual(T.build([row,a,c]).clips[0].observations,obs)
  assert.equal(T.build([a,c]).format,T.format)
  for(const mutate of [
    r=>r.format=T.format, r=>delete r.clips[1].observations.B,
    r=>r.clips[1].observations.B.power=true, r=>r.clips[1].observations.A.startup='__proto__',
    r=>r.clips[1].observations.A.save=['confirmed'],r=>r.clips[1].observations.C=obs.A,
    r=>r.clips[1].observations.A.extra=null,r=>r.clips[1].observations=null
  ]){
    const bad=structuredClone(result)
    mutate(bad)
    assert.throws(()=>T.parse(JSON.stringify(bad)))
  }
  assert.deepEqual(T.example(),data)
})
const result=(d,unit='A',i=2)=>T.review(d,unit).comparisons[i]
test('a hidden middle observation preserves a nonadjacent change',()=>{
  assert.deepEqual(data,require('./ranges-2.31.json'))
  assert.deepEqual(T.parse(JSON.stringify(data)),data)
  const [a,b,c]=data.clips.map(row=>row.worksheet)
  for(const [x,y] of [[a,b],[b,c]])assert.equal(TribeSync.comparePanel(x,y,'A')[2].state,'Uncertain')
  assert.deepEqual(result(data).parts,[{name:'Hat',count:1}])
  assert.equal(result(data).minimum,1)
  assert.equal(result(data,'B').minimum,1)
  assert.deepEqual(result(data,'B').parts,[])
  assert.equal(result(data,'A',1).common,4)
  assert.equal(b.panel.A.lanes[3][2],null)
  assert.equal(b.panel.A.lights[2],'Unknown')
  assert.deepEqual(data,T.example())
})
test('all fully known trips through 16 masks on each unit, including a return',()=>{
  const d=T.example()
  for(const u of ['A','B']){
    for(const c of d.clips)c.worksheet.panel[u].lights[2]='Unknown'
    for(let code=0;code<4096;code++){
      const masks=[code&15,code>>4&15,code>>8&15]
      d.clips.forEach(({worksheet:w},i)=>w.panel[u].lanes.forEach((row,k)=>row[2]=!!(masks[i]&(1<<k))))
      const r=result(d,u)
      const count=([a,b,c])=>Number(a!==b)+Number(b!==c)
      assert.equal(r.minimum,count(masks))
      const forced=['Synth','Kick','Snare','Hat'].map((name,k)=>({name,count:count(masks.map(m=>(m>>k)&1))}))
      assert.deepEqual(r.parts,forced.filter(p=>p.count))
    }
  }
})
test('partial sightings agree with independent dynamic programming',()=>{
  let seed=231
  const pick=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n
  const d=T.example()
  for(let i=3;i<16;i++){
    const w=structuredClone(d.clips[0].worksheet)
    w.reference='Sample '+i
    d.clips.push(T.entry(w))
  }
  for(let row=0;row<160;row++){
    let cost=Array(16).fill(0)
    for(const {worksheet:w} of d.clips){
      const item=w.panel.A
      item.lights[2]='Unknown'
      const known=pick(16),mask=pick(16)
      item.lanes.forEach((v,k)=>v[2]=known&(1<<k)?!!(mask&(1<<k)):null)
      cost=cost.map((_,after)=>((after^mask)&known)?Infinity:Math.min(...cost.map((n,before)=>n+(before!==after))))
    }
    assert.equal(result(d).minimum,Math.min(...cost))
  }
})
test('overlap, repeated references, changes in source and conflict stay scoped',()=>{
  let d=T.example()
  const last=d.clips[2]
  last.start=4999
  d.clips[1].start=3000
  assert.equal(result(d).conflict,true)
  assert.equal(result(d).minimum,null)
  assert.equal(result(d,'A',1).minimum,0)
  last.start=5000
  d.clips[1].end=5000
  assert.equal(result(d).conflict,false)
  last.worksheet.reference='  '+d.clips[0].worksheet.reference.toUpperCase()
  assert.equal(result(d).conflict,true)
  d=T.example()
  d.clips.reverse()
  assert.equal(result(d).uncertainOrder,true)
  assert.equal(result(d).minimum,null)
  d=T.example()
  d.clips[0].worksheet.units.A.position='live'
  assert.equal(result(d).minimum,null)
  assert.equal(result(d,'B').minimum,1)
  d.clips[2].worksheet.panel.A.lights[2]='Blinking'
  assert.deepEqual(result(d).invalid,[3])
})
test('overlapping clips may agree pairwise while all three contradict one another',()=>{
  const d=T.example()
  for(const [i,c] of d.clips.entries()){
    c.start=0
    const w=c.worksheet=TribeSync.selectView(c.worksheet,'A','All parts')
    w.panel.A.lights[2]=i?'Unknown':'Blinking'
    w.panel.A.lanes.forEach((row,j)=>row[2]=i===1&&j<2||i===2&&j>=2?true:null)
  }
  const r=T.review(d,'A')
  assert.ok(r.warnings.every(w=>w.disagree.length===0))
  assert.equal(r.comparisons[2].conflict,true)
  assert.equal(r.comparisons[2].minimum,null)
})
test('strict schema, size and bounds with original refs and cycles retained',()=>{
  const w=data.clips[0].worksheet
  assert.throws(()=>T.build([]))
  for(const change of [{start:11000},{start:0.5},{start:-1},{end:86400001},{source:''},
    {start:null},{source:'\n'},{extra:1},{worksheet:{...w,example:false}},{worksheet:TribeSync.example()}]){
    const d=T.example()
    Object.assign(d.clips[1],change)
    assert.throws(()=>T.parse(JSON.stringify(d)))
  }
  const text=JSON.stringify(data)
  assert.throws(()=>T.parse(text.replace('"source":','"sour\\u0063e":"other","source":')))
  assert.throws(()=>T.parse(' '.repeat(T.bytes)+text))
  assert.throws(()=>T.build(Array(17).fill(data.clips[0])))
  let full=w
  while(TribeSync.maxCycles>TribeSync.series(full)[0].total)full=TribeSync.append(full)
  const max=T.build(Array(T.limit).fill(T.entry(full)))
  const json=JSON.stringify(max,null,2)
  assert.ok(Buffer.byteLength(json)<T.bytes)
  assert.deepEqual(T.parse(json),max)
  assert.throws(()=>T.review(data,'C'))
})
