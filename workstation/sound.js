// Original Web Audio instruments. The caller owns the track mix and master.
globalThis.Voices = class Voices {
  constructor(ctx, masterNode) {
    this.ctx = ctx
    this.live = new Set()
    // Reuse one deterministic burst for drum transients and cymbals.
    this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .6), ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    let seed = 57
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      samples[i] = seed / 2147483648 - 1
    }
  }

  hit(destination, when, seconds, midi, velocity, timbre, options = {}) {
    if (![when, seconds, midi, velocity].every(Number.isFinite) || seconds <= 0 || velocity <= 0) return
    const ctx = this.ctx
    const t = Math.max(0, when)
    const knob = value => Number.isFinite(value) ? Math.max(0, Math.min(127, value)) / 127 : .5
    const cut = knob(options.cutoff), decay = knob(options.decay), color = knob(options.color)
    const level = knob(velocity)
    const hz = f => Math.min(ctx.sampleRate * .46, Math.max(5, f))
    const pitch = key => 440 * 2 ** ((key - 69) / 12)
    const root = pitch(midi)
    const bus = ctx.createGain()
    bus.gain.value = .90 * level  // Reserve headroom for coincident attacks.
    const sources = []
    let end

    function filter(type, frequency, q) {
      const node = ctx.createBiquadFilter()
      node.type = type
      node.frequency.setValueAtTime(hz(frequency), t)
      node.Q.value = q
      node.connect(bus)
      return node
    }

    function tone(type, frequency) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(hz(frequency), t)
      return osc
    }

    function layer(source, target, peak, attack) {
      sources.push(source)
      const amp = ctx.createGain()
      source.connect(amp)
      amp.connect(target)
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(peak, t + attack)
      return amp.gain
    }

    // A drum hit rings out. A shorter gate damps the tail without clipping the attack.
    const damping = .73 + .27 * Math.min(seconds / .125, 1)
    const drum = (source, target, peak, length, attack) => {
      const gain = layer(source, target, peak, attack)
      gain.exponentialRampToValueAtTime(.48 * peak, t + length * .24)
      gain.exponentialRampToValueAtTime(.001 * peak, t + length)
    }
    const burst = () => {
      const node = ctx.createBufferSource()
      node.buffer = this.noise
      return node
    }

    if (timbre === 'kick') {
      const length = damping * (.17 + .40 * decay)
      end = t + length
      const low = root * .75
      const body = tone('sine', low * (2.1 + 3.8 * color))
      body.frequency.exponentialRampToValueAtTime(hz(low * 1.16), t + .027)
      body.frequency.exponentialRampToValueAtTime(hz(low), t + .09)
      drum(body, bus, .37, length, .0014)
      drum(burst(), filter('lowpass', 650 + cut * 5200, 0), .05 + color * .08, .018, .0005)
    } else if (timbre === 'snare') {
      const length = damping * (.095 + .27 * decay)
      end = t + length
      const body = tone('sine', root * 3.8)
      body.frequency.exponentialRampToValueAtTime(hz(root * 2.5), t + .034)
      drum(body, bus, .16 - .08 * color, length * .57, .001)
      drum(burst(), filter('bandpass', 1100 + 4900 * cut, .84),
           .23 + .18 * color, length, .0008)
    } else if (timbre === 'hat') {
      const length = damping * (.034 + .21 * decay ** 2)
      end = t + length
      drum(burst(), filter('highpass', 3800 + 5400 * cut, 1 + 3 * color),
           .105, length, .00045)
    } else if (['bass', 'keys', 'synth'].includes(timbre)) {
      const keys = timbre === 'keys', bass = timbre === 'bass'
      const attack = Math.min(seconds * .3, keys ? .009 : .003)
      const release = (keys ? .085 : .025) + decay * (keys ? .26 : .085)
      end = t + seconds + release
      const fall = Math.min(seconds * .9, .04 + decay * .19)
      const base = root * (.58 + (keys ? 9 : 14) * cut ** 2)
      const lowpass = filter('lowpass', base * (1.3 + level), keys ? 0 : 1 + 4 * color)
      lowpass.frequency.exponentialRampToValueAtTime(hz(base), t + fall)

      function voice(type, ratio, peak, sustain) {
        const glide = Number.isFinite(options.slideFrom)
        const osc = tone(type, ratio * (glide ? pitch(options.slideFrom) : root))
        if (glide) {
          osc.frequency.exponentialRampToValueAtTime(hz(root * ratio), t + Math.min(.075, seconds * .7))
        }
        const gain = layer(osc, lowpass, peak, attack)
        gain.exponentialRampToValueAtTime(peak * sustain, t + fall)
        gain.setValueAtTime(peak * sustain, t + seconds)
        gain.exponentialRampToValueAtTime(peak * sustain * .001, end)
      }

      if (bass) {
        voice('sine', 1, .14 - .06 * color, .79)
        voice('sawtooth', 1, .05 + .115 * color, .56)
      } else if (keys) {
        voice('triangle', .999, .052, .73)
        voice('sine', 1.002, .036, .76)
        voice('sine', 3.013, .009 + .045 * color, .08)
      } else {
        voice('sawtooth', .997, .096, .69)
        voice('square', 1.003, .024 + .046 * color, .66)
      }
    } else {
      throw new RangeError('Unknown instrument')
    }

    // One output per hit keeps a transport stop separate from the track gain.
    bus.connect(destination)
    const note = {t, end, sources, bus, level:bus.gain.value}
    this.live.add(note)
    let remaining = sources.length
    for (const node of sources) {
      node.onended = () => {
        node.onended = null
        node.disconnect()
        if (--remaining === 0) {
          bus.disconnect()
          this.live.delete(note)
        }
      }
      node.start(t)
      node.stop(end)
    }
  }

  stop(when = this.ctx.currentTime) {
    const now = this.ctx.currentTime
    const at = Math.max(now, when)
    for (const note of this.live) {
      if (note.t >= at) {
        // Discard queued hits immediately, including ones far beyond the playhead.
        note.bus.disconnect()
        for (const node of note.sources) {
          node.onended = null
          node.stop(now)
          node.disconnect()
        }
        this.live.delete(note)
      } else {
        const end = Math.max(at, now + .004)
        if (end >= note.end) continue
        note.end = end
        const gain = note.bus.gain
        gain.cancelScheduledValues(now)
        gain.setValueAtTime(note.level, end - .004)
        gain.linearRampToValueAtTime(0, end)
        for (const node of note.sources) node.stop(end)
      }
    }
  }
}
