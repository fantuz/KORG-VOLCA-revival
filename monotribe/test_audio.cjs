'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {render, wav, live, hit:monitorHit, analogDefaults, holds, modulated, gain} = require('./audio.js')

const frame = (index, data={}) => ({index, unit:'a', volume:127, hits:[], notes:[], ...data})
const tone = (data={}) => ({pitch:69, tick:0, gate:24, tie:false, ...data})
const hit = (part, tick=0, level=127) => ({part, tick, level})
const cc = (cc,value,tick=0) => ({cc,value,tick})
const silent = samples => samples.every(x => x === 0)
const rms = samples => Math.sqrt(samples.reduce((sum,x) => sum+x*x,0)/samples.length)
const patch = {a:{wave:'triangle', cutoff:3000, env:'gate'}}

test('a positioned window rounds global ticks once and never stretches simultaneous units', () => {
  const bpm = 137, rate = 44100
  const rows = Array.from({length:32},(_,i) => [frame(i+77),frame(i+77,{unit:'b'})]).flat()
  rows.at(-1).hits = [hit('hat',12)]
  const pcm = render(rows,bpm,rate)
  const at = n => Math.round(n*15*rate/bpm)
  assert.equal(pcm.length,at(32))
  assert.equal(pcm.findIndex(x => x !== 0),at(31.5)+1)
  assert.equal(pcm.at(-1),0)
  assert.equal(render([],120).length,0)
  assert.ok(silent(render([frame(9)],120)))
})

test('a tie carries phase, filter and envelope exactly, including through volume changes', () => {
  const first = frame(0,{notes:[tone()]})
  const play = (volume, tie) => render([first,frame(1,{volume,notes:[tone({tie})]})],120,48000,patch)
  const held = play(127,true)
  assert.deepEqual(held,render([first],60,48000,patch))
  assert.notDeepEqual(held,play(127,false))
  const quiet = play(0,true)
  assert.deepEqual(quiet.slice(0,6001),held.slice(0,6001))
  assert.ok(!silent(quiet.slice(6001,6100)))
  assert.ok(silent(quiet.slice(6144)))
  const soft = play(32,true)
  assert.ok(rms(soft.slice(6200)) < .3*rms(held.slice(6200)))
  const half = render([frame(0,{notes:[tone({tick:12,gate:12})]}),
    frame(1,{notes:[tone({tie:true})]})],120,48000,patch)
  assert.ok(silent(half.slice(0,3000)))
  assert.ok(rms(half.slice(5980,6020)) > .05)
})

test('the gate ends on time and the three VCA shapes, waveforms and filters are audible', () => {
  const play = (wave,env='gate',cutoff=3000) =>
    render([frame(0,{notes:[tone()]})],40,48000,{a:{wave,env,cutoff}})
  const shapes = ['triangle','saw','square']
  const signals = shapes.map(wave => play(wave))
  for (const [i,wave] of shapes.entries()) {
    const flat = signals[i], rise = play(wave,'attack'), fall = play(wave,'decay')
    const early = x => rms(x.slice(0,480))
    const middle = x => rms(x.slice(4800,9600))
    assert.notDeepEqual(flat,signals[(i+1)%3])
    assert.ok(middle(flat) > .1)
    assert.ok(middle(play(wave,'gate',100)) < .1*middle(flat))
    assert.ok(early(rise) < .2*middle(rise))
    assert.ok(early(fall) > 2*middle(fall))
    // Count rising zero crossings in a 100 ms window of A4.
    const crossings = flat.slice(4800,9600).filter((x,j) => x >= 0 && flat[j+4799] < 0)
    assert.equal(crossings.length,44)
  }
  const gated = render([frame(0,{notes:[tone({gate:8})]})],120,48000)
  assert.ok(silent(gated.slice(2000)))
  assert.ok(!silent(gated.slice(1950,2000)))
})

