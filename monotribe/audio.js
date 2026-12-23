// Rendered takes use only the sequencer timeline. Live ribbon and drum
// monitoring use a separate, caller-provided Web Audio context.
;(function () {
  'use strict'

  // This single-file page embeds the whole renderer in one script. Capture
  // the shipped source once, before any project or MIDI data is received.
  const moduleSource = typeof document==='object' ? document.currentScript?.textContent : null
  const tau = 2 * Math.PI
  const defaults = Object.freeze({
    a: Object.freeze({wave:'saw', cutoff:1800, env:'decay'}),
    b: Object.freeze({wave:'square', cutoff:1100, env:'gate'})
  })
  const analogDefaults = Object.freeze({
    resonance:0, drive:0, depth:0, hold:24, target:'filter', seed:1, lfo:'hold',
    drumModel:'classic', drumTune:0, drumDecay:100
  })
  const drumDefaults = Object.freeze({level:100,tune:0,decay:100})
  const drumParts = ['kick','snare','hat']
  const holds = Object.freeze([1,2,3,4,6,8,12,24,48,96])
  function range(n, min, max) {
    return Number.isInteger(n) && n >= min && n <= max
  }
  function isPitch(n) {
    return Number.isFinite(n) && n >= 0 && n <= 127
  }
  function patchFor(unit, settings) {
    const p = {...defaults[unit], ...analogDefaults, ...settings}
    if (!['saw','triangle','square'].includes(p.wave) ||
        !['attack','decay','gate'].includes(p.env) ||
        !Number.isFinite(p.cutoff) || p.cutoff < 100 || p.cutoff > 10000 ||
        !range(p.resonance,0,100) || !range(p.drive,0,100) || !range(p.depth,0,100) ||
        !holds.includes(p.hold) || !['filter','pitch','both'].includes(p.target) ||
        !range(p.seed,1,65535) || !['hold','triangle','saw','square','sine'].includes(p.lfo) ||
        !['classic','analog'].includes(p.drumModel) || !range(p.drumTune,-12,12) ||
        !range(p.drumDecay,25,200))
      throw new RangeError('Invalid Monotribe sound settings')
    if (p.drums!==undefined) {
      if (!p.drums || typeof p.drums!=='object' || Array.isArray(p.drums) ||
          Object.keys(p.drums).some(part=>!drumParts.includes(part)))
        throw new RangeError('Invalid drum settings')
      const voices = {}
      for (const [part,params] of Object.entries(p.drums)) {
        const voice = {...drumDefaults,...params}
        if (!params || typeof params!=='object' || Array.isArray(params) ||
            Object.keys(params).some(k=>!Object.hasOwn(drumDefaults,k)) ||
            !range(voice.level,0,150) || !range(voice.tune,-12,12) || !range(voice.decay,25,200))
          throw new RangeError('Invalid drum voice')
        voices[part] = voice
      }
      p.drums = voices
    }
    return p
  }
  const drumGain = (patch,part) => (patch.drums?.[part] ?? drumDefaults).level/100
  const frequency = pitch => 440 * 2 ** ((pitch-69)/12)
  const quality = p => .96 * 2 ** (p.resonance/40)
  const trim = p => (p.wave === 'square' ? .20 : .30) / (1 + p.resonance/160)

  // An indexed noise source means a seek never needs to replay old samples.
  // Seed and absolute hold number determine a bipolar value, even over rests.
  function heldValue(seed,index) {
    let value = Math.imul(seed,0x9e3779b1) + Math.imul(index,0x6d2b79f5)
    value = Math.imul(value ^ value>>>16,0x7feb352d)
    value = Math.imul(value ^ value>>>15,0x846ca68b)
    return ((value ^ value>>>16) >>> 0) / 2147483648 - 1
  }
  // Four equal quarters per periodic cycle. Live and offline voices share
  // this table, sampled in musical time, independent of note boundaries.
  const width = 128, cycle = 4*width
  function periodic(p) {
    return Float32Array.from({length:cycle},(_,i)=>{
      const phase = i/cycle
      const value = p.lfo==='sine' ? Math.sin(tau*phase) :
                    p.lfo==='square' ? (phase<.5 ? 1 : -1) :
                    p.lfo==='saw' ? 2*phase-1 : 1-4*Math.abs(phase-.5)
      return value*p.depth/100
    })
  }
  const speed = (p,bpm,rate) => width * 96 * bpm / (rate * p.hold * 60)
  function periodicControls(p,bpm,rate,first) {
    if (!p.depth || p.lfo==='hold') return null
    const table = periodic(p)
    // Precompute the expensive tuning and filter operations. Interpolate
    // per sample to avoid audibly stepping on long sweeps.
    const pitch = p.target==='filter' ? null : table.map(x=>2**x)
    const filter = p.target==='pitch' ? null :
      table.map(x=>Math.tan(Math.PI * Math.min(.46,p.cutoff*2**(3*x)/rate)))
    return {pitch, filter, offset:(first*24 % (p.hold*4))*width/p.hold, step:speed(p,bpm,rate)}
  }
  function lookup(table,phase) {
    const i = Math.floor(phase)
    return table[i] + (phase-i)*(table[(i+1)%cycle]-table[i])
  }
  // A control applies to the entire receiving unit, including future notes
  // after a rest or linked handoff. Live preview uses the same conversions.
  function applyControls(controls=[],state={volume:127,expression:127,tone:{}}) {
    if (!Array.isArray(controls)) throw new RangeError('Expected MIDI controls')
    for (const event of controls) {
      if (!event || ![1,7,11,74].includes(event.cc) || !range(event.value,0,127))
        throw new RangeError('Invalid MIDI control')
      const {cc,value} = event
      if (cc===7) state.volume = value
      if (cc===11) state.expression = value
      if (cc===1) state.tone.depth = Math.round(100*value/127)
      if (cc===74) state.tone.cutoff = Math.round(100*100**(value/127))
    }
    return state
  }
  const modulated = (patch,controls) => ({...patch,...applyControls(controls).tone})
  const scaleGain = state => state.volume*state.expression/(127*127)
  const gain = controls => scaleGain(applyControls(controls))

  function automate(rows,patch,bpm,rate,first,sample) {
    const events = new Map()
    for (const [index,row] of rows.entries()) {
      if (row.controls===undefined) continue
      if (!Array.isArray(row.controls)) throw new RangeError('Expected MIDI controls')
      for (const c of row.controls) {
        if (!range(c?.tick,0,23)) throw new RangeError('Invalid control tick')
        const at = row.index*24+c.tick
        const opening = c.tick===0 && rows[index-1]?.index!==row.index-1
        if (!events.has(at)) events.set(at,{at,start:sample(row.index,c.tick),opening,changes:[]})
        events.get(at).changes.push(c)
      }
    }
    const state = applyControls()
    const levels = [], tones = []
    function addTone(at,depth,cutoff) {
      const lfo = periodicControls({...patch,depth,cutoff},bpm,rate,first)
      tones.push({at,depth,cutoff,lfo})
    }
    addTone(-1,patch.depth,patch.cutoff)
    for (const {at,start,opening,changes} of [...events.values()].sort((a,b)=>a.at-b.at)) {
      const before = scaleGain(state)
      applyControls(changes,state)
      const level = scaleGain(state)
      if (level!==before) levels.push({start,level,opening})
      const {depth=patch.depth,cutoff=patch.cutoff} = state.tone
      const previous = tones.at(-1)
      if (depth!==previous.depth || cutoff!==previous.cutoff) addTone(at,depth,cutoff)
    }
    return {levels,tones,index:0}
  }
  function mixUnit(out,unit,levels,rate) {
    // CC7 and CC11 affect the full voice, including drum tails. Slew from
    // the event onward so the preceding note is never edited retroactively.
    let level=1, cursor=0
    for (const [index,event] of levels.entries()) {
      while (cursor<event.start) {
        out[cursor]+=unit[cursor]*level
        ++cursor
      }
      const duration = event.opening ? 0 : Math.round(rate*.003)
      const next = levels[index+1]?.start ?? out.length
      const end = Math.min(event.start+duration,next)
      const current = level
      while (cursor<end) {
        out[cursor]+=unit[cursor]*level
        ++cursor
        level=current+(event.level-current)*(cursor-event.start)/duration
      }
      if (end===event.start+duration) level=event.level
    }
    for (;cursor<out.length; ++cursor) out[cursor]+=unit[cursor]*level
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

  function synth(out, rate, patch, note) {
    const {wave,env} = patch
    const drive = patch.drive / 20, scale = drive ? 1/Math.tanh(drive) : 1
    const damping = 1/quality(patch)
    const length = note.end - note.start
    const attack = Math.min(length*.45, rate * (env === 'attack' ? .045 : .0015))
    const release = Math.min(length*.3, rate*.005)
    const decay = env === 'decay' ? Math.exp(-1/(rate*.115)) : 1
    let p = 0, z1 = 0, z2 = 0, gain = trim(patch)
    let level = note.segments[0].level
    let delta, g, previous
    // A tie carries oscillator phase, filter state and envelope through the
    // boundary. Slew volume independently so a quiet pad can open into a loud one.
    for (const segment of note.segments) {
      const {lfo} = segment
      const changing = previous!==undefined && previous!==lfo
      const clock = lfo || previous
      const base = frequency(segment.pitch)/rate
      const target = lfo?.pitch ? base : Math.min(.46,base)
      const cutoff = Math.tan(Math.PI * Math.min(.46, segment.cutoff/rate))
      delta ??= target
      g ??= cutoff
      // Retain phase and both integrator states when a held ribbon moves.
      const glide = Math.min(segment.end - segment.start, Math.round(rate*.0015))
      const bend = (target - delta)/glide, sweep = (cutoff - g)/glide
      const fade = Math.min(segment.end - segment.start, Math.round(rate*.003))
      const change = (segment.level - level)/fade
      for (let i=segment.start; i<segment.end; ++i) {
        // Two-pole state-variable low-pass with trapezoidal integrators.
        // The feedback and cutoff can move without resetting filter history.
        const phase = clock ? (clock.offset + i*clock.step)%cycle : 0
        let step = lfo?.pitch ? Math.min(.46,delta*lookup(lfo.pitch,phase)) : Math.min(.46,delta)
        let pole = lfo?.filter ? lookup(lfo.filter,phase) : g
        if (changing && i-segment.start<glide) {
          const blend = (i-segment.start)/glide
          const oldStep = previous?.pitch ? Math.min(.46,delta*lookup(previous.pitch,phase)) : Math.min(.46,delta)
          const oldPole = previous?.filter ? lookup(previous.filter,phase) : g
          step = oldStep + blend*(step-oldStep)
          pole = oldPole + blend*(pole-oldPole)
        }
        const x = oscillator(wave, p, step)
        const band = (z1 + pole*(x-z2))/(1 + pole*(pole+damping))
        const low = z2 + pole*band
        z1 = 2*band - z1
        z2 = 2*low - z2
        const y = drive ? Math.tanh(drive * low) * scale : low
        p += step
        if (p >= 1) --p
        const envelope = Math.min(1, (i-note.start)/attack, (note.end-1-i)/release)
        out[i] += y * gain * level * envelope
        if (i - segment.start < glide) {
          delta = i+1 === segment.start+glide ? target : delta+bend
          g = i+1 === segment.start+glide ? cutoff : g+sweep
        }
        if (i - segment.start < fade)
          level = i+1 === segment.start+fade ? segment.level : level+change
        gain *= decay
      }
      previous = lfo
    }
  }

  // Build the three mono drum voices once per rate. A fixed noise stream
  // makes export repeatable. Repeated hits choke the previous hit on that part.
  let kit
  function drums(rate,offset,duration) {
    if (kit?.rate===rate && kit.offset===offset && kit.duration===duration) return kit
    const tune = 2**(offset/12), stretch = duration/100
    let seed = 0x6287
    function noise() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2147483648 - 1
    }
    const kick = new Float32Array(Math.ceil(rate*.42*stretch))
    const snare = new Float32Array(Math.ceil(rate*.23*stretch))
    const hat = new Float32Array(Math.ceil(rate*.11*stretch))
    const s = Math.min(1, rate/26000)
    const metalTune = Math.min(rate/26000,s*tune)
    let snareLow = 0, hatLow = 0
    const snareCut = 1 - Math.exp(-tau*1300*Math.sqrt(tune)/rate)
    const hatCut = 1 - Math.exp(-tau*4900*s*Math.sqrt(tune)/rate)
    for (let i=0; i<kick.length; ++i) {
      const t = i/rate
      const snap = Math.exp(-t/.0025)
      const phase = tau*tune * (51*t + 1.6*(1-Math.exp(-t/.016)) + .48*(1-snap))
      kick[i] = Math.min(1,t/.0007) * (.53 * Math.exp(-t/(.072*stretch)) *
        Math.tanh(1.55*Math.sin(phase)) + .065*snap*noise())
      if (i < snare.length) {
        const n = noise()
        snareLow += snareCut * (n-snareLow)
        const body = .18*Math.sin(tau*tune*(187*t + .4*(1-Math.exp(-t/.009)))) +
                     .08*Math.sin(tau*tune*313*t)
        snare[i] = Math.min(1,t/.0005) * (body*Math.exp(-t/(.029*stretch)) +
          (n-snareLow)*(.37*Math.exp(-t/(.045*stretch)) + .16*snap))
      }
      if (i < hat.length) {
        const n = noise()
        hatLow += hatCut * (n-hatLow)
        const metal = Math.sin(tau*metalTune*6413*t) + Math.sin(tau*metalTune*8311*t) + Math.sin(tau*metalTune*11083*t)
        hat[i] = Math.min(1,t/.0003) * Math.exp(-t/(.018*stretch)) * (.24*(n-hatLow) + .046*metal)
      }
    }
    kit = {rate, offset, duration, kick, snare, hat}
    return kit
  }

  // Optional drum model. A band-pass section with unity peak gain shapes
  // the wire and metal noise. Keep its centre below Nyquist at low rates.
  function bandpass(rate,hz,q) {
    const g = Math.tan(Math.PI*Math.min(.42,hz/rate))
    const k = 1/q, a = 1/(1+g*(g+k))
    let z1=0, z2=0
    return x=>{
      const band = (z1 + g*(x-z2))*a
      z1 = 2*band-z1
      z2 += 2*g*band
      return k*band
    }
  }
  function analogDrum(rate,offset,duration,part) {
    const tune = 2**(offset/12), stretch = duration/100
    const tail = {kick:.72, snare:.36, hat:.15}[part]
    const voice = new Float32Array(Math.ceil(tail*stretch*rate))
    // Separate fixed streams make strikes independent of kit build order.
    const seed = {kick:13, snare:17, hat:19}[part]
    if (part==='kick') {
      const click = bandpass(rate,2800,1)
      for (let i=0; i<voice.length; ++i) {
        const t = i/rate
        // Integrate two exponential pitch drops, a beater transient and
        // the slower sweep into the sustained fundamental at 49 Hz.
        const phase = tau*tune*(49*t + 2.9*(1-Math.exp(-t/.025)) + .78*(1-Math.exp(-t/.0036)))
        const drum = Math.sin(phase) + .16*Math.sin(1.97*phase)*Math.exp(-t/.018)
        const body = Math.tanh(1.7*drum)*Math.exp(-t/(.108*stretch))
        const tap = click(heldValue(seed,i))*Math.exp(-t/.003)
        voice[i] = Math.min(1,t/.00065)*(.61*body + .17*tap)
      }
    } else if (part==='snare') {
      const wire = bandpass(rate,3100*Math.sqrt(tune),.75)
      const snap = bandpass(rate,6300*Math.sqrt(tune),1.6)
      for (let i=0; i<voice.length; ++i) {
        const t = i/rate, n = heldValue(seed,i)
        const phase = tau*tune*(178*t + .49*(1-Math.exp(-t/.008)))
        const skin = .23*Math.sin(phase) + .12*Math.sin(1.63*phase)
        const body = skin*Math.exp(-t/(.044*stretch))
        const wires = .58*wire(n)*Math.exp(-t/(.057*stretch))
        const crack = .48*snap(n)*Math.exp(-t/.007)
        voice[i] = Math.min(1,t/.00045)*Math.tanh(body+wires+crack)
      }
    } else {
      // Inharmonic square oscillators excite a narrow metallic band.
      // A separate noise burst gives the initial closed-hat strike.
      const scale = Math.min(1,rate/28000)*tune
      const steps = [389,527,711,867,1024,1531].map(hz=>hz*scale/rate)
      const phases = steps.map((_,i)=>i*.139)
      const ring = bandpass(rate,8500*Math.sqrt(tune),1.8)
      const tick = bandpass(rate,10300*Math.sqrt(tune),1.1)
      for (let i=0; i<voice.length; ++i) {
        const t = i/rate
        let sum=0
        for (let j=0; j<steps.length; ++j) {
          sum += oscillator('square',phases[j],steps[j])
          phases[j] += steps[j]
          if (phases[j]>=1) --phases[j]
        }
        const metal = .24*ring(sum)*Math.exp(-t/(.022*stretch))
        const hiss = .37*tick(heldValue(seed,i))*Math.exp(-t/(.011*stretch))
        voice[i] = Math.min(1,t/.0003)*Math.tanh(metal+hiss)
      }
    }
    return voice
  }
  // Lazily build only the parts in use. Bound the cache while tuning and
  // retain enough voices for simultaneous A/B kits without rebuilding rolls.
  const voices = new Map()
  function drumVoice(rate,patch,part) {
    // Kit-wide tuning and decay belong to the analog model. Individual
    // voices work on either kit, with independent loudness and timing.
    const classic = patch.drumModel==='classic'
    const params = patch.drums?.[part] ?? drumDefaults
    const tune = classic ? params.tune : patch.drumTune + params.tune
    const decay = classic ? params.decay : patch.drumDecay*params.decay/100
    const key = [rate,patch.drumModel,tune,decay,part].join('/')
    if (!voices.has(key)) {
      if (voices.size>=12) voices.delete(voices.keys().next().value)
      voices.set(key,classic ? drums(rate,tune,decay)[part] : analogDrum(rate,tune,decay,part))
    }
    return voices.get(key)
  }

  // Render one uninterrupted run on one instrument. End its tails when
  // control passes to the other unit, even if the same pad plays on both.
  function playRun(rows, sample, rate, out, patch, automation) {
    const parts = {kick:[], snare:[], hat:[]}
    const notes = []
    for (const row of rows) {
      for (const hit of row.hits) {
        if (!Object.hasOwn(parts,hit.part) || !range(hit.tick,0,23) || !range(hit.level,1,127))
          throw new RangeError('Invalid drum strike')
        const track = parts[hit.part], start = sample(row.index,hit.tick)
        if (track.length && track.at(-1).start >= start)
          throw new RangeError('Duplicate or unordered drum strike')
        track.push({start, level:hit.level/127*drumGain(patch,hit.part)})
      }
      for (const n of row.notes) {
        const flux = n.flux === true
        if (!isPitch(n.pitch) || !range(n.tick,0,23) || !range(n.gate,1,24-n.tick) ||
            (n.flux !== undefined && typeof n.flux !== 'boolean') ||
            (!flux && !Number.isInteger(n.pitch)) ||
            !range(row.volume,0,127) || typeof n.tie !== 'boolean')
          throw new RangeError('Invalid synth segment')
        const start = sample(row.index,n.tick), end = sample(row.index,n.tick+n.gate)
        let note = notes.at(-1)
        if (n.tie) {
          if (note?.end !== start || note.flux !== flux || (!flux && note.pitch !== n.pitch))
            throw new RangeError('Tie requires a contiguous pitch or ribbon stroke')
        } else {
          if (note && note.end > start) throw new RangeError('Overlapping synth notes')
          note = {start, pitch:n.pitch, flux, segments:[]}
          notes.push(note)
        }
        note.end = end
        // Split at controller changes and holds without adding attacks.
        for (let tick=n.tick; tick<n.tick+n.gate;) {
          const at = row.index*24 + tick
          const {tones} = automation
          while (tones[automation.index+1]?.at<=at) ++automation.index
          const {depth,cutoff,lfo} = tones[automation.index]
          const nextChange = tones[automation.index+1]?.at ?? Infinity
          const nextHold = depth && !lfo ? patch.hold-at%patch.hold : Infinity
          const next = Math.min(n.tick+n.gate,tick+nextHold,tick+(nextChange-at))
          const value = lfo ? 0 : depth*heldValue(patch.seed,Math.floor(at/patch.hold))/100
          note.segments.push({start:sample(row.index,tick), end:sample(row.index,next),lfo,
            pitch:n.pitch + (patch.target === 'filter' ? 0 : 12*value),
            cutoff:cutoff * (patch.target === 'pitch' ? 1 : 2 ** (3*value)),
            level:row.volume/127})
          tick = next
        }
      }
    }
    for (const note of notes) synth(out, rate, patch, note)
    const limit = sample(rows.at(-1).index,24)
    for (const [part,hits] of Object.entries(parts)) {
      if (!hits.length) continue
      const voice = drumVoice(rate,patch,part)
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
      if (!Number.isSafeInteger(f.index) || !Number.isSafeInteger(f.index*24+23) ||
          f.index < 0 || f.index < previous ||
          f.index-first >= 64 || !['a','b'].includes(f.unit) || seen[f.unit] === f.index ||
          !Array.isArray(f.notes) || f.notes.length > 24 || !Array.isArray(f.hits) || f.hits.length > 24)
        throw new RangeError('Expected up to 64 ordered positions on A and B')
      previous = f.index
      seen[f.unit] = f.index
    }
    // Round each boundary from the window origin. Rounding individual tick
    // lengths would shift the final beat at tempos such as 137 BPM.
    const sample = (index,tick) => Math.round(((index-first)*24+tick)*15*rate/(24*bpm))
    const out = new Float32Array(sample(last,24))
    for (const unit of ['a','b']) {
      const patch = patchFor(unit,settings[unit])
      const rows = frames.filter(f => f.unit === unit)
      const automation = automate(rows,patch,bpm,rate,first,sample)
      const buffer = automation.levels.length ? new Float32Array(out.length) : out
      for (let i=0; i<rows.length;) {
        let j = i+1
        while (j < rows.length && rows[j].index === rows[j-1].index+1) ++j
        playRun(rows.slice(i,j), sample, rate, buffer, patch, automation)
        i = j
      }
      if (buffer!==out) mixUnit(out,buffer,automation.levels,rate)
    }
    for (let i=0; i<out.length; ++i) out[i] = .90 * Math.tanh(out[i])
    return out
  }

  // Playback, worker revisions and WAV export share pattern boundaries.
  // A plan contains only already checked frames, patches and order indices.
  function arrange({loops,order,length},bpm,rate) {
    const buffers = new Map()
    for (const [key,{frames,patch}] of loops)
      buffers.set(key,render(frames,bpm,rate,patch))
    const count = length*order.length
    if (order.length===1) return {count,samples:buffers.get(order[0])}
    const samples = new Float32Array(Math.round(rate*count*15/bpm))
    order.forEach((key,i)=>{
      const at = Math.round(rate*i*length*15/bpm)
      samples.set(buffers.get(key).subarray(0,samples.length-at),at)
    })
    return {count,samples}
  }
  function worker() {
    if (!moduleSource || typeof Worker!=='function') throw Error('Background rendering unavailable')
    // No imports, network requests, or interpolation of project data. Only
    // the mono PCM buffer is transferred back to the window.
    const code = new Blob([moduleSource,`
      self.onmessage = ({data})=>{
        const result = TribeAudio.arrange(data.plan,data.bpm,data.rate)
        self.postMessage(result,[result.samples.buffer])
      }`],{type:'text/javascript'})
    const url = URL.createObjectURL(code)
    try { return new Worker(url) }
    finally { URL.revokeObjectURL(url) }
  }

  // The preview starts the LFO on contact. A short control buffer clocks
  // it on the audio thread, even between pointer moves.
  function modulation(ctx, p, bpm, osc, filter, node) {
    const count = p.lfo==='hold' ? 256 : 4
    const source = node(ctx.createBufferSource())
    const buffer = ctx.createBuffer(1,width*count,ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    if (p.lfo==='hold') {
      for (let i=0; i<count; ++i)
        samples.fill(heldValue(p.seed,i)*p.depth/100, i*width, (i+1)*width)
    } else samples.set(periodic(p))
    source.buffer = buffer
    source.loop = true
    source.playbackRate.value = speed(p,bpm,ctx.sampleRate)
    function send(target,cents) {
      const amount = node(ctx.createGain())
      amount.gain.value = cents
      source.connect(amount)
      amount.connect(target)
    }
    if (p.target !== 'filter') send(osc.detune,1200)
    if (p.target !== 'pitch') send(filter.detune,3600)
    return source
  }

  // One native voice per ribbon contact. Its release stage is independent
  // of the VCA so even a quick tap during the attack ends without a step.
  function live(ctx, settings, bpm=120) {
    const p = patchFor('a',settings)
    if (!Number.isFinite(bpm) || bpm<40 || bpm>240) throw new RangeError('Invalid preview tempo')
    const nodes = []
    let osc, control, expression, release, done=false
    function node(n) { nodes.push(n); return n }
    function cleanup() {
      for (const n of nodes) n.disconnect()
      nodes.length = 0
      if (osc) osc.onended = null
      osc = control = expression = release = null
    }
    function check(pitch, volume) {
      if (!isPitch(pitch) || !Number.isFinite(volume) || volume<0 || volume>127)
        throw new RangeError('Invalid ribbon pitch or level')
    }
    function start(pitch,volume=100) {
      if (done || osc) return
      check(pitch,volume)
      try {
        osc = node(ctx.createOscillator())
        const filter = node(ctx.createBiquadFilter())
        const vca = node(ctx.createGain())
        expression = node(ctx.createGain())
        release = node(ctx.createGain())
        osc.type = p.wave === 'saw' ? 'sawtooth' : p.wave
        osc.frequency.value = frequency(pitch)
        filter.type = 'lowpass'
        filter.frequency.value = p.cutoff
        filter.Q.value = 20*Math.log10(quality(p))
        osc.connect(filter)
        if (p.drive) {
          // Leave headroom at the shaper input for the resonant peak.
          const input = node(ctx.createGain()), shape = node(ctx.createWaveShaper())
          input.gain.value = 1/6
          const d = p.drive/20
          shape.curve = Float32Array.from({length:2049},(_,i)=>
            Math.tanh(6*d*(i/1024-1))/Math.tanh(d))
          filter.connect(input)
          input.connect(shape)
          shape.connect(vca)
        } else filter.connect(vca)
        if (p.depth) control = modulation(ctx,p,bpm,osc,filter,node)
        vca.connect(expression)
        expression.connect(release)
        release.connect(ctx.destination)
        expression.gain.value = volume/127
        const now = ctx.currentTime, peak = now + (p.env==='attack' ? .045 : .0015)
        vca.gain.setValueAtTime(0,now)
        vca.gain.linearRampToValueAtTime(trim(p),peak)
        if (p.env==='decay') vca.gain.setTargetAtTime(0,peak,.115)
        osc.onended = cleanup
        control?.start(now)
        osc.start(now)
      } catch (error) {
        done = true
        cleanup()
        throw error
      }
    }
    function move(pitch,volume=100) {
      if (done || !osc) return
      check(pitch,volume)
      const now = ctx.currentTime
      osc.frequency.setTargetAtTime(frequency(pitch),now,.0015)
      expression.gain.setTargetAtTime(volume/127,now,.003)
    }
    function stop() {
      if (done) return
      done = true
      if (!osc) return
      const now = ctx.currentTime
      release.gain.setValueAtTime(1,now)
      release.gain.linearRampToValueAtTime(0,now+.006)
      control?.stop(now+.007)
      osc.stop(now+.007)
      if (ctx.state!=='running') cleanup()
    }
    return {start,move,stop}
  }

  // MIDI drum monitor. Reuse the renderer's exact strike at the context
  // rate. Each caller can choke its own previous voice without muting B.
  const buffers = new WeakMap()
  function hit(ctx,settings,part,level=100) {
    if (!drumParts.includes(part) || !range(level,0,127))
      throw new RangeError('Invalid drum strike')
    const p = patchFor('a',settings)
    checkRate(ctx.sampleRate)
    const volume = .90*level/127*drumGain(p,part)
    if (!volume) return {stop(){}}
    const voice = drumVoice(ctx.sampleRate,p,part)
    let cache = buffers.get(ctx)
    if (!cache) buffers.set(ctx,cache=new WeakMap())
    if (!cache.has(voice)) {
      const buffer = ctx.createBuffer(1,voice.length,ctx.sampleRate)
      const data = buffer.getChannelData(0), release = ctx.sampleRate*.003
      for (let i=0; i<data.length; ++i)
        data[i] = voice[i]*Math.min(1,(data.length-1-i)/release)
      cache.set(voice,buffer)
    }
    let source = ctx.createBufferSource(), gain = ctx.createGain(), done = false
    function cleanup() {
      done = true
      source.onended = null
      source.disconnect()
      gain.disconnect()
      source = gain = null
    }
    try {
      source.buffer = cache.get(voice)
      gain.gain.value = volume
      source.connect(gain)
      gain.connect(ctx.destination)
      source.onended = cleanup
      source.start(ctx.currentTime)
    } catch (error) {
      cleanup()
      throw error
    }
    return {stop(){
      if (done) return
      done = true
      const now = ctx.currentTime
      gain.gain.setValueAtTime(volume,now)
      gain.gain.linearRampToValueAtTime(0,now+.003)
      source.stop(now+.004)
      if (ctx.state!=='running') cleanup()
    }}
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

  globalThis.TribeAudio = Object.freeze({render, wav, arrange, worker, defaults, analogDefaults, holds,
    live, hit, modulated, gain})
  if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.TribeAudio
})()
