// Synthetic proposals only. No MIDI interface or permission.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['automation','project','midi','devices','ports','preflight','../recovery/rig'])require('./'+file+'.js')
const {routePlan,parsePlan,comparePlan,routing,planLimit}=StudioPreflight
const route=(extra={})=>({id:'',notes:true,clock:false,...extra})
const bass=(channel=1,transpose=0)=>({id:'bass',channel,transpose})
const config=(id,channel)=>route({id,config:bass(channel)})
const read=p=>parsePlan(JSON.stringify(p,null,2))
const song=()=>{
  const p=Score.make()
  p.name='Private rehearsal'
  p.scenes[0][0].steps[0].note=45
  return p
}

test('only checked settings and anonymized sharing survive a transfer among ports',async()=>{
  const rows=[route({id:'private-midi',cable:77,name:'private synth',available:false}),
    config('privileged',3),config('private-midi',1),route({cable:2,config:bass(1)}),
    route({notes:false,clock:true}),route({notes:false,config:bass(2)})]
  const prior=structuredClone(rows)
  const plan=routePlan(rows,{controls:true,permission:'approved',inputId:'secret',song:song()})
  assert.deepEqual(plan.outputs.map(r=>[r.group,r.cable]),[[1,0],[2,0],[1,0],[0,2],[0,0],[0,0]])
  assert.deepEqual(plan.outputs.at(-1),{group:0,cable:0,clock:false,profile:null,channels:null})
  assert.deepEqual(rows,prior)
  assert.doesNotMatch(JSON.stringify(plan),/priva|privileged|permission|approved|secret|song|available|access|armed/i)
  assert.deepEqual(read(plan),plan)
  const renamed=rows.map(r=>({...r,id:r.id==='private-midi'?'USB':r.id?'DIN':''}))
  const a=await comparePlan([song()],plan,renamed,{controls:true})
  assert.equal(a.same,true)
  assert.deepEqual(a.before.conflicts,[{a:1,b:3,clock:false,channels:[1]}])
  assert.deepEqual(a.changed,[])
  renamed[2].id='third'
  const b=await comparePlan([song()],plan,renamed,{controls:true})
  assert.equal(b.same,false)
  assert.deepEqual(b.changed,[3])
  assert.deepEqual(b.after.conflicts,[])
})

test('all profiles, controller channel maps, transpose, fixed velocity and clock modes round trip',async()=>{
  const channels=LiveMidi.defaultChannels()
  channels[0]=16
  const outputs=[route({channels}),...MidiDevices.profiles.map(({id})=>route({config:{id,channel:6,transpose:12,velocity:71}}))]
  const p=routePlan(outputs,{follow:true})
  assert.deepEqual(read(p),p)
  channels[0]=15
  assert.equal(p.outputs[0].channels[0],16)
  const a=await comparePlan([song()],p,outputs,{follow:true})
  assert.deepEqual(a.changed,[1])
  assert.equal(a.before.songs[0].routes[0].channels[0],16)
  assert.equal(a.after.songs[0].routes[0].channels[0],15)
  outputs[2].config.velocity=40
  outputs[3].clock=true
  const b=await comparePlan([song()],p,outputs)
  assert.deepEqual(b.changed,[1,3,4])
  assert.ok(b.reference.follow&&!b.proposed.follow)
  const c=await comparePlan([song()],routePlan(outputs),outputs,{controls:true})
  assert.deepEqual(c.changed,[])
  assert.equal(c.same,false)
})

test('the same new set is evaluated twice, including clock, held CCs, drops and song order',async()=>{
  const a=song(),b=song()
  CCAutomation.put(a,1,1,0,77)
  b.scenes[0][0].steps[0].note=110
  const old=[route({cable:1,clock:true}),route({cable:1,clock:true,config:bass()})]
  const next=[route({cable:1,clock:true}),route({cable:2,config:bass(2,24)})]
  const plan=read(routePlan(old,{controls:true}))
  const snapshot=JSON.stringify([a,b,plan,next])
  const {reference,before,after,changed}=await comparePlan([a,b],plan,next)
  assert.deepEqual(changed,[2])
  assert.equal(before.notes,4)
  assert.equal(before.review.carry,1)
  assert.equal(before.review.ready,1)
  assert.deepEqual(before.review.songs[0].overlaps,[{a:1,b:2,clock:true,active:[1],reserved:[]}])
  assert.equal(after.notes,3)
  assert.deepEqual(after.songs.map(s=>s.dropped),[0,1])
  assert.equal(after.review.carry,0)
  assert.deepEqual(after.conflicts,[])
  assert.deepEqual(after,await routing([a,b],next))
  assert.equal(JSON.stringify([a,b,plan,next]),snapshot)
  const again=await comparePlan([b,a],reference,next)
  assert.equal(again.before.review.carry,0)
  assert.deepEqual(again.after.songs.map(s=>s.dropped),[1,0])
  await assert.rejects(comparePlan([a,b],plan,next,{signal:AbortSignal.abort()}),{name:'AbortError'})
})

test('reject unrelated files, duplicate keys, port data, disabled fields, invalid maps and invented groups',()=>{
  const rows=[route({id:'one'}),config('two',1),route({clock:true,config:{id:'beats'}})]
  const p=routePlan(rows)
  assert.throws(()=>parsePlan(JSON.stringify(p).replace('{"format"',String.raw`{"f\u006frmat":123,"format"`)))
  for(const text of ['{}','null','{"format":',' '.repeat(planLimit)+JSON.stringify(p)])assert.throws(()=>parsePlan(text))
  for(const mutate of [
    p=>{p.format='studio-routing-plan/2'},p=>{p.outputs=[]},p=>{p.controls=1},p=>{p.follow='yes'},
    p=>{p.inputId='private'},p=>{p.outputs[0].clock=null},p=>{p.outputs[0].group=2},
    p=>{p.outputs[0].cable=1},p=>{p.outputs[2].cable=65},p=>{p.outputs[1].port='keyboard'},
    p=>{p.outputs[0].channels[2]=2},p=>{p.outputs[1].profile.track=3},
    p=>{p.outputs[2].profile.transpose=3},p=>{p.outputs[1].profile.id='mystery'},
    p=>{p.outputs[2].profile.secret='data'},p=>{p.outputs[1].profile.velocity=128},
    p=>{p.outputs[1].profile.channel=0},p=>{p.outputs[1].channels=LiveMidi.defaultChannels()},
    p=>{p.outputs[0].clock=p.follow=true}
  ]){
    const bad=structuredClone(p)
    mutate(bad)
    assert.throws(()=>read(bad),String(mutate))
  }
  assert.throws(()=>routePlan(Array(65).fill(route())))
  const largest=routePlan(Array(64).fill(route({config:bass(15)})))
  assert.deepEqual(read(largest),largest)
})
