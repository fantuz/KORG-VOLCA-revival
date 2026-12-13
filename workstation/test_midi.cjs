// MIDI round trips and conventional byte fixtures. No ports or external packages.
'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./project.js')
require('./midi.js')
const S = globalThis.Score, M = globalThis.MidiFile

// Inspect the writer independently. Its output uses explicit channel status bytes.
function inspect(bytes) {
  const f = Buffer.from(bytes)
  assert.deepEqual([...f.subarray(0,14)], [77,84,104,100,0,0,0,6,0,1,0,24,0,96])
  let j=14
  function variable() {
    let n=0, v
    do { v=f[j++]; n=n*128+(v&127) } while (v>127)
    return n
  }
  const result=Array.from({length:24},()=>{
    assert.equal(f.toString('ascii',j,j+4),'MTrk')
    const stop=j+8+f.readUInt32BE(j+4), events=[]
    j+=8
    let tick=0
    while (j<stop) {
      tick+=variable()
      const status=f[j++]
      if (status===255) {
        const type=f[j++], n=variable()
        events.push({tick,type,data:f.subarray(j,j+n)})
        j+=n
      } else {
        assert.ok([8,9,11].includes(status>>4))
        const offset=j, a=f[j++], b=f[j++]
        assert.ok(a<128 && b<128)
        events.push({tick,status,a,b,offset})
      }
    }
    assert.equal(j,stop)
    assert.equal(events.at(-1).type,47)
    return events
  })
  assert.equal(j,f.length)
  return result
}

function smf(tracks, ppq=96, type=tracks.length===1?0:1) {
  const bytes=[77,84,104,100,0,0,0,6,0,type,0,tracks.length,ppq>>8,ppq&255]
  for (const data of tracks) {
    const n=data.length+4
    bytes.push(77,84,114,107,0,0,n>>8,n&255,...data,0,255,47,0)
  }
  return Uint8Array.from(bytes)
}
const notes=events=>events.filter(e=>e.status>>4===9)

test('routes distinguish all parts and Beats controls never overwrite other drum locks',()=>{
  const p=S.make(), ids=new Set()
  S.tracks.forEach((t,i)=>{
    const [ch,pitch]=M.route(i,t.drum?0:63)
    assert.equal(ch,[0,1,2,3,4,5,6,7,8,10,11,12,9,9,9,9,9,9,9,9,9,9,13][i])
    assert.equal(pitch,t.drum?t.pitch:63)
    assert.equal(M.inverse(ch,pitch),i)
    for (const [cc,value] of M.controls(i,p.mix[i])) {
      assert.ok(cc<120 && value>=0 && value<=127)
      const key=ch+':'+cc
      assert.ok(!ids.has(key))
      ids.add(key)
    }
  })
  assert.equal(M.inverse(9,0),null)
  assert.equal(M.inverse(15,50),null)
})

test('exact recall retains muted notes, hidden pads, the unused scene and private notes',()=>{
  const p=S.make(true)
  p.name='Café · 🎶'
  p.meta={artist:'演奏者',notes:'Personal take\nwith notes'}
  p.linked=true
  p.mix[0].mute=true
  p.scenes[7][0].length=1
  p.scenes[7][0].steps[15].note=127
  const before=S.clone(p)
  const bytes=M.encode(p), tracks=inspect(bytes)
  assert.deepEqual(M.decode(bytes.buffer),{project:before,embedded:true,warnings:[]})
  assert.deepEqual(p,before)
  assert.equal(notes(tracks[1]).length,0)
  assert.deepEqual([...tracks[0].find(e=>e.type===81).data],[7,161,32])
  const plain=M.encode(p,{embed:false})
  assert.ok(!Buffer.from(plain).includes('Personal take'))
  assert.equal(M.decode(plain).embedded,false)
})

test('section markers, linked halves, repeated scene phase, solo and boundary clipping',()=>{
  const p=S.make()
  p.linked=p.chaining=true
  p.chain='AAB'
  for (const i of [3,5,9]) p.mix[i].solo=true
  const a=p.scenes[0]
  a[0].steps[0].note=48
  for (const i of [5,9]) {
    a[i].length=7
    a[i].steps[0].velocity=108
  }
  Object.assign(a[3].steps[15],{note:60,chord:'Single',gate:96,offset:20})
  const tracks=inspect(M.encode(p))
  const markers=tracks[0].filter(e=>e.type===6).map(e=>[e.tick,e.data.toString()])
  assert.deepEqual(markers,[[0,'Scene A'],[384,'Scene A'],[768,'Scene B']])
  assert.ok(tracks.every(track=>track.at(-1).tick===1152))
  assert.deepEqual(notes(tracks[1]),[])
  assert.deepEqual(notes(tracks[6]).map(e=>e.tick),[0,168,528])
  assert.deepEqual(notes(tracks[10]).map(e=>e.tick),[192,360,720])
  assert.deepEqual(tracks[4].filter(e=>e.status>>4===8).map(e=>e.tick),[476,768])
  p.chaining=false
  p.scene=1
  assert.equal(notes(inspect(M.encode(p))[4]).length,0)
})

