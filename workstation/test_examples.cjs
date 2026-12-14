// Only the synthetic examples in docs/ are public. No MIDI ports or recordings.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
require('./project.js')
require('./midi.js')
const {reference}=require('../fm/reference.cjs')
const example=name=>readFileSync(join(__dirname,'../docs',name))

test('the FM listening score matches the generator and preserves simultaneous notes',()=>{
  const data=example('Volca-FM-comparison.mid')
  assert.deepEqual(data,reference())
  const info=MidiFile.inspect(data)
  assert.deepEqual([info.format,info.ppq,info.bars,info.notes],[0,480,8,23])
})

test('Glass Arcade restores the exact public demo without device routes',()=>{
  const data=example('Glass-Arcade.mid'),song=Score.glass()
  assert.deepEqual(MidiFile.decode(data).project,song)
  assert.deepEqual(data,Buffer.from(MidiFile.encode(song,{embed:true})))
})

test('Prism Circuit preserves the edited patches and the standalone kit',()=>{
  const song=MidiFile.decode(example('Prism-Circuit.mid')).project
  assert.deepEqual(song,Score.prism())
  assert.equal(Score.sampleCount(song),3)
  const kit=JSON.parse(example('Prism-Circuit.kit.json'))
  assert.deepEqual(StudioSamples.unpack(kit),StudioSamples.pack(song).slots)
})

for(const [title,name,song] of [['Glass Arcade','Glass-Arcade',Score.glass()],['Prism Circuit','Prism-Circuit',Score.prism()]])
test(title+' has eight audible stereo bars, 44.1 kHz PCM and a two-second tail',()=>{
  const wav=example(name+'.wav')
  const bytes=wav.length-44,rate=44100
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.toString('ascii',8,12),'WAVE')
  assert.deepEqual([wav.readUInt16LE(20),wav.readUInt16LE(22),wav.readUInt32LE(24),wav.readUInt16LE(34),wav.readUInt32LE(40)],[1,2,rate,16,bytes])
  const duration=Score.timeline(song,1,8).seconds
  assert.equal(bytes,Math.ceil((duration+2)*rate)*4)
  for(let bar=0;bar<8;bar++){
    const peaks=[0,0]
    const frame=b=>Math.floor(b*duration*rate/8)
    for(let j=frame(bar);j<frame(bar+1);j++)for(let i=0;i<2;i++)
      peaks[i]=Math.max(peaks[i],Math.abs(wav.readInt16LE(44+4*j+2*i)))
    assert.ok(peaks.every(x=>x>100&&x<32767))
  }
})
