// Test graph routing and scheduling without opening an audio device.
const assert = require('node:assert/strict')
const test = require('node:test')
require('./sound.js')
require('./project.js')
require('./latency.js')

class Param {
  events = []
  setValueAtTime(value, at) {
    assert.ok(Number.isFinite(value) && Number.isFinite(at) && at >= 0)
    assert.ok(at >= (this.events.at(-1)?.at ?? 0))
    this.events.push({value, at})
  }
  linearRampToValueAtTime(value, at) { this.setValueAtTime(value, at) }
  exponentialRampToValueAtTime(value, at) {
    assert.ok(value > 0 && this.events.at(-1).value > 0)
    this.setValueAtTime(value, at)
  }
  cancelScheduledValues(at) { this.events = this.events.filter(e => e.at < at) }
}

class Node {
  connect(target) { this.target = target }
  disconnect() { this.target = null }
  start(t) { this.startAt = t }
  stop(t) {
    assert.ok(this.startAt >= 0 && t >= 0)
    this.endAt = t
  }
}

const ctx = {
  currentTime: 0,
  sampleRate: 48000,
  createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
  createOscillator: () => Object.assign(new Node(), {frequency:new Param()}),
  createBufferSource: () => new Node(),
  createWaveShaper: () => new Node(),
  createBiquadFilter: () => Object.assign(new Node(), {frequency:new Param(), Q:new Param()}),
  createGain: () => Object.assign(new Node(), {gain:new Param()})
}

const master = new Node(), track = new Node()
const voices = new Voices(ctx, master)
const timbres = new Set(Score.tracks.map(track => track.type))
for (const timbre of timbres) {
  for (const n of [0, 127]) {
    voices.hit(track, 1, .01, n, 127, timbre, {cutoff:n, color:n, decay:n, slideFrom:127-n})
    const [note] = voices.live
    assert.equal(note.bus.target, track)
    assert.ok(note.sources.length)
    for (const node of note.sources) {
      assert.equal(node.startAt, 1)
      assert.ok(node.endAt > 1 && node.endAt < 2)
      node.onended()
      assert.equal(node.target, null)
    }
    assert.equal(note.bus.target, null)
    assert.equal(voices.live.size, 0)
  }
}

// Verify drum differences using scheduled envelopes, without playing audio.
function inspect(timbre, seconds=.12, pitch=36) {
  voices.hit(track, 0, seconds, pitch, 100, timbre)
  const [note] = voices.live
  const {end, sources} = note
  const frequency = sources[0].frequency?.events.at(-1)?.value
  const envelope = sources[0].target.gain.events
  for (const node of sources) node.onended()
  return {end, frequency, envelope}
}
const low = inspect('kick_bass', .06, 36)
const high = inspect('kick_bass', .06, 48)
assert.equal(high.frequency, low.frequency*2)
assert.ok(inspect('kick_bass', .3).end > low.end)
assert.ok(inspect('low_tom', .12, 43).frequency < inspect('high_tom', .12, 50).frequency)
assert.ok(inspect('closed_hat').end < inspect('open_hat').end)
assert.ok(inspect('open_hat').end < inspect('crash').end)
assert.ok(inspect('agogo').end > inspect('claves').end)
assert.equal(inspect('clap').envelope.filter(e=>e.value>=.3).length,4)

voices.hit(track, 0, .1, 48, 0, 'bass')
assert.equal(voices.live.size, 0)
voices.hit(track, 0, .5, 48, 120, 'bass', {slideFrom:36})
voices.hit(track, 2, .5, 60, 110, 'keys')
const [active, queued] = voices.live
const [from, to] = active.sources[0].frequency.events
assert.equal(to.value, 2 * from.value)
ctx.currentTime = .05
voices.stop(.12)
voices.stop(.3)  // A later stop must never extend any tail.
assert.equal(voices.live.size, 1)
assert.equal(queued.bus.target, null)
assert.ok(queued.sources.every(s => !s.target && !s.onended && s.endAt < s.startAt))
assert.ok(active.sources.every(s => s.endAt === .12))
voices.stop()
assert.ok(active.end < .12)
assert.deepEqual(active.bus.gain.events.at(-1), {value:0, at:active.end})
for (const node of active.sources) node.onended()
assert.equal(voices.live.size, 0)
console.log(timbres.size+' timbres passed routing, envelope, glide, cancellation and cleanup checks')

function alternate(voice, type, pitch, controls={}, velocity=100, seconds=.12) {
  const engine = new Voices(ctx, master, voices.noise)
  engine.hit(track, .1, seconds, pitch, velocity, type, {voice, ...controls})
  const [note] = engine.live
  return {...note,engine}
}

