// Test graph routing and scheduling without opening an audio device.
const assert = require('node:assert/strict')
require('./sound.js')
require('./project.js')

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
