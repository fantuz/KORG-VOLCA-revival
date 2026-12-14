'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
for(const file of ['project','midi','devices','perform','ports'])require('./'+file+'.js')

function rig(){
  const logs=[],closures=[],tx=[]
  const port=id=>({id,state:'connected',connection:'closed',
    async open(){this.connection='open'},async close(){closures.push(id);this.connection='closed'}})
  const a=port('a'),b=port('b'),out=port('out')
  out.send=(data,time)=>tx.push([data,time])
  out.clear=()=>{}
  const handlers=Object.fromEntries(['note','release','bend','knob','learned','stopChannel','bridge','control','program']
    .map(k=>[k,(...args)=>logs.push([k,...args])]))
  const live=new LiveMidi(handlers)
  live.access={inputs:new Map([['a',a],['b',b]]),outputs:new Map([['out',out]])}
  const route=(player={},device=null)=>live.plan('a','out','internal',true,false,undefined,{player,device})
  return {live,logs,a,b,out,closures,tx,route,rx:(...data)=>a.onmidimessage({data,timeStamp:100})}
}

test('input channels 1–16, response curves, transpose and velocity-zero releases stay paired',async()=>{
  const {live,route,rx,logs,tx}=rig()
  for(const velocity of ['natural','light','firm']){
    await live.arm(route({velocity,transpose:-12}))
    for(let wire=0;wire<16;wire++){
      rx(0x90+wire,48,64);rx(0x90+wire,48,0)
      assert.deepEqual(logs.splice(0),[['note',wire,36,{natural:64,light:90,firm:32}[velocity],100],['release',wire,36,100]])
    }
    rx(0x90,11,127);rx(0x80,11,0)
    assert.equal(logs.length,0)
  }
  await live.arm(route({mode:'channels',transpose:12}))
  rx(0x99,36,1);rx(0x89,36,0)
  assert.deepEqual(logs,[['note',9,36,1,100],['release',9,36,100]])
  assert.equal(tx.length,0)
})

test('per-channel pedal, same-note retrigger, bend endpoints and all-notes-off',async()=>{
  const {live,route,rx,logs}=rig()
  await live.arm(route({bend:12}))
  rx(0xbf,64,127);rx(0x9f,60,50);rx(0x8f,60,0);rx(0x9f,60,51);rx(0xbf,64,0)
  assert.equal(logs.length,2)
  rx(0xbf,64,127);rx(0x8f,60,0);rx(0xb0,64,0)
  assert.equal(logs.length,2)
  rx(0xef,0,0);rx(0xef,0,64);rx(0xef,127,127);rx(0xbf,123,0)
  assert.deepEqual(logs.slice(2),[['bend',15,-1200],['bend',15,0],['bend',15,1200],
    ['release',15,60,100],['stopChannel',15]])
  assert.equal(live.player.bends.size+live.player.sustain.size+live.player.deferred.size,0)
})

test('Bridge defaults follow the companion, wait for the pair, never echo or learn, and release on zero',async()=>{
  const {live,route,rx,logs,tx}=rig()
  await live.arm(route({mode:'bridge',voice:4}))
  assert.throws(()=>live.player.learn('decay'))
  rx(0xb1,7,127);rx(0xb0,18,30);rx(0x91,44,100);rx(0xc1,1)
  assert.equal(logs.length,0)
  rx(0xb1,18,0);rx(0xb1,18,127);rx(0xb1,7,0)
  assert.deepEqual(logs,[['bridge',{pitch:48,level:1,voice:4}],['bridge',{pitch:84,level:1,voice:4}],['bridge',null]])
  live.panic()
  rx(0xb1,7,100)
  assert.equal(logs.length,3)
  assert.equal(tx.length,0)
})

test('a learned control is local to an input and cannot intercept pedal or channel mode',async()=>{
  const {live,route,rx,logs}=rig()
  await live.arm(route({channel:16}))
  live.player.learn('color')
  rx(0xb1,75,60);rx(0xbf,64,100);rx(0xbf,122,1);rx(0xbf,127,0)
  rx(0xbf,75,60);rx(0xbf,75,61)
  assert.deepEqual(logs,[['learned',{wire:15,n:75,target:'color'}],['knob',15,75,61,100,'color']])
  await live.arm(route())
  assert.ok(!live.player.knob)
})

test('invalid settings or a rejected port leave the old route untouched',async()=>{
  const {a,b,out,live,route,closures}=rig()
  await live.arm(route())
  for(const settings of [{channel:17},{mode:'bad'},{velocity:'bad'},{bend:7},{transpose:25},{voice:5}]){
    assert.throws(()=>route(settings))
  }
  b.open=async()=>{throw Error('Busy')}
  await assert.rejects(live.arm(live.plan('b','','internal')),/Busy/)
  assert.equal(live.input,a);assert.equal(live.output,out)
  assert.deepEqual(closures,['b'])
  await live.arm(route())
  assert.deepEqual(closures,['b'])
})

test('an interrupted, replaced or stalled open never arms a hidden input',async()=>{
  for(const action of ['disconnect','replace','timeout']){
    const {live,a,route,closures}=rig()
    let finish
    a.open=()=>new Promise(resolve=>{finish=()=>{a.connection='open';resolve(a)}})
    const opening=live.arm(route(),()=>true,action==='timeout'?10:1000)
    if(action==='disconnect')live.disconnect()
    if(action==='replace')live.access.inputs.set('a',{...a})
    if(action!=='timeout')finish()
    await assert.rejects(opening,/changed|respond/)
    assert.equal(live.input,null);assert.equal(live.output,null)
    assert.ok(!a.onmidimessage)
    assert.deepEqual(closures,['a'])
    assert.equal(live.opening,false)
  }
})
