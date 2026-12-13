'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
require('./lmms.js')

const rate=44100, frames=3*rate
const manifest={
  format:'volca-revival/stems-1',mode:'parts',from:1,to:1,bpm:120,
  rate,channels:2,bits:16,frames,tailFrames:rate,seconds:3,
  stems:[
    {file:'01-Volca-Bass-VCO-1.wav',name:'Volca Bass VCO 1',tracks:[0],peak:0.25,clipped:0},
    {file:'04-Volca-Keys-Chords.wav',name:'Volca Keys Chords',tracks:[3],peak:0.25,clipped:0}
  ],extras:[]
}

// A one-bar fixture with non-overlapping stereo bursts. The last is in the tail.
const bursts=[
  {channel:0,start:0.25,hz:440,peak:0.25},
  {channel:1,start:1.25,hz:660,peak:0.25},
  {channel:0,start:2.65,hz:880,peak:0.125}
]
const duration=0.20
function wav(tones){
  const bytes=Buffer.alloc(44+frames*4)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length-8,4)
  bytes.write('WAVEfmt ',8)
  bytes.writeUInt32LE(16,16)
  bytes.writeUInt16LE(1,20)
  bytes.writeUInt16LE(2,22)
  bytes.writeUInt32LE(rate,24)
  bytes.writeUInt32LE(rate*4,28)
  bytes.writeUInt16LE(4,32)
  bytes.writeUInt16LE(16,34)
  bytes.write('data',36)
  bytes.writeUInt32LE(frames*4,40)
  for(const {channel,start,hz,peak} of tones){
    const first=Math.round(start*rate), count=Math.round(duration*rate)
    for(let i=0;i<count;i++){
      const fade=Math.min(1,i/220,(count-1-i)/220)
      const signal=32767*peak*fade*Math.sin(2*Math.PI*i*hz/rate)
      bytes.writeInt16LE(Math.round(signal),44+4*(first+i)+2*channel)
    }
  }
  return bytes
}

function fixture(dir){
  fs.mkdirSync(dir,{recursive:true})
  const write=(name,data)=>fs.writeFileSync(path.join(dir,name),data,{flag:'wx'})
  manifest.stems.forEach(({file},i)=>write(file,wav(bursts.filter(b=>b.channel===i))))
  write('session.mmp',LmmsSession.project(manifest))
}

// libsndfile writes additional metadata chunks. Locate 'data' by its RIFF ID.
function pcm(bytes){
  assert.equal(bytes.toString('ascii',0,4),'RIFF')
  assert.equal(bytes.toString('ascii',8,12),'WAVE')
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length)
  let format,data
  for(let pos=12;pos+8<=bytes.length;){
    const id=bytes.toString('ascii',pos,pos+4)
    const size=bytes.readUInt32LE(pos+4)
    const end=pos+8+size
    assert(end<=bytes.length,'Truncated WAV chunk')
    if(id==='fmt ')format=bytes.subarray(pos+8,end)
    if(id==='data')data=bytes.subarray(pos+8,end)
    pos=end+(size%2)
  }
  assert(format?.length>=16&&data?.length%4===0,'Missing WAV format or stereo data')
  assert.equal(format.readUInt16LE(0),1,'Expected integer PCM')
  assert.equal(format.readUInt16LE(2),2,'Expected stereo')
  assert.equal(format.readUInt32LE(4),rate,'Expected 44100 Hz')
  assert.equal(format.readUInt16LE(14),16,'Expected 16 bits')
  return data
}

function verify(bytes){
  const data=pcm(bytes)
  const found=[]
  for(let channel=0;channel<2;channel++){
    let current
    for(let i=0;i<data.length/4;i++){
      const amplitude=Math.abs(data.readInt16LE(4*i+channel*2))/32768
      if(amplitude<0.01)continue
      const t=i/rate
      if(!current||t-current.end>0.04){
        current={channel,start:t,peak:0}
        found.push(current)
      }
      current.end=t
      current.peak=Math.max(current.peak,amplitude)
    }
  }
  found.sort((a,b)=>a.start-b.start)
  assert.equal(found.length,bursts.length,'Expected three stereo bursts including the release tail')
  for(const [i,{channel,start,end,peak}] of found.entries()){
    const b=bursts[i]
    assert.equal(channel,b.channel,'Wrong stereo channel for burst '+i)
    assert(Math.abs(start-b.start)<0.08,'Mistimed burst '+i+' at '+start+' s')
    assert(Math.abs(end-start-duration)<0.02,'Unexpected duration for burst '+i)
    assert(Math.abs(peak-b.peak)<b.peak*0.20,'Unexpected peak for burst '+i+' at '+peak)
  }
  return found
}

