// Render the simulator's audible timeline as an offline Standard MIDI File.
'use strict'
globalThis.TribeMidi = (() => {
  // Zero-based Studio channels. Each drum gets its own channel even when the
  // two units strike the same key at once. Channel 10 belongs to Volca Beats.
  const channels = {a:[4,5,6,7], b:[8,10,11,12]}
  const parts = ['kick','snare','hat'], keys = [36,38,42]
  const step = 24, ppq = 4*step

  function check(ok) {
    if (!ok) throw new RangeError('Invalid Monotribe MIDI timeline')
  }
  function integer(value, min, max) {
    check(Number.isInteger(value) && min<=value && value<=max)
    return value
  }
  function delta(value) {
    integer(value,0,0x0fffffff)
    const bytes = [value&127]
    while (value >>>= 7) bytes.unshift(128 | value&127)
    return bytes
  }
  function label(type, text) {
    return [0,255,type,text.length,...Array.from(text,c=>c.charCodeAt(0))]
  }

  // Release, expression change, then reattack at an identical tick.
  const order = {8:0,11:1,9:2}
  function track(name, end, events, initial=[]) {
    const data = [...label(3,name),...initial]
    events.sort((a,b)=>a[0]-b[0] || order[a[1]>>4]-order[b[1]>>4])
    let last = 0
    for (const [tick,status,a,b] of events) {
      data.push(...delta(tick-last),status,a,b)
      last = tick
    }
    // All tracks cover the full performance, including silent turns and rests.
    data.push(...delta(end-last),255,47,0)
    const n = data.length, chunk = new Uint8Array(n+8)
    chunk.set([77,84,114,107,n>>>24,n>>>16,n>>>8,n])
    chunk.set(data,8)
    return chunk
  }

  function unitTracks(frames, unit, end) {
    const [channel,...drumChannels] = channels[unit]
    const synth = [], drums = []
    let volume, release
    for (const frame of frames) {
      if (frame.unit!==unit) continue
      const start = frame.index*step
      if (frame.volume!==volume || volume===undefined) {
        volume = integer(frame.volume,0,127)
        synth.push([start,176|channel,11,volume])
      }
      for (const {tick,pitch,gate,tie} of frame.notes) {
        check((tick===0 || tick===12) && typeof tie==='boolean')
        integer(pitch,0,127)
        integer(gate,1,step-tick)
        const at = start+tick
        if (tie) {
          // Keep a single held note. CC11 still follows every volume change.
          check(tick===0 && release?.[0]===at && release[2]===pitch)
          release[0] += gate
        } else {
          check(!release || release[0]<=at)
          release = [at+gate,128|channel,pitch,0]
          synth.push([at,144|channel,pitch,tick===0 ? 96 : 86],release)
        }
      }
      const previous = [-1,-1,-1]
      for (const {tick,part,level} of frame.hits) {
        const i = parts.indexOf(part)
        check(i>=0 && tick>previous[i])
        previous[i] = integer(tick,0,step-1)
        const at = start+tick, ch = drumChannels[i]
        drums.push([at,144|ch,keys[i],integer(level,1,127)], [at+1,128|ch,keys[i],0])
      }
    }
    const name = 'Monotribe '+unit.toUpperCase()
    return [track(name+' synth',end,synth), track(name+' drums',end,drums)]
  }

  function encode(frames, bpm) {
    integer(bpm,40,240)
    check(Array.isArray(frames) && frames.length>0)
    const last = {a:-1,b:-1}
    let position = -1
    for (const {index,unit} of frames) {
      check((unit==='a' || unit==='b') && index>last[unit])
      integer(index,position,position+1)
      position = last[unit] = index
    }
    const end = (position+1)*step, us = Math.round(60000000/bpm)
    const tracks = [track('Monotribe panel',end,[],[
      // The Studio MIDI reader uses this instrument name for lane routing.
      ...label(4,'Volca Revival Studio'),
      0,255,81,3,us>>>16,(us>>>8)&255,us&255,
      0,255,88,4,4,2,24,8
    ])]
    for (const unit of ['a','b']) {
      if (last[unit]>=0) tracks.push(...unitTracks(frames,unit,end))
    }
    const bytes = new Uint8Array(14+tracks.reduce((n,t)=>n+t.length,0))
    bytes.set([77,84,104,100,0,0,0,6,0,1,0,tracks.length,0,ppq])
    let offset = 14
    for (const chunk of tracks) {
      bytes.set(chunk,offset)
      offset += chunk.length
    }
    return bytes
  }
  return {encode}
})()
if (typeof module==='object' && module.exports) module.exports = globalThis.TribeMidi
