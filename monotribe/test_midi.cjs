'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {encode} = require('./midi.js')
require('../workstation/project.js')
require('../workstation/midi.js')

const frame = (index,unit='a',extra={}) => ({index,unit,notes:[],hits:[],volume:100,...extra})
const note = (pitch,gate=24,tick=0,tie=false) => ({tick,pitch,gate,tie})
const hit = (part,tick,level=80) => ({tick,part,level})

// Independent byte check for exact absolute timing, track ends and simultaneous
// events that Studio's eight-position import can simplify.
function read(bytes) {
  assert.ok(bytes instanceof Uint8Array)
  const b = Buffer.from(bytes)
  const count = b.readUInt16BE(10)
  assert.deepEqual([...b.subarray(0,14)],[77,84,104,100,0,0,0,6,0,1,0,count,0,96])
  let i = 14
  function variable() {
    let value = 0
    for (let k=0;k<4;k++) {
      const n = b.readUInt8(i++)
      value = value*128+(n&127)
      if (n<128) return value
    }
    assert.fail('Invalid variable-length quantity')
  }
  const tracks = Array.from({length:count},()=>{
    assert.equal(b.toString('ascii',i,i+4),'MTrk')
    const stop = i+8+b.readUInt32BE(i+4)
    i += 8
    let tick = 0
    const track = {events:[]}
    while (i<stop) {
      tick += variable()
      const status = b[i++]
      if (status===255) {
        const type = b[i++], size = variable()
        const data = b.subarray(i,i+size)
        i += size
        if (type===3) track.name = data.toString('ascii')
        if (type===81) track.tempo = data.readUIntBE(0,3)
        if (type===47) {
          assert.equal(size,0)
          assert.equal(i,stop)
          track.end = tick
        }
      } else {
        const a=b[i++], value=b[i++]
        assert.ok([8,9,11,14].includes(status>>4) && a<128 && value<128)
        track.events.push([tick,status>>4,(status&15)+1,a,value])
      }
    }
    assert.ok(track.name && track.end>0)
    return track
  })
  assert.equal(i,b.length)
  return tracks
}

test('a held midpoint spans volume changes, then releases before reattack',()=>{
  const frames = [
    frame(0,'a',{notes:[note(45,12,12)]}),
    frame(1,'a',{notes:[note(45,24,0,true)],volume:0}),
    frame(2,'a',{notes:[note(45,24,0,true)],volume:127}),
    frame(3,'a',{notes:[note(45,12),note(46,1,12)]}),
    frame(4)
  ]
  const before = JSON.stringify(frames)
  const bytes = encode(frames,137)
  assert.deepEqual(encode(frames,137),bytes)
  assert.equal(JSON.stringify(frames),before)
  const [conductor,synth,drums] = read(bytes)
  assert.equal(conductor.tempo,Math.round(60000000/137))
  assert.equal(synth.end,120)
  assert.deepEqual(synth.events,[
    [0,11,5,11,100],[12,9,5,45,86],[24,11,5,11,0],[48,11,5,11,127],
    [72,8,5,45,0],[72,11,5,11,100],[72,9,5,45,96],[84,8,5,45,0],
    [84,9,5,46,86],[85,8,5,46,0]
  ])
  assert.deepEqual(drums.events,[])
})

test('a second turn keeps leading and trailing silence on all five tracks',()=>{
  const frames = Array.from({length:32},(_,i)=>frame(i,i%16<8?'a':'b',
    {notes:i%8===0?[note(0,12)]:[],hits:i%8===7?[hit('snare',12)]:[]}))
  const bytes = encode(frames,40)
  const tracks = read(bytes)
  assert.deepEqual(tracks.map(t=>t.name),['Monotribe panel','Monotribe A synth',
    'Monotribe A drums','Monotribe B synth','Monotribe B drums'])
  for (const t of tracks) assert.equal(t.end,768)
  const attacks = t => t.events.filter(e=>e[1]===9).map(e=>e[0])
  assert.deepEqual(tracks.map(attacks),[[],[0,384],[180,564],[192,576],[372,756]])
  const info = MidiFile.inspect(bytes)
  assert.deepEqual([info.format,info.tracks,info.ppq,info.bpm,info.bars,info.notes],[1,5,96,40,2,8])
  assert.deepEqual(info.meters,[{tick:0,bar:1,meter:'4/4'}])
})