const [action,file,...rest]=process.argv.slice(2)
if(action===undefined){
  const test=require('node:test')
  test('writes a deterministic sample track per stem at tick zero with the full tail',()=>{
    const xml=LmmsSession.project(manifest)
    assert.match(xml,/<lmms-project version="1.0" type="song"/)
    assert.match(xml,/<head bpm="120" timesig_numerator="4" timesig_denominator="4"/)
    assert.equal(xml.match(/<track type="2" /g).length,2)
    assert.equal(xml.match(/<sampletco pos="0" len="288" muted="0" sample_rate="44100"/g).length,2)
    for(const {file,name} of manifest.stems){
      assert(xml.includes('name="'+name+'"'))
      assert(xml.includes('src="'+file+'"'))
    }
    assert.equal(xml,LmmsSession.project({...manifest,name:'private',meta:{artist:'a'},
      stems:manifest.stems.map(s=>({...s,name:'<private & "label">' }))}))
  })
  test('rounds the total duration up to the next tick for a non-integral clip',()=>{
    const m={...manifest,mode:'groups',bpm:121,frames:Math.round(rate*240/121)+rate}
    const xml=LmmsSession.project({...m,seconds:m.frames/rate})
    assert.match(xml,/<head bpm="121"/)
    assert.match(xml,/len="289"/)
  })
  test('long mixed-meter renders over the LMMS limit keep MIDI, REAPER and cue files',()=>{
    require('./project.js')
    require('./midi.js')
    require('./session.js')
    const p=Score.make()
    Object.assign(p,{chain:'A'.repeat(256),chaining:true,timing:[{bar:1,tick:0,meter:'8/4'}],bpm:40})
    const seconds=3073
    const files=DawSession.files(p,1,256,{...manifest,seconds,frames:seconds*rate,bpm:40})
    assert.deepEqual(files.map(f=>f.name),['sequence.mid','session.rpp','cues.csv','START-HERE.txt'])
    assert.match(files[3].bytes,/300 MiB/)
    assert.equal(MidiFile.inspect(files[0].bytes).bars,256)
  })
  test('rejects invalid timing and unsafe, ambiguous or missing WAV references',()=>{
    for(const file of ['C:\\x.wav','/x.wav','01-../x.wav','01-a".wav','01-&.wav','01-a\n.wav',null])
      assert.throws(()=>LmmsSession.project({...manifest,stems:[{file}]}))
    const dup={file:manifest.stems[0].file.toLowerCase()}
    for(const change of [{bpm:NaN},{rate:48000},{frames:0},{frames:80_000_000},{bits:24},{stems:[]},
                         {stems:[...manifest.stems,dup]}])
      assert.throws(()=>LmmsSession.project({...manifest,...change}))
  })
  test('render verifier tolerates metadata padding and rejects silence, truncation, offsets and gain errors',()=>{
    const mix=wav(bursts)
    const tagged=Buffer.concat([mix.subarray(0,36),Buffer.from('JUNK\x01\0\0\0x\0'),mix.subarray(36)])
    tagged.writeUInt32LE(tagged.length-8,4)
    assert.equal(verify(tagged).length,3)
    assert.throws(()=>verify(mix.subarray(0,-8)))
    for(const tones of [[],bursts.slice(0,2),bursts.map(b=>({...b,channel:1-b.channel})),
                        bursts.map(b=>({...b,start:b.start+0.1})),bursts.map(b=>({...b,peak:b.peak*2}))])
      assert.throws(()=>verify(wav(tones)))
  })
}else if(file&&!rest.length&&action==='--fixture'){
  fixture(file)
}else if(file&&!rest.length&&action==='--verify'){
  console.log('LMMS render verified',verify(fs.readFileSync(file)))
}else{
  throw Error('Usage: node workstation/test_lmms.cjs [--fixture <new directory> | --verify <rendered.wav>]')
}
