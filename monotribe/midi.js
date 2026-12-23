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
  const order = {8:0,11:1,14:2,9:3}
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
    let volume, release, bendRange=false, lastFlux=false, expression=false
    // MIDI bend range is per synth channel. Use a wide range for continuous
    // slides, then center the wheel before returning to the panel phrase.
    const bend=(at,cents)=>{
      const v=Math.max(0,Math.min(16383,8192+Math.round(8192*cents/4800)))
      synth.push([at,224|channel,v&127,v>>7])
    }
    for (const frame of frames) {
      if (frame.unit!==unit) continue
      const start = frame.index*step
      const controls=frame.controls??[]
      check(Array.isArray(controls))
      // A recorded expression lane owns CC11 for its entire local turn.
      // Put pad dynamics in attack velocity to avoid overwriting that lane.
      if((frame.local??frame.index)%8===0){
        if(expression)volume=undefined
        expression=controls.some(e=>e.cc===11&&e.tick===0)
      }
      integer(frame.volume,0,127)
      if(!expression&&frame.volume!==volume)synth.push([start,176|channel,11,frame.volume])
      volume=frame.volume
      for(const e of controls){
        check([1,7,11,74].includes(e.cc))
        synth.push([start+integer(e.tick,0,23),176|channel,e.cc,integer(e.value,0,127)])
      }
      const attack=v=>expression?Math.max(1,Math.round(v*volume/127)):v
      for (const {tick,pitch,gate,tie,flux=false} of frame.notes) {
        check(typeof flux==='boolean' && typeof tie==='boolean')
        integer(tick,0,23)
        check(Number.isFinite(pitch)&&pitch>=0&&pitch<=127)
        if(!flux){check(tick===0 || tick===12);integer(pitch,0,127)}
        integer(gate,1,step-tick)
        const at = start+tick
        if (flux) {
          if(!bendRange) {
            for(const [cc,val] of [[101,0],[100,0],[6,48],[38,0],[101,127],[100,127]])
              synth.push([at,176|channel,cc,val])
            bendRange=true
          }
          if(tie)check(lastFlux && release[0]===at)
          if(tie && Math.abs(pitch-release[2])<=48) release[0]+=gate
          else {
            check(!release || release[0]<=at)
            const key=Math.round(pitch)
            release=[at+gate,128|channel,key,0]
            synth.push([at,144|channel,key,attack(96)],release)
          }
          bend(at,(pitch-release[2])*100)
        } else if (tie) {
          // Keep a single held note. CC11 still follows every volume change.
          check(!lastFlux && tick===0 && release?.[0]===at && release[2]===pitch)
          release[0] += gate
        } else {
          check(!release || release[0]<=at)
          if(lastFlux) bend(at,0)
          release = [at+gate,128|channel,pitch,0]
          synth.push([at,144|channel,pitch,attack(tick===0 ? 96 : 86)],release)
        }
        lastFlux=flux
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
    if(lastFlux) bend(release[0],0)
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