test('step locks return to the base mix and note releases precede retriggers',()=>{
  const p=S.make()
  const part=p.scenes[0][0]
  part.locks[1]={cutoff:0,color:127,decay:75}
  for(const n of [0,1]) Object.assign(part.steps[n],{note:0,gate:6})
  const snare=p.scenes[0][13]
  snare.length=2
  Object.assign(snare.steps[1],{velocity:117,condition:'fourth',stutter:48,depth:127})
  snare.locks[1]={cutoff:31,color:27,decay:17}
  Object.assign(p.scenes[0][22].steps[0],{note:44,roll:'2/1'})
  const bytes=M.encode(p,{embed:false})
  const tracks=inspect(bytes),events=tracks[1]
  assert.deepEqual(notes(tracks[14]).map(e=>e.tick),[168,176,184,360,368,376])
  assert.deepEqual(notes(tracks[23]).map(e=>e.tick),[0,12])
  assert.deepEqual(events.filter(e=>e.status===176 && e.a===74).map(e=>[e.tick,e.b]),
                   [[0,68],[24,0],[48,68]])
  assert.deepEqual(events.filter(e=>e.tick===24).map(e=>e.status),[128,176,176,176,144])
  const {project}=M.decode(bytes)
  assert.equal(project.mix[0].pan,0)
  assert.deepEqual(project.scenes[0][13].locks[1],snare.locks[1])
  assert.deepEqual(project.scenes[0][0].locks[1],part.locks[1])
  assert.equal(project.scenes[0][0].locks[2],null)
})

test('a DAW edit or metadata corruption makes the visible MIDI authoritative',()=>{
  const p=S.make()
  p.scenes[0][0].steps[0].note=52
  const bytes=M.encode(p)
  bytes[notes(inspect(bytes)[1])[0].offset]=53
  const result=M.decode(bytes)
  assert.equal(result.embedded,false)
  assert.equal(result.project.scenes[0][0].steps[0].note,53)
  assert.match(result.warnings.join(' '),/checksum/)
  const broken=Buffer.from(M.encode(p))
  broken[broken.indexOf('"format"')]=0
  assert.equal(M.decode(broken).embedded,false)
})

test('type 0 handles running status, velocity-zero releases, GM drums and a non-96 division',()=>{
  const bytes=smf([[
    0,255,81,3,9,39,192, 0,192,4, 0,144,36,100, 60,36,0,
    60,153,35,82, 0,42,74, 30,35,0, 0,42,0
  ]],480)
  const {project,embedded}=M.decode(bytes)
  assert.equal(embedded,false)
  assert.equal(project.bpm,100)
  const a=project.scenes[0]
  assert.deepEqual(a[0].steps[0],{note:36,velocity:100,gate:3,slide:false})
  assert.equal(a[12].steps[1].velocity,82)
  assert.equal(a[16].steps[1].velocity,74)
})

test('type 1 imports a delayed chord and warns about a ninth bar and tempo changes',()=>{
  const bytes=smf([[0,255,81,3,7,161,32, 24,255,81,3,9,39,192],
    [3,144,67,87, 0,60,95, 0,63,77, 45,128,60,64, 0,63,64, 0,67,64,
      0x97,0x50,144,72,80, 24,72,0]])
  const {project,warnings}=M.decode(bytes)
  assert.equal(project.chain,'ABCDEFGH')
  assert.deepEqual(project.scenes[0][3].steps[0],
    {note:60,chord:'Minor',offset:3,velocity:95,gate:45,cutoff:null})
  assert.match(warnings.join(' '),/eight bars/)
  assert.match(warnings.join(' '),/tempo/)
})

test('malformed headers, running status, delta times, events and oversized files fail closed',()=>{
  for(const bytes of [
    new Uint8Array(0),new Uint8Array(16*1024*1024+1),smf([[]],0),smf([[]],0xe728),
    smf([[]],96,2),smf([[],[]],96,0),smf([[0,64,32]]),smf([[0,144,128,0]]),
    smf([[0,240,100]]),smf([[0,255,81,3,0,0,0]]),smf([[0,255,47,0]]),
    smf([[128,128,128,128,0,144,64,33]]),smf([[]]).slice(0,-1)
  ]) assert.throws(()=>M.decode(bytes),/MIDI/)
})

test('a 256-bar chain round-trips even though plain import covers eight bars',()=>{
  const p=S.make(true)
  p.chaining=true
  p.chain=S.letters.repeat(32)
  assert.deepEqual(M.decode(M.encode(p)),{project:p,embedded:true,warnings:[]})
})
