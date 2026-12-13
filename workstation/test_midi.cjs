// MIDI round trips and conventional byte fixtures. No ports or external packages.
'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./project.js')
require('./midi.js')
const S = globalThis.Score, M = globalThis.MidiFile

// Inspect the writer independently. Its output uses explicit channel status bytes.
function inspect(bytes,format=1,ppq=96) {
  const f = Buffer.from(bytes)
  const count=format ? 24 : 1
  assert.deepEqual([...f.subarray(0,14)], [77,84,104,100,0,0,0,6,0,format,0,count,ppq>>>8,ppq&255])
  let j=14
  function variable() {
    let n=0, v
    do { v=f[j++]; n=n*128+(v&127) } while (v>127)
    return n
  }
  const result=Array.from({length:count},()=>{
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
  assert.equal(project.scenes[0][13].steps[7].stutter,48)
  assert.equal(project.scenes[0][22].steps[0].roll,'2/1')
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

test('type 1 keeps the ninth bar after seven identical silent bars',()=>{
  const bytes=smf([[0,255,81,3,7,161,32, 24,255,81,3,9,39,192],
    [3,144,67,87, 0,60,95, 0,63,77, 45,128,60,64, 0,63,64, 0,67,64,
      0x97,0x50,144,72,80, 24,72,0]])
  const {project,report}=M.decode(bytes)
  assert.equal(project.chain,'ABBBBBBBC')
  assert.equal(report.reused,6)
  assert.equal(project.scenes[2][3].steps[0].note,72)
  assert.deepEqual(project.scenes[0][3].steps[0],
    {note:60,chord:'Minor',offset:3,velocity:95,gate:45,cutoff:null})
  assert.deepEqual(project.timing,[{bar:1,tick:24,us:600000}])
})

test('malformed headers, running status, delta times, events and oversized files fail closed',()=>{
  for(const bytes of [
    new Uint8Array(0),new Uint8Array(16*1024*1024+1),smf([[]],0),smf([[]],0xe728),
    smf([[]],96,2),smf([[],[]],96,0),smf([[0,64,32]]),smf([[0,144,128,0]]),
    smf([[0,240,100]]),smf([[0,255,81,3,0,0,0]]),smf([[0,255,47,0]]),
    smf([[128,128,128,128,0,144,64,33]]),smf([[]]).slice(0,-1)
  ]) assert.throws(()=>M.decode(bytes),/MIDI/)
})

test('a 256-bar chain round-trips exactly or opens as a selected MIDI sketch',()=>{
  const p=S.make(true)
  p.chaining=true
  p.chain=S.letters.repeat(32)
  const bytes=M.encode(p)
  assert.deepEqual(M.decode(bytes),{project:p,embedded:true,warnings:[]})
  assert.equal(M.inspect(bytes).embedded,true)
  const section=M.decode(bytes,{startBar:256,barCount:8})
  assert.equal(section.embedded,false)
  assert.equal(section.report.endBar,256)
  assert.equal(section.project.scenes[0][0].steps[0].note,p.scenes[7][0].steps[0].note)
})

// Hand-built tracks independent of the Studio writer. 360 ticks of silence
// follow each 24-tick note. Running status stays in effect until the track ends.
function line(pitches) {
  const track=[]
  for (const [n,note] of pitches.entries()) {
    track.push(...(n ? [0x82,0x68] : [0,0x90]),note,99,24,note,0)
  }
  return smf([track])
}

test('select repeated material beyond bar 256 and count all retained bars',()=>{
  const bytes=line(Array.from({length:300},(_,i)=>36+i%3))
  const info=M.inspect(bytes)
  assert.deepEqual([info.format,info.tracks,info.ppq,info.bars,info.notes],[0,1,96,300,300])
  assert.equal(M.decode(bytes).project.chain.length,256)
  const {project,report}=M.decode(bytes,{startBar:263,barCount:11})
  assert.equal(project.chain,'ABCABCABCAB')
  assert.equal(project.scenes[0][0].steps[0].note,37)
  assert.deepEqual([report.endBar,report.scenes,report.reused,report.droppedNotes],[273,3,8,0])
  for (const bad of [{startBar:301},{startBar:0},{startBar:true},{barCount:0},{barCount:257},
    {barCount:1.2},{startBar:Infinity}]) assert.throws(()=>M.decode(bytes,bad),/bar/)
})

test('stop before the ninth unique scene, then recover the remainder by bar number',()=>{
  const bytes=line([36,37,38,39,40,41,42,43,36,44,45])
  const {project,report,warnings}=M.decode(bytes)
  assert.equal(project.chain,'ABCDEFGHA')
  assert.equal(report.endBar,9)
  assert.equal(report.requestedEndBar,11)
  assert.equal(report.droppedNotes,2)
  assert.match(warnings.join(' '),/source bar 10/)
  const tail=M.decode(bytes,{startBar:10})
  assert.equal(tail.project.chain,'AB')
  assert.equal(tail.project.scenes[1][0].steps[0].note,45)
})

test('selected 3/4 and 5/8 source bars keep their beats, gates and within-beat tempo change',()=>{
  const bytes=smf([[
    0x83,0,255,88,4,3,2,24,8,             // tick 384, bar 2, 3/4
    0x81,16,255,81,3,10,44,43,            // tick 528, 90 BPM
    0x81,16,255,88,4,5,3,24,8              // tick 672, bar 3, 5/8
  ],[
    0x84,16,147,60,74,18,60,0,             // attack halfway through bar 2
    0x81,118,147,61,80,15,61,0             // and halfway through bar 3
  ]])
  const info=M.inspect(bytes)
  assert.equal(info.bars,3)
  assert.deepEqual(info.meters,[
    {bar:1,tick:0,meter:'4/4'},{bar:2,tick:384,meter:'3/4'},{bar:3,tick:672,meter:'5/8'}])
  assert.deepEqual(info.tempos,[{bar:1,tick:0,bpm:120},{bar:2,tick:528,bpm:90}])
  const {project,warnings}=M.decode(bytes,{startBar:2})
  assert.equal(project.bpm,120)
  assert.match(project.meta.notes,/tick 528 · 90 BPM/)
  assert.doesNotMatch(warnings.join(' '),/scaled/)
  assert.deepEqual(project.timing,[{bar:1,tick:0,meter:'3/4'},{bar:1,tick:144,us:666667},
                                  {bar:2,tick:0,meter:'5/8'}])
  assert.equal(project.scenes[0][3].length,12)
  assert.equal(project.scenes[0][3].steps[6].gate,18)
  assert.equal(project.scenes[1][3].length,10)
  assert.equal(project.scenes[1][3].steps[5].gate,15)
  const last=M.decode(bytes,{startBar:3})
  assert.equal(last.project.bpm,90)
  assert.deepEqual(last.project.timing,[{bar:1,tick:0,meter:'5/8'}])
  assert.equal(last.project.scenes[0][3].steps[5].note,61)
})

test('a mid-bar meter change ends the short source measure at that exact tick',()=>{
  const bytes=smf([[0,144,48,88,12,48,0,84,255,88,4,3,2,24,8,0,144,57,100,12,57,0]])
  assert.equal(M.inspect(bytes).bars,2)
  const all=M.decode(bytes)
  assert.match(all.warnings.join(' '),/Shortened/)
  assert.deepEqual(all.project.timing,[{bar:1,tick:0,meter:'1/4'},{bar:2,tick:0,meter:'3/4'}])
  const parts=inspect(M.encode(all.project))
  assert.deepEqual(notes(parts[1]).map(e=>e.tick),[0,96])
  const {project}=M.decode(bytes,{startBar:2})
  assert.equal(project.scenes[0][0].steps[0].note,57)
})

test('both MIDI layouts write exact conductor ticks, with a rebased map and preserved loop phase on seek',()=>{
  const p=S.make()
  p.chaining=true
  p.chain='AABC'
  p.timing=[{bar:1,tick:0,meter:'7/8'},{bar:1,tick:11,us:600001},
    {bar:2,tick:0,meter:'3/4'},{bar:2,tick:12,us:400002},
    {bar:3,tick:0,meter:'5/8',us:500003},{bar:4,tick:0,us:700004}]
  p.scenes[0][0].length=3
  p.scenes[0][0].steps[0].note=44
  const embedded=M.encode(p)
  assert.deepEqual(M.decode(embedded),{project:p,embedded:true,warnings:[]})
  assert.deepEqual(M.decode(embedded,{preferEmbedded:false}).project.timing,p.timing)
  for(const format of [0,1])for(const ppq of [96,480,960]){
    function check(from,to,tempos,meters,markers,end){
      const bytes=M.encode(p,{embed:false,format,ppq,from,to})
      const tracks=inspect(bytes,format,ppq)
      const timing=type=>tracks[0].filter(e=>e.type===type)
      const at=e=>e.tick*96/ppq
      assert.deepEqual(timing(81).map(e=>[at(e),e.data.readUIntBE(0,3)]),tempos)
      assert.deepEqual(timing(88).map(e=>[at(e),...e.data]),meters)
      assert.deepEqual(timing(6).map(e=>at(e)),markers)
      assert.ok(tracks.every(t=>at(t.at(-1))===end))
      assert.equal(M.inspect(bytes).bars,to-from+1)
      return notes(tracks[format]).map(e=>at(e))
    }
    const all=check(1,4,[[0,500000],[11,600001],[348,400002],[624,500003],[864,700004]],
      [[0,7,3,24,8],[336,3,2,24,8],[624,5,3,24,8]],[0,336,624,864],1104)
    const selected=check(2,3,[[0,600001],[12,400002],[288,500003]],
      [[0,3,2,24,8],[288,5,3,24,8]],[0,288],528)
    assert.deepEqual(selected,[24,96,168,240])
    assert.deepEqual(all.filter(t=>t>=336).map(t=>t-336),selected)
  }
})

test('repeated 3/4 bars restart on step one and the next bar’s controls do not leak backwards',()=>{
  const bytes=smf([[
    0,255,88,4,3,2,24,8, 0,176,74,55, 0,144,42,90, 12,42,0,
    0x82,20,144,42,90, 12,42,0,
    0x82,20,176,74,81, 0,144,42,90, 12,42,0
  ]])
  const {project}=M.decode(bytes)
  assert.equal(project.chain,'AAB')
  assert.equal(project.scenes[0][0].length,12)
  assert.deepEqual(project.scenes[0][0].locks,Array(16).fill(null))
  assert.equal(project.scenes[1][0].locks[0].cutoff,81)
  const track=inspect(M.encode(project))[1]
  assert.deepEqual(notes(track).map(e=>e.tick),[0,288,576])
  assert.deepEqual(track.filter(e=>e.status===176&&e.a===74).map(e=>[e.tick,e.b]),[[0,55],[576,81]])
})

test('tempo precision, rounded positions, collisions and out-of-range values are explicit',()=>{
  const bytes=smf([[
    0,255,81,3,7,161,33, 6,255,81,3,9,39,192, 1,255,81,3,11,113,176,
    3,255,81,3,0,0,1, 5,255,81,3,255,255,255, 0,144,60,88, 60,60,0
  ]],480)
  const {project,warnings}=M.decode(bytes)
  assert.equal(project.bpm,120)
  assert.deepEqual(project.timing,[{bar:1,tick:0,us:500001},{bar:1,tick:1,us:750000},
    {bar:1,tick:2,us:250000},{bar:1,tick:3,us:1500000}])
  assert.match(warnings.join(' '),/96 PPQ/)
  assert.match(warnings.join(' '),/40–240/)
  assert.deepEqual(M.decode(M.encode(project,{embed:false})).project.timing,project.timing)
})

test('unsupported meters, partial sixteenths and long folded rolls warn instead of indexing absent pads',()=>{
  const partial=M.decode(smf([[0,255,88,4,1,5,24,8,0,144,36,88,6,36,0]]))
  assert.deepEqual(partial.project.timing,[{bar:1,tick:0,meter:'1/16'}])
  assert.match(partial.warnings.join(' '),/scaled/)
  const long=M.decode(smf([[
    0,255,88,4,5,2,24,8, 0x83,0,147,60,88, 0,153,36,100, 8,36,0, 4,36,80, 8,36,0, 4,131,60,0
  ]]))
  assert.deepEqual(long.project.timing,[{bar:1,tick:0,meter:'5/4'}])
  assert.match(long.warnings.join(' '),/fold into 16/)
  assert.equal(long.project.scenes[0][3].steps[0].note,60)
  assert.equal(long.project.scenes[0][12].steps[0].stutter,96)
  assert.equal(inspect(M.encode(long.project))[0].at(-1).tick,480)
})

test('dense timing maps ask for a smaller selection and preserve changes only inside accepted bars',()=>{
  const data=[]
  for(let i=0;i<4097;i++) data.push(1,255,81,3,7,161,33+i%2)
  const bytes=smf([data])
  assert.throws(()=>M.decode(bytes),/4096/)
  const {project}=M.decode(bytes,{barCount:1})
  assert.equal(project.timing.length,383)
  assert.deepEqual(project.timing.at(-1),{bar:1,tick:383,us:500001})
})

test('carry prior CC state across a seek, then sample at the delayed Keys attack',()=>{
  const bytes=smf([[
    0,179,74,80, 5,74,22, 5,10,127, 0,147,60,99,
    0x82,120,60,0, // release at tick 386, omit attack from the preceding bar
    1,179,74,44,1,74,0,0,71,125,1,147,63,92,24,63,0,0,179,1,110
  ]])
  const {project,report,warnings}=M.decode(bytes,{startBar:2})
  assert.equal(project.mix[3].pan,100)
  assert.equal(project.mix[3].cutoff,22)
  assert.equal(project.scenes[0][3].locks[0].cutoff,0)
  assert.equal(project.scenes[0][3].locks[0].color,125)
  assert.equal(project.scenes[0][3].steps[0].offset,5)
  assert.equal(report.ignoredControls,2)
  assert.equal(report.sourceNotes,1)
  assert.match(warnings.join(' '),/held/)
})

test('dense chords keep a playable triad, protect existing Bass rows and count overflow',()=>{
  const bytes=smf([[0,144,36,87,24,36,0],
    [0,147,60,92,0,64,88,0,67,88,0,71,88,0,74,88,0,78,88,
     24,60,0,0,64,0,0,67,0,0,71,0,0,74,0,0,78,0]])
  const {project,report}=M.decode(bytes)
  const a=project.scenes[0]
  assert.deepEqual(a.slice(0,3).map(row=>row.steps[0].note),[36,71,74])
  assert.deepEqual(S.pitches(a[3].steps[0]),[60,64,67])
  assert.deepEqual([report.sourceNotes,report.importedNotes,report.droppedNotes],[7,6,1])
})

test('equivalent running status and zero velocity releases keep the snapshot, edited velocity does not',()=>{
  const p=S.make()
  p.scenes[0][3].steps[0].note=60
  p.meta.notes='Archived note'
  const bytes=Buffer.from(M.encode(p))
  const track=inspect(bytes)[4]
  const first=notes(track)[0].offset, remove=notes(track)[1].offset-1
  const lenAt=bytes.lastIndexOf('MTrk',first)+4
  for (const event of track.filter(e=>e.status===131)) bytes[event.offset-1]=147
  const rewritten=Buffer.concat([bytes.subarray(0,remove),bytes.subarray(remove+1)])
  rewritten.writeUInt32BE(bytes.readUInt32BE(lenAt)-1,lenAt)
  assert.deepEqual(M.decode(rewritten),{project:p,embedded:true,warnings:[]})
  rewritten[first+1]++
  assert.equal(M.inspect(rewritten).embedded,false)
  assert.equal(M.decode(rewritten).project.scenes[0][3].steps[0].velocity,84)
})

test('large sparse files use bounded selection and reject impossible meters and orphan statuses',()=>{
  const sparse=smf([[0xff,0xff,0xff,127,144,64,113,1,64,0]],1)
  assert.equal(M.inspect(sparse).bars,67108864)
  assert.equal(M.decode(sparse,{startBar:67108864}).report.importedNotes,1)
  for (const data of [
    [0,255,88,4,0,2,24,8], [0,255,88,3,4,2,24], [0,255,88,4,1,127,24,8],
    [0,255,88,4,4,2,24,0], [0,144,60,96,0,255,1,0,12,60,0],
    [0,144,60,96,0,240,1,247,12,60,0]
  ]) assert.throws(()=>M.inspect(smf([data])),/MIDI/)
})

test('0.8 project and default sequence keep their original bytes',()=>{
  const {createHash}=require('node:crypto')
  const p=S.make()
  p.chaining=p.linked=true
  p.chain='AABGH'
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
  assert.equal(digest(M.encode(p)),'856452f0d670457d2a71f182dc794eb9e653233ebb3b597e1deaf21244cf514d')
  assert.equal(digest(M.encode(p,{embed:false})),'6f0e8e9301361e7423d40658d1592891106130a75b4fb3f0fb4a169ed0ef14df')
})

test('both layouts at three PPQs retain playable events, channel assignments and marker times',()=>{
  const p=S.make(true)
  p.chaining=p.linked=true
  p.meta.notes='DO NOT EMBED'
  function events(tracks,ppq){
    return tracks.flat().filter(e=>e.status!==undefined).map(e=>
      [e.tick*96/ppq,e.status,e.a,e.b].join(':')).sort()
  }
  const expected=events(inspect(M.encode(p)),96)
  for(const format of [0,1])for(const ppq of [96,480,960]){
    const bytes=M.encode(p,{embed:false,format,ppq})
    assert.ok(!Buffer.from(bytes).includes('DO NOT EMBED'))
    const tracks=inspect(bytes,format,ppq)
    assert.deepEqual(events(tracks,ppq),expected)
    assert.deepEqual(tracks[0].filter(e=>e.type===6).map(e=>e.tick),[0,4,8,12].map(n=>n*ppq))
    assert.ok(tracks.every(t=>t.at(-1).tick===16*ppq))
    assert.equal(M.inspect(bytes).format,format)
    assert.equal(M.inspect(bytes).ppq,ppq)
    assert.equal(M.decode(bytes).project.scenes[0][5].steps[0].velocity,114)
  }
})

test('merged MIDI releases every channel before locks and reattacks at the same tick',()=>{
  const p=S.make()
  for(const i of [0,2]){
    const lane=p.scenes[0][i]
    for(const n of [0,1]) Object.assign(lane.steps[n],{note:60,gate:6})
    lane.locks[1]={cutoff:0,color:1,decay:2}
  }
  const tracks=inspect(M.encode(p,{embed:false,format:0,ppq:960}),0,960)
  assert.deepEqual(tracks[0].filter(e=>e.tick===240).map(e=>e.status),
    [128,130,176,176,176,178,178,178,144,146])
})

test('range follows existing loop phase and clips the last gate without inventing a carry-in',()=>{
  const p=S.make()
  p.chain='AAAB'
  p.chaining=true
  const a=p.scenes[0]
  a[0].length=3
  a[0].steps[0].note=44
  Object.assign(a[3].steps[15],{note:64,chord:'Single',offset:23,gate:40})
  const data=inspect(M.encode(p,{embed:false,format:1,ppq:480,from:2,to:2}),1,480)
  assert.deepEqual(notes(data[1]).map(e=>e.tick),[2,5,8,11,14].map(n=>n*120))
  assert.deepEqual(notes(data[4]).map(e=>e.tick),[1915])
  assert.deepEqual(data[4].filter(e=>e.status===131).map(e=>e.tick),[1920])
  assert.deepEqual(data[0].filter(e=>e.type===6).map(e=>e.data.toString()),['Scene A'])
  assert.ok(data.every(t=>t.at(-1).tick===1920))
})

test('invalid export choices and restricted project overrides fail before encoding',()=>{
  const p=S.make()
  for(const options of [{format:2},{format:'0'},{ppq:192},{ppq:0},{from:0},{to:2},
    {from:1.5},{from:2,to:1},{embed:1}])
    assert.throws(()=>M.encode(p,{embed:false,...options}),/MIDI/)
  assert.throws(()=>M.encode(p,{ppq:480}),/Sequence only/)
  assert.throws(()=>M.encode(p,{format:0}),/Sequence only/)
})
