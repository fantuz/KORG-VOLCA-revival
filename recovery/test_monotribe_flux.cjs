'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {mkdtempSync,writeFileSync,unlinkSync,rmdirSync,readFileSync,readdirSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {spawnSync}=require('node:child_process')
const {compare,review}=require('./monotribe_flux.cjs')
const {toStudio,fromStudio}=require('../monotribe/studio.js')
const model=require('../monotribe/performance.js')

function example(){
  const set=model.modern(fromStudio(Score.make(true)).set)
  set.patterns[0].flux.a={on:true,events:[
    {at:1,pitch:6123,gate:7,tie:false},{at:8,pitch:6211,gate:11,tie:true}
  ]}
  set.patterns[7].flux.b={on:false,events:[{at:90,pitch:9555,gate:14,tie:false}]}
  return {set,project:toStudio(set).project}
}

test('exact events include disabled takes on unused scenes and reveal no music or Studio labels',()=>{
  const {set,project}=example()
  project.meta.notes='Private performance'
  project.monotribeFlux.reverse()
  const before=structuredClone(project)
  const report=compare(set,project)
  eq(report.status,'verified')
  eq(report.physicalRecovery,'unverified')
  eq(report.counts.exact,2)
  eq(report.lanes.map(l=>[l.playbackTicks,l.firstPlaybackDifference]),[[192,null],[0,null]])
  eq(report.lanes.map(l=>[l.scene,l.unit,l.storedEvents]),[['A','A',2],['H','B',1]])
  ok(!/9555|6123|Private performance/.test(JSON.stringify(report)))
  eq(project,before)
})

test('a pitch change below Studio grid resolution differs from a saved switch change',()=>{
  const {set,project}=example()
  project.monotribeFlux[0].events[0].pitch++
  project.monotribeFlux[1].on=true
  const {status,counts,lanes}=compare(set,project)
  eq(status,'differences')
  eq(counts.changed,1)
  eq(lanes[0].firstChange,{event:1,fields:['pitch']})
  eq(lanes[0].stale,false)
  eq(lanes[0].firstPlaybackDifference,1)
  eq(lanes[0].flagChanged,false)
  eq(lanes[1].data,'equal')
  eq(lanes[1].flagChanged,true)
  eq(lanes[1].stale,true)
  eq(lanes[1].reopenedFlagChanged,false)
})

test('a change in tied pitch is detectable even if the saved grid cannot express it',()=>{
  const {set,project}=example()
  project.monotribeFlux[0].events[1].pitch++
  const result=compare(set,project)
  eq(result.lanes[0].firstPlaybackDifference,8)
  eq(result.lanes[0].playbackTicks,192)
  eq(result.status,'differences')
})

test('edited Studio rows remain distinct from altered or deleted event data',()=>{
  const {set,project}=example()
  project.scenes[0][4].length=2
  project.scenes[7][8].steps[7].gate=23
  const report=compare(set,project)
  eq(report.status,'differences')
  eq(report.counts.stale,2)
  eq(report.counts.changed,0)
  eq(report.counts.flagChanged,0)
  eq(report.counts.reopenedFlagChanged,1)
  eq(report.lanes[0].reopenedFlagChanged,true)
  eq(report.lanes[1].reopenedFlagChanged,false)
})

test('legacy, missing, unexpected and empty takes cannot falsely verify',()=>{
  const {set,project}=example()
  const legacy=toStudio(set,null,{preserveFlux:false}).project
  eq(compare(set,legacy).counts.missing,2)
  const panel=set.patterns[0].panel
  eq(compare(panel,legacy).status,'no-takes')
  eq(compare(panel,project).counts.extra,2)
  project.monotribeFlux[1].unit='a'
  const report=compare(set,project)
  eq(report.counts.missing,1)
  eq(report.counts.extra,1)
  eq(report.counts.exact,1)
  eq(report.status,'differences')
})

test('gate, tie, onset and event count changes are independently observable',()=>{
  for(const [field,edit] of [
    ['gate',events=>events[1].gate++],
    ['tie',events=>events[1].tie=false],
    ['at',events=>{events[1].tie=false;events[1].at++}],
    ['length',events=>events.pop()]
  ]){
    const {set,project}=example()
    edit(project.monotribeFlux[0].events)
    const report=compare(set,project)
    eq(report.lanes[0].firstChange.event,2)
    ok(report.lanes[0].firstChange.fields.includes(field))
  }
})

test('CLI reads bounded UTF-8 files, fails on duplicate keys or lanes and never alters inputs',()=>{
  const dir=mkdtempSync(join(tmpdir(),'tribe-check-'))
  const a=join(dir,'source.json'),b=join(dir,'copy.json')
  const cli=()=>spawnSync(process.execPath,[require.resolve('./monotribe_flux.cjs'),a,b],{encoding:'utf8'})
  try{
    const {set,project}=example()
    const original='\ufeff'+JSON.stringify(set)
    const saved=JSON.stringify(project)
    writeFileSync(a,original)
    writeFileSync(b,saved)
    eq(cli().status,0)
    eq(readFileSync(a,'utf8'),original)
    eq(readFileSync(b,'utf8'),saved)
    writeFileSync(b,JSON.stringify(Score.make()))
    eq(cli().status,1)
    project.monotribeFlux.push(project.monotribeFlux[0])
    for(const data of [
      saved.replace('"pitch":6123','"pitch":10,"p\\u0069tch":6123'),
      JSON.stringify(project),Buffer.from([0xc0]),Buffer.alloc(RecoveryRig.limit+1)
    ]){
      writeFileSync(b,data)
      throws(()=>review([a,b]))
      const result=cli()
      eq(result.status,2)
      eq(result.stdout,'')
      ok(!result.stderr.includes(dir))
    }
    writeFileSync(b,saved)
    writeFileSync(a,original.replace('"on":true','"on":false,"on":true'))
    throws(()=>review([a,b]))
    throws(()=>review([a]))
    eq(readdirSync(dir).sort(),['copy.json','source.json'])
  }finally{
    unlinkSync(a)
    unlinkSync(b)
    rmdirSync(dir)
  }
})