test('additional timbres schedule finite envelopes and clean up at both MIDI limits', () => {
  for (const {type,drum} of Score.tracks) {
    for (const voice of drum ? ['drum'] : ['fm','fm2','nubass']) {
      for (const n of [0,127]) {
        const {sources,bus,engine,end} = alternate(voice,type,n,
          {cutoff:n,color:n,decay:n,slideFrom:127-n},127,.002)
        assert.ok(sources.length > 0)
        assert.equal(bus.target,track)
        assert.ok(end > .102 && end < 1.102,'Voices fit in the dry-block tail')
        for (const source of sources) {
          assert.equal(source.startAt,.1)
          assert.equal(source.endAt,end)
          assert.ok((source.frequency?.events||[]).every(e=>e.value>0 && e.value<=ctx.sampleRate*.46))
          source.onended()
        }
        assert.equal(bus.target,null)
        assert.equal(engine.live.size,0)
      }
    }
  }
})

test('FM operators respond to velocity and glide with the carrier', () => {
  for (const voice of ['fm','fm2']) {
    const operators = velocity => alternate(voice,'bass',60,{slideFrom:48},velocity).sources
    const soft = operators(36), hard = operators(120)
    const [carrier,...others] = hard
    const modulators = others.filter(node=>node.target.target===carrier.frequency)
    assert.equal(modulators.length,2)
    assert.equal(hard.length,voice==='fm'?3:4)
    for (const osc of hard) {
      const [from,to]=osc.frequency.events
      assert.equal(to.value,2*from.value)
    }
    for (const mod of modulators) {
      const [zero,depth,tail]=mod.target.gain.events
      assert.equal(zero.value,0)
      assert.ok(depth.value>soft[hard.indexOf(mod)].target.gain.events[1].value)
      assert.ok(depth.value>tail.value && tail.value>0)
    }
  }
})

test('hat and crash partials share one envelope per hit and keep separate noise and stop control',()=>{
  for(const timbre of ['closed_hat','open_hat','crash']){
    const first=alternate(undefined,timbre,64)
    const [noise,...tones]=first.sources
    assert.equal(tones.length,3)
    assert.equal(new Set(tones.map(t=>t.frequency.events[0].value)).size,3)
    assert.ok(tones.every(t=>t.target===tones[0].target&&t.endAt===first.end))
    assert.equal(tones[0].target.gain.events.length,4)
    assert.notEqual(noise.target,tones[0].target)
    const second=alternate(undefined,timbre,64)
    assert.notEqual(second.sources[1].target,tones[0].target)
    first.engine.stop()
    assert.ok(first.sources.every(t=>!t.target))
    assert.ok(second.sources.every(t=>t.target))
    second.engine.stop()
  }
})

test('NuBass filter, saturation and suboscillator follow the tone controls', () => {
  const a=alternate('nubass','synth',45,{cutoff:25,color:0,decay:0})
  const b=alternate('nubass','synth',45,{cutoff:90,color:127,decay:127})
  const sweep=a.sources[0].target.target, bright=b.sources[0].target.target
  assert.equal(sweep.type,'lowpass')
  assert.ok(sweep.frequency.events[0].value>sweep.frequency.events[1].value)
  assert.ok(sweep.frequency.events[0].value<bright.frequency.events[0].value)
  assert.ok(sweep.Q.value<bright.Q.value && a.end<b.end)
  assert.equal(sweep.target.target,a.bus)
  const curve=sweep.target.curve
  assert.ok(curve[0]===-curve.at(-1) && curve[256]===0 && curve.at(-1)<.2)
  assert.equal(a.sources[0].frequency.events[0].value,2*a.sources[1].frequency.events[0].value)
})

test('Drum resonance varies with lane and queued voices release every source on Stop', () => {
  const roots=new Set()
  for (const {type,pitch} of Score.tracks.slice(12,22)) {
    const {sources,bus,engine}=alternate('drum',type,pitch)
    assert.equal(sources.length,4)
    roots.add(sources[0].frequency.events.at(-1).value)
    assert.equal(sources[3].buffer,voices.noise)
    engine.stop()
    assert.equal(engine.live.size,0)
    assert.ok(sources.every(source=>!source.target && !source.onended))
    assert.equal(bus.target,null)
  }
  assert.equal(roots.size,10)
})

test('an overdue gate keeps its attack and duration without moving the following beat',()=>{
  const audio={...ctx,currentTime:1.072}
  const engine=new Voices(audio,master,voices.noise)
  const play=when=>engine.hit(track,when,.01,36,122,'bass',{decay:0})
  assert.equal(play(1),audio.currentTime)
  assert.equal(play(1.125),1.125)
  const [late,next]=engine.live
  assert.ok(Math.abs(late.end-late.t-.035)<1e-9)
  for(const source of late.sources){
    assert.equal(source.startAt,late.t)
    assert.equal(source.target.gain.events[0].at,late.t)
    assert.equal(source.endAt,late.end)
  }
  audio.currentTime+=.002
  engine.stop()
  assert.equal(next.bus.target,null)
  assert.ok(late.end<1.080)
  for(const source of late.sources)source.onended()
  assert.equal(engine.live.size,0)
})

