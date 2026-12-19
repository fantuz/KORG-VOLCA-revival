'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['automation','project','midi','devices','ports','preflight','../recovery/rig'])require('./'+file+'.js')
const {routePlan,comparePlan,planChanges,parsePlan}=StudioPreflight
const A=CCAutomation

test('only changed routing rows, general settings and anonymous counts enter the report',async()=>{
  const song=Score.make()
  song.name='Private music'
  song.scenes[0][0].steps[0].note=42
  A.put(song,1,74,0,76)
  const r={notes:true,clock:true,id:'Private cable',name:'Private keyboard'}
  const output={...r,config:{id:'bass',channel:1}}
  const plan=routePlan([r,output])
  const comparison=await comparePlan([song],plan,[r,{...output,id:'Private replacement'}],{controls:true})
  comparison.before.issues.push('Private device')
  const report=planChanges(comparison)
  assert.deepEqual(report.changes.map(c=>c.output),[2])
  assert.deepEqual(report.changes.map(c=>[c.reference.group,c.proposed.group]),[[1,2]])
  assert.equal(report.totals.reference.conflicts,1)
  assert.equal(report.totals.proposed.conflicts,0)
  assert.equal(report.settings.proposed.controls,true)
  assert.doesNotMatch(JSON.stringify(report),/Private|permission|armed|available|automation|notes":\[/)
  assert.throws(()=>parsePlan(JSON.stringify(report)))
  comparison.proposed.outputs[1].port='Private'
  assert.throws(()=>planChanges(comparison))
  const removed=planChanges(await comparePlan([song],plan,[r]))
  assert.equal(removed.changes[0].proposed,null)
  const added=planChanges(await comparePlan([song],routePlan([r]),[r,output]))
  assert.equal(added.changes[0].reference,null)
  const follow=planChanges(await comparePlan([song],plan,[r,output],{controls:true}))
  assert.deepEqual(follow.changes,[])
  assert.equal(follow.settings.reference.controls,false)
})

test('one detached result for selected controllers preserves boundaries and unticked lanes',()=>{
  const song=Score.make(),map=Score.timeline(song)
  for(const [ch,cc] of [[1,74],[1,71],[2,74]])for(const [at,value] of [[0,61],[12000,62],[24000,63],[48000,58],[96000,61]])
    A.put(song,ch,cc,at,value)
  const saved=structuredClone(song),selection=[song.automation[0],song.automation[2]]
  const plan=A.thinLanes(song,map,0,96,2,selection)
  assert.deepEqual([plan.before,plan.after,plan.removed,plan.peak],[8,4,4,2])
  assert.equal(plan.rows.length,2)
  for(const i of [0,2])assert.deepEqual(plan.automation[i].points,[[0,61],[48000,58],[96000,61]])
  assert.deepEqual(plan.automation[1],saved.automation[1])
  plan.automation[1].points[0][1]=1
  assert.deepEqual(song,saved)
  assert.equal(A.thinLanes(song,map,0,96,0,song.automation).automation,null)
  for(const bad of [[],[selection[0],selection[0]],[{channel:3,cc:74}],[{channel:1,cc:127}]])
    assert.throws(()=>A.thinLanes(song,map,0,96,2,bad))
  assert.throws(()=>A.thinLanes(song,map,0,96,-1,selection))
  assert.deepEqual(song,saved)
})

test('maximum project size across 32 lanes remains one edit with per-lane endpoints',()=>{
  const song=Score.make()
  song.automation=Array.from({length:32},(_,i)=>({channel:1+i%8,cc:40+Math.floor(i/8),
    points:Array.from({length:256},(_,n)=>[n*1000,n%128])}))
  const plan=A.thinLanes(song,Score.timeline(song),0,384,127,song.automation)
  assert.deepEqual([plan.before,plan.after,plan.rows.length],[8192,64,32])
  assert.ok(plan.automation.every(l=>l.points.length===2&&l.points[1][0]===255000))
})
