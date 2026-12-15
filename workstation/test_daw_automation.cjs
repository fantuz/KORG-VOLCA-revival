'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
require('./automation.js')
require('./project.js')
require('./midi.js')
const S=Score,A=CCAutomation,M=MidiFile

// Hand-authored fixtures keep the CC-only path independent of Studio's writer.
function smf(tracks,ppq=480){
  const bytes=[77,84,104,100,0,0,0,6,0,+(tracks.length>1),0,tracks.length,ppq>>8,ppq&255]
  for(const track of tracks){
    const size=track.length+4
    bytes.push(77,84,114,107,size>>>24,size>>>16,size>>>8,size&255,...track,0,255,47,0)
  }
  return Uint8Array.from(bytes)
}
const take=()=>M.readAutomation(smf([[0,176,74,42,60,74,65,42,74,78]]))

test('Type 0 CC-only import handles PPQ, running status, repeated ticks and reserved messages',()=>{
  const bytes=smf([[
    0,176,74,43,1,74,91,0,74,97,1,1,127,
    0,0xb0,64,92,0,6,126,0,32,4,0,120,0,0,123,0,
    0,0xe3,10,11,0,240,3,0x7d,3,247
  ]],960)
  const f=M.readAutomation(bytes)
  assert.deepEqual([f.format,f.controls,f.skipped,f.lanes.length],[0,9,5,2])
  assert.deepEqual(f.lanes[0],{track:1,name:'',channel:1,cc:74,events:3,points:[[0,43],[100,97]],repeated:1,blocked:''})
  assert.deepEqual(f.lanes[1].points,[[200,127]])
  assert.match(f.warnings[0],/exclusive/)
  assert.throws(()=>M.readAutomation(bytes.slice(0,-1)),/Invalid/)
  assert.throws(()=>M.readAutomation(smf([[0,0xb0,128,54]])),/Invalid/)
  assert.throws(()=>M.readAutomation(smf([[]],0x8001)),/quarter-note/)
})

test('Type 1 source tracks remain distinct, including 15 and 16. A collision never partly imports.',()=>{
  const f=M.readAutomation(smf([[0,255,81,3,5,1,32],
    [0,255,3,3,65,66,67,0,0xbe,71,90,1,71,80],
    [0,0xbf,71,45,1,71,63],[0,0xb9,20,7]],1000))
  assert.deepEqual(f.lanes.map(l=>[l.track,l.name,l.channel,l.cc]),[[2,'ABC',15,71],[3,'',16,71],[4,'',10,20]])
  const p=S.make(true),choices=A.importChoices(f)
  const plan=()=>A.planImport(p,f,choices)
  assert.equal(plan().automation,null)
  choices.forEach(c=>c.action='keep')
  assert.match(plan().error,/channel/)
  choices[0].channel=choices[1].channel=4
  assert.match(plan().error,/Two tracks/)
  assert.equal(plan().automation,null)
  choices[1].channel=1
  const result=plan()
  assert.deepEqual(result.automation.map(l=>[l.channel,l.points]),[[4,[[0,90],[96,80]]],[1,[[0,45],[96,63]]],[10,[[0,7]]]])
  assert.equal(result.added,5)
  assert.ok(!p.automation)
})

test('Same-time conflicts preview three policies and detach both source and destination',()=>{
  const p=S.make(true),f=take(),choices=A.importChoices(f)
  A.put(p,1,74,0,40)
  A.put(p,1,74,12000,65)
  A.put(p,1,74,19000,125)
  A.put(p,1,11,12000,52)
  const untouched=S.clone(p),original=S.clone(f)
  const run=action=>{choices[0].action=action;return A.planImport(p,f,choices)}
  const skip=run('skip')
  assert.equal(skip.rows[0].conflicts,1)
  assert.deepEqual(skip.rows[0].example,{tick:0,current:40,file:42})
  assert.equal(skip.automation,null)
  const keep=run('keep'),merge=run('merge'),replace=run('replace')
  assert.deepEqual(keep.automation[0].points,[[0,40],[12000,65],[19000,125],[20400,78]])
  assert.deepEqual(merge.automation[0].points,[[0,42],[12000,65],[19000,125],[20400,78]])
  assert.deepEqual(replace.automation[0].points,original.lanes[0].points)
  assert.deepEqual([replace.added,replace.changed,replace.removed],[1,1,1])
  assert.deepEqual(replace.automation[1],p.automation[1])
  replace.automation[1].points[0][1]=2
  merge.automation[0].points[0][1]=97
  assert.deepEqual(f,original)
  assert.deepEqual(p,untouched)
  const noop=A.planImport({...p,automation:keep.automation},f,[{channel:1,action:'keep'}])
  assert.equal(noop.automation,null)
  assert.match(noop.error,/No changes/)
  assert.throws(()=>run('overwriteUnknown'))
})

test('Quarter-note alignment respects a target bar offset and reports later points without trimming',()=>{
  const p=S.make(true)
  p.chaining=true
  p.chain='AB'
  p.timing=[{bar:1,tick:0,meter:'3/4'},{bar:2,tick:0,meter:'7/8'}]
  const start=S.timeline(p).bars[1].tick
  const f=M.readAutomation(smf([[0,0xb0,1,2,0x8d,0x10,1,3]],480))
  const plan=A.planImport(p,f,[{channel:1,action:'keep'}],{at:start})
  assert.deepEqual(plan.automation[0].points,[[288000,2],[624000,3]])
  assert.equal(plan.outside,1)
  assert.equal(p.chain,'AB')
  assert.deepEqual(S.upgrade({...p,automation:plan.automation}).automation,plan.automation)
})

test('Reject over-capacity selections, overlong lanes and timing overflow without touching the song',()=>{
  const p=S.make()
  for(let n=1;n<=40&&p.automation?.length!==32;n++)if(S.automation.accepts(n))A.put(p,1,n,0,1)
  const choices=[{channel:1,action:'keep'}]
  const f=take()
  assert.match(A.planImport(p,f,choices).error,/32 lanes/)
  const full=S.make()
  full.automation=[{channel:1,cc:11,points:Array.from({length:8192},(_,i)=>[i*10,3])}]
  const report=A.planImport(full,f,choices)
  assert.match(report.error,/8,192/)
  assert.equal(report.automation,null)
  const data=[0,0xb0,7,4]
  for(let n=0;n<8192;n++)data.push(1,7,5)
  const long=M.readAutomation(smf([data]))
  assert.equal(A.planImport(p,long,choices).automation,null)
  const far=M.readAutomation(smf([[255,255,255,127,0xb0,11,12]],1))
  assert.match(A.planImport(p,far,choices).error,/time limit/)
  assert.equal(p.automation.length,32)
  assert.equal(full.automation[0].points.length,8192)
})

test('Exact Studio project recall stays separate from CC extraction and sequence round trips',()=>{
  const p=S.make(true)
  A.put(p,4,11,0,29)
  A.put(p,4,11,12789,119)
  const embedded=M.encode(p)
  assert.deepEqual(M.decode(embedded).project,p)
  assert.ok(M.readAutomation(embedded).embedded)
  for(const format of [0,1]){
    const bytes=M.encode(p,{embed:false,format,ppq:960})
    const source=M.readAutomation(bytes)
    const i=source.lanes.findIndex(l=>l.channel===4&&l.cc===11)
    const choices=A.importChoices(source)
    choices[i].action='keep'
    const result=A.planImport(S.make(),source,choices)
    assert.deepEqual(result.automation,[{channel:4,cc:11,points:[[0,29],[12800,119]]}])
    assert.ok(!M.decode(bytes).project.automation)
  }
})