test('all drums retrigger on a roll, decay on rests and stop at linked handoffs', () => {
  const roughness = []
  for (const part of ['kick','snare','hat']) {
    const pad = frame(0,{hits:[hit(part,12)]})
    const solo = render([pad,frame(1)],120,48000)
    const link = render([pad,frame(1,{unit:'b'})],120,48000)
    assert.ok(!silent(solo.slice(6000,6100)))
    assert.ok(silent(link.slice(5999)))
    roughness.push(rms(solo.map((x,i) => x-(solo[i-1] ?? 0)))/rms(solo))
    const roll = render([frame(0,{hits:[0,3,6,9].map(t => hit(part,t))})],120,48000)
    for (const t of [750,1500,2250]) {
      assert.deepEqual(roll.slice(t,t+600),roll.slice(0,600))
      assert.equal(roll[t-1],0)
    }
    const soft = render([frame(0,{hits:[hit(part,12,12)]}),frame(1)],120,48000)
    assert.ok(rms(soft) < .15*rms(solo))
  }
  assert.ok(roughness[0] < .1 && roughness[1] > 1 && roughness[2] > roughness[1])
})

test('the densest paired roll remains finite, reproducible and below full scale', () => {
  const hits = Array.from({length:8},(_,i) =>
    ['kick','snare','hat'].map(part => hit(part,i*3))).flat()
  const notes = [tone({pitch:0,gate:12}),tone({pitch:127,tick:12,gate:12})]
  const rows = Array.from({length:32},(_,i) =>
    ['a','b'].map(unit => frame(i,{unit,hits,notes}))).flat()
  const initial = JSON.stringify(rows)
  const a = render(rows,240,48000)
  assert.ok(a.every(x => Math.abs(x) <= .901))
  assert.ok(rms(a) > .05)
  assert.ok(render(rows,240,8000).every(Number.isFinite))
  assert.deepEqual(a,render(rows,240,48000))
  assert.equal(initial,JSON.stringify(rows))
})

test('WAV export preserves mono timing, signed samples, little-endian sizes and sample rate', () => {
  const bytes = Buffer.from(wav(new Float32Array([-1,-.5,0,.5,1]),48000))
  assert.equal(bytes.length,54)
  assert.equal(bytes.toString('ascii',0,4),'RIFF')
  assert.equal(bytes.toString('ascii',8,16),'WAVEfmt ')
  assert.equal(bytes.toString('ascii',36,40),'data')
  assert.deepEqual([4,16,24,28,40].map(i => bytes.readUInt32LE(i)),[46,16,48000,96000,10])
  assert.deepEqual([20,22,32,34].map(i => bytes.readUInt16LE(i)),[1,1,2,16])
  assert.deepEqual([44,46,48,50,52].map(i => bytes.readInt16LE(i)),[-32768,-16384,0,16384,32767])
})

test('bad timing, orphan ties, overlapping notes and invalid PCM fail before playback', () => {
  for (const rows of [
    [frame(0),frame(64)], [frame(1),frame(0)], [frame(1),frame(1)],
    [frame(0,{notes:[tone({tie:true})]})],
    [frame(0,{notes:[tone(),tone({tick:12,gate:12})]})],
    [frame(0,{hits:[hit('hat',6),hit('hat',3)]})]
  ]) assert.throws(() => render(rows,120),RangeError)
  assert.throws(() => render([frame(0)],0),RangeError)
  assert.throws(() => render([frame(0)],120,Infinity),RangeError)
  assert.throws(() => render([frame(0)],120,44100,{b:{cutoff:NaN}}),RangeError)
  assert.throws(() => wav(new Float32Array([NaN])),RangeError)
})

test('a moving Flux gesture retains the gate, changes pitch, and stops at the recorded tick', () => {
  const flux = (tick,gate,pitch,tie=false) => tone({tick,gate,pitch,tie,flux:true})
  const rows = [
    frame(0,{notes:[flux(3,21,69.5)]}),
    frame(1,{notes:Array.from({length:24},(_,i)=>flux(i,1,69.5,true))}),
    frame(2,{notes:[flux(0,24,81.5,true)]}),
    frame(3,{notes:[flux(0,19,81.5,true)]})
  ]
  const held=render(rows,120,48000,patch)
  assert.ok(silent(held.slice(0,751)))
  assert.ok(silent(held.slice(22750)))
  const cycles = start => held.slice(start,start+4800).filter((x,i)=>x>=0&&held[start+i-1]<0).length
  assert.ok(Math.abs(cycles(6400) - 45.29) < 1)
  assert.ok(Math.abs(cycles(12500) - 90.58) < 1)
  // Splitting a constant ribbon gesture at tick boundaries is transparent.
  rows[1].notes=[flux(0,24,69.5,true)]
  assert.deepEqual(held,render(rows,120,48000,patch))
  rows[2].notes[0].tie=false
  const reset=render(rows,120,48000,patch)
  assert.ok(rms(held.slice(11980,12020)) > 4*rms(reset.slice(11980,12020)))
  assert.deepEqual(held.slice(0,11700),reset.slice(0,11700))
  assert.ok(Math.abs(held[12000]-held[11999])<.03)
})

