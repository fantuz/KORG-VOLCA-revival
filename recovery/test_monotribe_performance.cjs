'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,throws,ok}=require('node:assert/strict')
const {mkdtempSync,writeFileSync,rmSync,rmdirSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {spawnSync}=require('node:child_process')
const {compare,review}=require('./monotribe_performance.cjs')
const performance=require('../monotribe/performance.js')

function legacy(){
  const row=pad=>Array.from({length:8},(_,i)=>({active:i!==7,...pad}))
  const drums=()=>row({level:71,half:0,roll:1})
  const unit=()=>({tone:{wave:'saw',env:'gate',cutoff:1300},
    synth:row({note:60,gate:12,tie:false,half:null,volume:92}),
    kick:drums(),snare:drums(),hat:drums()})
  return {format:'monotribe-panel/1',bpm:120,mode:'link',a:unit(),b:unit()}
}
function set(){
  const s=performance.read(legacy())
  s.patterns.push(structuredClone(s.patterns[0]))
  s.patterns[0].flux.b={on:false,events:[
    {at:1,pitch:6050,gate:11,tie:false},{at:12,pitch:6110,gate:9,tie:true}
  ]}
  return s
}

test('comparison keeps legacy provenance, derived defaults and absent SYNC evidence separate',()=>{
  const a=legacy(),b=performance.read(a)
  const r=compare(a,b)
  eq(r.formats,['monotribe-panel/1','monotribe-set/1'])
  eq(r.sameProject,true)
  eq(r.patterns,[])
  eq(r.sync,null)
  eq(r.physicalRecovery,'unverified')
})

test('a dormant gesture, a skipped pad and an unused pattern survive a musical comparison',()=>{
  const a=set(),b=structuredClone(a)
  b.patterns[0].flux.b.events[1].pitch++
  b.patterns[0].panel.b.hat[7].roll=3
  b.patterns[1].analog.a.seed=b.patterns[1].analog.a.seed===1?2:1
  b.patterns[1].panel.a.tone.cutoff=505
  b.patterns[1].panel.mode='both'
  const r=compare(a,b)
  eq(r.sameProject,false)
  eq(r.patterns.map(x=>x.slot),[1,2])
  const [first,second]=r.patterns
  eq(first.B.pads,[{part:'hat',pad:8,skippedBoth:true,fields:['roll']}])
  eq(first.A.pads,[])
  eq(first.B.flux,{enabledChanged:false,counts:[2,2],firstChangedTick:12})
  eq(second.A.tone,['cutoff'])
  eq(second.A.analog,['seed'])
  eq(second.B.analog,[])
  eq(second.fields,['mode'])
  eq(a.patterns[0].flux.b.events[1].pitch,6110)
  ok(!JSON.stringify(r).includes('6110'))
})

test('changes to enabled state, repeated order entries, pattern count and global selection are visible',()=>{
  const a=set(),b=structuredClone(a)
  a.order=[0,0,0]
  b.patterns[0].flux.b.on=true
  b.patterns[0].start=32
  b.order=[0,1,0,1]
  b.selected=1
  b.chain=true
  const r=compare(a,b)
  eq(r.changedOrderPositions,[2,4])
  eq([r.chainChanged,r.selectionChanged],[true,true])
  eq(r.patterns[0].fields,['start'])
  eq(r.patterns[0].B.flux,{enabledChanged:true,counts:[2,2],firstChangedTick:null})
  const c=set()
  c.patterns.pop()
  eq(compare(a,c).patterns,[{slot:2,state:'removed'}])
  eq(compare(c,a).patterns,[{slot:2,state:'added'}])
})

test('a worksheet can change alone and a missing or reversed measurement stays unresolved',()=>{
  const a=TribeSync.example(),b=TribeSync.append(a)
  b.reference='hidden take ID'
  b.units.B.half='On'
  b.units.B.position='live'
  b.units.B.syncIn='Falling'
  b.cycles[0].BA={last:44,next:39}
  const result=compare(set(),set(),a,b)
  eq(result.sameProject,true)
  const sync=result.sync
  eq(sync.sameWorksheet,false)
  eq(sync.changedCycles,[2])
  eq(sync.referenceChanged,true)
  ok(!JSON.stringify(sync).includes('hidden take ID'))
  eq(sync.after.example,true)
  eq(sync.after.units.B.position,'live')
  eq(sync.after.units.B.half,'On')
  eq(sync.after.gaps[0],{key:'AB',edge:'Opposite edges',valid:1,missing:1,reversed:0,total:2})
  eq(sync.after.gaps[1].reversed,1)
  eq(compare(set(),set(),TribeSync.sheet(),a).sync.before.order,null)
  throws(()=>compare(set(),set(),a))
})

test('bad contents in a dormant pattern or either worksheet cannot pass',()=>{
  const a=set()
  a.patterns[1].flux.a.events=[{at:191,gate:2,pitch:6000,tie:false}]
  throws(()=>compare(a,set()))
  throws(()=>compare(set(),a))
  throws(()=>compare(set(),set(),TribeSync.sheet(),{units:{}}))
  throws(()=>compare(set(),[]))
})

test('CLI distinguishes bytes from music and rejects ambiguous keys, malformed UTF-8 and wrong media',()=>{
  const dir=mkdtempSync(join(tmpdir(),'tribe-test-'))
  const paths=['before','after','sync1','sync2'].map(n=>join(dir,n+'.json'))
  try{
    const save=(i,body)=>writeFileSync(paths[i],body)
    const cli=()=>spawnSync(process.execPath,[require.resolve('./monotribe_performance.cjs'),...paths],{encoding:'utf8'})
    const a=set()
    save(0,JSON.stringify(a))
    save(1,'\ufeff'+JSON.stringify(a,null,2))
    save(2,JSON.stringify(TribeSync.sheet()))
    save(3,JSON.stringify(TribeSync.sheet()))
    const r=review(paths)
    eq([r.sameProject,r.sameProjectBytes,r.sync.sameWorksheet,r.sync.sameWorksheetBytes],[true,false,true,true])
    eq(cli().status,0)
    save(3,JSON.stringify(TribeSync.example()))
    eq(cli().status,1)
    const duplicate=JSON.stringify(a).replace('"bpm":120','"bpm":164,"b\\u0070m":120')
    for(const bad of [duplicate,Buffer.from([0xc0]),'RIFF','[]']){
      save(1,bad)
      throws(()=>review(paths))
    }
    const invalid=cli()
    eq(invalid.status,2)
    ok(!invalid.stderr.includes(dir))
  }finally{
    for(const path of paths)rmSync(path,{force:true})
    rmdirSync(dir)
  }
})
