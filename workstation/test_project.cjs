// Run with node workstation/test_project.cjs. No DOM, audio or device access.
'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./project.js')
const S = globalThis.Score

test('tap tempo uses recent quarter notes and restarts after a pause',()=>{
  let taps=[]
  for(const time of [0,500,1000,1710,2210,2710,3210,3710,4210]){
    const next=S.tapTempo(taps,time)
    if(time<1000)assert.equal(next.bpm,null)
    else assert.equal(next.bpm,120)
    taps=next.taps
  }
  assert.equal(taps.length,8)
  assert.deepEqual(S.tapTempo(taps,7000),{taps:[7000],bpm:null})
  assert.equal(S.tapTempo([0,200],400).bpm,null)
  assert.equal(S.tapTempo([0,1500],3000).bpm,40)
  assert.equal(S.tapTempo([0,250],500).bpm,240)
})

test('step cues agree with the transport, and activity honors mutes and linked turns',()=>{
  const p=Object.assign(S.make(true),{chaining:true,chain:'AAB',linked:true,
    timing:[{bar:1,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'5/4'}]})
  const map=S.timeline(p),c=S.cursor(p)
  for(const bar of map.bars)for(let j=0;j<bar.steps;j++){
    const start=S.cue(map,bar.bar-1,j)
    assert.deepEqual(start,c)
    const levels=S.attacks(p,c.scene,c.position)
    assert.equal(levels.length,6)
    assert.equal(levels[c.position%16<8?3:2],0)
    S.advance(c,p)
  }
  for(const pair of [[1,14],[0,-1],[0,1.5],[3,1]])assert.throws(()=>S.cue(map,...pair))
  p.mix[0].solo=true
  assert.deepEqual(S.attacks(p,0,0),[121,0,0,0,0,0])
  p.mix[0].mute=true
  assert.deepEqual(S.attacks(p,0,0),[0,0,0,0,0,0])
})

test('bar maps integrate sub-step changes, keep phase on a seek and repeat the conductor',()=>{
  const p=Object.assign(S.make(),{chain:'AAB',chaining:true,timing:[
    {bar:1,tick:0,meter:'3/4'}, {bar:1,tick:12,us:1000000},
    {bar:2,tick:0,meter:'7/8'}, {bar:2,tick:12,us:500000},
    {bar:3,tick:0,meter:'5/4',us:250000}
  ]})
  const map=S.timeline(p)
  assert.deepEqual(map.bars.map(b=>[b.steps,b.tick]),[[12,0],[14,288],[20,624]])
  assert.equal(map.secondsAt(24),.1875)
  assert.equal(map.secondsAt(288),2.9375)
  assert.equal(map.secondsAt(624),4.75)
  assert.equal(map.seconds,6)
  assert.equal(map.ticks,1104)
  assert.equal(map.loopTime(map.ticks+24),6.1875)
  for(let t=0;t<=2300;t+=.5)assert.ok(Math.abs(map.tickAt(map.loopTime(t))-t)<1e-8)
  const range=S.timeline(p,2,3)
  assert.deepEqual(range.events[0],{tick:0,us:1000000,meter:'7/8'})
  assert.equal(range.steps[0].position,12)
  assert.equal(range.steps[14].position,0)
  assert.equal(range.seconds,3.0625)
  assert.deepEqual(map.steps.slice(12),range.steps)
  const c=S.cursor(p)
  for(const step of map.steps){
    assert.equal(step.scene,c.scene)
    assert.equal(step.position,c.position)
    S.advance(c,p)
  }
  assert.equal(c.bar,3)
  assert.equal(c.index,0)
  p.chaining=false
  assert.equal(S.timeline(p).seconds,2.9375)
})

test('reject misplaced, overlong or unordered timing changes before replacing a project',()=>{
  const first={bar:1,tick:0,meter:'5/8'}
  const p=S.make()
  for(const timing of [null,{},[null],[first,first],[first,{bar:2,tick:240,us:500000}],
    [first,{bar:1,tick:24,meter:'3/4'}],[{bar:3,tick:0,us:500000},first],
    ...[{bar:0},{bar:257},{tick:-1},{us:0},{us:250000.3},{us:1500001},{us:'500000'},
      {meter:'0/8'},{meter:'9/4'},{meter:'4/3'},{meter:'3/4x'},{extra:1}].map(x=>[{...first,...x}]),
    [{bar:1,tick:0}],Array(4097).fill(first)])
    assert.throws(()=>S.upgrade({...p,timing}),/Invalid/)
  assert.equal(S.meterSteps('1/16'),1)
  assert.equal(S.meterSteps('8/4'),32)
  assert.equal(S.meterSteps('7/8'),14)
})

