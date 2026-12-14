// Device-free controller map, pickup and local persistence tests.
'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./perform.js')
require('./maps.js')
const defaults=[
  {wire:2,n:34,target:'cutoff',kind:'direct'},
  {wire:2,n:35,target:'color',kind:'pickup'},
  {wire:15,n:34,target:'decay',kind:'twos'}
]
function rig(options={}){
  const writes=[],conflicts=[],state={lane:{},step:0,value:60}
  const player=new MidiPlayer(options,{
    knob(ch,n,v,time,target){writes.push([ch,n,v,target]);state.value=v},
    mapConflict:text=>conflicts.push(text),
    knobState:()=>state
  })
  const cc=(n,v,wire=2)=>player.play(176|wire,n,v,100,wire)
  return {player,writes,conflicts,state,cc}
}

test('learn three independent controls, reject conflicting channel/CC pairs, relearn and clear',()=>{
  const {player,cc,writes,conflicts}=rig()
  for(const {wire,n,target,kind} of defaults){
    player.learn(target,kind);cc(n,70,wire)
  }
  assert.deepEqual([...player.bindings.values()],defaults)
  assert.equal(writes.length,0)
  player.learn('decay');cc(34,80)
  assert.match(conflicts[0],/already controls cutoff/)
  assert.deepEqual([...player.bindings.values()],defaults)
  cc(34,72);cc(34,1,15)
  assert.deepEqual(writes,[[2,34,72,'cutoff'],[15,34,73,'decay']])
  player.learn('decay','offset');cc(36,65)
  assert.equal(cc(34,1,15),null)
  player.forget('decay')
  assert.equal(cc(36,65),null)
  assert.equal(player.bindings.size,2)
  player.forget()
  assert.equal(player.bindings.size,0)
})

test('pickup waits for a crossing and resets on step changes, edits, panic and lane changes',()=>{
  const {player,writes,cc,state}=rig()
  player.useMap(defaults)
  cc(35,4);cc(35,50)
  assert.equal(writes.length,0)
  cc(35,62);cc(35,70)
  assert.deepEqual(writes,[[2,35,62,'color'],[2,35,70,'color']])
  state.step++
  cc(35,80);cc(35,85)
  assert.equal(writes.length,2)
  cc(35,69)
  assert.equal(writes.length,3)
  state.value=45
  cc(35,23)
  state.lane={}
  cc(35,52)
  assert.equal(writes.length,3)
  cc(35,45);cc(35,46)
  assert.equal(state.value,46)
  player.clear()
  cc(35,32)
  assert.equal(state.value,46)
  assert.equal(player.bindings.size,3)
})

test('both relative encoders track the actual target, ignore neutral values and clamp limits',()=>{
  for(const [kind,up,down,neutral] of [['twos',1,127,0],['offset',65,63,64]]){
    const {state,player,writes,cc}=rig()
    player.learn('color',kind);cc(19,up)
    cc(19,up);cc(19,neutral);cc(19,down)
    assert.deepEqual(writes,[[2,19,61,'color'],[2,19,60,'color']])
    state.value=127;cc(19,up)
    state.value=0;cc(19,down)
    assert.equal(writes.length,2)
    player.handlers.knobState=()=>null
    cc(19,up)
    assert.equal(writes.length,2)
  }
})

test('loading is atomic, validates the active channel filter and protects reserved controls',()=>{
  const {player}=rig({channel:3})
  player.useMap(defaults.slice(0,2))
  for(const invalid of [[],[defaults[0],defaults[0]],defaults,
    ...[{wire:-1},{wire:16},{n:64},{n:120},{n:1.2},{target:'save'},{kind:'bad'}]
      .map(fields=>[{...defaults[0],...fields}])]){
    assert.throws(()=>player.useMap(invalid))
    assert.deepEqual([...player.bindings.values()],defaults.slice(0,2))
  }
  assert.throws(()=>rig({mode:'bridge'}).player.useMap(defaults))
  assert.throws(()=>rig({mode:'channels'}).player.useMap(defaults,[1,2,3]))
  const original=structuredClone(defaults)
  const active=rig().player
  active.useMap(original);original[0].n=115
  assert.deepEqual([...active.bindings.values()],defaults)
})

test('named maps keep control data only, require confirmation for replacement and stay inactive',()=>{
  let raw=null
  const {key,decode,update}=StudioMaps
  const storage={getItem:k=>k===key?raw:null,setItem(k,v){assert.equal(k,key);raw=v}}
  const rows=defaults.map(row=>({...row,deviceId:'private-id',port:'sensitive',notes:'secret'}))
  assert.ok(update(storage,'  Live  ',rows))
  assert.ok(update(storage,'Studio',defaults.slice(0,2)))
  assert.deepEqual([...decode(raw).keys()],['Live','Studio'])
  assert.deepEqual(decode(raw).get('Live'),defaults)
  assert.doesNotMatch(raw,/private-id|sensitive|secret/)
  assert.equal(rig().player.bindings.size,0)
  const before=raw
  assert.equal(update(storage,'Live',defaults.slice(1),()=>false),false)
  assert.equal(update(storage,'Live',null,()=>false),false)
  assert.equal(raw,before)
  assert.equal(update(storage,'Live',null,()=>true),true)
  assert.deepEqual([...decode(raw).keys()],['Studio'])
})

test('malformed, quota-limited or concurrently changed local data is preserved',()=>{
  let raw='broken'
  const {update}=StudioMaps
  const storage={getItem:()=>raw,setItem(){throw Error('quota full')}}
  assert.throws(()=>update(storage,'New',defaults))
  assert.equal(raw,'broken')
  raw=null
  assert.throws(()=>update(storage,'New',defaults),/quota/)
  raw=JSON.stringify([{name:'Live',bindings:defaults}])
  assert.throws(()=>update(storage,'Live',defaults,()=>{raw='newer';return true}),/Another tab/)
  assert.equal(raw,'newer')
})
