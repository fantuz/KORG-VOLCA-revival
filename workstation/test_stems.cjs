// Run with Node.js and Python 3.10+. No audio device, browser or files required.
'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
require('./project.js')
require('./mix.js')
require('./stems.js')

// Deterministic sample source for spotting a dropped tail or one-frame slip.
// The synthetic envelope releases exactly 100 samples after each gate.
class Node {
  gain={}
  pan={}
  connect(next){this.next=next;return next}
}
globalThis.OfflineAudioContext=class {
  constructor(channels,length,rate){
    assert.equal(channels,2)
    assert.equal(rate,44100)
    this.rate=rate
    this.data=[new Float32Array(length),new Float32Array(length)]
    this.events=[]
  }
  createGain(){return new Node()}
  createStereoPanner(){return new Node()}
  startRendering(){
    for(const e of this.events){
      const level=e.input.gain.value*.25
      const channel=this.data[e.input.next.pan.value===-1?0:1]
      for(let i=e.start;i<Math.min(e.end,channel.length);i++)channel[i]+=level
    }
    return {getChannelData:i=>this.data[i]}
  }
}
globalThis.Voices=class {
  constructor(ctx){this.ctx=ctx}
  hit(input,t,duration){
    const start=Math.round(t*this.ctx.rate)
    this.ctx.events.push({input,start,end:start+Math.round(duration*this.ctx.rate)+100})
  }
  stop(t){
    for(const e of this.ctx.events)e.end=Math.min(e.end,Math.round(t*this.ctx.rate))
  }
}

// A separate implementation checks the central directory, CRCs and RIFF headers.
function inspect(data){
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3')
  const code=`
import io, json, struct, sys, wave, zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    assert z.testzip() is None
    m = json.loads(z.read('manifest.json'))
    assert len(z.namelist()) == len(m['stems']) + 1 + len(m['extras'])
    for stem in m['stems']:
        with wave.open(io.BytesIO(z.read(stem['file']))) as f:
            assert (f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getnframes()) == (2,2,44100,m['frames'])
            if m['mode'] == 'groups' and stem['tracks'] == [0,1,2]:
                at = round(4*240*44100/m['bpm'])
                f.setpos(at)
                m['boundary'] = struct.unpack('<hh',f.readframes(1))
                f.setpos(at+110)
                m['later'] = struct.unpack('<hh',f.readframes(1))
    print(json.dumps(m))
`
  // A blocked synchronous child prevents Node's test timer from firing.
  // Bound it separately and keep the stack at the calling render test.
  return JSON.parse(execFileSync(python,['-c',code],{
    input:data,timeout:30000,killSignal:'SIGKILL',windowsHide:true
  }))
}

function session(){
  const p=Score.make()
  Object.assign(p,{bpm:237,chain:'AAAAA',chaining:true,master:0,name:'Private title'})
  p.meta={artist:'Private artist',notes:'Private notes'}
  Object.assign(p.mix[0],{level:100,pan:-100})
  p.mix[1].mute=true
  p.scenes[0][1].steps[0].note=40
  for(const index of [0,15])Object.assign(p.scenes[0][0].steps[index],{note:48,gate:6})
  return p
}

test('six dry groups retain tails at block boundaries without master gain or metadata',async t=>{
  const p=session(),progress=[]
  globalThis.DawSession={files:()=>[{name:'example.txt',bytes:'auxiliary file'}]}
  t.after(()=>delete globalThis.DawSession)
  const blob=await StudioStems.render(p,'groups',1,5,{onProgress:r=>{
    progress.push(r)
    p.mix[0].level=0 // A live edit must leave the existing render untouched.
    p.bpm=40
  }})
  assert.equal(blob.type,'application/zip')
  const data=Buffer.from(await blob.arrayBuffer())
  assert.equal(data.includes('Private'),false)
  const m=inspect(data)
  assert.equal(m.format,'volca-revival/stems-1')
  assert.equal(m.bpm,237)
  assert.equal(m.frames,Math.round(5*240*44100/237)+44100)
  assert.equal(m.tailFrames,44100)
  assert.deepEqual(m.stems.map(s=>s.name),Score.groups)
  assert.deepEqual(m.extras,['example.txt'])
  assert.deepEqual(m.boundary,[16384,0])
  assert.deepEqual(m.later,[8192,0])
  assert.equal(m.stems[0].peak,.5)
  assert.equal(m.stems[0].clipped,0)
  assert.ok(m.stems.slice(1).every(s=>s.peak===0))
  assert.equal(progress.length,12)
  assert.deepEqual(progress.at(-1),{total:12,done:12,index:6,count:6,name:'Volca Kick'})
})

