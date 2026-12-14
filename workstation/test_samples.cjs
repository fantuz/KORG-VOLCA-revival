'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
require('./samples.js')
require('./project.js')
require('./sound.js')
require('./midi.js')
require('./setlist.js')
const kit=StudioSamples

// Minimal WAV fixture with a private, odd-sized metadata chunk.
function wave({frames=2205,rate=22050,bits=16,channels=1,code=1}={}){
  const stride=channels*bits/8
  const b=Buffer.alloc(56+stride*frames)
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16);b.writeUInt16LE(code,20);b.writeUInt16LE(channels,22)
  b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*stride,28)
  b.writeUInt16LE(stride,32);b.writeUInt16LE(bits,34)
  b.write('LIST',36);b.writeUInt32LE(3,40);b.write('Bob',44)
  b.write('data',48);b.writeUInt32LE(b.length-56,52)
  return b
}
const full=()=>kit.slice(new Float32Array(kit.rate).fill(.25),0,kit.rate)

test('all supported PCM widths and float convert from WAV to the same mono frames',()=>{
  for(const bits of [8,16,24,32,'float']){
    const b=wave({bits:bits==='float'?32:bits,code:bits==='float'?3:1,channels:2})
    for(let i=56;i<b.length;i+=b.readUInt16LE(32)){
      if(bits==='float'){b.writeFloatLE(.75,i);b.writeFloatLE(-.25,i+4)}
      else if(bits===8){b[i]=224;b[i+1]=96}
      else{
        b.writeIntLE(.75*2**(bits-1),i,bits/8)
        b.writeIntLE(-.25*2**(bits-1),i+bits/8,bits/8)
      }
    }
    assert.ok(kit.fromWave(b.buffer).every(x=>x===.25))
  }
})

test('44.1 kHz resampling keeps duration and rejects high-frequency aliases',()=>{
  const b=wave({rate:44100,frames:44100})
  for(let i=0;i<44100;i++)b.writeInt16LE(i%2===0?30000:-30000,56+2*i)
  const data=kit.fromWave(b.buffer)
  assert.equal(data.length,22050)
  assert.ok(data.slice(20,-20).every(x=>Math.abs(x)<.01))
  for(const rate of [8000,32000,48000,96000]){
    const file=wave({rate,frames:rate/10})
    for(let i=56;i<file.length;i+=2)file.writeInt16LE(16384,i)
    const mono=kit.fromWave(file.buffer)
    assert.equal(mono.length,2205)
    assert.ok(mono.every(x=>x===.5))
  }
})

test('reject malformed, non-PCM, oversized, truncated and non-finite sources',()=>{
  for(const opts of [{frames:20},{frames:220501},{rate:7999},{channels:3},{bits:8,code:3},{code:6}]){
    assert.throws(()=>kit.fromWave(wave(opts).buffer))
  }
  for(const field of [4,16,40,52]){
    const b=wave()
    b.writeUInt32LE(0xffffffff,field)
    assert.throws(()=>kit.fromWave(b.buffer))
  }
  const floating=wave({bits:32,code:3})
  floating.writeFloatLE(NaN,56)
  assert.throws(()=>kit.fromWave(floating.buffer))
  assert.throws(()=>kit.fromWave(new ArrayBuffer(kit.maxFile+1)))
  assert.throws(()=>kit.fromWave(new ArrayBuffer(35)))
})

