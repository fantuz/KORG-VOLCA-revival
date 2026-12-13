// Offline Standard MIDI Files. No port access or SysEx transmission.
'use strict'
globalThis.MidiFile = (() => {
  const S = globalThis.Score
  const PPQ = 96, STEP = 24, BAR = 384
  const MAX_BYTES = 16 * 1024 * 1024, MAX_TEXT = 1024 * 1024, MAX_EVENTS = 1000000
  const prefix = 'Volca Revival Studio/1:'
  const utf = new TextEncoder()
  const text = new TextDecoder()
  const channels = [0,1,2,3,4,5,6,7,8,10,11,12,...Array(10).fill(9),13]
  const clamp = (n,lo,hi) => Math.max(lo, Math.min(hi, Math.round(n)))

  function route(i, note) {
    const track = S.tracks[i]
    if (!track || !Number.isInteger(i)) throw new RangeError('Unknown part')
    const pitch = track.drum ? track.pitch : note
    if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) throw new RangeError('Invalid pitch')
    return [channels[i], pitch]
  }

  function inverse(channel, note) {
    const i = channels.findIndex((ch, j) => ch === channel &&
      (channel !== 9 || S.tracks[j].pitch === note))
    return i < 0 ? null : i
  }

  // Beats shares channel 10. Each part gets three distinct controller numbers.
  function controls(i, mix) {
    if (channels[i] === 9) {
      const j = i-12
      return [[20+j,mix.cutoff], [102+j,mix.color], [j<8 ? 112+j : 77+j,mix.decay]]
    }
    const pan = clamp(64+mix.pan*(mix.pan<0 ? .64 : .63),0,127)
    return [[7,clamp(mix.level*127/100,0,127)], [10,pan],
      [94,clamp(mix.send*127/100,0,127)], [74,mix.cutoff], [71,mix.color], [75,mix.decay]]
  }

  // A text meta event avoids a proprietary manufacturer ID. Its first eight
  // hex digits cover the whole file, with those digits treated as ASCII zeros.
  // This catches accidental edits. It does not establish authorship.
  const table = Uint32Array.from({length:256}, (_, n) => {
    for (let j=0; j<8; j++) n = (n>>>1) ^ (n&1 ? 0xedb88320 : 0)
    return n
  })
  function checksum(bytes, offset) {
    let n = 0xffffffff
    for (let j=0; j<bytes.length; j++) {
      const x = j >= offset && j < offset+8 ? 48 : bytes[j]
      n = table[(n^x)&255] ^ (n>>>8)
    }
    return ((n^0xffffffff)>>>0).toString(16).padStart(8,'0')
  }
  function vlq(n) {
    const result = [n&127]
    while (n >>>= 7) result.unshift(128 | (n&127))
    return result
  }
  function meta(out, type, data, delta=0) {
    out.push(...vlq(delta), 255, type, ...vlq(data.length))
    for (const b of data) out.push(b)
  }
  function chunk(data) {
    const n = data.length
    const track = new Uint8Array(n+8)
    track.set([77,84,114,107,n>>>24,n>>>16,n>>>8,n])
    track.set(data,8)
    return track
  }

  function renderTrack(p, i, song) {
    const t = S.tracks[i], ch = channels[i], data = []
    const name = 'VR ' + String(i+1).padStart(2,'0') + ' ' + S.groups[t.group] + ' ' + t.label
    meta(data,3,utf.encode(name))
    let previous = 0
    if (S.audible(p,i)) {
      const last = new Map(), events = []
      for (let k=0; k<song.length; k++) {
        const {scene,position} = song[k]
        const n = S.timeAt(p,i,position)
        if (n === null) continue
        const hits = S.events(p.scenes[scene][i],i,n,Infinity,{linked:p.linked})
        const mix = S.params(p,scene,i,n)
        if (hits[0]?.cutoff != null) mix.cutoff = hits[0].cutoff
        for (const [cc,value] of controls(i,mix)) {
          if (last.get(cc) === value) continue
          events.push([k*STEP,0xb0|ch,cc,value])
          last.set(cc,value)
        }
        for (const hit of hits) {
          const at = k*STEP+hit.offset
          const [,pitch] = route(i,hit.note)
          const end = Math.min(at+hit.gate, song[k].end)
          events.push([at,0x90|ch,pitch,hit.velocity],[end,0x80|ch,pitch,0])
        }
      }
      // Release before the next attack. Stable sorting keeps the CCs ahead of note-on.
      events.sort((a,b) => a[0]-b[0] || (b[1]<144)-(a[1]<144))
      for (const [tick,status,a,b] of events) {
        data.push(...vlq(tick-previous),status,a,b)
        previous=tick
      }
    }
    meta(data,47,[],song.length*STEP-previous)
    return chunk(data)
  }

  function encode(project, {embed=true}={}) {
    const p = S.upgrade(project)
    const count = p.chaining ? p.chain.length : 1
    const conductor = [], song = [], c = S.cursor(p)
    const tempo = Math.round(60000000/p.bpm)
    meta(conductor,3,utf.encode(p.name))
    meta(conductor,81,[tempo>>>16,(tempo>>>8)&255,tempo&255])
    meta(conductor,88,[4,2,24,8])
    let offset
    if (embed) {
      const json = JSON.stringify(p).replace(/[^\x20-\x7e]/g, s =>
        '\\u'+s.charCodeAt(0).toString(16).padStart(4,'0'))
      if (json.length > MAX_TEXT) throw new Error('Project too large for MIDI metadata')
      meta(conductor,1,utf.encode(prefix+'00000000'+json))
      offset = 14 + 8 + conductor.length - json.length - 8
    }
    for (let k=0; k<count*16; k++) {
      if (k%16 === 0) meta(conductor,6,utf.encode('Scene '+S.letters[c.scene]),k ? BAR : 0)
      song.push({scene:c.scene,position:c.position})
      S.advance(c,p)
    }
    meta(conductor,47,[],BAR)
    for (let j=song.length-1; j>=0; j--) {
      song[j].end = song[j].scene === song[j+1]?.scene ? song[j+1].end : (j+1)*STEP
    }
    const tracks = [chunk(conductor), ...S.tracks.map((_,i) => renderTrack(p,i,song))]
    const bytes = new Uint8Array(14+tracks.reduce((sum,t) => sum+t.length,0))
    bytes.set([77,84,104,100,0,0,0,6,0,1,0,tracks.length,0,PPQ])
    let at=14
    for (const track of tracks) { bytes.set(track,at); at+=track.length }
    if (embed) bytes.set(utf.encode(checksum(bytes,offset)),offset)
    return bytes
  }

  function parse(bytes) {
    const invalid = () => { throw new Error('Invalid or truncated Standard MIDI File') }
    let pos=0, end=bytes.length, count=0
    function take(length) {
      if (pos+length>end) invalid()
      pos+=length
      return bytes.subarray(pos-length,pos)
    }
    function byte() { if (pos>=end) invalid(); return bytes[pos++] }
    const u16 = () => byte()*256+byte()
    const u32 = () => u16()*65536+u16()
    function variable() {
      let value=0
      for (let j=0; j<4; j++) {
        const b=byte()
        value=value*128+(b&127)
        if (b<128) return value
      }
      invalid()
    }
    if (u32()!==0x4d546864) invalid()
    const size=u32(), format=u16(), tracks=u16(), ppq=u16()
    if (size<6 || !tracks || tracks>256 || !ppq || (!format && tracks!==1)) invalid()
    if (format>1 || ppq&0x8000) throw new Error('Choose format 0 or 1 MIDI with quarter-note timing')
    take(size-6)
    const file={notes:[],ccs:[],tempos:[],duration:0, warnings:new Set(), ppq}
    const maxTime=ppq*4*S.letters.length
    for (let track=0; track<tracks; track++) {
      if (u32()!==0x4d54726b) invalid()
      const length=u32()
      if (pos+length>bytes.length) invalid()
      end=pos+length
      let time=0, running=0, ended=false
      const held=new Map()
      while (pos<end) {
        if (++count>MAX_EVENTS) throw new Error('MIDI event limit exceeded')
        time+=variable()
        let status=byte()
        if (status<128) {
          if (!running) invalid()
          status=running
          pos--
        }
        running=status<240 ? status : 0
        if (status===255) {
          const type=byte()
          if (type>127) invalid()
          const value=take(variable())
          if (type===47) {
            if (value.length || pos!==end) invalid()
            ended=true
          } else if (type===81) {
            if (value.length!==3 || !value.some(Boolean)) invalid()
            if (file.tempos.length<4096)
              file.tempos.push([time,value[0]*65536+value[1]*256+value[2]])
          } else if (type===88 && (value[0]!==4 || value[1]!==2)) {
            file.warnings.add('Time signatures were interpreted as 4/4.')
          } else if (type===3) {
            const name=text.decode(value.subarray(0,256))
            if (!track && !file.name) file.name=name
            if (/^VR [0-9]{2} /.test(name)) file.studio=true
          } else if (type===1 && text.decode(value.subarray(0,prefix.length))===prefix) {
            if (file.payload) file.ambiguous=true
            file.payload=value.subarray(prefix.length)
            file.offset=pos-file.payload.length
          }
          continue
        }
        if (status===240 || status===247) { take(variable()); continue }
        if (status>=240) invalid()
        const type=status>>4, ch=status&15, a=byte(), b=type===12||type===13 ? 0 : byte()
        if (a>127 || b>127) invalid()
        if (time>=maxTime && type!==8 && !(type===9 && b===0)) {
          if (type===9) file.warnings.add('Only the first eight bars were imported.')
          continue
        }
        const key=ch*128+a
        if (type===9 && b) {
          const event={time,ch,pitch:a,velocity:b}
          file.notes.push(event)
          if (!held.has(key)) held.set(key,{notes:[],index:0})
          held.get(key).notes.push(event)
        } else if (type===8 || type===9) {
          const queue=held.get(key)
          if (queue) {
            queue.notes[queue.index++].end=time
            if (queue.index===queue.notes.length) held.delete(key)
          }
        } else if (type===11) {
          file.ccs.push({time,ch,cc:a,value:b})
        }
        if (file.notes.length+file.ccs.length>65536) throw new Error('Too many events in eight bars')
      }
      if (!ended) invalid()
      file.duration=Math.max(file.duration,time)
      end=bytes.length
    }
    if (pos!==end) invalid()
    return file
  }

  // Conventional MIDI has no scene masks or per-lane lengths. Quantize in
  // absolute time before choosing a bar, preserving delayed Keys attacks.
  function fallback(file) {
    const {notes,ccs,warnings,ppq} = file
    const p=S.make()
    p.name=(file.name||'').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,64) || 'MIDI import'
    warnings.add('MIDI sketch in 4/4. Notes and gates are quantized. Keep the source MIDI for unsupported controls and performance details.')
    if (!notes.length) warnings.add('No playable note events in the first eight bars.')
    const tempos=file.tempos.sort((a,b) => a[0]-b[0])
    const bpm=tempos.length ? 60000000/tempos[0][1] : 120
    p.bpm=clamp(bpm,40,240)
    if (tempos.length>1 || Math.abs(bpm-p.bpm)>.01) warnings.add('One rounded tempo in the range 40–240 BPM was used.')
    const ticks = time => Math.round(time*PPQ/ppq)
    const bars=clamp(Math.ceil(file.duration/(ppq*4)),1,S.letters.length)
    p.chain=S.letters.slice(0,bars)
    p.chaining=bars>1
    const grouped=new Map(), poly=new Set()
    for (const note of notes) {
      const key=note.time+':'+note.ch
      if (!grouped.has(key)) grouped.set(key,[])
      const group=grouped.get(key)
      if (group.length) poly.add(note.ch)
      group.push(note)
    }
    function melodic(ch) {
      if (file.studio) return inverse(ch,0) ?? 3
      return ch<3 && !poly.has(ch) ? ch : 3
    }
    const gm={35:12,37:13,40:13,41:14,45:14,47:15,48:15,44:16,51:21,52:21,55:21,57:21}
    const occupied=new Set()
    function insert(hit, i, pitches) {
      const track=S.tracks[i]
      const tick=ticks(hit.time)
      const grid=i===3 ? 1 : track.type==='synth' ? 12 : 24
      const start=Math.round(tick/grid)*grid
      const bar=Math.floor(start/BAR)
      if (bar>=bars) {
        warnings.add('Notes beyond the imported bars were dropped.')
        return
      }
      const half=grid===12 && start%24===12
      const index=Math.floor(start/STEP)%track.size
      const key=[bar,i,index,half].join(':')
      if (occupied.has(key)) {
        warnings.add('Overlapping hits were reduced to the first per cell.')
        return
      }
      occupied.add(key)
      if (track.size===8) warnings.add('Monotribe rows fold into eight positions per bar.')
      const s=p.scenes[bar][i].steps[index]
      if ('velocity' in s) s.velocity=hit.velocity
      if (track.drum) return
      const gate=hit.end===undefined ? STEP : ticks(hit.end-hit.time)
      if (hit.end===undefined) warnings.add('Unreleased notes were given a one-step gate.')
      if (half) s.half=hit.pitch
      else s.note=hit.pitch
      s.gate=i<3 ? clamp(gate/4,1,6) : clamp(gate,1,i===3?96:24)
      if (i===3) {
        s.offset=start%STEP
        const intervals=pitches.map(n=>n-hit.pitch).join(',')
        const chord=Object.keys(S.chords).find(name=>S.chords[name].join(',')===intervals)
        s.chord=chord||'Single'
        if (!chord) warnings.add('Unrecognized chords were reduced to their lowest note.')
      }
    }
    const groups=Array.from(grouped.values()).sort((a,b)=>a[0].time-b[0].time)
    for (const group of groups) {
      const ch=group[0].ch
      if (ch===9) {
        for (const hit of group) {
          const i=inverse(ch,hit.pitch) ?? gm[hit.pitch]
          if (i===undefined) warnings.add('Unknown percussion pitches were skipped.')
          else insert(hit,i)
        }
      } else {
        group.sort((a,b)=>a.pitch-b.pitch)
        const i=melodic(ch)
        if (group.length>1 && i!==3) warnings.add('Monophonic parts retained their lowest note.')
        insert(group[0],i,group.map(n=>n.pitch))
      }
    }

    // Import the three timbre controls as persistent values sampled at each
    // step. The first mixer settings apply to the whole project.
    const changes=S.tracks.map(()=>[])
    for (const event of ccs) {
      const {ch,cc,value}=event
      let i=melodic(ch)
      if (ch===9) {
        if (!file.studio) continue
        i=S.tracks.findIndex((_,j)=>channels[j]===9 &&
          controls(j,p.mix[j]).some(([id])=>id===cc))
        if (i<0) continue
      }
      const mix=p.mix[i]
      const ids=controls(i,mix).slice(-3)
      const name=['cutoff','color','decay'][ids.findIndex(([id])=>id===cc)]
      if (name) changes[i].push({step:Math.round(ticks(event.time)/STEP),name,value})
      else if (event.time===0) {
        if (cc===7) mix.level=clamp(value*100/127,0,100)
        if (cc===10) mix.pan=clamp((value-64)*100/(value<64?64:63),-100,100)
        if (cc===94) mix.send=clamp(value*100/127,0,100)
      }
    }
    changes.forEach((list,i)=>{
      if (!list.length) return
      list.sort((a,b)=>a.step-b.step)
      const {cutoff,color,decay}=p.mix[i]
      const state={cutoff,color,decay}
      let j=0
      for (let step=0; step<bars*16; step++) {
        while (j<list.length && list[j].step<=step) {
          const {name,value}=list[j++]
          state[name]=value
        }
        if (step===0) Object.assign(p.mix[i],state)
        const part=p.scenes[Math.floor(step/16)][i]
        if (step%16<part.length && Object.keys(state).some(k=>state[k]!==p.mix[i][k]))
          part.locks[step%16]={...state}
      }
    })
    return {project:S.upgrade(p),embedded:false,warnings:[...warnings]}
  }

  function decode(input) {
    const bytes=input instanceof ArrayBuffer ? new Uint8Array(input) : input
    if (!(bytes instanceof Uint8Array) || bytes.length>MAX_BYTES)
      throw new Error('Select a MIDI file up to 16 MiB')
    const file=parse(bytes)
    const data=file.payload
    if (data) {
      if (!file.ambiguous && data.length>=8 && data.length<=MAX_TEXT+8 &&
          text.decode(data.subarray(0,8))===checksum(bytes,file.offset)) {
        try {
          const project=S.upgrade(JSON.parse(text.decode(data.subarray(8))))
          return {project,embedded:true,warnings:[]}
        } catch {
          file.warnings.add('The embedded project is invalid or unsupported. MIDI events were used.')
        }
      } else {
        file.warnings.add('The MIDI file changed or the embedded checksum failed. MIDI events were used.')
      }
    }
    return fallback(file)
  }
  return {encode,decode,route,inverse,controls}
})()
