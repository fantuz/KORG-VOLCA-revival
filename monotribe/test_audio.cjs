'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {render, wav, live, analogDefaults, holds} = require('./audio.js')

const frame = (index, data={}) => ({index, unit:'a', volume:127, hits:[], notes:[], ...data})
const tone = (data={}) => ({pitch:69, tick:0, gate:24, tie:false, ...data})
const hit = (part, tick=0, level=127) => ({part, tick, level})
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

test('preview releases before stopping the oscillator, then disconnects the control and sound graph', () => {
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
    createBufferSource:make,createBuffer:(_,size)=>({getChannelData:()=>new Float32Array(size)})}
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

test('invalid controls and malformed Flux strokes cannot reach either voice', () => {
  for(const p of [{depth:101},{hold:0},{hold:17},{seed:0},{seed:65536},{target:'invalid'},
                  {drive:-1},{resonance:NaN},{depth:3.5}]) {
    assert.throws(()=>render([frame(0)],120,44100,{a:p}),RangeError)
    assert.throws(()=>live({},p),RangeError)
  }
  for(const bad of [{pitch:60.3},{pitch:NaN,flux:true},{pitch:-.5,flux:true},
                    {tick:24,gate:1,flux:true},{tick:10.5,gate:1,flux:true},
                    {flux:true,tie:true},{flux:1}])
    assert.throws(()=>render([frame(0,{notes:[tone(bad)]})],120),RangeError)
  assert.throws(()=>live({},{}).start(127.1),RangeError)
})
