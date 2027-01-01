'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
require('./project');require('./midi');require('./solo_playback');require('./solo_transport')
const T=RackTape
const strip=slot=>({slot,channel:[1,2,10,3,4,5,6,7,8][slot],velocity:98,
  patch:slot===4?FMSolo.preset(0):{...T.voice(slot).defaults}})
const on=(note=48,key='m48')=>({type:'on',note,key,velocity:87,midi:true})
function example(ids=[0,3]){
  let now=4000,result
  const r=T.recorder(t=>result=t,()=>now),rows=ids.map(strip)
  r.arm(rows,120);now+=800;r.event(3,on(36))
  now+=3.142;r.event(3,{type:'set',id:'accent',value:91})
  now+=10;r.event(3,on(42))
  for(const i of ids)if(i!==3)r.event(i,on(i===2?36:48))
  now+=155
  for(const i of ids)r.event(i,{type:'off',key:'m48'})
  now+=1500;r.stop()
  return result
}
test('All nine strips share the first accepted attack, not the time of arming',async()=>{
  const take=example(T.ids.map((_,i)=>i))
  assert.equal(take.duration,1668142)
  assert.equal(take.tracks[0].events[0].at,13142)
  assert.equal(take.tracks[3].events[1].at,3142)
  assert.equal(take.tracks[3].patch.accent,38)
  for(const row of take.tracks){
    if(row.slot===4)continue
    const pcm=await T.render(T.extract(take,row.slot),24000)
    assert.ok(pcm.every(Number.isFinite)&&pcm.some(x=>Math.abs(x)>.001),T.names[row.slot])
    assert.ok(!pcm.slice(0,Math.round(row.events[0].at*.024)).some(Boolean))
  }
  const bytes=T.midi(take)
  assert.deepEqual([...bytes.slice(8,14)],[0,1,0,10,3,192])
  assert.ok(Buffer.from(bytes).includes(Buffer.from([178,49,MidiDesk.spec('kick',KickVoice).position('accent',91)])))
  assert.ok(!JSON.stringify(take).includes('port'))
})
test('Disarm, interruption, empty, max duration and density keep complete events',()=>{
  let ms=0,t
  const r=T.recorder(result=>t=result,()=>ms)
  r.arm([strip(3)],90);r.event(2,on());r.event(3,{type:'clear'});r.stop();assert.equal(t,null)
  r.arm([strip(3)],90);r.event(3,on());ms=70;r.stop('audio');assert.equal(t.reason,'audio')
  r.arm([strip(3)],90);r.event(3,on());ms+=120001;r.poll()
  assert.equal(t.reason,'limit');assert.equal(t.duration,T.limit)
  r.arm([strip(3)],90)
  for(let i=0;i<17000;i++)r.event(3,on())
  assert.equal(t.reason,'capacity');assert.equal(t.tracks[0].events.length,16384)
  assert.doesNotThrow(()=>T.midi(t))
})
test('Reject malformed tracks, patch, channel, event order and parameters without mutating the take',()=>{
  const t=example([3]),old=structuredClone(t)
  for(const corrupt of [q=>q.tracks.push(q.tracks[0]),q=>q.duration=1,q=>q.tracks[0].slot=9,
    q=>q.tracks[0].patch.bend=-1,q=>q.tracks[0].channel=0,q=>q.tracks[0].events[1].at=-1,
    q=>q.tracks[0].events[1].id='constructor',q=>q.tracks[0].events[0].velocity=0,
    q=>q.tracks[0].events[1].value=101,q=>q.tracks[0].events[0].port='unexpected']){
    const q=structuredClone(t);corrupt(q);assert.throws(()=>T.validate(q))
  }
  const copy=T.edit(t,3,1,{id:'pitch',at:22,value:73})
  assert.equal(copy.tracks[0].events[1].value,73)
  assert.equal(T.edit(copy,3,1,null).tracks[0].events.length,t.tracks[0].events.length-1)
  assert.throws(()=>T.edit(t,3,-1,null))
  assert.deepEqual(t,old)
})
test('Kick doubles and motion survive project MIDI. A cell edit overrides only that step',()=>{
  const p=Score.make(),t=example()
  p.rackRecording=t;p.timing=[{bar:1,tick:0,meter:'3/4',us:500000},{bar:1,tick:96,us:400000}]
  KickCapture.place(p,t,0)
  assert.equal(p.scenes[0][22].length,12)
  assert.equal(Score.playEvents(p,0,22,0).length,2)
  assert.equal(Score.playEvents(p,0,22,0)[0].velocity,87)
  const file=MidiFile.decode(MidiFile.encode(p))
  assert.equal(file.embedded,true);assert.deepEqual(file.project,p)
  p.scenes[0][22].steps[0].note=24
  assert.deepEqual(Score.playEvents(p,0,22,0).map(n=>n.note),[24])
  p.scenes[0][22].steps[0].note=36
  assert.equal(Score.playEvents(p,0,22,0).length,2)
  p.kickSolo.events[0].note=183
  assert.throws(()=>Score.validate(p))
})
test('Native Kick packets schedule hits at sample offsets, chase automation on seek, and skip other scenes',()=>{
  const p=Score.make()
  KickCapture.place(p,example([3]),0)
  const seq=new SoloTransport.KickSequence(48000)
  const packet=(scene,position,chase)=>seq.step(p,{scene,position},0,t=>t/192,chase)
  const a=packet(0,0,true)
  assert.equal(a.events.filter(e=>e.note).length,2)
  assert.equal(a.events[1].frame,151)
  assert.equal(packet(0,1,true).reset.accent,91)
  assert.equal(packet(1,0,true).reset.accent,38)
  assert.equal(SoloTransport.owns(p,22),true)
  const track=new SoloTransport.Track(48000,p,true,'kick'),out=new Float32Array(6000)
  track.kernel.queue.push(a);track.kernel.render([out],0)
  assert.ok(out.every(Number.isFinite)&&out.some(x=>x>.04))
  assert.match(SoloTransport.code(),/class KickPlayer/)
})
test('Repeated scenes inherit project timing and FM capture follows the loop across internal changes',()=>{
  const p=Score.make()
  Object.assign(p,{chaining:true,chain:'ABA',timing:[{bar:1,tick:0,meter:'3/4',us:500000},
    {bar:2,tick:0,meter:'7/8',us:600000},{bar:3,tick:96,us:300000}]})
  const original=structuredClone(p)
  assert.equal(KickCapture.range(p,0).seconds,1.5)
  const {time,seconds,meter}=KickCapture.range(p,0,185,3)
  assert.equal(meter,'7/8');assert.equal(seconds,1.35);assert.equal(time.tickAt(.6),96)
  assert.deepEqual(p,original)
  let now=0,take
  const r=FMCapture.recorder(t=>take=t,()=>now)
  r.arm(120,2,FMSolo.preset(0),false,time)
  const first=r.down(60,100,100,1);now=600;r.end(first)
  now=1350;r.down(62,92,80,1);now=2701;r.poll()
  assert.equal(take.notes[0].end,571429);assert.equal(take.notes[1].at,2000000)
  assert.equal(take.reason,'limit')
})
test('Compare only supported evidence. Missing legacy counters are unknown, silence is measured',()=>{
  const meta={model:'nubass',unit:'Unit A',kit:'OUT',firmware:'1.07',port:'One'}
  const a=MidiDesk.fingerprint(meta),b=MidiDesk.fingerprint(meta)
  a.add([177,43,30]);b.add([177,43,90]);b.add([254]);b.add([242,20,1])
  const diff=MidiDesk.compare(a.report,b.report)
  assert.deepEqual(new Set(diff.changes.map(c=>c.key)),new Set(['activeSense','position','Ch 2 CC 43']))
  delete a.report.activeSense;delete a.report.position
  assert.equal(MidiDesk.compare(a.report,b.report).changes[0].before,'unreported')
  assert.throws(()=>MidiDesk.observation({...a.report,activeSense:-1}))
  assert.throws(()=>MidiDesk.observation({...a.report,channels:{1:{notes:1}}}))
})
test('Dry comparison measures a single known test oscillator, excludes silence and reports sparse tails',()=>{
  const x=Float32Array.from({length:22050},(_,i)=>i<7000?Math.sin(2*Math.PI*100*i/44100):0)
  assert.deepEqual(T.sweep(x,44100),[100,100,null])
  assert.throws(()=>T.sweep(new Float32Array(500),44100))
})
test('NuBass and Drum validate their own patches, expose the selected controller blocks and stop cleanly',()=>{
  for(const [v,name,cc,ctl] of [[NuVoice,'nubass',43,'cutoff'],[DrumVoice,'drum',108,'send6']]){
    const file={format:'volca-'+name+'-voice/1',patch:{...v.defaults}}
    assert.deepEqual(v.read(file),v.defaults)
    assert.throws(()=>v.read({...file,patch:{...file.patch,foo:93}}))
    assert.equal(v.mapping[cc],ctl)
    const engine=new v.Engine(48000,file.patch),out=new Float32Array(4800)
    engine.command({note:42,pad:0,velocity:95,trigger:true});engine.render(out)
    assert.ok(out.some(Boolean));engine.command({panic:true});engine.render(out)
    assert.ok(!out.some(Boolean))
  }
})