test('seeded holds follow global musical ticks through rests and positioned windows', () => {
  const cfg = {depth:100,hold:24,target:'pitch',seed:1}
  const row = i => frame(i,{notes:[tone()]})
  const play = (frames,settings={}) => render(frames,120,48000,{a:{...patch.a,...cfg,...settings}})
  const seq=Array.from({length:8},(_,i)=>row(i))
  const first=play(seq)
  assert.deepEqual(first,play(seq))
  assert.notDeepEqual(first,play(seq,{seed:2}))
  assert.deepEqual(play([row(4)]),first.slice(24000,30000))
  assert.deepEqual(play([frame(3),row(4)]).slice(6000),first.slice(24000,30000))
  assert.deepEqual(play([row(2)],{hold:48}),play([row(1)]))
  assert.deepEqual(play(seq,{depth:0}),render(seq,120,48000,patch))
  const short=play([row(0)],{hold:6})
  assert.deepEqual(short.slice(0,1500),first.slice(0,1500))
  assert.notDeepEqual(short,first.slice(0,6000))
  const filtered=play(seq,{target:'filter'}), both=play(seq,{target:'both'})
  assert.notDeepEqual(filtered,both)
  assert.notDeepEqual(first,both)
  const cycles = data=>seq.map((_,i)=>{
    const at=i*6000+240
    return data.slice(at,at+4800).filter((v,j)=>v>=0&&data[at+j-1]<0).length
  })
  assert.ok(cycles(filtered).every(v=>Math.abs(v-44)<=1))
  assert.ok(new Set(cycles(first)).size>3)
  assert.ok(cycles(both).every((v,i)=>Math.abs(v-cycles(first)[i])<=1))
  assert.ok(new Set(seq.map((_,i)=>rms(filtered.slice(i*6000,(i+1)*6000)).toFixed(2))).size>1)
})

test('resonance boosts the cutoff region and drive shapes the signal without altering drum voices', () => {
  const rows=[frame(0,{notes:[tone()]})]
  const play=cfg=>render(rows,120,48000,{a:{...patch.a,cutoff:440,...cfg}})
  assert.deepEqual(play({}),play(analogDefaults))
  assert.ok(rms(play({resonance:85}))>2*rms(play({})))
  assert.ok(rms(play({drive:100}))>1.2*rms(play({})))
  const strong={depth:100,hold:1,seed:65535,target:'both',drive:100,resonance:100}
  const drums=[frame(0,{hits:[hit('kick'),hit('hat')]})]
  assert.deepEqual(render(drums,120),render(drums,120,44100,{a:strong}))
  for(const hold of holds) {
    const high=render(rows,240,8000,{a:{...strong,hold,cutoff:10000}})
    const low=render(rows,40,44100,{a:{...strong,hold,cutoff:100}})
    assert.ok(high.every(x=>Math.abs(x)<.901))
    assert.ok(low.every(x=>Math.abs(x)<.901))
  }
})