test('the selected PCM is physically cropped and kit imports are strict and independent',()=>{
  const source=wave()
  source.writeInt16LE(-32768,56)
  source.writeInt16LE(32767,56+2204*2)
  const sample=kit.slice(kit.fromWave(source.buffer),1,2204,200)
  assert.deepEqual(Object.keys(sample),['pcm','gain'])
  assert.equal(Buffer.from(sample.pcm,'base64').length,2203*2)
  assert.ok(kit.waveform(sample).every(x=>x===0))
  const p=Score.make()
  assert.throws(()=>kit.pack(p))
  p.mix[12].sample=sample
  const portable=kit.pack(p)
  const slots=kit.unpack(portable)
  slots[0].gain=90
  assert.equal(sample.gain,200)
  assert.equal(portable.slots[0].gain,200)
  assert.equal(slots.filter(Boolean).length,1)
  assert.ok(!JSON.stringify(portable).includes('Bob'))
  for(const bad of [null,{...portable,format:'other'},{...portable,title:'Folder'},{...portable,slots:[]},
    {...portable,slots:Array(10).fill(null)},{...portable,slots:[sample,...Array(9)]}])
    assert.throws(()=>kit.unpack(bad))
})

test('sample validation checks canonical bytes, finite values and exact fields even after caching',()=>{
  const sample=full(),data=new Float32Array(kit.rate+1)
  assert.ok(kit.validate(sample))
  for(const args of [[data,-1,kit.rate],[data,0,kit.rate+1],[data,0,109],[data,0,110.5],[data,0,120,-1]])
    assert.throws(()=>kit.slice(...args))
  data[0]=Infinity
  assert.throws(()=>kit.slice(data,0,120))
  for(const bad of [null,0,{...sample,path:'private.wav'},...[-1,201,.1,NaN,'40'].map(gain=>({...sample,gain})),
    ...[null,'','bad','!',sample.pcm+' ',Buffer.alloc(301).toString('base64')].map(pcm=>({...sample,pcm}))])
    assert.equal(kit.validate(bad),false)
  sample.pcm='bad'
  assert.equal(kit.validate(sample),false)
})

test('max kit fits Project MIDI and the standard set limit, plain MIDI omits the samples',()=>{
  const p=Score.make(true)
  const plain=MidiFile.encode(p,{embed:false})
  for(let i=12;i<22;i++)p.mix[i].sample=full()
  assert.ok(JSON.stringify(kit.pack(p)).length<kit.maxKit)
  assert.deepEqual(MidiFile.encode(p,{embed:false}),plain)
  assert.deepEqual(MidiFile.decode(MidiFile.encode(p)).project,p)
  const set=StudioSetlist.entry(p)
  assert.ok(JSON.stringify(set.score).length*32<StudioSetlist.maxBytes)
  for(const i of [0,5,11,22]){
    const copy=Score.snapshot(p)
    copy.mix[i].sample=full()
    assert.throws(()=>Score.validate(copy))
  }
  p.mix[12].voice='drum'
  assert.throws(()=>Score.validate(p))
})

test('rapid hits share decoded audio, vary gain and release on scene cuts',()=>{
  const sources=[]
  class Node{
    connect(next){this.next=next}
    disconnect(){this.disconnected=true}
    start(at){assert.equal(this.at,undefined);this.at=at}
    stop(end){this.end=end}
  }
  const ctx={
    currentTime:0,buffers:0,
    createBuffer(c,length,rate){
      this.buffers++
      const data=new Float32Array(length)
      return {length,sampleRate:rate,getChannelData:()=>data}
    },
    createGain(){
      return Object.assign(new Node(),{gain:{
        values:[],setValueAtTime(v){this.values.push(v)},
        linearRampToValueAtTime(v){this.values.push(v)},cancelScheduledValues(){}
      }})
    },
    createBufferSource(){const n=new Node();sources.push(n);return n}
  }
  const voices=new Voices(ctx,null,{}),sample=full(),bus=new Node()
  for(const v of [64,127])voices.hit(bus,.1,.01,48,v,'kick',{sample})
  assert.equal(ctx.buffers,1)
  assert.equal(sources[0].buffer,sources[1].buffer)
  assert.ok(sources[0].next.gain.values[1]<sources[1].next.gain.values[1])
  assert.equal(sources[0].end,1.1)
  voices.stop(.4)
  assert.equal(sources[0].end,.4)
  sources.forEach(s=>s.onended())
  assert.equal(voices.live.size,0)
})