test('Euclidean drum pulses stay balanced under rotation at every loop length', () => {
  const row=S.empty(12)
  for(let n=1;n<=16;n++){
    row.length=n
    for(let count=1;count<=n;count++){
      const plain=S.rhythm(row,count,0,90,false)
      const steps=plain.flatMap((v,j)=>v?[j]:[])
      assert.equal(steps.length,count)
      assert.equal(steps[0],0)
      const gaps=steps.map((x,j)=>(steps[j+1]??n)-x)
      assert.ok(Math.max(...gaps)-Math.min(...gaps)<=1)
      for(let r=0;r<n;r++)
        assert.deepEqual(S.rhythm(row,count,r,90,false),plain.slice(n-r).concat(plain.slice(0,n-r)))
    }
  }
})

test('rhythm preview keeps existing velocity, supports layers and ignores hidden steps', () => {
  const row=S.empty(12)
  row.length=8
  row.steps[0].velocity=52
  row.steps[4].velocity=77
  row.steps[8].velocity=100
  const original=S.clone(row)
  assert.deepEqual(S.rhythm(row,3,0,105,false),[52,0,0,105,0,0,105,0])
  assert.deepEqual(S.rhythm(row,3,0,105,true),[52,0,0,105,77,0,105,0])
  assert.deepEqual(row,original)
  assert.throws(()=>S.rhythm(row,9,0,105,false),RangeError)
})

function render(part, track, count) {
  const out = []
  for (let i=0; i<count; i++) {
    for (const e of S.events(part,track,i,count)) out.push([24*i+e.offset,e.gate,e.note])
  }
  return out
}

test('empty and demo projects round-trip without sharing edits or dropping hidden steps', () => {
  const p = S.make(), demo = S.make(true)
  for (const project of [p,demo]) {
    const copy = S.clone(project)
    assert.deepEqual(S.validate(copy),project)
    assert.notEqual(copy.scenes[0][0].steps[0],project.scenes[0][0].steps[0])
  }
  assert.equal(S.tracks.length,23)
  assert.equal(new Set(demo.scenes.map(parts=>JSON.stringify(parts))).size,8)
  assert.equal(S.duration(p),.125)
  p.scenes.forEach(parts => parts.forEach((part,i) => assert.deepEqual(render(part,i,16),[])))
  const part = p.scenes[0][0]
  part.length = 3
  part.steps[15].note = 54
  assert.deepEqual(render(part,0,16),[])
  const copy = S.validate(S.clone(p))
  copy.scenes[0][0].length = 16
  assert.deepEqual(render(copy.scenes[0][0],0,16),[[360,16,54]])
  assert.equal(part.length,3)
  assert.equal(p.scenes[1][0].steps[15].note,null)
  assert.equal(p.scenes[0][1].steps[15].note,null)
  assert.equal(p.scenes[0][0].steps[0].note,null)
})

test('validation accepts edge values including zero pitch and maximum chord', () => {
  const p = S.make()
  Object.assign(p,{name:'A'.repeat(64),chain:'HGFEDCBA'.repeat(32),bpm:40,master:0,scene:7})
  Object.assign(p.mix[11],{level:100,decay:0,cutoff:127,pan:-100,send:100})
  p.meta={artist:'A'.repeat(96),notes:'Beat 2\n'.padEnd(4096,'x')}
  p.fx={delay:100,feedback:0,drive:100}
  Object.assign(p.scenes[3][3].steps[15],{note:120,chord:'Major',gate:96,offset:23,cutoff:0})
  Object.assign(p.scenes[1][4].steps[7],{note:0,gate:1,half:127})
  S.validate(p)
  p.bpm = 240
  S.validate(p)
  assert.deepEqual([null,0,60,127].map(S.note),['–','C-1','C4','G9'])
})