test('periodic pitch and filter sweeps repeat in four quarters and survive seeking and ties', () => {
  const rows=Array.from({length:8},(_,i)=>frame(i,{notes:[tone()]}))
  const play=(lfo,target='pitch',opts={},frames=rows,bpm=120)=>
    render(frames,bpm,48000,{a:{...patch.a,cutoff:1350,lfo,target,depth:100,...opts}})
  // Rising zero crossings in the middle 100 ms of the four A4 gates.
  // One held quarter per gate at 120 BPM. Filter sweeps preserve pitch.
  const expected={triangle:[32,63,63,32],saw:[26,37,52,74],sine:[71,71,28,28],square:[88,88,22,22]}
  for(const [lfo,pitches] of Object.entries(expected)){
    const pitch=play(lfo), filter=play(lfo,'filter'), both=play(lfo,'both')
    assert.notDeepEqual(pitch,both)
    assert.notDeepEqual(filter,both)
    for(const pcm of [pitch,filter,both]){
      assert.deepEqual(pcm.slice(0,24000),pcm.slice(24000))
      for(const [i,count] of pitches.entries()){
        const start=i*6000+600
        const crossings=pcm.slice(start,start+4800).filter((x,j)=>x>=0 && pcm[start+j-1]<0)
        assert.ok(Math.abs(crossings.length-(pcm===filter?44:count))<=1,lfo+' quarter '+i)
      }
    }
    assert.deepEqual(pitch,play(lfo,'pitch',{seed:909}))
    assert.deepEqual(both.slice(12000,18000),play(lfo,'both',{},[rows[2]]))
    assert.deepEqual(play(lfo,'both',{depth:0}),play('hold','pitch',{depth:0}))
    const tied=rows.map((_,i)=>frame(i,{notes:[tone({tie:i!==0})]}))
    assert.deepEqual(play(lfo,'both',{},tied),play(lfo,'both',{hold:12},tied.slice(0,4),60))
    const extreme=play(lfo,'both',{hold:1,resonance:100,cutoff:10000},rows,240)
    assert.ok(extreme.every(x=>Math.abs(x)<.901))
  }
})

test('the optional kit retunes, changes tail length and separates kick, snare and metal', () => {
  const roughness=[]
  for(const part of ['kick','snare','hat']){
    const pad=frame(0,{hits:[hit(part)]})
    const rows=[pad,frame(1),frame(2)]
    const play=(drumTune=0,drumDecay=100,drumModel='analog')=>
      render(rows,120,48000,{a:{drumTune,drumDecay,drumModel}})
    const dry=render(rows,120,48000)
    assert.deepEqual(dry,play(12,25,'classic'))
    const solo=play(), up=play(12), down=play(-12)
    assert.notDeepEqual(solo,dry)
    assert.deepEqual(solo,play())
    assert.equal(solo[0],0)
    assert.equal(solo.at(-1),0)
    assert.ok(rms(play(0,200).slice(2400))>rms(play(0,25).slice(2400))*4)
    const rough=x=>rms(x.map((v,i)=>v-(x[i-1]??0)))/rms(x)
    assert.ok(rough(down)<rough(solo) && rough(solo)<rough(up))
    roughness.push(rough(solo))
    if(part==='kick'){
      const rises=(pcm,at)=>pcm.slice(at,at+4800).filter((v,i)=>v>=0&&pcm[at+i-1]<0).length
      assert.ok(rises(solo,0)>rises(solo,4800))
      for(const [pcm,hz] of [[down,24.5],[solo,49],[up,98]])
        assert.ok(Math.abs(rises(pcm,4800)-hz/10)<=1)
    }
    const setting={a:{drumModel:'analog',drumDecay:200}}
    const linked=render([pad,frame(1,{unit:'b'})],120,48000,setting)
    assert.ok(!silent(linked.slice(4800,5400)))
    assert.ok(silent(linked.slice(5999)))
    const roll=render([frame(0,{hits:[hit(part),hit(part,12)]})],120,48000,setting)
    assert.deepEqual(roll.slice(0,3000),roll.slice(3000))
  }
  assert.ok(roughness[0]<.1 && roughness[1]>.4 && roughness[2]>roughness[1])
  const hits=['kick','snare','hat'].map(part=>hit(part))
  const rows=['a','b'].map(unit=>frame(0,{unit,hits}))
  const p={drumModel:'analog',drumDecay:200}
  for(const rate of [8000,192000]){
    const pcm=render(rows,240,rate,{a:{...p,drumTune:-12},b:{...p,drumTune:12}})
    assert.ok(pcm.every(x=>Math.abs(x)<.901))
  }
})

