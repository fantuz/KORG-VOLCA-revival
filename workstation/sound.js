// Original Web Audio instruments. The caller owns the track mix and master.
globalThis.Voices = class Voices {
  static driveCurve = Float32Array.from({length:513}, (_, i) => .175 * Math.tanh((i / 256 - 1) * 2.85))
  // Drum Resonator. Fundamental ratio, ring time in seconds, two mode ratios
  // and noise balance. Monotribe and Beats can share a drum articulation.
  static resonators = Object.freeze({
    kick:       [.82, .37, 2.18, 4.85, .11],
    snare:      [2.8, .19, 1.61, 3.31, .63],
    low_tom:    [1.4, .34, 1.54, 2.32, .13],
    high_tom:   [1.8, .24, 1.62, 2.50, .15],
    closed_hat: [23,  .06, 1.47, 2.31, .76],
    open_hat:   [17,  .27, 1.53, 2.53, .74],
    clap:       [8.1, .15, 1.44, 2.73, .80],
    claves:     [5.7, .10, 2.13, 3.62, .10],
    agogo:      [1.8, .38, 1.45, 2.37, .08],
    crash:      [8.3, .47, 1.63, 2.92, .72],
    hat:        [20,  .16, 1.49, 2.28, .75]
  })

  constructor(ctx, masterNode, sharedNoise) {
    this.ctx = ctx
    this.live = new Set()
    if (sharedNoise) { this.noise = sharedNoise; return }
    // Reuse one deterministic burst for drum transients and cymbals.
    this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .6), ctx.sampleRate)
    const samples = this.noise.getChannelData(0)
    let seed = 57
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      samples[i] = seed / 2147483648 - 1
    }
  }

  // A fixed allowance for the opening chord. Each node belongs to this
  // context and is consumed only once. No connections, automation, tuning
  // or starts until we read the current pattern. Never refill during play.
  prepareOpening() {
    if (this.reserve) return
    const ctx = this.ctx
    const stock = {gains:[], filters:[], bursts:[], tones:new Map()}
    try {
      for (let i=0; i<40; i++) stock.gains.push(ctx.createGain())
      for (let i=0; i<12; i++) stock.filters.push(ctx.createBiquadFilter())
      for (const [type,count] of [['sine',16],['sawtooth',3],['triangle',3],['square',3]]) {
        const nodes = []
        for (let i=0; i<count; i++) {
          const osc = ctx.createOscillator()
          osc.type = type
          nodes.push(osc)
        }
        stock.tones.set(type,nodes)
      }
      if (ctx.createBufferSource)
        for (let i=0; i<4; i++) stock.bursts.push(ctx.createBufferSource())
      this.reserve = stock
    } catch {
      // Optional preparation can fail before any sound has been requested.
      // Ordinary allocation will surface any persistent error at the hit.
    }
  }

  prepareBass() {
    if (this.reserve || this.bassReserve) return
    const ctx = this.ctx
    try {
      const sine = ctx.createOscillator(), saw = ctx.createOscillator()
      saw.type = 'sawtooth'
      this.bassReserve = {gains:[ctx.createGain(),ctx.createGain(),ctx.createGain()],
        filters:[ctx.createBiquadFilter()],tones:new Map([['sine',[sine]],['sawtooth',[saw]]])}
    } catch {
      // Allocate on demand if this output cannot prepare the reserve.
    }
  }

  hit(destination, when, seconds, midi, velocity, timbre, options = {}, retry = true) {
    if (![when, seconds, midi, velocity].every(Number.isFinite) || seconds <= 0 || velocity <= 0) return
    const ctx = this.ctx
    // A short gate can have *finished* while another part was being built.
    // Move only an overdue voice's envelope and sources together. The score,
    // the following beat and the scheduler's original deadline stay put.
    const t = Math.max(0, when, ctx.currentTime ?? 0)
    const knob = value => Number.isFinite(value) ? Math.max(0, Math.min(127, value)) / 127 : .5
    const cut = knob(options.cutoff), decay = knob(options.decay), color = knob(options.color)
    const level = knob(velocity)
    const hz = f => Math.min(ctx.sampleRate * .46, Math.max(5, f))
    const pitch = key => 440 * 2 ** ((key - 69) / 12)
    const root = pitch(midi)
    let stock = this.reserve
    if (!stock && this.bassReserve && options.opening && timbre === 'bass' && !options.voice && !options.sample) {
      stock = this.bassReserve
      this.bassReserve = null
    }
    const makeGain = () => stock?.gains.pop() ?? ctx.createGain()
    const bus = makeGain()
    bus.gain.value = .90 * level  // Reserve headroom for coincident attacks.
    const sources = []
    let end

    function filter(type, frequency, q, target = bus) {
      const node = stock?.filters.pop() ?? ctx.createBiquadFilter()
      node.type = type
      node.frequency.setValueAtTime(hz(frequency), t)
      node.Q.value = q
      node.connect(target)
      return node
    }

    function tone(type, frequency) {
      const osc = stock?.tones.get(type)?.pop() ?? ctx.createOscillator()
      if (osc.type !== type) osc.type = type
      osc.frequency.setValueAtTime(hz(frequency), t)
      return osc
    }

    function layer(source, target, peak, attack) {
      const amp = makeGain()
      if (Array.isArray(source)) {
        for (const osc of source) osc.connect(amp)
        sources.push(...source)
      } else {
        source.connect(amp)
        sources.push(source)
      }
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
      const node = stock?.bursts?.pop() ?? ctx.createBufferSource()
      node.buffer = this.noise
      return node
    }

    const voice = options.voice
    const pitched = timbre === 'bass' || timbre === 'keys' || timbre === 'synth' || timbre === 'kick_bass'
    function pitchedTone(type, ratio) {
      const glide = Number.isFinite(options.slideFrom)
      const osc = tone(type, ratio * (glide ? pitch(options.slideFrom) : root))
      if (glide) {
        osc.frequency.exponentialRampToValueAtTime(hz(root * ratio), t + Math.min(.075, seconds * .7))
      }
      // Flux ties keep the oscillator phase and amplitude envelope alive.
      // Convert each pitch independently before applying the patch ratio.
      if (options.retune) for (const {time, note} of options.retune) {
        if (time > 0 && time < seconds)
          osc.frequency.setValueAtTime(hz(ratio * pitch(note)), t + time)
      }
      return osc
    }

    if (options.sample) {
      // The sample player owns the playback envelope and velocity. Use
      // this hit's bus so stop, scene cuts and cancellation work as usual.
      bus.gain.value = 1
      const sample = StudioSamples.play(ctx, bus, t, velocity, options.sample)
      sources.push(sample.node)
      end = sample.end
    } else if (pitched && (voice === 'modular' || (voice === 'fm' || voice === 'fm2') && options.patch)) {
      const patch = options.patch ?? StudioSynth.make('modular')
      const release = .055 + decay * .52
      end = t + seconds + release
      // Unpatched FM tones below keep their original voicing. An edited
      // sound uses a four-operator graph or two modulation cords.
      const lowpass = filter('lowpass', root * (1.3 + cut * 8) + 6400 * cut ** 2, 0)
      if (voice === 'modular') {
        const shape = ctx.createWaveShaper()
        shape.curve = StudioSynth.foldCurve
        const input = makeGain(), output = makeGain(), amp = makeGain()
        const osc = pitchedTone(patch.wave, patch.ratio)
        osc.connect(input).connect(shape).connect(output).connect(amp).connect(lowpass)
        sources.push(osc)
        input.gain.value = .20 + patch.fold / 165 + color * .18
        amp.gain.value = .105
        const attack = Math.min(seconds * .3, .006)
        output.gain.setValueAtTime(0, t)
        output.gain.linearRampToValueAtTime(1, t + attack)
        output.gain.setValueAtTime(1, t + seconds)
        output.gain.exponentialRampToValueAtTime(.0001, end)
        // One LFO and one falling envelope per note, shared by its cords.
        // The pad moves the pitched oscillator only.
        const modulators = new Map()
        for (const {source, target, depth} of patch.routes) {
          if (!depth) continue
          if (!modulators.has(source)) {
            const contour = source === 'envelope'
            const mod = contour ? ctx.createConstantSource() : ctx.createOscillator()
            if (contour) {
              mod.offset.setValueAtTime(1, t)
              mod.offset.linearRampToValueAtTime(0, t + patch.contour / 1000)
            } else {
              mod.type = 'sine'
              mod.frequency.setValueAtTime(patch.rate, t)
            }
            mod.studioLFO = true
            sources.push(mod)
            modulators.set(source, mod)
          }
          const [param, scale] = {
            pitch:[osc.detune, 600], fold:[input.gain, .36],
            filter:[lowpass.detune, 2400], amplitude:[amp.gain, .05]
          }[target]
          const amount = makeGain()
          amount.gain.value = depth / 100 * scale
          modulators.get(source).connect(amount).connect(param)
        }
      } else {
        const feeds = StudioSynth.graph(patch.algorithm)
        const carriers = feeds.filter(target => target === -1).length
        const operators = patch.operators.map(op => pitchedTone('sine', op.ratio))
        patch.operators.forEach((op, i) => {
          const next = feeds[i], out = next === -1
          const target = out ? lowpass : operators[next].frequency
          const index = (.5 + color * 3) * (.28 + level * .72)
          const deviation = Math.min(root * op.ratio * index, ctx.sampleRate * .18)
          const peak = (out ? .16 / Math.sqrt(carriers) : deviation) * op.level / 100
          const rise = Math.min(op.attack / 1000, seconds * .5)
          const fall = Math.min(seconds, rise + op.decay / 1000 * (.55 + decay))
          const env = layer(operators[i], target, peak, rise)
          // A zero level mutes that operator, including any upstream chain.
          if (!peak) return
          const hold = peak * (out ? .38 : .05)
          env.exponentialRampToValueAtTime(hold, t + fall)
          if (fall < seconds) env.setValueAtTime(hold, t + seconds)
          env.exponentialRampToValueAtTime(hold * .0001, end)
        })
      }
    } else if (pitched && (voice === 'fm' || voice === 'fm2')) {
      // FM Bell uses an inharmonic strike and a slower harmonic modulator.
      // Electric has a softer octave tine and a velocity-sensitive bark.
      const bell = voice === 'fm'
      const release = (bell ? .13 : .065) + decay * (bell ? .65 : .29)
      end = t + seconds + release
      const attack = Math.min(seconds * .25, bell ? .0015 : .004)
      const sustain = Math.min(seconds, (bell ? .11 : .18) + decay * .68)
      const lowpass = filter('lowpass', root * (1.2 + cut * 10) + 8100 * cut ** 2, 0)
      const carrier = pitchedTone('sine', 1)
      const gain = layer(carrier, lowpass, bell ? .145 : .115, attack)
      gain.exponentialRampToValueAtTime(bell ? .035 : .068, t + sustain)
      if (sustain < seconds) gain.setValueAtTime(bell ? .035 : .068, t + seconds)
      gain.exponentialRampToValueAtTime(.00005, end)

      function modulate(ratio, index, fall) {
        // Oscillator frequency takes modulation in Hz. Reduce the available
        // deviation near Nyquist to keep bright upper notes intelligible.
        const modHz = ratio * root
        const depth = Math.min(modHz * index, (ctx.sampleRate * .45 - root - modHz) / 2)
        if (depth <= 0) return
        const env = layer(pitchedTone('sine', ratio), carrier.frequency, depth, attack)
        const finish = Math.min(seconds + release, fall)
        env.exponentialRampToValueAtTime(depth * .012, t + finish)
      }
      const emphasis = (.16 + color * 1.45) * (.20 + .80 * level ** 2)
      modulate(bell ? 3.51 : 1, emphasis, .035 + .21 * decay)
      modulate(2, emphasis * (bell ? .53 : .77), .12 + .56 * decay)
      if (!bell && 2.003 * root < ctx.sampleRate * .45) {
        const tine = layer(pitchedTone('sine', 2.003), lowpass, .018 + .025 * color, attack)
        tine.exponentialRampToValueAtTime(.004, t + sustain)
        tine.exponentialRampToValueAtTime(.00001, end)
      }
    } else if (pitched && voice === 'nubass') {
      // A sliding saw and octave-down triangle drive a swept resonant filter.
      // Apply soft saturation after filtering, leaving room for a clean fundamental.
      const attack = Math.min(seconds * .25, .002)
      const fall = Math.min(seconds, .035 + .33 * decay)
      end = t + seconds + .028 + .12 * decay
      const base = root * (.83 + 8 * cut ** 2)
      const drive = ctx.createWaveShaper()
      drive.curve = Voices.driveCurve
      drive.connect(bus)
      const sweep = filter('lowpass', base * (1.5 + 3.7 * level), 3 + 10 * color, drive)
      sweep.frequency.exponentialRampToValueAtTime(hz(base), t + fall)
      for (const [type, ratio, peak] of [['sawtooth', 1, .19 + .45 * color], ['triangle', .5, .17]]) {
        const env = layer(pitchedTone(type, ratio), sweep, peak, attack)
        env.exponentialRampToValueAtTime(peak * .55, t + fall)
        if (fall < seconds) env.setValueAtTime(peak * .55, t + seconds)
        env.exponentialRampToValueAtTime(.0001, end)
      }
      const body = layer(pitchedTone('sine', 1), bus, .075, attack)
      body.setValueAtTime(.075, t + seconds)
      body.exponentialRampToValueAtTime(.00005, end)
    } else if (voice === 'drum' && Object.hasOwn(Voices.resonators, timbre)) {
      // Independent decaying modes approximate a struck metal surface.
      const [ratio, ring, second, third, noise] = Voices.resonators[timbre]
      const length = damping * ring * (.58 + 1.1 * decay)
      end = t + length
      const base = root * ratio
      const body = filter('lowpass', base * (1.55 + 4.3 * cut), 1.8)
      const drumHead = tone('sine', base * (1.06 + (timbre === 'kick' ? 2.8 : .38) * color))
      drumHead.frequency.exponentialRampToValueAtTime(hz(base), t + Math.min(.035, length * .27))
      drum(drumHead, body, .225 * (1 - noise), length, .0009)
      for (const [mode, level, tail] of [[second, .08, .78], [third, .05, .46]]) {
        const f = base * mode * (.94 + .12 * color)
        if (f < ctx.sampleRate * .45) drum(tone('sine', f), body, level * (.5 + color), length * tail, .0006)
      }
      const strike = filter('bandpass', 950 + cut * 3700 + base, 1.1)
      drum(burst(), strike, .048 + .22 * noise, length * (.18 + .72 * noise), .0004)
    } else if (timbre === 'kick') {
      const length = damping * (.17 + .40 * decay)
      end = t + length
      const low = root * .75
      const body = tone('sine', low * (2.1 + 3.8 * color))
      body.frequency.exponentialRampToValueAtTime(hz(low * 1.16), t + .027)
      body.frequency.exponentialRampToValueAtTime(hz(low), t + .09)
      drum(body, bus, .37, length, .0014)
      drum(burst(), filter('lowpass', 650 + cut * 5200, 0), .05 + color * .08, .018, .0005)
    } else if (timbre === 'kick_bass') {
      // A short pitch sweep lands on the played note. The gate changes the tail.
      const length = .07 + seconds * (.8 + decay) + .16 * decay
      end = t + length
      const body = tone('sine', root * (1.7 + 4 * color))
      body.frequency.exponentialRampToValueAtTime(hz(root), t + .018 + color * .042)
      drum(body, bus, .32, length, .001)
      const ring = tone('triangle', root * 2)
      drum(ring, filter('lowpass', 180 + cut * 2400, 1), .05 + color * .08, length * .8, .002)
      drum(burst(), filter('highpass', 800 + cut * 4800, 0), .032 + color * .03, .012, .0004)
    } else if (timbre === 'snare') {
      const length = damping * (.095 + .27 * decay)
      end = t + length
      const body = tone('sine', root * 3.8)
      body.frequency.exponentialRampToValueAtTime(hz(root * 2.5), t + .034)
      drum(body, bus, .16 - .08 * color, length * .57, .001)
      drum(burst(), filter('bandpass', 1100 + 4900 * cut, .84),
           .23 + .18 * color, length, .0008)
    } else if (timbre === 'low_tom' || timbre === 'high_tom') {
      const low = timbre === 'low_tom'
      const length = damping * ((low ? .21 : .14) + .23 * decay)
      end = t + length
      const base = root * (low ? 1.34 : 1.6)
      const head = tone('sine', base * (1.26 + .8 * color))
      head.frequency.exponentialRampToValueAtTime(hz(base), t + .045)
      drum(head, bus, .21, length, .001)
      drum(tone('sine', base * 1.63), bus, .058, length * .65, .002)
      drum(burst(), filter('bandpass', 530 + cut * 2600, 2), .16, .026, .0006)
    } else if (timbre === 'closed_hat' || timbre === 'open_hat' || timbre === 'crash') {
      const crash = timbre === 'crash', open = timbre === 'open_hat'
      const length = damping * (crash ? .35 + .24 * decay :
        open ? .13 + .27 * decay : .024 + .065 * decay)
      end = t + length
      const metal = filter('highpass', (crash ? 2300 : 4400) + cut * 4100, 1 + color)
      drum(burst(), metal, crash ? .14 : .092, length, crash ? .006 : .0005)
      // All three inharmonic partials have the same envelope. Summing
      // before it saves two gain nodes and eight automation events per hit.
      const partials = [1, 1.41, 1.79].map(ratio => tone('square', ratio * (1870 + 640 * color)))
      drum(partials, metal, crash ? .018 : .009, length * .76, .0008)
    } else if (timbre === 'clap') {
      const length = damping * (.11 + .25 * decay)
      end = t + length
      const noise = filter('bandpass', 830 + 2700 * cut, .7 + 1.3 * color)
      const gain = layer(burst(), noise, .32, .0008)
      for (const dt of [.009, .018, .027]) {
        gain.exponentialRampToValueAtTime(.016, t + dt - .001)
        gain.linearRampToValueAtTime(.30, t + dt)
      }
      gain.exponentialRampToValueAtTime(.0003, end)
    } else if (timbre === 'claves' || timbre === 'agogo') {
      const bell = timbre === 'agogo'
      const length = damping * (bell ? .12 + .32 * decay : .035 + .078 * decay)
      end = t + length
      const base = root * (bell ? 1.82 : 2.9) * (.93 + .14 * color)
      const body = filter('lowpass', 2300 + cut * 7500, 0)
      drum(tone('sine', base), body, .118, length, .0008)
      drum(tone('sine', base * (bell ? 1.49 : 2.28)), body, .057, length * .63, .0007)
      if (bell) drum(tone('triangle', base * 3.17), body, .042, length * .3, .0005)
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
        const osc = pitchedTone(type, ratio)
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

    // A stall inside the first graph build can also consume its attack.
    // At this point synthesized nodes have neither started nor reached the
    // output. Rebuild at most once, using the same 6 ms budget as StudioTiming.
    // The sample player has already started its source, so never replay it.
    if (retry && !options.sample && ctx.currentTime > t + .006)
      return this.hit(destination, when, seconds, midi, velocity, timbre, options, false)

    // One output per hit keeps a transport stop separate from the track gain.
    // Native motion follows a gate, including pitch ties. Never bake the
    // pad into velocity here: a silent opening pad may rise later.
    if (options.motion?.length && timbre === 'synth') {
      const curve = options.motion
      let target = destination
      if (curve[0].cutoff != null) {
        const brightness = ctx.createBiquadFilter()
        brightness.type = 'lowpass'
        brightness.Q.value = .7
        brightness.connect(target)
        target = brightness
        for (const point of curve)
          brightness.frequency.setValueAtTime(hz(point.cutoff), t + point.time)
      }
      if (curve[0].depth != null) {
        const lfo = tone('sine', 5), amount = makeGain()
        lfo.connect(amount)
        for (const osc of sources) if (osc.detune) amount.connect(osc.detune)
        for (const point of curve) amount.gain.setValueAtTime(point.depth * 100, t + point.time)
        sources.push(lfo)
      }
      const expression = makeGain()
      expression.connect(target)
      for (const point of curve) expression.gain.setValueAtTime(point.level, t + point.time)
      destination = expression
    }
    bus.connect(destination)
    const note = {t, end, sources, bus, level:bus.gain.value, origin:options.origin}
    // Tag the actual shifted source, including a successful build retry.
    // An unrelated pad or preview can have exactly the same start time.
    if (options.opening && !options.sample && t > when) note.opening = options.opening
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
      if (!options.sample) {
        node.start(t)
        node.stop(end)
      }
    }
    return t
  }

  discard(note, now) {
    note.bus.disconnect()
    for (const node of note.sources) {
      node.onended = null
      node.stop(now)
      node.disconnect()
    }
    this.live.delete(note)
  }

  cancelCell(origin) {
    if (origin == null) return 0
    const now = this.ctx.currentTime
    let removed = 0
    // Keep sounding notes (including ties), pads and previews. All pending
    // chord tones, half steps and roll hits share the same cell identifier.
    for (const note of this.live) {
      if (note.origin !== origin || note.t <= now) continue
      this.discard(note, now)
      removed++
    }
    return removed
  }

  stop(when = this.ctx.currentTime, opening, lead = 0) {
    const now = this.ctx.currentTime
    const at = Math.max(now, when)
    let trace
    for (const note of this.live) {
      let cut = at
      if (opening && note.opening === opening) {
        // Only the automatic restart can pass a lead. Give a shifted hit
        // one attack before the new step, without calling hit() again.
        if (note.t === at) cut += lead
        const ms = t => Math.round(t * 1e6) / 1000
        trace = {startMs:ms(note.t), stopMs:ms(at),
          action:cut > at ? 'kept' : note.t >= at ? 'discarded' : 'started'}
      }
      if (note.t >= cut) {
        // Discard queued hits immediately, including ones far beyond the playhead.
        this.discard(note, now)
      } else {
        const end = Math.max(cut, now + .004)
        if (end >= note.end) continue
        note.end = end
        const gain = note.bus.gain
        gain.cancelScheduledValues(now)
        gain.setValueAtTime(note.level, end - .004)
        gain.linearRampToValueAtTime(0, end)
        for (const node of note.sources) node.stop(end)
      }
    }
    return trace
  }
}