test('reject wrong versions, missing records, unknown fields and invalid musical data', () => {
  const valid = S.make(true)
  for (const data of [null,{},[],true,42,'{}']) assert.throws(()=>S.validate(data),/Invalid/)
  function reject(edit) {
    const p = S.clone(valid)
    edit(p,p.scenes[0])
    assert.throws(()=>S.validate(p),/Invalid/,String(edit))
  }
  for (const [key,value] of Object.entries({
    format:'future',name:'  ',chain:'ABI',bpm:'120',master:101,scene:8,chaining:1,extra:1,linked:0
  })) reject(p=>p[key]=value)
  for (const name of ['\x00','A\nB','x'.repeat(65)]) reject(p=>p.name=name)
  for (const chain of ['','Aa','A'.repeat(257)]) reject(p=>p.chain=chain)
  for (const edit of [
    p=>delete p.name, p=>p.scenes.pop(), p=>p.scenes[2].pop(), p=>p.mix.pop(),
    p=>p.mix[8].mute=1, p=>p.mix[9].level=-1, p=>p.mix[10].color=128,
    (_,s)=>s[0].length=0, (_,s)=>s[4].length=9, (_,s)=>s[7].steps.pop(),
    (_,s)=>s[4].steps[7].gate=0, (_,s)=>delete s[8].steps[2].half,
    (_,s)=>s[3].steps[0].chord='constructor', (_,s)=>s[3].steps[0].note=121,
    p=>p.mix[22].pan=-101, p=>p.mix[7].send=101, p=>p.fx.delay=101, p=>p.fx.drive=-1,
    p=>p.fx.feedback=99.5, p=>p.meta.artist='bad\nname', p=>p.meta.notes='x'.repeat(4097),
    p=>p.scenes[7][22].locks.pop(), (_,s)=>s[0].locks[15]={color:12},
    (_,s)=>s[4].locks[7]={cutoff:0,color:0,decay:128}
  ]) reject(edit)
  for (const [track,patch] of [
    [0,{velocity:0}],[0,{gate:7}],[1,{slide:0}],[2,{note:0.5}],[3,{gate:97}],
    [3,{offset:24}],[3,{cutoff:-1}],[4,{half:128}],[4,{tie:'true'}],[4,{gate:25}],
    [8,{note:false}],[8,{half:false}],[9,{velocity:128}],[11,{note:null}],
    [12,{condition:'never'}],[13,{stutter:47}],[21,{depth:-1}],[22,{accent:0}],
    [22,{roll:'5/1'}],[22,{velocity:0}],[22,{gate:25}],[22,{condition:1}]
  ]) reject((_,s)=>Object.assign(s[track].steps[0],patch))
  assert.deepEqual(valid,S.make(true))
})

test('Bass slides from a full gate only and wraps on the active length', () => {
  const bass = S.empty(0)
  bass.length = 2
  Object.assign(bass.steps[0],{note:36,gate:6,slide:true})
  Object.assign(bass.steps[1],{note:39,gate:2,slide:true})
  assert.deepEqual(render(bass,0,3),[[0,24,36],[24,8,39],[48,24,36]])
  const sources = () => [0,1,2].map(n=>S.events(bass,0,n)[0].slideFrom)
  assert.deepEqual(sources(),[null,36,null])
  bass.steps[1].gate = 6
  assert.deepEqual(sources(),[null,36,39])
  bass.steps[1].note = null
  assert.equal(S.events(bass,0,2)[0].slideFrom,null)
})

test('Keys clips sustained chords to the next offset, including the wrap', () => {
  const keys = S.empty(3)
  keys.length = 3
  Object.assign(keys.steps[0],{note:60,offset:23,cutoff:0,gate:96})
  Object.assign(keys.steps[2],{note:58,offset:1,gate:96,chord:'Fifth'})
  assert.deepEqual(render(keys,3,6).slice(0,5),[
    [23,26,60],[23,26,63],[23,26,67],[49,46,58],[49,46,65]
  ])
  assert.equal(S.events(keys,3,0)[0].cutoff,0)
  keys.length = 1
  assert.equal(S.events(keys,3,0)[0].gate,24)
})

test('drums preserve the distinction between a rest and a skipped eighth hat', () => {
  const parts = S.make(true).scenes[0]
  const a = render(parts[7],7,56), b = render(parts[11],11,56)
  assert.deepEqual([a.length,b.length],[35,40])
  assert.deepEqual(a.slice(0,5),b.slice(0,5))
  assert.equal(a[5][0],8*24)
  assert.equal(b[5][0],7*24)
  assert.deepEqual(S.events(parts[11],11,56),[{note:42,offset:0,gate:12,velocity:68}])
})

test('demo synth matches monotribe.synth.example_phrase for eight passes', () => {
  const parts = S.make(true).scenes[0]
  const expected = []
  for (let n=0; n<40; n+=5) {
    for (const [tick,gate,note] of [[0,32,72],[60,9,67],[72,8,70],[84,8,75]])
      expected.push([n*24+tick,gate,note])
  }
  assert.deepEqual(render(parts[4],4,40),expected)
  assert.deepEqual(S.events(parts[4],4,1),[])
  assert.equal(S.active(parts[4].steps[2],4),true)
})