function mockContext(){
  const nodes=[],automated=[]
  const param=()=>({
    value:1,
    setTargetAtTime(...args){automated.push(['target',...args])},
    setValueAtTime(...args){automated.push(['value',...args])},
    linearRampToValueAtTime(...args){automated.push(['linear',...args])}
  })
  const make=()=>{
    const n={
      frequency:param(),detune:param(),playbackRate:param(),Q:param(),gain:param(),
      connect(){},disconnect(){this.removed=true},
      start(t){this.began=t},stop(t){this.ended=t}
    }
    nodes.push(n)
    return n
  }
  const ctx={currentTime:1,state:'running',sampleRate:48000,destination:{},
    createOscillator:make,createGain:make,createBiquadFilter:make,createWaveShaper:make,
    createBufferSource:make,createBuffer:(_,size)=>{
      const data=new Float32Array(size)
      return {getChannelData:()=>data}
    }}
  return {ctx,nodes,automated}
}

test('preview releases before stopping the oscillator, then disconnects the control and sound graph', () => {
  const {ctx,nodes,automated}=mockContext()
  const v=live(ctx,{depth:90,target:'both',hold:12,resonance:75,drive:55},120)
  v.start(69.5)
  const osc=nodes[0],mod=nodes.find(n=>n.loop)
  assert.equal(osc.type,'sawtooth')
  assert.equal(mod.began,osc.began)
  assert.equal(mod.playbackRate.value,128/(48000*.0625))
  ctx.currentTime=1.1
  v.move(81,127)
  assert.deepEqual(automated.slice(-2),[['target',880,1.1,.0015],['target',1,1.1,.003]])
  ctx.currentTime=2
  v.stop()
  assert.deepEqual(automated.at(-1),['linear',0,2.006])
  assert.equal(osc.ended,2.007)
  assert.equal(mod.ended,osc.ended)
  osc.onended()
  const count=automated.length
  v.stop()
  v.move(80)
  assert.ok(nodes.every(n=>n.removed))
  assert.equal(automated.length,count)
})

test('spectral controls share a four-quarter live clock at the selected depth', () => {
  for(const [lfo,values] of Object.entries({
    triangle:[-.5,0,.5,0], saw:[-.5,-.25,0,.25], sine:[0,.5,0,-.5], square:[.5,.5,-.5,-.5]
  })){
    const {ctx,nodes}=mockContext()
    const v=live(ctx,{depth:50,lfo,hold:24,target:'both'},120)
    v.start(69)
    const source=nodes.find(n=>n.loop), samples=source.buffer.getChannelData(0)
    assert.equal(samples.length/source.playbackRate.value/ctx.sampleRate,.5)
    values.forEach((value,i)=>assert.ok(Math.abs(samples[i*samples.length/4]-value)<1e-6))
    v.stop()
    nodes[0].onended()
    assert.ok(nodes.every(n=>n.removed))
  }
})

test('one-shot MIDI hits share rendered drum samples, velocity and cleanup', () => {
  for(const drumModel of ['classic','analog']) for(const part of ['kick','snare','hat']){
    const {ctx,nodes,automated}=mockContext()
    const settings={drumModel,drumTune:4,drumDecay:50}
    monitorHit(ctx,settings,part,0).stop()
    assert.equal(nodes.length,0)
    const first=monitorHit(ctx,settings,part,63)
    const [source,gain]=nodes
    assert.equal(source.began,ctx.currentTime)
    assert.equal(gain.gain.value,.9*63/127)
    const samples=source.buffer.getChannelData(0)
    const pcm=render([frame(0,{hits:[hit(part,0,63)]})],120,48000,{a:settings})
    assert.ok(pcm.slice(0,1200).every((v,i)=>Math.abs(v-.9*Math.tanh(samples[i]*63/127))<1e-6))
    assert.ok(samples.at(-1)===0)
    ctx.currentTime=2
    first.stop()
    assert.deepEqual(automated.at(-1),['linear',0,2.003])
    assert.equal(source.ended,2.004)
    source.onended()
    first.stop()
    const second=monitorHit(ctx,settings,part)
    assert.equal(nodes[2].buffer,source.buffer)
    nodes[2].onended()
    second.stop()
    assert.ok(nodes.every(n=>n.removed))
  }
})