test('a same-clock restart preserves only the tagged opening for one lead, then explicit Stop still wins',()=>{
  const audio={...ctx,currentTime:1}
  const engine=new Voices(audio,master,voices.noise)
  const opening={}
  const add=tag=>engine.hit(track,.75,.5,36,122,'bass',{opening:tag})
  add(opening)
  add(undefined) // Pad at the same time with the same pitch.
  add({}) // A previous playback, also with the same pitch.
  const [first,pad,prior]=engine.live
  const starts=first.sources.map(node=>node.startAt)
  assert.deepEqual(engine.stop(1,opening,.012),{startMs:1000,stopMs:1000,action:'kept'})
  assert.deepEqual([...engine.live],[first])
  assert.equal(pad.bus.target,null)
  assert.equal(prior.bus.target,null)
  assert.deepEqual(first.sources.map(node=>node.startAt),starts)
  assert.ok(first.sources.every(node=>node.endAt===1.012))
  engine.stop()
  assert.equal(engine.live.size,0)
  assert.equal(first.bus.target,null)
})

test('archived sparse replays keep the original timing and distinguish the benchmark from production',()=>{
  const marker=require('./sparse-probe-2.19.json')
  const editor=require('./opening-restart-2.19.json')
  assert.equal(marker.length,14)
  assert.equal(editor.length,18)
  for(const edition of ['2.18','2.19']){
    const rows=marker.filter(r=>r.edition.endsWith(edition))
    assert.equal(rows.length,7)
    for(const delay of ['before','during']){
      const controls=rows.filter(r=>r.delay===delay)
      assert.deepEqual(controls.map(r=>r.control),['normal','retain','advance'])
      assert.deepEqual(controls.map(r=>r.attacks),[edition==='2.18'?5:6,6,6])
      const [r,,later]=controls
      assert.equal(r.restarts,1)
      assert.equal(r.first.shiftMs,237.224)
      assert.equal(r.stopMinusStartMs,0)
      assert.equal(r.second.dueMs,423.224)
      if(edition==='2.19'){
        assert.equal(r.openingRestart.action,'kept')
        assert.equal(r.openingRestart.startMs,r.openingRestart.stopMs)
        assert.equal(later.openingRestart.action,'started')
        assert.ok(later.openingRestart.stopMs>later.openingRestart.startMs)
      }
    }
    const trials=editor.filter(r=>r.edition.endsWith(edition))
    assert.equal(trials.length,9)
    assert.deepEqual(trials.filter(t=>t.onsetMs!==null).map(t=>t.scenario),
      edition==='2.19'?['rest','retrigger']:['retrigger'])
    assert.equal(trials.find(t=>t.scenario==='rest').calls,1)
    assert.deepEqual(trials.find(t=>t.scenario==='midi').midi,[9,8,'clear',8])
  }
})

test('only the local Live opening is eligible, and it must still be local at restart',()=>{
  const song=Score.make()
  const pos=Score.cursor(song)
  const engine={stop:(now,first,lead)=>({now,first:!!first,lead})}
  const local={mode:'internal',buses:[]}
  const inputs=[{input:{}},{output:{}},{buses:[{}]},{mode:'send'},{mode:'follow'},{notes:true}]
  const run=(mode,atStart,atStop,writing=false)=>{
    const t=new StudioTiming()
    t.select(mode)
    t.begin({},song,pos,atStart)
    t.observeStep(.024,0)
    const tag=t.openingTag
    t.observeVoice(.024,.261)
    assert.equal(t.observeStep(.149,.261),true)
    assert.equal(t.openingTag,undefined)
    t.stopForRestart(engine,.261,song,{...pos,step:1,position:1},atStop,writing)
    assert.equal(t.openingTag,undefined)
    return {tag:!!tag,lead:t.openingStep.restart?.lead}
  }
  assert.deepEqual(run('live',local,local),{tag:true,lead:.012})
  for(const changes of inputs){
    const routed={...local,...changes}
    assert.deepEqual(run('live',routed,local),{tag:false,lead:undefined})
    assert.deepEqual(run('live',local,routed),{tag:true,lead:0})
  }
  assert.deepEqual(run('live',local,local,true),{tag:true,lead:0})
  for(const mode of ['balanced','stage'])
    assert.deepEqual(run(mode,local,local),{tag:false,lead:undefined})
})

