'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
for(const name of ['project','midi','automation','benchmark','timing_compare'])require('./'+name+'.js')

test('The complete desktop launch check compiles in the renderer',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../desktop/main.cjs'),'utf8')
  const scripts=source.split('`').filter(code=>code.startsWith('(async () => {'))
  assert.equal(scripts.length,1)
  new (require('node:vm').Script)(scripts[0],{filename:'desktop launch check'})
})

test('The public DAW example adds two complete controller lanes without notes',()=>{
  const bytes=fs.readFileSync(path.join(__dirname,'../docs/Controller-study.mid'))
  const source=MidiFile.readAutomation(bytes),project=Score.make()
  assert.equal(source.ppq,480)
  assert.equal(source.format,1)
  assert.equal(source.lanes.length,2)
  const choices=CCAutomation.importChoices(source)
  assert.ok(choices.every(row=>row.action==='skip'))
  for(const choice of choices)choice.action='keep'
  const preview=CCAutomation.planImport(project,source,choices)
  assert.equal(preview.error,'')
  assert.deepEqual(preview.automation.map(l=>[l.channel,l.cc,l.points.length,l.points.at(-1)[0]]),
    [[1,74,16,360000],[4,71,16,360000]])
  assert.equal(project.automation,undefined)
})

test('Historic Intel recordings distinguish a missing attack from a late attack',()=>{
  const a=StudioTimingCompare.review(require('../docs/Studio-2.1-timing.json'))[0]
  const b=StudioTimingCompare.review(require('../docs/Studio-2.2-timing.json'))[0]
  const {live,balanced}=StudioTimingCompare.compare(a,b).modes
  assert.equal(live.left.attacks,17)
  assert.equal(live.left.good,0)
  assert.equal(live.right.attacks,20)
  assert.equal(live.right.worst,80.59)
  assert.equal(live.reason,'Incomplete takes')
  assert.deepEqual(live.delta,{})
  assert.equal(balanced.reason,'')
})