test('synth ties join only touching equal pitches, including after a midpoint attack', () => {
  // Join adjacent rendered notes forwards, independently of the player lookahead.
  for (let gate=1; gate<=24; gate++) for (const half of [null,0,67]) {
    const part = S.empty(8)
    part.length = 4
    part.steps[0] = {note:67,gate,tie:true,half}
    part.steps[1] = {note:67,gate:24,tie:true,half:67}
    part.steps[2] = {note:67,gate,tie:true,half:null}
    part.steps[3] = {note:null,gate:12,tie:false,half:67}
    const expected = []
    for (let i=0; i<139; i++) {
      const s = part.steps[i%4], t = i*24, prev = expected.at(-1)
      if (s.note!==null) {
        const length = s.half===null ? s.gate : Math.min(12,s.gate)
        if (i%64 && s.tie && prev && prev[2]===s.note && prev[0]+prev[1]===t) prev[1]+=length
        else expected.push([t,length,s.note])
      }
      if (s.half!==null) expected.push([t+12,Math.min(12,s.gate),s.half])
    }
    assert.deepEqual(render(part,8,139),expected)
  }
})

test('sustained synth note retriggers after 64 positions and stops at the limit', () => {
  const part = S.empty(4)
  part.length = 1
  Object.assign(part.steps[0],{note:0,tie:true,gate:24})
  assert.deepEqual(render(part,4,130),[[0,1536,0],[1536,1536,0],[3072,48,0]])
  assert.equal(S.events(part,4,0)[0].gate,1536)
})

test('chained scenes keep the loop phase across repeated bars and restart on change', () => {
  const p = S.make()
  p.chaining = true
  p.scene = 3
  const c = S.cursor(p)
  for (let n=0; n<128; n++) {
    const bar = Math.floor(n/16), index = bar%4
    assert.deepEqual(c,{scene:[0,0,1,2][index],bar,step:n%16,
      position:index===1 ? 16+n%16 : n%16,index,queued:null})
    S.advance(c,p)
  }
  assert.equal(c.scene,0)
  assert.equal(c.position,0)
})

test('manual queue changes only on a bar boundary and clears once consumed', () => {
  const p = S.make()
  p.scene = 2
  const c = S.cursor(p)
  c.queued = 1
  for (let i=0; i<15; i++) S.advance(c,p)
  assert.deepEqual([c.step,c.scene,c.queued],[15,2,1])
  S.advance(c,p)
  assert.deepEqual([c.position,c.scene,c.queued],[0,1,null])
  c.queued = 1
  for (let i=0; i<16; i++) S.advance(c,p)
  assert.deepEqual([c.position,c.scene,c.queued],[16,1,null])
  assert.equal(p.scene,2)
})

test('multiple solos work across units and mute takes priority', () => {
  const p = S.make()
  const audible = () => p.mix.flatMap((_,i)=>S.audible(p,i)?[i]:[])
  assert.equal(audible().length,23)
  p.mix[4].solo = p.mix[8].solo = true
  assert.deepEqual(audible(),[4,8])
  p.mix[4].mute = true
  assert.deepEqual(audible(),[8])
  p.mix[8].solo = p.mix[4].solo = false
  assert.equal(audible().length,22)
})

test('strict v1 upgrade retains old scenes, mixer, shortened tracks and hidden edits', () => {
  const {linked,fx,meta,...p}=S.make(true)
  p.format='volca-revival/project-1'
  p.mix=p.mix.slice(0,12).map(({pan,send,...mix})=>mix)
  p.scenes=p.scenes.slice(0,4).map(parts=>parts.slice(0,12).map(({locks,...part})=>part))
  p.mix[1].mute=true
  p.scenes[2][4].steps[7].note=127
  const saved=S.clone(p), next=S.upgrade(p)
  assert.deepEqual(saved,p)
  assert.equal(next.format,S.version)
  assert.deepEqual(S.upgrade(S.clone(next)),next)
  const blank=S.make()
  assert.deepEqual(next.scenes.slice(4),blank.scenes.slice(4))
  for(const [j,parts] of p.scenes.entries()){
    assert.deepEqual(next.scenes[j].slice(12),blank.scenes[j].slice(12))
    for(const [i,part] of parts.entries()){
      assert.deepEqual(next.scenes[j][i],{...S.empty(i),...part})
      assert.deepEqual(next.mix[i],{...p.mix[i],pan:0,send:0})
    }
  }
  next.scenes[2][4].steps[7].note=55
  assert.equal(p.scenes[2][4].steps[7].note,127)
  for (const bad of [{chain:'E'},{scene:4},{fx},{meta},{linked},{format:'future'}])
    assert.throws(()=>S.upgrade({...p,...bad}),/Invalid/)
  p.scenes[2][4].steps[7].gate=25
  assert.throws(()=>S.upgrade(p),/Invalid/)
})

