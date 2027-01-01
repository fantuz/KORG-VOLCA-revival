// Rack takes are immutable. A clip stores its placement clock, so later
// tempo edits move the original events without stretching a rendered wave.
'use strict'
globalThis.RackClips=(()=>{
  const T=RackTape, buses=[3,0,12,22,1,4,8,2,13]
  const busNames=['Keys','Bass 1','Beats kick','Kick','Bass 2','Tribe A','Tribe B','Bass 3','Beats snare']
  const requireThat=ok=>{if(!ok)throw Error('Check Rack placements. Use up to 32 clips and 32,768 events.')}
  function validate(clips){
    requireThat(Array.isArray(clips)&&clips.length&&clips.length<=32)
    let events=0,parts=0
    for(const c of clips){
      requireThat(MidiDesk.shape(c,['bar','take','clock'])&&Number.isInteger(c.bar)&&c.bar>=1&&c.bar<=256&&
        Array.isArray(c.clock)&&c.clock.length&&c.clock.length<=8192)
      T.validate(c.take)
      for(const row of c.take.tracks)requireThat(++parts<=224&&row.events.length&&(events+=row.events.length)<=32768)
      let last=-1
      for(const point of c.clock){
        requireThat(Array.isArray(point)&&point.length===2)
        const [at,us]=point
        requireThat(Number.isInteger(at)&&at>last&&at<=256*32*24&&(last>=0||at===0)&&Number.isFinite(us)&&us>=250000&&us<=1500000)
        last=at
      }
    }
    return clips
  }
  function place(p,take,slots,bar){
    const copy=T.extract(take,-1)
    copy.tracks=copy.tracks.filter(r=>slots.includes(r.slot))
    if(!copy.tracks.length)throw Error('Select at least one recorded part.')
    const map=Score.timeline(p,bar),clock=map.events.filter(e=>e.us&&map.secondsAt(e.tick)<take.duration/1e6).map(e=>[e.tick,e.us])
    const clips=validate([...(p.rackClips||[]),{bar,take:copy,clock}])
    const next={...p,rackClips:clips,rackRecording:T.extract(take,-1)}
    if(new TextEncoder().encode(JSON.stringify(next)).length>4194304)throw Error('Project exceeds 4 MiB. Place fewer tracks or remove a clip.')
    // Keep the entire take for recall even when only some lanes are placed.
    p.rackClips=clips;p.rackRecording=next.rackRecording
    return map.seconds+1e-6<take.duration/1e6
  }
  function remove(p,index){
    if(!p.rackClips?.[index])throw Error('Choose a clip.')
    p.rackClips=p.rackClips.filter((_,i)=>i!==index)
    if(!p.rackClips.length)delete p.rackClips
  }
  function lanes(p,map){
    const result=[]
    for(const [id,c] of (p.rackClips||[]).entries()){
      const begin=map.bars[c.bar-1]?.tick
      if(begin===undefined)continue // dormant while the chain is shortened
      const {clock,take}=c
      for(const row of take.tracks){
        let pos=0,elapsed=0
        function tick(at){
          while(pos+1<clock.length){
            const delta=(clock[pos+1][0]-clock[pos][0])*clock[pos][1]
            if(elapsed+delta>at*96)break
            elapsed+=delta;pos++
          }
          return begin+clock[pos][0]+(at*96-elapsed)/clock[pos][1]
        }
        const events=[]
        for(const e of row.events){
          const t=tick(e.at)
          if(t>=map.ticks)break
          events.push({...e,at:t})
        }
        if(events.length)result.push({id,begin,end:Math.min(tick(take.duration),map.ticks),bus:buses[row.slot],row:{...row,events}})
      }
    }
    return result
  }
  // Render one dry mono lane at a time. Source time remains in microseconds.
  // The current project clock is applied before synthesis, including A/B speed.
  async function prepare(ctx,p,{speed=100,cancel=()=>false,group=-1,budget={left:1120}}={}){
    if(!p.rackClips)return null
    const map=Score.timeline(p),clips=[],sources=new Set(),scale=100/speed
    const seconds=t=>map.secondsAt(t)*scale
    const jobs=lanes(p,map).filter(l=>group===-1||Score.tracks[l.bus].group===group)
    for(const l of jobs){
      l.from=seconds(l.begin)
      l.length=seconds(l.end)-l.from
      budget.left-=l.length+1.5
      if(l.length>120.000001||budget.left<0)throw Error('Shorten Rack placements to 120 seconds each and 1,120 seconds total across parts, including tails.')
    }
    for(const {row,from,length,bus} of jobs){
      if(cancel())throw new DOMException('Cancelled','AbortError')
      const duration=Math.max(1,Math.min(T.limit,Math.round(length*1e6)))
      const events=row.events.map(e=>({...e,at:Math.min(duration,Math.round((seconds(e.at)-from)*1e6))}))
      const samples=await T.render({format:'studio-rack-take/1',bpm:p.bpm,duration,reason:'stop',tracks:[{...row,events}]},44100,cancel)
      if(!samples||cancel())throw new DOMException('Cancelled','AbortError')
      const buffer=ctx.createBuffer(1,samples.length,44100)
      buffer.copyToChannel(samples,0)
      clips.push({bus,buffer,from})
    }
    // A slice begins at the absolute song position, including after seeks,
    // A/B repeats, clock stalls and range exports. One shared mixer per bus.
    function slice(context,input,start,end,when,duration){
      const ratio=(end-start)/duration
      if(!(ratio>0))return
      for(const {bus,buffer,from} of clips){
        const at=Math.max(start,from),until=Math.min(end,from+buffer.duration)
        if(until<=at)continue
        const dest=input(bus)
        if(!dest)continue
        const source=context.createBufferSource()
        source.buffer=buffer;source.playbackRate.value=ratio
        source.connect(dest)
        sources.add(source)
        source.onended=()=>{sources.delete(source);source.disconnect()}
        source.start(when+(at-start)/ratio,at-from,until-at)
      }
    }
    function step(graph,tick,when,duration){
      if(tick>=map.ticks)return
      slice(graph.ctx,i=>graph.parts[i].input,seconds(tick),seconds(tick+24),when,duration)
    }
    function range(context,input,bar,offset,duration,when){
      const start=seconds(map.bars[bar-1].tick)+offset
      slice(context,input,start,start+duration,when,duration)
    }
    function stop(){
      for(const s of sources){s.stop();s.disconnect()}
      sources.clear()
    }
    return {step,range,stop,map,buses:new Set(clips.map(c=>c.bus))}
  }
  return {validate,place,remove,lanes,prepare,buses,busNames}
})()
if(typeof module==='object')module.exports=RackClips
