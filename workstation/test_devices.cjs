// Silent mapping checks and a mock output. Never request a port or talk to a MIDI interface.
'use strict'
const assert=require('node:assert/strict')
const {test}=require('node:test')
require('./project.js')
require('./midi.js')
require('./devices.js')
require('./ports.js')
const {profiles,prepare,route}=MidiDevices
const hit=Object.freeze({note:63,velocity:92,offset:4,gate:18})

test('single-part targets filter every other lane and leave the file map alone',()=>{
  const song=Score.make(true)
  const original=MidiFile.encode(song,{embed:true})
  for(const [track,part] of Score.tracks.entries()){
    const settings={id:'synth',channel:16,track,transpose:-12,velocity:50}
    const output=prepare(settings)
    settings.channel=5
    assert.ok(Object.isFrozen(output))
    for(let i=0;i<Score.tracks.length;i++){
      assert.deepEqual(route(output,i,hit),
        i===track?[15,(part.drum?part.pitch:63)-12,50]:null)
    }
  }
  assert.deepEqual(MidiFile.encode(song,{embed:true}),original)
})

test('both FM profiles send the selected chord and only FM2 offers fixed dynamics',()=>{
  const keys=Score.make(true).scenes[0][3]
  const chord=Score.events(keys,3,0)
  for(const id of ['fm','fm2']){
    const output=prepare({id,track:3,channel:2,transpose:12,velocity:55})
    const v=id==='fm'?83:55
    assert.deepEqual(chord.map(event=>route(output,3,event)),[[1,72,v],[1,75,v],[1,79,v]])
    assert.deepEqual(profiles.find(p=>p.id===id).tracks,[0,1,2,3,4,8,22])
    assert.equal(route(output,0,hit),null)
    assert.throws(()=>prepare({id,track:12}),/source part/)
  }
})

test('Bass, NuBass and Kick offer one melodic lane and select sensible defaults',()=>{
  for(const id of ['bass','nubass','kick']){
    const track=id==='kick'?22:0
    const output=prepare({id,channel:16,transpose:-12,velocity:65})
    assert.equal(output.track,track)
    assert.deepEqual(route(output,track,hit),[15,51,65])
    assert.equal(route(output,track,{...hit,note:10}),null)
    assert.equal(route(output,track===0?22:0,hit),null)
    for(const source of [0,1,2,4,8,22])
      assert.deepEqual(route(prepare({id,track:source}),source,hit),[0,63,92])
    for(const source of [3,5,12,21])
      assert.throws(()=>prepare({id,track:source}),/source part/)
  }
})

test('Keys starts on Chords, preserves each triad attack and excludes percussion',()=>{
  const config=prepare({id:'keys',channel:5})
  const chord=Score.events(Score.make(true).scenes[0][3],3,0)
  assert.equal(config.track,3)
  assert.deepEqual(chord.map(e=>route(config,3,e)),[[4,60,83],[4,63,83],[4,67,83]])
  assert.throws(()=>prepare({id:'keys',track:12}),/source part/)
})

test('Beats and experimental Drum single reserve one channel with distinct trigger notes',()=>{
  for(const [id,pitches] of [['beats',[36,38,43,50,42,46,39,75,67,49]],['drum-single',[60,62,64,65,67,69]]]){
    const output=prepare({id,channel:16,track:3,transpose:24,velocity:71})
    assert.equal(output.track,null)
    assert.equal(output.transpose,0)
    assert.deepEqual(route(prepare({id}),12,hit),[0,pitches[0],92])
    for(let i=0;i<Score.tracks.length;i++){
      const pitch=pitches[i-12]
      assert.deepEqual(route(output,i,hit),pitch===undefined?null:[15,pitch,71],id+' part '+i)
    }
  }
})

test('transpose skips out-of-range pitches without clipping, wrapping or retriggering rests',()=>{
  const up=prepare({id:'fm2',transpose:24,velocity:127})
  const down=prepare({id:'fm2',transpose:-24})
  assert.deepEqual(route(up,3,{...hit,note:103}),[0,127,127])
  assert.deepEqual(route(down,3,{...hit,note:24}),[0,0,92])
  assert.equal(route(up,3,{...hit,note:104}),null)
  assert.equal(route(down,3,{...hit,note:23}),null)
  for(const note of [-1,128,null,60.5,'C4'])assert.equal(route(up,3,{...hit,note}),null)
  for(const velocity of [-1,0,128,null,1.5])assert.equal(route(up,3,{...hit,velocity}),null)
})

