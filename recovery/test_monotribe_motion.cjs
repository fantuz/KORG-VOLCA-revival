'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,ok,throws}=require('node:assert/strict')
const {mkdtempSync,writeFileSync,unlinkSync,rmdirSync,readFileSync,readdirSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const {spawnSync}=require('node:child_process')
const {compare,review}=require('./monotribe_motion.cjs')
const {fromStudio,toStudio}=require('../monotribe/studio.js')
const model=require('../monotribe/performance.js')

function fixture(){
  const base=Score.make(true)
  base.linked=true
  const set=model.modern(fromStudio(base).set)
  const p=set.patterns[0]
  p.start=32
  p.panel.a.synth[1].volume=0
  p.panel.a.synth[5].volume=53
  p.flux.a={on:true,events:[{at:0,pitch:6421,gate:172,tie:false}]}
  p.automation.a=[{at:1,cc:1,value:24},{at:127,cc:7,value:0},{at:127,cc:11,value:75},
    {at:129,cc:74,value:113}]
  set.patterns[7].automation.b=[{at:96,cc:11,value:64}]
  return {set,project:toStudio(set).project}
}

test('linked synth cycle, hidden volume and all CCs verify without music, paths or source labels',()=>{
  const {set,project}=fixture()
  project.meta.notes='Private reference'
  project.monotribeMotion.reverse()
  const before=structuredClone(project)
  const result=compare(set,project)
  eq(result.status,'verified')
  eq(result.exact,2)
  eq(result.physicalRecovery,'unverified')
  eq(result.lanes.map(l=>[l.scene,l.unit]),[['A','A'],['H','B']])
  ok(!/113|6421|Private reference/.test(JSON.stringify(result)))
  eq(project,before)
})

test('hidden edits differ from audible value and controller changes',()=>{
  const {set,project}=fixture()
  const t=project.monotribeMotion[0]
  t.pads[5].volume=99
  const hidden=compare(set,project).lanes[0]
  eq(hidden.changedPads,[{pad:6,fields:['volume']}])
  eq([hidden.stale,hidden.reopenedChanged,hidden.volumeStep],[false,true,null])
  t.pads[1].volume=12
  t.points.at(-1).value=0
  const audible=compare(set,project).lanes[0]
  eq(audible.volumeStep,1)
  eq(audible.changedControllers,[74])
  eq(audible.controllerStep,1)
  t.rotation=0
  eq(compare(set,project).lanes[0].rotationChanged,true)
})

test('Studio edits, missing and unexpected attachments never verify as exact',()=>{
  const {set,project}=fixture()
  project.scenes[0][4].length=2
  const edited=compare(set,project)
  eq([edited.status,edited.exact],['differences',1])
  eq(edited.lanes[0].stale,true)
  eq(edited.lanes[0].changedControllers,[])
  eq(edited.lanes[0].controllerStep,1)
  const legacy=toStudio(set,null,{preserveFlux:false}).project
  eq(compare(set,legacy).lanes.map(x=>x.state),['missing','missing'])
  const plain=fromStudio(Score.make()).set
  eq(compare(plain,project).lanes.map(x=>x.state),['extra','extra'])
  eq(compare(plain,Score.make()).status,'no-motion')
})

test('Project MIDI retains the last point on every unit and detects one changed point at full capacity',()=>{
  require('../workstation/midi.js')
  const set=model.modern(fromStudio(Score.make()).set)
  for(const [scene,p] of set.patterns.entries())for(const unit of ['a','b']){
    for(let at=0;at<192;at++)for(const cc of [1,7,11,74]){
      p.automation[unit].push({at,cc,value:(cc+at+scene+(unit==='a'?0:8))%128})
    }
  }
  const {project,counts}=toStudio(set)
  eq([counts.motionRows,counts.motionPoints],[16,12288])
  const copy=MidiFile.decode(MidiFile.encode(project)).project
  const intact=compare(set,copy)
  eq([intact.status,intact.exact],['verified',16])
  eq(fromStudio(copy).set,set)
  const last=copy.monotribeMotion.at(-1).points.at(-1)
  eq([last.at,last.cc],[191,74])
  last.value=(last.value+1)%128
  const changed=compare(set,MidiFile.decode(MidiFile.encode(copy)).project)
  const hit=changed.lanes.at(-1)
  eq([changed.status,changed.exact],['differences',15])
  eq([hit.scene,hit.unit,hit.changedControllers,hit.controllerStep],['H','B',[74],8])
})

test('CLI rejects ambiguous JSON, duplicate lanes and malformed files without writing',()=>{
  const dir=mkdtempSync(join(tmpdir(),'motion-audit-'))
  const a=join(dir,'source.json'),b=join(dir,'copy.json')
  const run=()=>spawnSync(process.execPath,[require.resolve('./monotribe_motion.cjs'),a,b],{encoding:'utf8'})
  const {set,project}=fixture()
  const original='\ufeff'+JSON.stringify(set),saved=JSON.stringify(project)
  try{
    writeFileSync(a,original)
    writeFileSync(b,saved)
    eq(run().status,0)
    eq(readFileSync(a,'utf8'),original)
    eq(readFileSync(b,'utf8'),saved)
    writeFileSync(b,JSON.stringify(Score.make()))
    eq(run().status,1)
    project.monotribeMotion.push(project.monotribeMotion[0])
    for(const bad of [JSON.stringify(project),saved.replace('"value":113','"value":0,"v\\u0061lue":113'),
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