test('timeAt alternates eight local positions and linked ties stop at handoff', () => {
  const p=S.make()
  assert.equal(S.timeAt(p,8,11),11)
  p.linked=true
  for(let i=0;i<23;i++){
    const timeline=Array.from({length:112},(_,n)=>S.timeAt(p,i,n))
    const playing=timeline.filter(n=>n!==null)
    assert.equal(playing.length,i>=4&&i<12?56:112)
    assert.deepEqual(playing,Array.from(playing.keys()))
    if(i>=4&&i<12)assert.equal(timeline.indexOf(0),i<8?0:8)
  }
  const part=S.empty(8)
  part.length=1
  Object.assign(part.steps[0],{note:65,tie:true,gate:24})
  const at=n=>S.events(part,8,S.timeAt(p,8,n),Infinity,{linked:p.linked})
  assert.deepEqual(at(0),[])
  assert.equal(at(8)[0].gate,8*24)
  assert.deepEqual(at(15),[])
  assert.equal(at(24)[0].gate,8*24)
})

test('step locks wrap with the lane, override Keys cutoff and never change the mixer', () => {
  const p=S.make(true), keys=p.scenes[0][3], saved=S.clone(p.mix)
  keys.length=3
  keys.locks[0]={cutoff:0,color:127,decay:33}
  const settings=S.params(p,0,3,6)
  assert.deepEqual(settings,{...saved[3],...keys.locks[0]})
  assert.equal(S.events(keys,3,6)[0].cutoff,0)
  settings.decay=99
  assert.equal(keys.locks[0].decay,33)
  assert.deepEqual(S.params(p,0,3,7),saved[3])
  assert.deepEqual(S.params(p,1,3,6),saved[3])
  assert.deepEqual(p.mix,saved)
  assert.equal(S.events(keys,3,6,7)[0].gate,21)
})

test('Beats receive pitches and conditional Stutter agree with the drum model', () => {
  const expected=[36,38,43,50,42,46,39,75,67,49]
  for(const [i,pitch] of expected.entries()){
    const part=S.empty(i+12)
    assert.ok(S.tracks[i+12].drum)
    part.steps[0].velocity=96
    assert.equal(S.events(part,i+12,0)[0].note,pitch)
  }
  const drum=S.empty(13)
  drum.length=3
  const hit=drum.steps[2]
  Object.assign(hit,{velocity:127,stutter:48,depth:92,condition:'fourth'})
  const at=(n,options)=>S.events(drum,13,n,Infinity,options)
  assert.deepEqual([2,5,8,11,14].map(n=>at(n).length),[0,0,0,3,0])
  assert.deepEqual(at(11).map(e=>[e.offset,e.velocity]),[[0,127],[8,92],[16,67]])
  assert.deepEqual(at(2,{recording:true}),at(11))
  Object.assign(hit,{condition:'even',stutter:96,depth:127})
  assert.deepEqual(at(5).map(e=>e.offset),[0,12])
  hit.depth=0
  assert.equal(at(5).length,1)
  hit.condition='odd'
  assert.equal(at(5).length,0)
  assert.equal(at(8).length,1)
})

test('Volca Kick keeps accented pitches on suppressed rolls and gives touch priority', () => {
  assert.equal(S.tracks[22].drum,false)
  const part=S.empty(22)
  part.length=1
  Object.assign(part.steps[0],{note:43,accent:true,velocity:112,gate:20,condition:'fourth',roll:'3/1'})
  const at=(n,options)=>S.events(part,22,n,Infinity,options)
  assert.deepEqual(at(0),[{note:43,gate:20,velocity:127,offset:0}])
  assert.deepEqual(at(3).map(e=>[e.note,e.gate,e.offset]),[[43,8,0],[43,8,8],[43,8,16]])
  assert.deepEqual(at(0,{recording:true}),at(3))
  for(const n of [0,3])assert.deepEqual(at(n,{touchRoll:'2/1'}).map(e=>e.offset),[0,12])
  part.steps[0].note=null
  assert.deepEqual(at(3,{touchRoll:'3/1'}),[])
})
