// A listening model for the panel sequencer. All timing comes from the rendered
// steps. No AudioContext, wall clock, MIDI ports or external samples are needed.
;(function () {
  'use strict'

  const tau = 2 * Math.PI
  const defaults = Object.freeze({
    a: Object.freeze({wave:'saw', cutoff:1800, env:'decay'}),
    b: Object.freeze({wave:'square', cutoff:1100, env:'gate'})
  })
  function range(n, min, max) {
    return Number.isInteger(n) && n >= min && n <= max
  }
  function checkRate(rate) {
    if (!range(rate, 8000, 192000)) throw new RangeError('Expected 8000–192000 samples per second')
  }

  // Correct discontinuities within one sample of an edge (polyBLEP). The
  // integrated correction rounds the slope changes of the triangle.
  function edge(p, d) {
    if (p < d) return -((1 - p/d) ** 2)
    if (p > 1-d) return (1 + (p-1)/d) ** 2
    return 0
  }
  function corner(p, d) {
    const x = 1 - Math.min(p, 1-p)/d
    return x > 0 ? x*x*x : 0
  }
  function oscillator(wave, p, d) {
    if (wave === 'saw') return 2*p - 1 - edge(p,d)
    const q = p < .5 ? p+.5 : p-.5
    if (wave === 'square') return (p < .5 ? 1 : -1) + edge(p,d) - edge(q,d)
    return 1 - 4*Math.abs(p-.5) + 4*d/3 * (corner(p,d) - corner(q,d))
  }

  function synth(out, rate, {wave, cutoff, env}, note) {
    const delta = Math.min(.46, 440 * 2 ** ((note.pitch - 69)/12) / rate)
    // Two-pole low-pass with a slight peak near cutoff.
    const w = tau * Math.min(.46, cutoff/rate)
    const c = Math.cos(w), alpha = Math.sin(w) / (2 * .96)
    const b = .5*(1-c)/(1+alpha), a1 = -2*c/(1+alpha), a2 = (1-alpha)/(1+alpha)
    const length = note.end - note.start
    const attack = Math.min(length*.45, rate * (env === 'attack' ? .045 : .0015))
    const release = Math.min(length*.3, rate*.005)
    const decay = env === 'decay' ? Math.exp(-1/(rate*.115)) : 1
    let p = 0, z1 = 0, z2 = 0, gain = wave === 'square' ? .20 : .30
    let level = note.segments[0].level
    // A tie carries oscillator phase, filter state and envelope through the
    // boundary. Slew volume independently so a quiet pad can open into a loud one.
    for (const segment of note.segments) {
      const fade = Math.min(segment.end - segment.start, Math.round(rate*.003))
      const change = (segment.level - level)/fade
      for (let i=segment.start; i<segment.end; ++i) {
        const x = oscillator(wave, p, delta) * b
        const y = x + z1
        z1 = 2*x - a1*y + z2
        z2 = x - a2*y
        p += delta
        if (p >= 1) --p
        const envelope = Math.min(1, (i-note.start)/attack, (note.end-1-i)/release)
        out[i] += y * gain * level * envelope
        if (i - segment.start < fade)
          level = i+1 === segment.start+fade ? segment.level : level+change
        gain *= decay
      }
    }
  }

  // Build the three mono drum voices once per rate. A fixed noise stream
  // makes export repeatable. Repeated hits choke the previous hit on that part.
  let kit
  function drums(rate) {
    if (kit?.rate === rate) return kit
    let seed = 0x6287
    function noise() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2147483648 - 1
    }
    const kick = new Float32Array(Math.ceil(rate*.42))
    const snare = new Float32Array(Math.ceil(rate*.23))
    const hat = new Float32Array(Math.ceil(rate*.11))
    const s = Math.min(1, rate/26000)
    let snareLow = 0, hatLow = 0
    const snareCut = 1 - Math.exp(-tau*1300/rate)
    const hatCut = 1 - Math.exp(-tau*4900*s/rate)
    for (let i=0; i<kick.length; ++i) {
      const t = i/rate
      const snap = Math.exp(-t/.0025)
      const phase = tau * (51*t + 1.6*(1-Math.exp(-t/.016)) + .48*(1-snap))
      kick[i] = Math.min(1,t/.0007) * (.53 * Math.exp(-t/.072) *
        Math.tanh(1.55*Math.sin(phase)) + .065*snap*noise())
      if (i < snare.length) {
        const n = noise()
        snareLow += snareCut * (n-snareLow)
        const body = .18*Math.sin(tau*(187*t + .4*(1-Math.exp(-t/.009)))) +
                     .08*Math.sin(tau*313*t)
        snare[i] = Math.min(1,t/.0005) * (body*Math.exp(-t/.029) +
          (n-snareLow)*(.37*Math.exp(-t/.045) + .16*snap))
      }
      if (i < hat.length) {
        const n = noise()
        hatLow += hatCut * (n-hatLow)
        const metal = Math.sin(tau*s*6413*t) + Math.sin(tau*s*8311*t) + Math.sin(tau*s*11083*t)
        hat[i] = Math.min(1,t/.0003) * Math.exp(-t/.018) * (.24*(n-hatLow) + .046*metal)
      }
    }
    kit = {rate, kick, snare, hat}
    return kit
  }

  // Render one uninterrupted run on one instrument. End its tails when
  // control passes to the other unit, even if the same pad plays on both.
  function playRun(rows, sample, rate, out, patch) {
    const parts = {kick:[], snare:[], hat:[]}
    const notes = []
    for (const row of rows) {
      for (const hit of row.hits) {
        if (!Object.hasOwn(parts,hit.part) || !range(hit.tick,0,23) || !range(hit.level,1,127))
          throw new RangeError('Invalid drum strike')
        const track = parts[hit.part], start = sample(row.index,hit.tick)
        if (track.length && track.at(-1).start >= start)
          throw new RangeError('Duplicate or unordered drum strike')
        track.push({start, level:hit.level/127})
      }
      for (const n of row.notes) {
        if (!range(n.pitch,0,127) || (n.tick !== 0 && n.tick !== 12) || !range(n.gate,1,24-n.tick) ||
            !range(row.volume,0,127) || typeof n.tie !== 'boolean')
          throw new RangeError('Invalid synth segment')
        const start = sample(row.index,n.tick), end = sample(row.index,n.tick+n.gate)
        let note = notes.at(-1)
        if (n.tie) {
          if (n.tick || note?.end !== start || note.pitch !== n.pitch)
            throw new RangeError('Tie requires a contiguous note of the same pitch')
        } else {
          if (note && note.end > start) throw new RangeError('Overlapping synth notes')
          note = {start, pitch:n.pitch, segments:[]}
          notes.push(note)
        }
        note.end = end
        note.segments.push({start, end, level:row.volume/127})
      }
    }
    for (const note of notes) synth(out, rate, patch, note)
    const limit = sample(rows.at(-1).index,24)
    for (const [part,hits] of Object.entries(parts)) {
      if (!hits.length) continue
      const voice = drums(rate)[part]
      for (let h=0; h<hits.length; ++h) {
        const {start,level} = hits[h]
        const length = Math.min(voice.length, (hits[h+1]?.start ?? limit) - start)
        const release = Math.min(length*.25, rate*.003)
        for (let i=0; i<length; ++i)
          out[start+i] += voice[i] * level * Math.min(1,(length-1-i)/release)
      }
    }
  }

  function render(frames, bpm, rate=44100, settings={}) {
    checkRate(rate)
    if (!range(bpm,40,240)) throw new RangeError('Expected a tempo of 40–240 BPM')
    if (!Array.isArray(frames) || frames.length > 128) throw new RangeError('Invalid frame count')
    if (!frames.length) return new Float32Array()
    const first = frames[0].index, last = frames.at(-1).index
    let previous = first
    const seen = {a:-1, b:-1}
    for (const f of frames) {
      if (!Number.isSafeInteger(f.index) || f.index < 0 || f.index < previous ||
          f.index-first >= 64 || !['a','b'].includes(f.unit) || seen[f.unit] === f.index ||
          !Array.isArray(f.notes) || f.notes.length > 2 || !Array.isArray(f.hits) || f.hits.length > 24)
        throw new RangeError('Expected up to 64 ordered positions on A and B')
      previous = f.index
      seen[f.unit] = f.index
    }
    // Round each boundary from the window origin. Rounding individual tick
    // lengths would shift the final beat at tempos such as 137 BPM.
    const sample = (index,tick) => Math.round(((index-first)*24+tick)*15*rate/(24*bpm))
    const out = new Float32Array(sample(last,24))
    for (const unit of ['a','b']) {
      const patch = {...defaults[unit], ...settings[unit]}
      if (!['saw','triangle','square'].includes(patch.wave) ||
          !['attack','decay','gate'].includes(patch.env) ||
          !Number.isFinite(patch.cutoff) || patch.cutoff < 100 || patch.cutoff > 10000)
        throw new RangeError('Invalid waveform, envelope or cutoff')
      const rows = frames.filter(f => f.unit === unit)
      for (let i=0; i<rows.length;) {
        let j = i+1
        while (j < rows.length && rows[j].index === rows[j-1].index+1) ++j
        playRun(rows.slice(i,j), sample, rate, out, patch)
        i = j
      }
    }
    for (let i=0; i<out.length; ++i) out[i] = .90 * Math.tanh(out[i])
    return out
  }

  function wav(samples, rate=44100) {
    checkRate(rate)
    if (!(samples instanceof Float32Array)) throw new TypeError('Expected mono Float32 samples')
    const bytes = new Uint8Array(44 + 2*samples.length)
    const view = new DataView(bytes.buffer)
    const label = (at,s) => {
      for (let i=0; i<s.length; ++i) bytes[at+i] = s.charCodeAt(i)
    }
    label(0,'RIFF')
    view.setUint32(4,bytes.length-8,true)
    label(8,'WAVEfmt ')
    view.setUint32(16,16,true)
    view.setUint16(20,1,true)
    view.setUint16(22,1,true)
    view.setUint32(24,rate,true)
    view.setUint32(28,rate*2,true)
    view.setUint16(32,2,true)
    view.setUint16(34,16,true)
    label(36,'data')
    view.setUint32(40,bytes.length-44,true)
    for (let i=0; i<samples.length; ++i) {
      const x = samples[i]
      if (!Number.isFinite(x)) throw new RangeError('Invalid PCM sample')
      view.setInt16(44+2*i,Math.round(Math.max(-32768, Math.min(32767, x*32768))),true)
    }
    return bytes
  }

  globalThis.TribeAudio = Object.freeze({render, wav, defaults})
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.TribeAudio
})()
