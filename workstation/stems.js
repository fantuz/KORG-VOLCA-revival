// Independent of the live graph. A render has one immutable project snapshot,
// one stereo block at a time and one sequential ZIP sink.
'use strict'
globalThis.StudioStems = (() => {
  const rate=44100, block=64, MiB=1024*1024, max32=0xffffffff
  const utf8=new TextEncoder()
  const zeros=n=>new DataView(new ArrayBuffer(n))
  const bytes=view=>new Uint8Array(view.buffer)
  const put16=(v,i,n)=>v.setUint16(i,n,true)
  const put32=(v,i,n)=>v.setUint32(i,n,true)
  const put64=(v,i,n)=>v.setBigUint64(i,BigInt(n),true)
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0)
    return n
  })

  function check(signal){
    if(signal?.aborted)throw new DOMException('Stem export cancelled.','AbortError')
  }

  // Stored entries with data descriptors let the writer process PCM once and
  // avoid seeking. Each single WAV fits in 32 bits. The ZIP as a whole may not.
  class Archive {
    constructor(writable,signal){
      this.sink=writable
      this.signal=signal
      this.position=0
      this.entries=[]
      this.buffers=[]
    }
    async write(data){
      check(this.signal)
      if(this.sink)await this.sink.write(data)
      else{
        if(this.position+data.length>512*MiB)throw Error('ZIP too large. Use direct saving or fewer bars.')
        this.buffers.push(new Blob([data]))
      }
      this.position+=data.length
    }
    async file(name,size,produce){
      if(!/^[a-z0-9][a-z0-9._ -]{0,125}[a-z0-9]$/i.test(name) ||
         /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ||
         this.entries.some(row=>row.name.toLowerCase()===name.toLowerCase()))
        throw Error('Invalid or duplicate archive filename.')
      if(size>=max32)throw Error('WAV exceeds ZIP entry size.')
      const offset=this.position,wide=offset>=max32
      const header=zeros(30+name.length)
      put32(header,0,0x04034b50)
      put16(header,4,wide?45:20)
      put16(header,6,8) // CRC and sizes follow the stored data.
      put16(header,12,33) // 1980-01-01
      put16(header,26,name.length)
      bytes(header).set(utf8.encode(name),30)
      await this.write(bytes(header))
      let crc=max32,remaining=size
      await produce(async data=>{
        if((remaining-=data.length)<0)throw Error('Unexpected ZIP entry length.')
        for(let i=0;i<data.length;i++)crc=(crc>>>8)^crcTable[(crc^data[i])&255]
        await this.write(data)
      })
      if(remaining)throw Error('Incomplete ZIP entry.')
      crc=(crc^max32)>>>0
      const footer=zeros(16)
      put32(footer,0,0x08074b50)
      put32(footer,4,crc)
      put32(footer,8,size)
      put32(footer,12,size)
      await this.write(bytes(footer))
      this.entries.push({name,offset,wide,crc,size})
    }
    async finish(){
      const offset=this.position,count=this.entries.length
      for(const row of this.entries){
        const extra=row.wide?12:0
        const entry=zeros(46+row.name.length+extra)
        put32(entry,0,0x02014b50)
        put16(entry,4,45)
        put16(entry,6,row.wide?45:20)
        put16(entry,8,8)
        put16(entry,14,33)
        put32(entry,16,row.crc)
        put32(entry,20,row.size)
        put32(entry,24,row.size)
        put16(entry,28,row.name.length)
        put16(entry,30,extra)
        put32(entry,42,row.wide?max32:row.offset)
        bytes(entry).set(utf8.encode(row.name),46)
        if(row.wide){
          const start=46+row.name.length
          put16(entry,start,1)
          put16(entry,start+2,8)
          put64(entry,start+4,row.offset)
        }
        await this.write(bytes(entry))
      }
      const length=this.position-offset
      if(offset>=max32){
        const record=zeros(76)
        put32(record,0,0x06064b50)
        put64(record,4,44)
        put16(record,12,45)
        put16(record,14,45)
        put64(record,24,count)
        put64(record,32,count)
        put64(record,40,length)
        put64(record,48,offset)
        put32(record,56,0x07064b50)
        put64(record,64,this.position)
        put32(record,72,1)
        await this.write(bytes(record))
      }
      const end=zeros(22)
      put32(end,0,0x06054b50)
      put16(end,8,count)
      put16(end,10,count)
      put32(end,12,length)
      put32(end,16,Math.min(offset,max32))
      await this.write(bytes(end))
      check(this.signal)
      if(!this.sink)return new Blob(this.buffers,{type:'application/zip'})
      await this.sink.close()
      return null
    }
  }

  function wav(frames){
    const header=zeros(44)
    const bytesPerFrame=4, length=frames*bytesPerFrame
    bytes(header).set(utf8.encode('RIFF    WAVEfmt '))
    bytes(header).set(utf8.encode('data'),36)
    put32(header,4,length+36)
    put32(header,16,16)
    put16(header,20,1)
    put16(header,22,2)
    put32(header,24,rate)
    put32(header,28,rate*bytesPerFrame)
    put16(header,32,bytesPerFrame)
    put16(header,34,16)
    put32(header,40,length)
    return bytes(header)
  }

  // Sum the previous block's overlap into this one before rounding to 16 bits.
  // Only unconsumed tails need to survive the next offline context.
  function join(audio,carry,frames,item,skip=0){
    const pcm=zeros((frames-skip)*4),tail=[]
    for(let ch=0;ch<2;ch++){
      const now=audio?.getChannelData(ch),before=carry[ch]
      const length=Math.max(now?.length??0,before?.length??0)
      const remaining=new Float32Array(Math.max(0,length-frames))
      let peak=item.peak,clipped=item.clipped
      for(let j=0;j<length;j++){
        const value=(now?.[j]??0)+(before?.[j]??0)
        if(!Number.isFinite(value))throw Error('Invalid audio sample.')
        if(j>=frames){remaining[j-frames]=value;continue}
        if(j<skip)continue
        const abs=Math.abs(value)
        if(abs>peak)peak=abs
        if(abs>1)clipped++
        pcm.setInt16((j-skip)*4+ch*2,Math.round(Math.max(-1,Math.min(1,value))*32767),true)
      }
      item.peak=peak
      item.clipped=clipped
      tail.push(remaining)
    }
    return {pcm:bytes(pcm),tail}
  }

  function plan(p,mode,from,to){
    if(mode!=='groups'&&mode!=='parts')throw Error('Choose groups or parts.')
    const map=Score.timeline(p,from,to)
    const steps=StudioMix.timeline(p,from,to,map)
    // Round once from the selected range's zero point for every onset and cue.
    const frame=(j,offset=0)=>Math.round(map.secondsAt(j*24+offset)*rate)
    const frames=frame(steps.length)+rate
    const count=mode==='groups'?Score.groups.length:Score.tracks.length
    const size=count*(44+4*frames)
    return {steps,frame,map,stats:{count,seconds:frames/rate,frames,bytes:size,requiresStream:size>=496*MiB}}
  }

  function estimate(p,mode,from,to){return plan(p,mode,from,to).stats}

  function stem(mode,index){
    const group=mode==='groups'
    const track=Score.tracks[index]
    const name=group?Score.groups[index]:Score.groups[track.group]+' '+track.label
    const tracks=group?Score.tracks.flatMap((t,i)=>t.group===index?[i]:[]):[index]
    const file=String(index+1).padStart(2,'0')+'-'+name.replaceAll(' ','-')+'.wav'
    return {file,name,tracks,peak:0,clipped:0}
  }

  async function render(project,mode,from,to,{signal,onProgress,writable,leadIn=0}={}){
    try{
      check(signal)
      const range=plan(project,mode,from,to)
      const {stats,map}=range
      const start=StudioMix.leadStart(from,leadIn)
      const warm=start===from?range:plan(project,mode,start,to)
      const {frame,steps}=warm,skip=frame(0,warm.map.bars[from-start].tick)
      const {count,frames,seconds}=stats
      if(!writable&&stats.requiresStream)
        throw Error('Use direct saving, fewer bars or groups for this ZIP.')
      const p=Score.clone(project)
      const rack=p.rackClips?await RackClips.prepare(new OfflineAudioContext(1,1,rate),p,{cancel:()=>signal?.aborted}):null
      const zip=new Archive(writable,signal)
      const timing=map.events.map(e=>({...e,seconds:map.secondsAt(e.tick),sample:range.frame(0,e.tick)}))
      const bpm=Math.round(60000000/timing[0].us)
      const manifest={format:'volca-revival/stems-1',mode,bpm,from,to,rate,channels:2,bits:16,ppq:96,timing,
        frames,tailFrames:rate,seconds,stems:[],extras:[]}
      if(skip)manifest.leadIn={from:start,frames:skip}
      const total=count*Math.ceil(steps.length/block)
      let done=0
      for(let i=0;i<count;i++){
        const item=stem(mode,i)
        await zip.file(item.file,44+4*frames,async write=>{
          await write(wav(frames))
          // Persist oscillator, delay and drum state across dry render blocks.
          const solo=SoloParts.enabled(p)&&item.tracks.some(i=>SoloTransport.owns(p,i))?
            new SoloTransport.Track(rate,p,true,item.tracks.includes(22)?'kick':item.tracks.includes(3)?'keys':'beats'):null
          let carry=[]
          for(let first=0;first<steps.length;first+=block){
            check(signal)
            const end=Math.min(first+block,steps.length)
            const length=(end===steps.length?skip+frames:frame(end))-frame(first)
            const trim=Math.min(length,Math.max(0,skip-frame(first)))
            const audio=await StudioMix.dryBlock(p,steps,item.tracks,first,end,frame,rate,signal,warm.map.secondsAt,solo,rack,start)
            check(signal)
            const joined=join(audio,carry,length,item,trim)
            carry=joined.tail
            if(trim<length)await write(joined.pcm)
            onProgress?.({done:++done,total,index:i+1,count,name:item.name})
            await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
          }
        })
        manifest.stems.push(item)
      }
      check(signal)
      if(globalThis.DawSession){
        const extra=await globalThis.DawSession.files(p,from,to,manifest)
        let size=0
        if(!Array.isArray(extra)||extra.length>32)throw Error('Unexpected session file count.')
        for(const {name,bytes:content} of extra){
          const data=typeof content==='string'?utf8.encode(content):new Uint8Array(content)
          if((size+=data.length)>16*MiB)throw Error('Session files exceed 16 MiB.')
          await zip.file(name,data.length,write=>write(data))
          manifest.extras.push(name)
        }
      }
      const json=utf8.encode(JSON.stringify(manifest,null,2)+'\n')
      await zip.file('manifest.json',json.length,write=>write(json))
      return await zip.finish()
    }catch(error){
      if(writable){try{await writable.abort()}catch{}}
      throw error
    }
  }
  return {estimate,render}
})()
