// Offline Standard MIDI Files. No port access or SysEx transmission.
'use strict'
globalThis.MidiFile = (() => {
  const S = globalThis.Score
  const PPQ = 96, STEP = 24
  // 256 bars of 32 sixteenths can exceed a million messages with rolls and locks.
  const MAX_BYTES = 16 * 1024 * 1024, MAX_TEXT = 1024 * 1024, MAX_EVENTS = 1500000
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

  // Bucket by native tick before scaling. Stable ordering puts all releases,
  // then controller changes, ahead of attacks even across parts in format 0.
  const routeName='Volca Revival Studio'
  const priority={8:0,11:1,9:2}
  // A lane belongs to a Studio channel. Channel 10 follows all Beats parts.
  // Give that controller one writer even when the chosen mix has step locks.
  function audibleLanes(p,ticks) {
    return (p.automation??[]).filter(lane=>lane.points[0][0]<ticks*1000&&
      channels.some((ch,i)=>ch===lane.channel-1&&S.audible(p,i)))
  }
  function channelEvents(p,i,song,buckets,lanes) {
    if (!S.audible(p,i)) return
    const last=new Map(), ch=channels[i]
    const owned=new Set(lanes.filter(l=>l.channel===ch+1).map(l=>l.cc))
    function add(tick,status,a,b) {
      const bucket=buckets[tick]??=[]
      bucket.push(((status|ch)<<16)|(a<<8)|b)
    }
    let priorMotion=null
    for (let k=0; k<song.length; k++) {
      const {scene,position,end}=song[k]
      const n=S.timeAt(p,i,position)
      if (n===null) continue
      const hits=S.playEvents(p,scene,i,n,Infinity,{midi:true,chase:k===0})
      const mix=S.params(p,scene,i,n)
      if (hits[0]?.cutoff!=null) mix.cutoff=hits[0].cutoff
      const motion=S.motionTake(p,scene,i)
      const points=S.motionMidi(motion,n,!k||!position||motion!==priorMotion)
      if(priorMotion&&motion!==priorMotion){
        for(const e of S.motionMidi(priorMotion,0,true))
          if(!e.tick&&[1,11].includes(e.cc)&&!points.some(point=>point.cc===e.cc))
            points.unshift({tick:0,cc:e.cc,value:e.cc===1?0:127})
      }
      priorMotion=motion
      for(const {tick,cc,value} of points)if(!owned.has(cc)){
        add(k*STEP+tick,0xb0,cc,value)
        last.set(cc,value)
      }
      for (const [cc,value] of controls(i,mix)) {
        if(motion?.points.some(e=>e.cc===cc))continue
        if (owned.has(cc)||last.get(cc)===value) continue
        add(k*STEP,0xb0,cc,value)
        last.set(cc,value)
      }
      for (const hit of hits) {
        const at=k*STEP+hit.offset
        const [,pitch]=route(i,hit.note)
        add(at,0x90,pitch,hit.velocity)
        add(Math.min(at+hit.gate,end),0x80,pitch,0)
      }
    }
  }

  function timing(out,event,delta=0) {
    if (event.us!==undefined) {
      const us=Math.round(event.us)
      meta(out,81,[us>>>16,(us>>>8)&255,us&255],delta)
      delta=0
    }
    if (event.meter) {
      const [beats,denominator]=event.meter.split('/').map(Number)
      meta(out,88,[beats,Math.log2(denominator),24,8],delta)
    }
  }
  // Preserve independent Rack channels and sub-step offsets. Carry held
  // notes and controller state across an excerpt's left edge.
  function rackLines(p,from,length,scale){
    if(!p.rackClips)return []
    const full=S.timeline(p),start=full.bars[from-1].tick,stop=start+length
    const lines=[]
    for(const {row,id,bus,begin,end} of RackClips.lanes(p,full)){
      if(!S.audible(p,bus)||end<=start||begin>=stop)continue
      const items=[],state=new Map(),held=[],sustained=[]
      const channel=row.channel-1
      let chased=false
      const push=(tick,op,k,v)=>items.push({tick,raw:[op|channel,k,v]})
      function chase(){
        if(chased)return
        chased=true
        for(const args of state.values())push(0,...args)
        // The key came up before the selection but the pedal still owns
        // the sound. Replay a key press and release under the chased CC64.
        for(const [n,v] of sustained){push(0,144,n,v);push(0,128,n,0)}
        for(const [n,v] of held)push(0,144,n,v)
      }
      RackTape.messages(row,end,(at,op,k,v)=>{
        const release=op===128
        if(at<start){
          if(op===144)held.push([k,v])
          else if(release){
            const i=held.findIndex(([n])=>n===k)
            if(i>=0){
              const [note]=held.splice(i,1)
              if(state.get(64)?.[2]>=64)sustained.push(note)
            }
          }else{
            if(op===176&&(k===121||k===64&&v<64))sustained.length=0
            if(op===176&&k===121)state.clear()
            state.set(op===224?'bend':k,[op,k,v])
          }
          return
        }
        chase()
        if(at>stop||at===stop&&!release)return
        const tick=Math.min(length*scale-(at>=stop?0:1),Math.round((at-start)*scale))
        push(tick,op,k,v)
      })
      const playing=[]
      for(const {raw:[op,k]} of items){
        if((op>>4)===9)playing.push(k)
        if((op>>4)===8&&playing.includes(k))playing.splice(playing.indexOf(k),1)
      }
      for(const k of playing)push(length*scale,128,k,0)
      if(items.length){
        if(end>=stop)push(length*scale,176,64,0)
        lines.push({name:'Rack '+(id+1)+' '+RackTape.names[row.slot],items})
      }
    }
    return lines
  }
  function rackTrack(line,length){
    const data=[]
    meta(data,3,utf.encode(line.name))
    let prior=0
    for(const {tick,raw} of line.items){data.push(...vlq(tick-prior),...raw);prior=tick}
    meta(data,47,[],length-prior)
    return chunk(data)
  }
  function track(p,map,scale,parts,conductor,lanes,start,extra=[]) {
    const data=conductor??[]
    if (!conductor) {
      const i=parts[0], t=S.tracks[i]
      const name='VR '+String(i+1).padStart(2,'0')+' '+S.groups[t.group]+' '+t.label
      meta(data,3,utf.encode(name))
    }
    const length=map.ticks, buckets=[]
    for (const i of parts) channelEvents(p,i,map.steps,buckets,lanes)
    // Keep sub-tick timing up to the selected export PPQ. Write shared Beats
    // CCs just once and chase the last earlier value into an excerpt.
    const changes=extra.flatMap(line=>line.items)
    for (const {channel,cc,points} of lanes) {
      if(!parts.includes(channels.indexOf(channel-1)))continue
      let prior
      for (const [at,value] of points) {
        if(at<start){prior=value;continue}
        if(at>=start+length*1000)break
        if(at===start)prior=undefined
        const tick=Math.min(length*scale-1,Math.round((at-start)*scale/1000))
        changes.push({tick,channel,cc,value})
      }
      if(prior!==undefined)changes.unshift({tick:0,channel,cc,value:prior})
    }
    changes.sort((a,b)=>a.tick-b.tick)
    // The conductor already contains the tempo and meter at the selection start.
    let previous=0, bar=0, change=1, point=0
    function delta(tick) {
      const d=tick*scale-previous
      previous=tick*scale
      return d
    }
    function writeCC(end){
      while(point<changes.length&&changes[point].tick<=end){
        const {tick,channel,cc,value,raw}=changes[point++]
        data.push(...vlq(tick-previous),...(raw||[0xb0|(channel-1),cc,value]))
        previous=tick
      }
    }
    for (let tick=0; tick<=length; tick++) {
      if(point<changes.length)writeCC(tick*scale-1)
      if (conductor) {
        if (map.events[change]?.tick===tick) timing(data,map.events[change++],delta(tick))
        if (map.bars[bar]?.tick===tick)
          meta(data,6,utf.encode('Scene '+S.letters[map.bars[bar++].scene]),delta(tick))
      }
      const events=buckets[tick]
      if(events)events.sort((x,y)=>priority[x>>>20]-priority[y>>>20])
      if(point<changes.length&&changes[point].tick===tick*scale){
        while(events?.length&&events[0]>>>20===8){
          const event=events.shift()
          data.push(...vlq(delta(tick)),event>>>16,(event>>>8)&127,event&127)
        }
        writeCC(tick*scale)
      }
      if(!events)continue
      for (const event of events)
        data.push(...vlq(delta(tick)),event>>>16,(event>>>8)&127,event&127)
    }
    meta(data,47,[],delta(length))
    return chunk(data)
  }

  function encode(project, options={}) {
    const p=S.upgrade(project)
    const count=p.chaining ? p.chain.length : 1
    const {embed=true,format=1,ppq=PPQ,from=1,to=count}=options
    if (typeof embed!=='boolean' || ![0,1].includes(format) || ![96,480,960].includes(ppq))
      throw new Error('Choose MIDI format 0 or 1 and 96, 480 or 960 PPQ')
    if (!Number.isInteger(from) || !Number.isInteger(to) || from<1 || to<from || to>count)
      throw new Error('Choose an inclusive MIDI bar range inside the arrangement')
    if (embed && (format!==1 || ppq!==PPQ || from!==1 || to!==count))
      throw new Error('Choose Sequence only to change MIDI format, resolution or range')
    const conductor=[], map=S.timeline(p,from,to), song=map.steps
    meta(conductor,3,utf.encode(p.name))
    timing(conductor,map.events[0])
    let offset
    if (embed) {
      const json = JSON.stringify(p).replace(/[^\x20-\x7e]/g, s =>
        '\\u'+s.charCodeAt(0).toString(16).padStart(4,'0'))
      if (json.length > MAX_TEXT) throw new Error('Project too large for MIDI metadata')
      meta(conductor,1,utf.encode(prefix+'00000000'+json))
      offset = 14 + 8 + conductor.length - json.length - 8
    }
    for (let j=song.length-1; j>=0; j--) {
      song[j].end = song[j].scene === song[j+1]?.scene ? song[j+1].end : (j+1)*STEP
    }
    // A merged track has no separate part names. Keep the routing hint
    // without carrying a Studio project or personal notes in the sequence.
    if (!format) meta(conductor,4,utf.encode(routeName))
    const ids=S.tracks.map((_,i)=>i), scale=ppq/PPQ
    let start=0
    if(p.automation?.length)for(let i=0;i<from-1;i++)start+=S.barSteps(p,i)*STEP*1000
    const lanes=audibleLanes(p,start/1000+map.ticks)
    const rack=rackLines(p,from,map.ticks,scale)
    const tracks=[track(p,map,scale,format ? [] : ids,conductor,lanes,start,format?[]:rack)]
    if (format) for (const i of ids) tracks.push(track(p,map,scale,[i],null,lanes,start))
    if(format)for(const line of rack)tracks.push(rackTrack(line,map.ticks*scale))
    const bytes = new Uint8Array(14+tracks.reduce((sum,t) => sum+t.length,0))
    bytes.set([77,84,104,100,0,0,0,6,0,format,0,tracks.length,ppq>>>8,ppq&255])
    let at=14
    for (const track of tracks) { bytes.set(track,at); at+=track.length }
    if (embed) bytes.set(utf.encode(checksum(bytes,offset)),offset)
    return bytes
  }

  // Scan the entire file once. Compact channel events keep memory bounded
  // independently of song duration. Objects are built for the chosen range only.
  function parse(input) {
    const bytes=input instanceof ArrayBuffer ? new Uint8Array(input) : input
    if (!(bytes instanceof Uint8Array) || bytes.length>MAX_BYTES)
      throw new Error('Select a MIDI file up to 16 MiB')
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
    const capacity=Math.min(MAX_EVENTS,Math.floor(bytes.length/2))
    const file={format,tracks,ppq,trackNames:[],tempos:[],meters:[],notes:0,controls:0,duration:0,
      warnings:new Set(), times:new Float64Array(capacity), messages:new Uint32Array(capacity), total:0}

    // Some DAWs compress status bytes or substitute zero-velocity note-ons
    // for note-offs. Rebuild only those encodings for a second CRC comparison.
    let fixed, tail=0, write=0
    function copyThrough(to) {
      fixed.set(bytes.subarray(tail,to),write)
      write+=to-tail
      tail=to
    }
    for (let track=0; track<tracks; track++) {
      if (u32()!==0x4d54726b) invalid()
      const length=u32()
      if (pos+length>bytes.length) invalid()
      end=pos+length
      let time=0, running=0, ended=false, expanded=0
      while (pos<end) {
        if (++count>MAX_EVENTS) throw new Error('MIDI event limit exceeded')
        time+=variable()
        const offset=pos
        let status=byte()
        const implicit=status<128
        if (implicit) {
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
            file.tempos.push({tick:time,us:value[0]*65536+value[1]*256+value[2]})
          } else if (type===88) {
            if (value.length!==4 || !value[0] || value[1]>7 || !value[3]) invalid()
            const denominator=2**value[1]
            const span=ppq*32*value[0]/(denominator*value[3])
            if (span<1) throw new Error('MIDI meter is shorter than one source tick')
            file.meters.push({tick:time,meter:value[0]+'/'+denominator,span})
          } else if (type===4 && value.length===routeName.length && text.decode(value)===routeName) {
            file.studio=true
          } else if (type===3) {
            const name=text.decode(value.subarray(0,256))
            file.trackNames[track]??=name.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,64)
            if (!track && !file.name) file.name=name
            if (/^VR [0-9]{2} /.test(name)) file.studio=true
          } else if (type===1 && text.decode(value.subarray(0,prefix.length))===prefix) {
            if (file.payload) file.ambiguous=true
            file.payload=value.subarray(prefix.length)
            file.offset=pos-file.payload.length
          }
          if (file.tempos.length+file.meters.length>65536) throw new Error('MIDI timing map too large')
          continue
        }
        if (status===240 || status===247) {
          take(variable())
          file.warnings.add('System-exclusive events were skipped.')
          continue
        }
        if (status>=240) invalid()
        const type=status>>4, a=byte(), b=type===12||type===13 ? 0 : byte()
        if (a>127 || b>127) invalid()
        const zero=type===9 && !b
        if (file.payload && (implicit || zero)) {
          fixed ??= new Uint8Array(bytes.length+MAX_EVENTS)
          copyThrough(offset)
          fixed[write++]=zero ? status-16 : status
          if (implicit) expanded++
          else tail++
        }
        if (type===9 && b) {
          file.notes++
          file.duration=Math.max(file.duration,time+1)
        }
        if (type===11) file.controls++
        file.times[file.total]=time
        file.messages[file.total++]=(track<<24)|(status<<16)|(a<<8)|b
      }
      if (!ended) invalid()
      if (fixed) {
        copyThrough(end)
        new DataView(fixed.buffer).setUint32(write-length-expanded-4,length+expanded)
      }
      file.duration=Math.max(file.duration,time)
      end=bytes.length
    }
    if (pos!==end) invalid()
    const data=file.payload
    if (data) {
      file.studio=true
      const expected=text.decode(data.subarray(0,8))
      if (!file.ambiguous && data.length>=8 && data.length<=MAX_TEXT+8 &&
          (checksum(bytes,file.offset)===expected ||
           (fixed && checksum(fixed.subarray(0,write),file.offset)===expected))) {
        try {
          file.snapshot=S.upgrade(JSON.parse(text.decode(data.subarray(8))))
        } catch {
          file.warnings.add('The embedded project is invalid or unsupported. MIDI events were used.')
        }
      } else {
        file.warnings.add('The MIDI file changed or the embedded checksum failed. MIDI events were used.')
      }
    }
    indexBars(file)
    return file
  }

  // Sparse maps avoid enumerating empty bars in long or adversarial files.
  function current(map, key, position) {
    let lo=0, hi=map.length
    while (hi-lo>1) {
      const mid=(lo+hi)>>1
      if (map[mid][key]<=position) lo=mid
      else hi=mid
    }
    return map[lo]
  }
  function indexBars(file) {
    function normalize(rows, initial, equal) {
      const map=[]
      rows.unshift({tick:0,...initial})
      rows.sort((a,b)=>a.tick-b.tick)
      for (const row of rows) {
        if (map.at(-1)?.tick===row.tick) map.pop()
        if (!map.length || !equal(map.at(-1),row)) map.push(row)
      }
      return map
    }
    file.meters=normalize(file.meters,{meter:'4/4',span:file.ppq*4},
      (a,b)=>a.meter===b.meter && a.span===b.span)
    file.tempos=normalize(file.tempos,{us:500000},(a,b)=>a.us===b.us)
    let previous
    for (const row of file.meters) {
      row.bar=previous ? previous.bar+Math.ceil((row.tick-previous.tick)/previous.span) : 1
      previous=row
    }
    file.bars=Math.max(1,previous.bar-1+Math.ceil((file.duration-previous.tick)/previous.span))
    for (const row of file.tempos) {
      const m=current(file.meters,'tick',row.tick)
      row.bar=m.bar+Math.floor((row.tick-m.tick)/m.span)
      row.bpm=Number((60000000/row.us).toFixed(4))
    }
  }

  function inspect(input) {
    const f=parse(input)
    return {format:f.format,tracks:f.tracks,ppq:f.ppq,name:f.name||'',bars:f.bars,
      bpm:f.tempos[0].bpm,notes:f.notes,controls:f.controls,embedded:!!f.snapshot,
      tempos:f.tempos.map(({tick,bar,bpm})=>({tick,bar,bpm})),
      meters:f.meters.map(({tick,bar,meter})=>({tick,bar,meter}))}
  }

  // Import the actual channel messages, including CC-only tracks. Opening a
  // project and translating a sequence to scenes remain separate operations.
  function readAutomation(input){
    const f=parse(input),groups=new Map(),limits=S.automation
    let skipped=0,points=0
    for(let i=0;i<f.total;i++){
      const message=f.messages[i]
      if(((message>>>20)&15)!==11)continue
      const cc=(message>>>8)&127
      if(!limits.accepts(cc)){skipped++;continue}
      const track=message>>>24,channel=((message>>>16)&15)+1
      const key=message>>>8
      let lane=groups.get(key)
      if(!lane){
        if(groups.size>=4096)throw Error('More than 4,096 controller lanes. Export fewer MIDI tracks.')
        lane={track:track+1,name:f.trackNames[track]||'',channel,cc,events:0,points:[],repeated:0,blocked:''}
        groups.set(key,lane)
      }
      lane.events++
      if(lane.blocked)continue
      // Tracks are in chronological order. Check the bound before scaling
      // very long deltas and round once to a thousandth of a Studio tick.
      if(f.times[i]>=limits.end*f.ppq/(PPQ*1000)){
        lane.blocked='Beyond the project time limit. Export a shorter clip.'
        continue
      }
      const at=Math.round(f.times[i]*PPQ*1000/f.ppq),value=message&127
      const last=lane.points.at(-1)
      if(last?.[0]===at){
        last[1]=value
        lane.repeated++
      }else if(lane.points.length>=limits.points){
        lane.blocked='More than 8,192 points. Export a shorter clip.'
      }else{
        if(++points>131072)throw Error('More than 131,072 controller points. Export fewer tracks or a shorter clip.')
        lane.points.push([at,value])
      }
    }
    return {format:f.format,ppq:f.ppq,tracks:f.tracks,controls:f.controls,skipped,
      embedded:!!f.snapshot,warnings:[...f.warnings],lanes:[...groups.values()]}
  }

  function region(f,startBar,barCount) {
    if (!Number.isSafeInteger(startBar) || startBar<1 || startBar>f.bars ||
        !Number.isInteger(barCount) || barCount<1 || barCount>256)
      throw new Error('Choose a starting bar within the MIDI file and 1–256 bars')
    const last=Math.min(f.bars,startBar+barCount-1)
    const rows=[]
    for (let bar=startBar; bar<=last+1; bar++) {
      const m=current(f.meters,'bar',bar)
      rows.push({bar,tick:m.tick+(bar-m.bar)*m.span,meter:m.meter})
    }
    for (let i=0; i<rows.length-1; i++) {
      const row=rows[i]
      // A meter event can interrupt a measure. Keep its actual span wherever
      // possible, including for pickups and unusual notation conventions.
      const span=rows[i+1].tick-row.tick
      const units=span*4/f.ppq
      row.steps=clamp(units,1,32)
      row.scale=row.steps*STEP/span
      row.scaled=Math.abs(units-row.steps)>1e-6
      const divisor=row.steps%4===0 ? 4 : row.steps%2===0 ? 2 : 1
      row.signature=S.meterSteps(row.meter)===row.steps ? row.meter :
        row.steps/divisor+'/'+16/divisor
    }
    return rows
  }

  // Rebase the map only after applying the eight-scene limit. A tempo before
  // the selection also applies to a pickup or the first bar after a seek.
  function importTiming(file,p,rows) {
    const changes=[], warnings=file.warnings
    let meter='4/4', us=Math.round(60000000/p.bpm), index=0
    while (file.tempos[index+1]?.tick<=rows[0].tick) index++
    for (let i=0; i<p.chain.length; i++) {
      const row=rows[i], bar=i+1
      if (row.scaled)
        warnings.add('Some measures were scaled to fit 1–32 whole sixteenths. Their duration changed.')
      if (meter!==row.signature) {
        meter=row.signature
        changes.push({bar,tick:0,meter})
      }
      if (row.signature!==row.meter)
        warnings.add('Shortened or unsupported measures use the closest playable time signature.')
      while (index<file.tempos.length && file.tempos[index].tick<rows[i+1].tick) {
        const tempo=file.tempos[index++]
        const time=Math.max(0,tempo.tick-row.tick)*row.scale
        const tick=clamp(time,0,row.steps*STEP-1)
        if (Math.abs(time-tick)>1e-6)
          warnings.add('Tempo changes between Studio ticks were rounded to the 96 PPQ grid.')
        const next=clamp(tempo.us,250000,1500000)
        if (next!==tempo.us) warnings.add('Tempo values outside 40–240 BPM were limited to that range.')
        if (us===next) continue
        us=next
        const last=changes.at(-1)
        if (last?.bar===bar && last.tick===tick) last.us=us
        else changes.push({bar,tick,us})
      }
      if (changes.length>4096) throw Error('More than 4096 timing changes. Choose fewer MIDI bars.')
    }
    if (changes.length) p.timing=changes
  }

  // Match releases FIFO within each track, channel and pitch. Notes already
  // sounding at the left edge do not become new attacks there.
  function collect(file, bars) {
    const first=bars[0].tick, stop=bars.at(-1).tick
    const previous=new Map(), ccs=[], held=new Map(), poly=new Set()
    let notes=0, outside=0, other=0
    for (const row of bars) row.notes=[]
    for (let j=0; j<file.total; j++) {
      const time=file.times[j], message=file.messages[j]
      const type=(message>>>20)&15, ch=(message>>>16)&15, a=(message>>>8)&127, b=message&127
      const key=((message>>>24)*16+ch)*128+a
      if (type===11) {
        const cc={time,ch,cc:a,value:b}
        if (time<first) {
          const id=ch*128+a
          if (!previous.has(id) || previous.get(id).time<=time) previous.set(id,cc)
        } else if (time<stop) ccs.push(cc)
      } else if (type===9 && b) {
        if (time>=stop) continue
        if (!held.has(key)) held.set(key,{before:0,notes:[],head:0})
        const queue=held.get(key)
        if (time<first) queue.before++
        else {
          const row=current(bars,'tick',time)
          const hit={time,ch,pitch:a,velocity:b,at:(time-row.tick)*row.scale}
          queue.notes.push(hit)
          row.notes.push(hit)
          notes++
        }
      } else if (type===8 || type===9) {
        const queue=held.get(key)
        if (!queue) continue
        if (queue.before) {
          queue.before--
          if (time>first) outside++
        } else queue.notes[queue.head++].end=time
        if (!queue.before && queue.head===queue.notes.length) held.delete(key)
      } else if (time>=first && time<stop) other++
      if (notes+ccs.length>524288) throw new Error('Dense MIDI section. Choose fewer bars.')
    }
    for (const row of bars) {
      row.notes.sort((a,b)=>a.time-b.time || a.ch-b.ch || a.pitch-b.pitch)
      for (let i=1; i<row.notes.length; i++) {
        const a=row.notes[i-1], b=row.notes[i]
        if (b.time===a.time && b.ch===a.ch) poly.add(b.ch)
      }
    }
    if (outside) file.warnings.add('Notes held across the start were not retriggered.')
    if (other) file.warnings.add('Program changes, pitch bend or aftertouch were omitted.')
    const melodic=ch=>file.studio ? inverse(ch,0) ?? 3 : ch<3 && !poly.has(ch) ? ch : 3
    const spare=new Set([0,1,2])
    for (const bar of bars) for (const hit of bar.notes) spare.delete(melodic(hit.ch))
    const all=[...previous.values(),...ccs].sort((a,b)=>a.time-b.time)
    for (const cc of all) spare.delete(melodic(cc.ch))
    return {notes,ccs,all,melodic,spare}
  }

  // Timbral CC state persists over scene changes. Sample at the played step
  // (at the offset for a delayed chord). Earlier controls prime the first bar.
  function automation(file, p, source, first) {
    const names=['cutoff','color','decay']
    const ids=new Map()
    p.mix.forEach((mix,i)=>{
      controls(i,mix).slice(-3).forEach(([cc],n)=>ids.set(channels[i]*128+cc,[i,names[n]]))
    })
    const lanes=p.mix.map(()=>({list:[],next:0}))
    for (const event of source.all) {
      const {ch,cc,value,time}=event
      if (ch===9 && !file.studio) continue
      const dest=ch===9 ? 9 : channels[source.melodic(ch)]
      const target=ids.get(dest*128+cc)
      if (target) {
        const [i,name]=target
        if (time<=first) {
          p.mix[i][name]=value
          event.used=true
        } else lanes[i].list.push({name,event})
      } else if (time<=first && ch!==9) {
        const mix=p.mix[source.melodic(ch)]
        if (cc===7) mix.level=clamp(value*100/127,0,100)
        else if (cc===10) mix.pan=clamp((value-64)*100/(value<64?64:63),-100,100)
        else if (cc===94) mix.send=clamp(value*100/127,0,100)
        else continue
        event.used=true
      }
    }
    for (const [i,lane] of lanes.entries()) {
      const {cutoff,color,decay}=p.mix[i]
      lane.state={cutoff,color,decay}
    }
    return (row,scene)=>{
      for (const [i,lane] of lanes.entries()) {
        if (!lane.list.length) continue
        const part=scene[i]
        for (let pos=0; pos<part.length; pos++) {
          const offset=i===3 ? part.steps[pos].offset : 0
          const time=row.tick+(pos*STEP+offset)/row.scale
          const last={}
          while (lane.next<lane.list.length && lane.list[lane.next].event.time<=time) {
            const {name,event}=lane.list[lane.next++]
            lane.state[name]=event.value
            last[name]=event
          }
          for (const event of Object.values(last)) event.used=true
          if (names.some(name=>lane.state[name]!==p.mix[i][name])) part.locks[pos]={...lane.state}
        }
      }
    }
  }

  const gm={35:12,37:13,40:13,41:14,45:14,47:15,48:15,44:16,51:21,52:21,55:21,57:21}
  const shapes=Object.entries(S.chords)

  function scoreBar(row,source,warnings) {
    const scene=S.tracks.map((_,i)=>S.empty(i))
    // Let an imported short bar repeat from its first step even if the scene
    // letter stays the same. Keep the unused pads available for later editing.
    for (const part of scene) part.length=Math.min(part.length,row.steps)
    const width=row.steps*STEP
    if (row.steps>16) warnings.add('Long bars fold into 16 positions. Loops can repeat or drift within the bar.')
    const stats={importedNotes:0,quantizedNotes:0}
    const duration=hit=>hit.end===undefined ? STEP : (hit.end-hit.time)*row.scale
    function credit(hit,at,gate,velocity) {
      stats.importedNotes++
      if (Math.abs(at-hit.at)>.00001 || (gate!==undefined &&
          (hit.end===undefined || Math.abs(gate-duration(hit))>.00001))) stats.quantizedNotes++
      if (velocity!==hit.velocity) warnings.add('Some note velocities were approximated.')
    }

    function place(hit,i) {
      const track=S.tracks[i]
      const grid=track.type==='synth' ? 12 : 24
      const start=clamp(hit.at/grid,0,width/grid-1)*grid
      const half=start%STEP!==0
      const index=Math.floor(start/STEP)%track.size
      const cell=scene[i].steps[index]
      if (track.size===8 && row.steps>8) warnings.add('Monotribe rows fold into eight positions per bar.')
      if (track.drum) {
        if (cell.velocity && !(start>=track.size*STEP && hit.velocity===cell.velocity))
          return false
        cell.velocity=hit.velocity
        credit(hit,start,undefined,hit.velocity)
        return true
      }
      const key=half?'half':'note'
      if (cell[key]!==null) return false
      cell[key]=hit.pitch
      if ('velocity' in cell) cell.velocity=hit.velocity
      const length=duration(hit)
      if (hit.end===undefined) warnings.add('Unreleased notes use a one-step gate.')
      if (!half || cell.note===null) cell.gate=i<3 ? clamp(length/4,1,6) : clamp(length,1,24)
      credit(hit,start,i<3 ? cell.gate*4 : cell.gate,cell.velocity??(half?86:96))
      return true
    }

    // Keep the largest supported subset, then put remaining pitches on
    // unused VCO lanes. No existing Bass track is displaced.
    function chord(group) {
      const at=clamp(group[0].at,0,width-1)
      const cell=scene[3].steps[Math.floor(at/STEP)%scene[3].length]
      if (cell.note!==null) return
      const byPitch=new Map(group.map(n=>[n.pitch,n]))
      let root, name, intervals=[]
      for (const base of byPitch.values()) {
        for (const [chord,shape] of shapes) {
          if (shape.length>intervals.length && shape.every(d=>byPitch.has(base.pitch+d))) {
            root=base
            name=chord
            intervals=shape
          }
        }
      }
      const gate=clamp(duration(root),1,Math.min(96,width-at))
      Object.assign(cell,{note:root.pitch,chord:name,velocity:root.velocity,gate,offset:at%STEP})
      for (const d of intervals) {
        const n=byPitch.get(root.pitch+d)
        credit(n,at,gate,root.velocity)
        byPitch.delete(n.pitch)
      }
      if (byPitch.size) {
        warnings.add('Extra chord tones use free Bass rows where possible. Their timbre and gates change.')
        for (const n of byPitch.values()) {
          for (const i of source.spare) if (place(n,i)) break
        }
      }
    }

    // Recognize evenly spaced Beats stutters and melodic Kick rolls before
    // nearest-step quantization would move a late pulse to the next cell.
    const notes=row.notes, clusters=new Map()
    for (const n of notes) {
      const i=n.ch===9 ? inverse(9,n.pitch) ?? gm[n.pitch] : source.melodic(n.ch)
      if (!(i>=12)) continue
      const index=Math.floor(n.at/STEP), key=i*row.steps+index
      if (!clusters.has(key)) clusters.set(key,{i,index,hits:[]})
      clusters.get(key).hits.push(n)
    }
    for (const {i,index,hits} of clusters.values()) {
      if (![2,3].includes(hits.length)) continue
      const first=hits[0], interval=STEP/hits.length
      if (!hits.every((n,k)=>n.pitch===first.pitch &&
        Math.abs(n.at-index*STEP-k*interval)<.51)) continue
      const pos=index%scene[i].length
      if (pos!==index && clusters.has(i*row.steps+pos)) continue
      const cell=scene[i].steps[pos]
      cell.velocity=first.velocity
      if (i===22) {
        cell.note=first.pitch
        cell.roll=hits.length+'/1'
        cell.gate=clamp(duration(first),1,interval)
      } else {
        cell.stutter=hits.length===3 ? 48 : 96
        cell.depth=clamp(127*hits[1].velocity/first.velocity,1,127)
      }
      hits.forEach((n,k)=>{
        n.repeat=true
        const v=i===22 ? cell.velocity : Math.max(1,Math.round(cell.velocity*(cell.depth/127)**k))
        credit(n,index*STEP+k*interval,cell.gate,v)
      })
    }
    for (let j=0; j<notes.length;) {
      const hit=notes[j++]
      if (hit.repeat) continue
      if (hit.ch===9) {
        const i=inverse(9,hit.pitch) ?? gm[hit.pitch]
        if (i===undefined) warnings.add('Unknown percussion pitches were skipped.')
        else place(hit,i)
      } else {
        const i=source.melodic(hit.ch)
        if (i!==3) place(hit,i)
        else {
          const from=j-1
          while (j<notes.length && notes[j].ch===hit.ch && notes[j].time===hit.time) j++
          chord(notes.slice(from,j))
        }
      }
    }
    return {scene,stats}
  }

  function fallback(file,startBar,barCount) {
    const rows=region(file,startBar,barCount)
    const source=collect(file,rows)
    const p=S.make(), warnings=file.warnings
    p.name=(file.name||'').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,64) || 'MIDI import'
    const first=rows[0].tick, tempo=current(file.tempos,'tick',first)
    p.bpm=clamp(tempo.bpm,40,240)
    p.chain=''
    const apply=automation(file,p,source,first)
    const seen=new Map()
    let importedNotes=0, quantizedNotes=0
    for (const row of rows.slice(0,-1)) {
      const {scene,stats}=scoreBar(row,source,warnings)
      apply(row,scene)
      const key=JSON.stringify(scene)
      if (!seen.has(key)) {
        if (seen.size>=S.letters.length) {
          warnings.add('Eight distinct scenes filled the project. Continue with source bar '+row.bar+'.')
          break
        }
        p.scenes[seen.size]=scene
        seen.set(key,S.letters[seen.size])
      }
      p.chain+=seen.get(key)
      importedNotes+=stats.importedNotes
      quantizedNotes+=stats.quantizedNotes
    }
    p.chaining=p.chain.length>1
    importTiming(file,p,rows)
    const endBar=startBar+p.chain.length-1, stop=rows[p.chain.length].tick
    const report={startBar,endBar,requestedEndBar:rows.at(-1).bar-1,sourceStartTick:first,scenes:seen.size,
      reused:p.chain.length-seen.size,sourceNotes:source.notes,importedNotes,
      droppedNotes:source.notes-importedNotes,quantizedNotes,
      ignoredControls:source.ccs.filter(cc=>!cc.used || cc.time>=stop).length}
    if (!importedNotes) warnings.add('No playable note events in this selection.')
    if (quantizedNotes) warnings.add(quantizedNotes+' attacks or gates were quantized.')
    if (report.droppedNotes) warnings.add(report.droppedNotes+' source notes did not fit the chosen parts or scenes.')
    if (report.ignoredControls) warnings.add(report.ignoredControls+' controller events were omitted or combined.')
    if (startBar>1 || endBar<file.bars) warnings.add('Imported source bars '+startBar+'–'+endBar+' of '+file.bars+'.')
    const maps=[]
    for (const [list,describe] of [[file.tempos,t=>t.bpm+' BPM'],[file.meters,m=>m.meter]]) {
      maps.push('Start · '+describe(current(list,'tick',first)))
      for (const row of list) {
        if (row.tick>first && row.tick<stop)
          maps.push('Bar '+row.bar+' · tick '+row.tick+' · '+describe(row))
      }
    }
    const details=['MIDI source bars '+startBar+'–'+endBar+' · '+file.ppq+' PPQ',...maps].join('\n')
    p.meta.notes=details.length<=4096 ? details : details.slice(0,4050)+'\nMap shortened. Keep the original MIDI.'
    if (details.length>4096) warnings.add('The source map exceeds the project notes limit.')
    return {project:S.upgrade(p),embedded:false,warnings:[...warnings],report}
  }

  function decode(input,options={}) {
    const {startBar=1,barCount=256,
      preferEmbedded=options.startBar===undefined && options.barCount===undefined}=options
    const file=parse(input)
    if (preferEmbedded && file.snapshot) return {project:file.snapshot,embedded:true,warnings:[]}
    return fallback(file,startBar,barCount)
  }
  return {encode,inspect,decode,readAutomation,route,inverse,controls,audibleLanes}
})()