test('individual drum settings preserve neutral kits, compose with tuning and stay independent', () => {
  const parts=['kick','snare','hat']
  for(const drumModel of ['classic','analog']) for(const [i,part] of parts.entries()){
    const play=(params,source=part,kit={})=>render(
      [frame(0,{hits:[hit(source)]}),frame(1),frame(2)],120,48000,
      {a:{drumModel,...kit,drums:params && {[part]:params}}})
    const original=play()
    assert.deepEqual(play({level:100,tune:0,decay:100}),original)
    assert.notDeepEqual(play({tune:12}),original)
    assert.ok(silent(play({level:0})))
    assert.ok(rms(play({level:150}))>1.3*rms(original))
    assert.ok(rms(play({decay:200}).slice(2400))>4*rms(play({decay:25}).slice(2400)))
    const adjacent=parts[(i+1)%3]
    assert.deepEqual(play({tune:12,decay:25,level:0},adjacent),play(undefined,adjacent))
    if(drumModel==='analog'){
      assert.deepEqual(play({tune:-12,decay:50},part,{drumTune:12,drumDecay:200}),original)
      assert.deepEqual(play({tune:6,decay:75},part,{drumTune:-2,drumDecay:160}),
        play(undefined,part,{drumTune:4,drumDecay:120}))
    }
    const settings={drumModel,drums:{[part]:{tune:-5,level:120,decay:64}}}
    const {ctx,nodes}=mockContext()
    monitorHit(ctx,{drumModel,drums:{[part]:{level:0}}},part).stop()
    assert.equal(nodes.length,0)
    monitorHit(ctx,settings,part,127)
    const samples=nodes[0].buffer.getChannelData(0)
    assert.equal(nodes[1].gain.value,.9*1.2)
    const rendered=play(settings.drums[part])
    assert.ok(rendered.slice(0,1200).every((v,i)=>Math.abs(v-.9*Math.tanh(samples[i]*1.2))<1e-6))
    nodes[0].onended()
  }
})

test('CC7 and CC11 scale the receiving unit at the event tick, including drum tails', () => {
  const bpm=137, at=t=>Math.round(t*15*48000/(24*bpm))
  const controls=[cc(7,127,19),cc(11,64,7),cc(7,0,13),cc(7,80),cc(7,42)]
  const initial=structuredClone(controls)
  const play=events=>render([frame(37,{notes:[tone()],hits:[hit('kick')],controls:events}),
    frame(38,{notes:[tone({tie:true})]})],bpm,48000,patch)
  const dry=play(), actual=play(controls)
  const near=(from,to,scale)=>actual.slice(from,to).every((v,i)=>
    Math.abs(v-.9*Math.tanh(Math.atanh(dry[from+i]/.9)*scale))<1e-6)
  assert.equal(gain(),1)
  assert.equal(gain([cc(7,42),cc(11,64)]),42*64/(127*127))
  assert.ok(near(0,at(7)+1,42/127))
  assert.ok(near(at(7)+144,at(13)+1,42*64/(127*127)))
  assert.ok(silent(actual.slice(at(13)+144,at(19)+1)))
  assert.ok(near(at(19)+144,actual.length,64/127))
  assert.ok(rms(actual.slice(at(19)+144))>.01)
  assert.deepEqual(controls,initial)
  assert.deepEqual(play([cc(7,127),cc(11,127)]),dry)
})

test('CC1 and CC74 affect held notes without changing phase, gate or earlier samples', () => {
  const options={...patch.a,target:'pitch',lfo:'square',hold:96}
  const play=(controls,cfg=options)=>render([frame(0,{controls,notes:[tone()]}),
    frame(1,{notes:[tone({tie:true})]})],120,48000,{a:cfg})
  const dry=play(), mod=play([cc(1,127,12)])
  assert.deepEqual(mod.slice(0,3001),dry.slice(0,3001))
  assert.ok(Math.abs(mod[3001]-mod[3000])<.05)
  const crossings=mod.slice(5000,9800).filter((x,i)=>x>=0&&mod[4999+i]<0)
  assert.equal(crossings.length,88)
  const low=play([cc(74,0,12)])
  assert.deepEqual(low.slice(0,3001),dry.slice(0,3001))
  assert.ok(rms(low.slice(5100,8000))<.1*rms(dry.slice(5100,8000)))
  const events=[cc(1,65),cc(74,127),cc(11,127)]
  assert.deepEqual(modulated(options,events),{...options,depth:51,cutoff:10000})
  for(const lfo of ['hold','sine','triangle','saw','square']){
    const p={...options,lfo,target:'both'}
    assert.deepEqual(play(events,p),play([],modulated(p,events)))
    const sweep=play([cc(1,100),cc(74,64,5),cc(1,0,14),cc(1,127,20)],p)
    assert.ok(sweep.every(x=>Math.abs(x)<.901))
    assert.equal(sweep.at(-1),0)
  }
})