test('Sample and Drum maps route only the documented Beats lanes and ignore hidden settings',()=>{
  const labels=['Kick','Snare','Low tom','High tom','Closed hat','Open hat','Clap','Claves','Agogo','Crash']
  assert.deepEqual(Score.tracks.slice(12,22).map(t=>t.label),labels)
  for(const id of ['sample','sample2','sample2-single','drum']){
    const output=prepare({id,channel:13,track:2,transpose:15,velocity:42})
    const count=id==='drum'?6:10
    for(let i=0;i<Score.tracks.length;i++){
      const lane=i-12
      const expected=lane<0||lane>=count?null:id==='sample2-single'?[12,48+lane,42]:
        [lane,48,id==='drum'?42:92]
      assert.deepEqual(route(output,i,hit),expected,id+' part '+i)
    }
  }
})

test('profile settings reject unknown devices, malformed values and invalid routes',()=>{
  assert.equal(new Set(profiles.map(p=>p.id)).size,profiles.length)
  for(const id of [null,undefined,'unknown','toString'])assert.throws(()=>prepare({id}),/profile/)
  for(const [key,invalid] of Object.entries({
    channel:[0,17,1.1,'1',null],track:[-1,23,3.2,'3',null],
    transpose:[-25,25,1.5,null],velocity:[-1,128,1.5,'99',null]
  })){
    for(const value of invalid)assert.throws(()=>prepare({id:'synth',[key]:value}))
  }
})

test('silent profile preview counts individual chord tones, transposition losses and muted parts',()=>{
  const song=Score.make()
  song.scenes[0][3].steps[0].note=100
  song.scenes[0][0].steps[2].note=37
  const output=prepare({id:'fm2',track:3,channel:16,transpose:24})
  const before=JSON.stringify(song)
  assert.equal(MidiDevices.preview(output,song,0),
    'A · 16 steps · 2 notes → Ch 16 · Pitch 124–127 · 1 filtered part · 1 out of range')
  assert.equal(JSON.stringify(song),before)
  song.mix[0].solo=true
  assert.equal(MidiDevices.preview(output,song,0),'A · 16 steps · 0 notes · 1 muted part · 1 filtered part')
  assert.equal(MidiDevices.preview(output,song,1),'B · 16 steps · 0 notes')
})

test('preview follows split channels, lane conditions, stutters and muted voices',()=>{
  const song=Score.make()
  const row=song.scenes[0][12]
  row.length=8
  Object.assign(row.steps[0],{velocity:80,condition:'even',stutter:48})
  song.scenes[0][15].steps[2].velocity=100
  song.scenes[0][17].steps[3].velocity=80
  song.scenes[0][18].steps[4].velocity=50
  song.mix[17].mute=true
  assert.equal(MidiDevices.preview(prepare({id:'drum'}),song),
    'A · 16 steps · 4 notes → Ch 1, 4 · Pitch 48 · 1 muted part · 1 filtered part')
})

test('preview gives linked Monotribe B one 8-step turn and honors ties',()=>{
  const song=Score.make()
  const output=prepare({id:'synth',track:8})
  const row=song.scenes[0][8]
  Object.assign(row.steps[1],{note:44,gate:24})
  Object.assign(row.steps[2],{note:44,tie:true})
  assert.match(MidiDevices.preview(output,song),/2 notes/)
  song.linked=true
  assert.match(MidiDevices.preview(output,song),/1 note → Ch 1 · Pitch 44/)
})

test('every profile preview agrees with a mock live output and its timestamped releases',()=>{
  const song=Score.make(true)
  for(const {id} of profiles){
    const sent=[],live=new LiveMidi({})
    const port={id:'mock',state:'connected',send:(bytes,time)=>sent.push({bytes,time}),clear(){}}
    live.access={outputs:new Map([['mock',port]])}
    const device={id,channel:16,velocity:73,transpose:12}
    live.connect('','mock','internal',true,false,undefined,{device})
    const summary=MidiDevices.preview(live.device,song)
    assert.equal(sent.length,0)
    for(let step=0;step<16;step++)for(const [i,row] of song.scenes[0].entries()){
      for(const event of Score.events(row,i,step)){
        live.hit(i,event,song.mix[i],1000+step*120,5)
      }
    }
    const attacks=Number(summary.match(/· (\d+) notes?/)[1])
    assert.ok(attacks>0,id)
    assert.equal(sent.length,2*attacks,id)
    for(let j=0;j<sent.length;j+=2){
      const attack=sent[j],release=sent[j+1]
      assert.equal(attack.bytes[0]>>4,9)
      assert.deepEqual(release.bytes,[attack.bytes[0]-16,attack.bytes[1],0])
      assert.ok(release.time>attack.time)
    }
    assert.throws(()=>live.connect('','mock','internal',true,true,undefined,{device}),/notes only/)
    assert.equal(live.device.id,id)
    live.disconnect()
  }
})
