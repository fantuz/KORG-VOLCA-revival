// Run with node workstation/test_project.cjs. No DOM, audio or device access.
'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./project.js')
const S = globalThis.Score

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
  assert.equal(S.tracks.length,12)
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
  Object.assign(p,{name:'A'.repeat(64),chain:'DCBA'.repeat(8),bpm:40,master:0,scene:3})
  Object.assign(p.mix[11],{level:100,decay:0,cutoff:127})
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
    format:'future',name:'  ',chain:'ABE',bpm:'120',master:101,scene:4,chaining:1,extra:1
  })) reject(p=>p[key]=value)
  for (const name of ['\x00','A\nB','x'.repeat(65)]) reject(p=>p.name=name)
  for (const chain of ['','Aa','A'.repeat(33)]) reject(p=>p.chain=chain)
  for (const edit of [
    p=>delete p.name, p=>p.scenes.pop(), p=>p.scenes[2].pop(), p=>p.mix.pop(),
    p=>p.mix[8].mute=1, p=>p.mix[9].level=-1, p=>p.mix[10].color=128,
    (_,s)=>s[0].length=0, (_,s)=>s[4].length=9, (_,s)=>s[7].steps.pop(),
    (_,s)=>s[4].steps[7].gate=0, (_,s)=>delete s[8].steps[2].half,
    (_,s)=>s[3].steps[0].chord='constructor', (_,s)=>s[3].steps[0].note=121
  ]) reject(edit)
  for (const [track,patch] of [
    [0,{velocity:0}],[0,{gate:7}],[1,{slide:0}],[2,{note:0.5}],[3,{gate:97}],
    [3,{offset:24}],[3,{cutoff:-1}],[4,{half:128}],[4,{tie:'true'}],[4,{gate:25}],
    [8,{note:false}],[8,{half:false}],[9,{velocity:128}],[11,{note:null}]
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
  assert.equal(audible().length,12)
  p.mix[4].solo = p.mix[8].solo = true
  assert.deepEqual(audible(),[4,8])
  p.mix[4].mute = true
  assert.deepEqual(audible(),[8])
  p.mix[8].solo = p.mix[4].solo = false
  assert.equal(audible().length,11)
})