test('a cold build crossing the gate gets at most one retry and Stop sees only one graph',()=>{
  const oscillators=[]
  const audio={...ctx,currentTime:1,createOscillator(){
    if(oscillators.length===0||oscillators.length===2)this.currentTime+=.081
    const osc=ctx.createOscillator()
    oscillators.push(osc)
    return osc
  }}
  const engine=new Voices(audio,master,voices.noise)
  const start=engine.hit(track,1.024,.01,36,122,'bass',{decay:0})
  assert.equal(start,1.081)
  assert.equal(oscillators.length,4)
  assert.ok(oscillators.slice(0,2).every(osc=>osc.startAt===undefined))
  assert.ok(oscillators.slice(2).every(osc=>osc.startAt===start))
  assert.equal(engine.live.size,1)
  for(const osc of oscillators.slice(2))osc.onended()
  assert.equal(engine.live.size,0)
})

test('cell removal discards queued parts of a roll or chord without cutting sounding ties, pads or adjacent lanes',()=>{
  const audio={...ctx,currentTime:1}
  const engine=new Voices(audio,master,voices.noise)
  const play=(time,origin,type='synth')=>engine.hit(track,time,.75,48,100,type,{origin})
  play(1,'0:4:0') // tie already sounding
  play(1.25,'0:4:0') // exactly on the current audio clock reading
  play(1.5,'0:4:1')
  play(1.5,'1:4:0')
  play(1.5,'0:5:0')
  play(1.5,undefined)
  const keep=[...engine.live]
  for(const offset of [0,.05,.1])play(1.5+offset,'0:4:0','kick')
  for(let i=0;i<3;i++)play(1.5,'0:4:0','keys')
  audio.currentTime=1.25
  const remove=[...engine.live].slice(keep.length)
  engine.cancelCell(undefined)
  assert.equal(engine.live.size,12)
  engine.cancelCell('0:4:0')
  engine.cancelCell('0:4:0')
  assert.deepEqual([...engine.live],keep)
  for(const note of remove){
    assert.equal(note.bus.target,null)
    for(const source of note.sources){
      assert.equal(source.endAt,1.25)
      assert.equal(source.target,null)
      assert.equal(source.onended,null)
    }
  }
  for(const note of keep){
    assert.equal(note.bus.target,track)
    assert.ok(note.end>1.75)
    for(const source of note.sources)source.onended()
  }
  assert.equal(engine.live.size,0)
})


test('single Bass stock stays disconnected until its one tagged Live attack',()=>{
  const engine=new Voices(ctx)
  engine.prepareBass()
  const bank=engine.bassReserve
  const nodes=[...bank.gains,...bank.filters,...Array.from(bank.tones.values()).flat()]
  assert.equal(new Set(nodes).size,6)
  assert.ok(nodes.every(n=>n.target===undefined&&n.startAt===undefined))
  engine.prepareBass()
  engine.hit(track,1,.05,36,104,'bass')
  assert.equal(engine.bassReserve,bank)
  engine.hit(track,1.25,.05,36,104,'bass',{opening:{}})
  const [manual,tagged]=engine.live
  assert.equal(engine.bassReserve,null)
  assert.equal(bank.gains.length+bank.filters.length,0)
  assert.ok(!nodes.includes(manual.bus)&&nodes.includes(tagged.bus))
  assert.ok(tagged.sources.every(n=>nodes.includes(n)&&n.startAt===1.25))
  const limited=new Voices({...ctx,createOscillator(){throw Error('no allocation')}})
  limited.prepareBass()
  assert.equal(limited.bassReserve,undefined)
  assert.equal(limited.live.size,0)
})

test('opening stock is disconnected, single-use, bounded and specific to a context',()=>{
  const engine=new Voices(ctx),unrelated=new Voices(ctx)
  engine.prepareOpening()
  const bank=engine.reserve,stock=()=>[...bank.gains,...bank.filters,...Array.from(bank.tones.values()).flat()]
  const nodes=stock()
  assert.equal(nodes.length,77)
  assert.equal(new Set(nodes).size,nodes.length)
  assert.equal(unrelated.reserve,undefined)
  assert.ok(nodes.every(n=>n.target===undefined&&n.startAt===undefined))
  for(let i=0;i<28;i++)engine.hit(track,1,.05,36,104,'kick_bass')
  const notes=Array.from(engine.live)
  assert.equal(notes.length,28)
  assert.equal(new Set(notes.map(n=>n.bus)).size,28)
  assert.equal(bank.gains.length,0)
  assert.ok(!stock().includes(notes[0].bus)&&nodes.includes(notes[0].bus))
  assert.ok(notes.every(n=>n.sources.every(s=>s.startAt===1)))
  engine.prepareOpening()
  assert.equal(engine.reserve,bank)
  assert.equal(bank.gains.length,0)
  const limited=new Voices({...ctx,createOscillator(){throw Error('unavailable')}})
  limited.prepareOpening()
  assert.equal(limited.reserve,undefined)
  assert.equal(limited.live.size,0)
})
