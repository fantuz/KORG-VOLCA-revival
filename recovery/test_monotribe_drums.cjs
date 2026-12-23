'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {mkdtempSync,writeFileSync,unlinkSync,rmdirSync,readFileSync,readdirSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {spawnSync}=require('node:child_process')
const {compare,review}=require('./monotribe_drums.cjs')
const {fromStudio,toStudio}=require('../monotribe/studio.js')

function example(){
  const s=Score.make()
  s.linked=true
  const set=fromStudio(s).set
  const pat=set.patterns[0]
  Object.assign(pat.panel.a.kick[1],{active:false,level:98,half:48,roll:4})
  Object.assign(pat.panel.a.kick[3],{level:0,half:109,roll:3})
  pat.start=32
  set.patterns[7].panel.b.hat[0].half=35
  const project=toStudio(set).project
  return {set,project}
}

test('exact local timing and hidden drum settings survive the Studio round trip',()=>{
  const {set,project}=example()
  project.meta.notes='Private name'
  project.monotribeDrums.reverse()
  const copy=structuredClone(project)
  const report=compare(set,project)
  eq(report.status,'verified')
  eq(report.exact,2)
  eq(report.lanes.map(l=>[l.scene,l.unit,l.part]),[['A','A','kick'],['H','B','hat']])
  eq(report.physicalRecovery,'unverified')
  ok(!/109|Private name/.test(JSON.stringify(report)))
  eq(project,copy)
})

test('silent changes to a skipped pad are distinct from rolled velocity and rotation changes',()=>{
  const {set,project}=example()
  const row=project.monotribeDrums[0]
  row.pads[1].half++
  const hidden=compare(set,project).lanes[0]
  eq(hidden.changedPads,[{pad:2,fields:['half']}])
  eq([hidden.exact,hidden.stale,hidden.layoutChanged],[false,false,true])
  eq([hidden.studioStep,hidden.simulatorStep],[null,null])
  row.pads[3].roll=2
  const altered=compare(set,project).lanes[0]
  eq([altered.studioStep,altered.simulatorStep],[1,1])
  row.rotation=0
  const shifted=compare(set,project).lanes[0]
  eq(shifted.rotationChanged,true)
  eq(shifted.stale,false)
})

test('edited, missing, empty and unexpected rows cannot pass as exact',()=>{
  const {set,project}=example()
  project.scenes[0][5].steps[7].velocity=1
  const report=compare(set,project)
  eq(report.status,'differences')
  eq(report.exact,1)
  eq(report.lanes[0].stale,true)
  eq(report.lanes[0].changedPads,[])
  eq(report.lanes[0].studioStep,1)
  const legacy=toStudio(set,null,{preserveFlux:false}).project
  eq(compare(set,legacy).lanes.map(l=>l.state),['missing','missing'])
  const plain=fromStudio(Score.make()).set
  eq(compare(plain,project).lanes.map(l=>l.state),['extra','extra'])
  eq(compare(plain,Score.make()).status,'no-drum-details')
})

test('private CLI reads only, rejects malformed or ambiguous attachments and differentiates exit codes',()=>{
  const dir=mkdtempSync(join(tmpdir(),'drum-audit-'))
  const a=join(dir,'source.json'),b=join(dir,'copy.json')
  const run=()=>spawnSync(process.execPath,[require.resolve('./monotribe_drums.cjs'),a,b],{encoding:'utf8'})
  const {set,project}=example()
  const original='\ufeff'+JSON.stringify(set),saved=JSON.stringify(project)
  try{
    writeFileSync(a,original)
    writeFileSync(b,saved)
    eq(run().status,0)
    eq(readFileSync(a,'utf8'),original)
    eq(readFileSync(b,'utf8'),saved)
    writeFileSync(b,JSON.stringify(Score.make()))
    eq(run().status,1)
    project.monotribeDrums.push(project.monotribeDrums[0])
    for(const bad of [JSON.stringify(project),saved.replace('"half":109','"half":0,"h\\u0061lf":109'),
      Buffer.from([0xc0]),Buffer.alloc(RecoveryRig.limit+1)]){
      writeFileSync(b,bad)
      throws(()=>review([a,b]))
    }
    const fault=run()
    eq(fault.status,2)
    eq(fault.stdout,'')
    ok(!fault.stderr.includes(dir))
    eq(readdirSync(dir).sort(),['copy.json','source.json'])
  }finally{
    unlinkSync(a)
    unlinkSync(b)
    rmdirSync(dir)
  }
})
