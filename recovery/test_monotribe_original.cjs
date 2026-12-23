'use strict'
const test=require('node:test')
const {deepStrictEqual:eq,throws,ok}=require('node:assert/strict')
const {compare,review}=require('./monotribe_original.cjs')
const {ribbonDemo,toStudio,fromStudio}=require('../monotribe/studio.js')
const {mkdtempSync,writeFileSync,readdirSync,rmSync}=require('node:fs')
const {join}=require('node:path')
const source=()=>ribbonDemo().monotribeOriginal

test('Live original survives edits, native save, Project MIDI and a separate Studio update',()=>{
  const s=source(), a=s.patterns[0]
  a.panel.a.synth[3].active=false
  a.start=32
  a.analog.a.lfo='hold'
  a.analog.a.seed=48912
  a.analog.a.drums.kick.tune=-7
  const p=toStudio(s,null,{includeOriginal:true}).project
  p.scenes[0][4].steps[0].note=1
  p.bpm=177
  const midi=MidiFile.decode(MidiFile.encode(JSON.parse(JSON.stringify(Score.snapshot(p)))))
  ok(midi.embedded)
  const reopened=midi.project
  eq(reopened.monotribeOriginal,s)
  const report=compare(s,reopened)
  eq(report.status,'verified')
  eq(report.physicalRecovery,'unverified')
  eq(report.patterns.length,2)
  const edited=fromStudio(reopened).set
  edited.patterns[0].panel.a.tone.cutoff=550
  eq(toStudio(edited,reopened).project.monotribeOriginal,s)
  const compact=toStudio(edited,reopened,{preserveFlux:false}).project
  ok(!Object.hasOwn(compact,'monotribeOriginal'))
  eq(compare(s,compact).status,'missing')
})

test('inactive voices, unused patterns and saved order remain distinguishable from the audible chain',()=>{
  const p=ribbonDemo(), s=p.monotribeOriginal
  s.patterns[0].panel.mode='a'
  s.order=[0,0]
  const t=structuredClone(s)
  t.patterns[0].analog.b.drums.hat.decay=44
  t.patterns[1].panel.a.tone.cutoff=306
  const r=compare(t,p)
  eq([r.status,r.samePlayback,r.sameSet],['differences',true,false])
  eq(r.patterns[0].differences,['b.modulation-or-kit'])
  eq(r.patterns[1].differences,['a.tone'])
  s.order=[1,0]
  eq(compare(t,p).samePlayback,false)
})

test('invalid sounds, hidden ports, order and nested inputs fail closed',()=>{
  for(const edit of [s=>s.patterns[0].panel.b.tone.cutoff=0,s=>s.patterns[1].analog.a.drums.kick.tune=35,
      s=>s.input='private',s=>s.order.push(8),s=>s.patterns[0].automation.b.push({at:333,cc:1,value:5})]){
    const p=ribbonDemo()
    edit(p.monotribeOriginal)
    throws(()=>Score.validate(p))
  }
})
test('offline reader checks Project MIDI and JSON without copying names or changing files',()=>{
  const dir=mkdtempSync(join(require('node:os').tmpdir(),'tribe-'))
  try{
    const p=ribbonDemo(),s=p.monotribeOriginal
    p.name='Private set'
    const a=join(dir,'source'),b=join(dir,'copy')
    writeFileSync(a,JSON.stringify(s))
    for(const data of [JSON.stringify(p),MidiFile.encode(p)]){
      writeFileSync(b,data)
      const r=review([a,b])
      eq(r.status,'verified')
      ok(!JSON.stringify(r).includes('Private set'))
    }
    writeFileSync(b,'{"name":1,"name":2}')
    throws(()=>review([a,b]))
    eq(readdirSync(dir).sort(),['copy','source'])
  }finally{rmSync(dir,{recursive:true,force:true})}
})