test('a clipped group reports the peak and number of saturated channel samples',async()=>{
  const p=session()
  for(let i=12;i<22;i++){
    p.mix[i].level=100
    p.scenes[0][i].steps[0].velocity=127
  }
  const m=inspect(Buffer.from(await (await StudioStems.render(p,'groups',1,5)).arrayBuffer()))
  const beats=m.stems[4]
  assert.equal(beats.peak,2.5)
  assert.equal(beats.clipped,5*(Math.round(12*60*44100/(96*p.bpm))+100))
})

test('different scenes cut previous voices, while selected bars retain their loop phase',async()=>{
  const p=session()
  p.chain='AAAAB'
  const steps=StudioMix.timeline(p,3,5)
  assert.equal(steps[0].position,32)
  assert.equal(steps[0].cut,32)
  assert.equal(steps[32].position,0)
  const m=inspect(Buffer.from(await (await StudioStems.render(p,'groups',1,5)).arrayBuffer()))
  assert.deepEqual(m.boundary,[0,0])
  assert.deepEqual(m.later,[0,0])
})

test('23 separately named files stream sequentially, including silent lanes',async()=>{
  const chunks=[]
  let closed=false
  const writable={
    async write(data){assert.ok(!closed);chunks.push(Buffer.from(data))},
    async close(){closed=true}
  }
  assert.equal(await StudioStems.render(session(),'parts',2,2,{writable}),null)
  assert.ok(closed)
  const m=inspect(Buffer.concat(chunks))
  assert.equal(m.stems.length,23)
  assert.equal(m.stems[0].file,'01-Volca-Bass-VCO-1.wav')
  assert.equal(m.stems[22].file,'23-Volca-Kick-Bass-drum.wav')
  assert.equal(m.stems[1].peak,0)
  assert.equal(new Set(m.stems.map(s=>s.file)).size,23)
  assert.deepEqual(m.stems.flatMap(s=>s.tracks),Array.from(Score.tracks.keys()))
})

test('cancel or write failure aborts the stream without finalizing a partial ZIP',async()=>{
  const controller=new AbortController()
  let aborted=0,closed=0
  const writable={write(){},close(){closed++},abort(){aborted++}}
  await assert.rejects(StudioStems.render(session(),'groups',1,5,{
    writable,signal:controller.signal,onProgress:()=>controller.abort()
  }),{name:'AbortError'})
  writable.write=()=>{throw Error('disk full')}
  await assert.rejects(StudioStems.render(session(),'groups',1,1,{writable}),/disk full/)
  assert.equal(aborted,2)
  assert.equal(closed,0)
})

test('range checks, bulk sizing, duplicate paths and unsafe session names',async t=>{
  const p=session()
  assert.throws(()=>StudioStems.estimate(p,'parts',0,1))
  assert.throws(()=>StudioStems.estimate(p,'tracks',1,2))
  assert.throws(()=>StudioStems.estimate(p,'groups',2,1))
  Object.assign(p,{chain:'A'.repeat(256),bpm:40})
  const estimate=StudioStems.estimate(p,'parts',1,256)
  assert.equal(estimate.seconds,1537)
  assert.ok(estimate.bytes>2**32&&estimate.requiresStream)
  await assert.rejects(StudioStems.render(p,'parts',1,256),/direct saving/)
  await assert.rejects(StudioMix.render(p,-1,1,256),/120 seconds/)
  t.after(()=>delete globalThis.DawSession)
  for(const name of ['../note.xml','C:/note.xml','01-Volca-Bass.wav','CON.txt']){
    globalThis.DawSession={files:()=>[{name,bytes:'unsafe'}]}
    await assert.rejects(StudioStems.render(session(),'groups',1,1),/filename/)
  }
})