test('control state survives long linked handoffs without leaking from A to B', () => {
  const rows=Array.from({length:64},(_,index)=>frame(index,{
    unit:index%16<8?'a':'b',notes:[tone({tie:index%8!==0})],hits:[hit('snare',14)]
  }))
  const settings={a:{...patch.a,lfo:'triangle',target:'both'}}
  const dry=render(rows,120,48000,settings)
  rows[0].controls=[cc(7,84),cc(11,100),cc(1,70),cc(74,65)]
  rows[32].controls=[cc(7,0,12)]
  const linked=render(rows,120,48000,settings)
  const block=(data,i)=>data.slice(i*48000,(i+1)*48000)
  assert.notDeepEqual(block(linked,0),block(dry,0))
  assert.deepEqual(block(linked,0),block(linked,2))
  for(const b of [1,3,5,7])assert.deepEqual(block(linked,b),block(dry,b))
  assert.ok(silent(block(linked,4).slice(3144)))
  assert.ok(silent(block(linked,6)))
  const a=frame(0,{controls:[cc(11,0)],notes:[tone()],hits:[hit('kick')]})
  const b=frame(0,{unit:'b',notes:[tone()],hits:[hit('hat')]})
  assert.deepEqual(render([a,b],120),render([b],120))
  assert.ok(silent(render([frame(0,{unit:'b'}),{...a,index:1}],120)))
})

test('invalid MIDI automation and drum settings fail before any output', () => {
  for(const controls of [null,{},[null],[cc(2,0)],[cc(7,128)],[cc(1,-1)],[cc(74,.5)]]){
    assert.throws(()=>render([frame(0,{controls})],120),RangeError)
    assert.throws(()=>modulated({},controls),RangeError)
    assert.throws(()=>gain(controls),RangeError)
  }
  for(const tick of [24,-1,.25,NaN])
    assert.throws(()=>render([frame(0,{controls:[cc(7,0,tick)]})],120),RangeError)
  for(const drums of [null,[],{tom:{}},{kick:null},{hat:{pan:1}},{snare:{tune:13}},
      {kick:{level:151}},{snare:{level:-1}},{hat:{decay:201}},{kick:{decay:24}},{hat:{level:.5}}]){
    assert.throws(()=>render([frame(0)],120,48000,{a:{drums}}),RangeError)
    assert.throws(()=>monitorHit({},{drums},'kick'),RangeError)
  }
})

test('invalid controls and malformed Flux strokes cannot reach either voice', () => {
  for(const p of [{depth:101},{hold:0},{hold:17},{seed:0},{seed:65536},{target:'invalid'},
                  {lfo:'noise'},{drumModel:'bad'},{drumTune:-13},{drumTune:13},{drumTune:1.5},
                  {drumDecay:24},{drumDecay:201},{drumDecay:50.5},
                  {drive:-1},{resonance:NaN},{depth:3.5}]) {
    assert.throws(()=>render([frame(0)],120,44100,{a:p}),RangeError)
    assert.throws(()=>live({},p),RangeError)
    assert.throws(()=>monitorHit({},p,'kick'),RangeError)
  }
  for(const [part,level] of [['tom',100],['kick',-1],['snare',128],['hat',1.5]])
    assert.throws(()=>monitorHit({},{},part,level),RangeError)
  for(const bad of [{pitch:60.3},{pitch:NaN,flux:true},{pitch:-.5,flux:true},
                    {tick:24,gate:1,flux:true},{tick:10.5,gate:1,flux:true},
                    {flux:true,tie:true},{flux:1}])
    assert.throws(()=>render([frame(0,{notes:[tone(bad)]})],120),RangeError)
  assert.throws(()=>live({},{}).start(127.1),RangeError)
})
