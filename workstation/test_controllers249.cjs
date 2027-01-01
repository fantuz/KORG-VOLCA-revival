'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const D=require('../monotribe/controllers'),K=require('../kick/voice'),B=require('../bass/voice')
const profile={format:'studio-controller/1',model:'kick',name:'Studio',channel:3,port:'Port A',pickup:true,bindings:{91:'drive'},unit:'A',firmware:'',kit:''}
test('Learn consumes one absolute CC, with channel, audio and reserved-command guards',()=>{
  const patch={...K.defaults},d=D.create(D.spec('kick',K),k=>patch[k],(k,v)=>patch[k]=v)
  d.arm('drive')
  for(const m of [[176,91,30],[178,64,100],[178,90,128],[178,92],[144,12,100],[248]])
    assert.equal(d.process(m,3),undefined)
  assert.equal(d.process([178,91,80],3,false),undefined)
  assert.equal(d.process([178,91,80],3).learned,91)
  assert.deepEqual(patch,K.defaults)
  d.process([178,91,127],3)
  assert.equal(patch.drive,100)
  d.arm('tone');d.reset()
  assert.equal(d.process([178,93,100],3),undefined)
  assert.deepEqual(d.bindings,profile.bindings)
  d.configure({},false)
  Object.entries(K.mapping).forEach(([k,id])=>{
    d.process([178,+k,0],3);assert.equal(patch[id],0)
    d.process([178,+k,127],3);assert.equal(patch[id],100)
  })
})
test('Pickup waits for crossing and re-arms on manual change, resets and other sources',()=>{
  let value=50
  const d=D.create(D.spec('kick',K),()=>value,(_,v)=>value=v)
  d.configure({91:'drive'},true)
  const cc=(n,v,ch=176)=>d.process([ch,n,v],0)
  assert.match(cc(91,8).label,/pickup/);assert.equal(value,50)
  cc(91,90);assert.equal(value,71)
  cc(91,0,177);cc(44,0);assert.equal(value,71)
  cc(91,50);assert.equal(value,39)
  value=78;cc(91,30);assert.equal(value,78)
  cc(91,104);assert.equal(value,82)
  cc(121,0);cc(91,10);assert.equal(value,82)
  d.reset();cc(91,112);assert.equal(value,82)
  cc(91,104);cc(91,0);assert.equal(value,0)
})
test('All built-in CC conversions, menu choices and nonlinear pitch positions survive pickup',()=>{
  for(const [model,V] of [['bass',B],['keys',require('../keys/voice')],['monotribe',require('../monotribe/voice')],
    ['fm',null],['beats',require('../beats/voice')],['kick',K]]){
    const spec=D.spec(model,V)
    for(const target of Object.values(spec.mapping)){
      assert.ok(spec.targets.includes(target))
      for(let raw=0;raw<128;raw++){
        const value=spec.convert(target,raw)
        assert.ok(spec.convert(target,spec.position(target,value))===value)
      }
    }
  }
})
test('Profiles are portable copies, strictly bounded and model-specific',()=>{
  const spec=D.spec('kick',K),p=spec.validate(profile)
  p.bindings[91]='colour'
  assert.equal(profile.bindings[91],'drive')
  for(const bad of [{model:'keys'},{extra:true},{channel:0},{channel:17},{port:33},{unit:'a'.repeat(121)},
    {pickup:1},{format:1},...['-1','121','64','01','120','128','constructor'].map(k=>({bindings:{[k]:'drive'}})),
    {bindings:{1:'toString'}},{bindings:[]}])assert.throws(()=>spec.validate({...profile,...bad}))
})
test('Fingerprint records observed ranges by channel, never a sequence or system-exclusive bytes',()=>{
  const f=D.fingerprint({model:'kick'})
  for(const m of [[248],[250],[251],[252],[254],[242,1,2],[242,5,1],[240,4,247],[176,70,119],[176,70,2],[177,70,27],[145,45,60],[145,45,0],[225,0,64]])f.add(m)
  assert.deepEqual(f.report.channels[1].cc[70],{min:2,max:119,count:2})
  assert.deepEqual(f.report.channels[2],{notes:1,releases:1,bends:1,cc:{70:{min:27,max:27,count:1}},low:45,high:45})
  assert.equal(f.report.clock+f.report.start+f.report.continue+f.report.stop,4)
  assert.deepEqual(f.report.position,{count:2,min:133,max:257})
  assert.equal(f.report.activeSense,1)
  assert.equal(Object.keys(f.report).length,9)
})
test('Kick is tuned, bounded, deterministic, responsive to all ten controls and silent after panic',()=>{
  function hit(patch,n=36,rate=48000){
    const v=new K.Engine(rate,{...K.defaults,...patch}),out=new Float32Array(rate)
    v.command({note:n,velocity:115});v.render(out)
    const tail=new Float32Array(256)
    v.command({panic:true});v.render(tail);assert.ok(tail.every(x=>!x))
    assert.ok(out.every(x=>Number.isFinite(x)&&Math.abs(x)<.7))
    return out
  }
  const initial=hit({})
  assert.deepEqual(initial,hit({}))
  assert.ok(initial.some(x=>Math.abs(x)>.25))
  for(const k of Object.keys(K.defaults))assert.notDeepEqual(hit({[k]:91}),initial)
  for(const hz of [44100,48000,96000])for(const n of [33,45]){
    const wave=hit({bend:0,pulse:0,decay:90},n,hz)
    const crossings=wave.reduce((x,v,i)=>x+(v>0&&wave[i-1]<=0?1:0),0)
    assert.ok(Math.abs(crossings-(n===33?55:110))<=1)
  }
  assert.throws(()=>K.read({format:'volca-kick-voice/1',patch:{...K.defaults,bend:110}}))
})