test('simultaneous identical keys on both kits preserve all eight Studio lanes',()=>{
  const frames = ['a','b'].map((unit,i)=>frame(0,unit,{
    notes:[note(60+i)],hits:[hit('kick',0,90+i),hit('snare',0,40+i),hit('hat',0,8+i)]}))
  const bytes = encode(frames,120)
  const tracks = read(bytes)
  assert.deepEqual(tracks.flatMap(t=>t.events.filter(e=>e[1]===9).map(e=>e.slice(2,4))),
    [[5,60],[6,36],[7,38],[8,42],[9,61],[11,36],[12,38],[13,42]])
  const {project,report} = MidiFile.decode(bytes)
  assert.equal(report.importedNotes,8)
  assert.deepEqual(project.scenes[0].slice(4,12).map(t=>t.steps[0].note??t.steps[0].velocity),
    [60,90,40,8,61,91,41,9])
  assert.deepEqual(MidiFile.readAutomation(bytes).lanes.map(lane=>[lane.channel,lane.cc]),[[5,11],[9,11]])
})

test('unit B retains its routing in solo and all midpoint rolls have distinct releases',()=>{
  const hits = [0,3,6,9,12,15,18,21].map((tick,i)=>hit('hat',tick,i+1))
  const tracks = read(encode([frame(0,'b',{hits})],240))
  assert.equal(tracks.length,3)
  assert.equal(tracks[2].name,'Monotribe B drums')
  assert.deepEqual(tracks[2].events,hits.flatMap(({tick,level})=>[
    [tick,9,13,42,level],[tick+1,8,13,42,0]
  ]))
})

test('Flux bends a held note, recenters before pad notes and reanchors wide leaps',()=>{
  const gesture=(...args)=>({...note(...args),flux:true})
  const a=frame(0,'a',{notes:[gesture(60.25,8,2),gesture(61.5,14,10,true)]})
  const b=frame(1,'a',{notes:[note(63)]})
  const events=read(encode([a,b],120))[1].events
  assert.deepEqual(events,[
    [0,11,5,11,100],[2,11,5,101,0],[2,11,5,100,0],[2,11,5,6,48],
    [2,11,5,38,0],[2,11,5,101,127],[2,11,5,100,127],
    [2,14,5,43,64],[2,9,5,60,96],[10,14,5,0,66],
    [24,8,5,60,0],[24,14,5,0,64],[24,9,5,63,96],[48,8,5,63,0]
  ])
  b.notes=[gesture(10,24,0,true)]
  assert.deepEqual(read(encode([a,b],120))[1].events.slice(-5),[
    [24,8,5,60,0],[24,14,5,0,64],[24,9,5,10,96],[48,8,5,10,0],[48,14,5,0,64]
  ])
})

test('controller events precede notes and explicit expression survives later volume changes',()=>{
  const frames=[frame(0,'a',{notes:[note(48)],volume:127,controls:[
    {tick:0,cc:1,value:0},{tick:0,cc:11,value:64},{tick:6,cc:74,value:112}]}),
    frame(1,'a',{volume:45,controls:[{tick:23,cc:7,value:59}]})]
  const events=read(encode(frames,120))[1].events
  assert.deepEqual(events,[[0,11,5,1,0],[0,11,5,11,64],[0,9,5,48,96],
    [6,11,5,74,112],[24,8,5,48,0],[47,11,5,7,59]])
  for(const change of [{tick:24},{value:-1},{cc:120}]){
    const bad=structuredClone(frames)
    Object.assign(bad[0].controls[0],change)
    assert.throws(()=>encode(bad,120),RangeError)
  }
})

test('invalid data never wraps into valid but different MIDI messages',()=>{
  for (const bpm of [0,39,120.5,241,NaN]) assert.throws(()=>encode([frame(0)],bpm),RangeError)
  for (const rows of [[],[frame(1)],[frame(0),frame(0)],[frame(0,'c')],
    [frame(0),frame(2)],[frame(0,'a',{volume:128})],
    [frame(0,'b',{notes:[note(42,8,0,true)]})],[frame(0,'a',{notes:[note(128)]})],
    [frame(0,'a',{hits:[hit('kick',0,0)]})],[frame(0,'b',{hits:[hit('hat',24)]})]]) {
    assert.throws(()=>encode(rows,120),RangeError)
  }
})
