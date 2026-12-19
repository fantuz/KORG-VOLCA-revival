// Read-only routing analysis. The caller supplies port availability. No MIDI access here.
'use strict'
globalThis.StudioPreflight=(()=>{
  const sorted=set=>[...set].sort((a,b)=>a-b)
  const quantity=(n,label)=>n+' '+label+(n===1?'':'s')
  function plan(routes,rehearsal=false){
    if(!Array.isArray(routes))throw Error('Check the proposed MIDI routes.')
    return Array.from(routes,(r,i)=>{
      if(typeof r?.id!=='string'||typeof r.notes!=='boolean'||typeof r.clock!=='boolean'||
         (r.available!==undefined&&typeof r.available!=='boolean'))
        throw Error('Check MIDI output '+(i+1)+'.')
      const config=r.notes&&r.config!=null?MidiDevices.prepare(r.config):null
      const map=r.notes&&!config?LiveMidi.validateChannels(r.channels??LiveMidi.defaultChannels()):null
      // Reserve the whole profile even when the chosen song happens to be silent.
      // Probe an in-range pitch so transposition cannot hide a channel collision.
      const lanes=Score.tracks.map((_,j)=>{
        if(!r.notes)return null
        if(!config)return map[MidiFile.route(j,60)[0]]
        const target=MidiDevices.route(config,j,{note:60,velocity:96})
        return target?target[0]+1:null
      })
      const channels=sorted(new Set(lanes.filter(Boolean)))
      const missing=(r.notes||r.clock)&&(!r.id||r.available===false)
      // Only a rehearsal can group disconnected rows. Numeric keys cannot
      // alias real Web MIDI identifiers, which are always strings.
      const cable=rehearsal&&!r.id&&Number.isInteger(r.cable)&&r.cable>0?r.cable:null
      const bus=r.id||cable
      return {id:r.id,bus,cable,config,map,lanes,info:{index:i+1,channels,notes:r.notes,clock:r.clock,missing}}
    })
  }
  function inspectPlan(rows){
    const routes=rows.map(row=>row.info),conflicts=[],missing=[],issues=[]
    for(const [i,{id,bus,cable,info}] of rows.entries()){
      if(info.missing){
        missing.push(info.index)
        issues.push('Output '+info.index+(id?' is unavailable.':' needs a port.'))
      }
      if(!bus)continue
      for(let j=0;j<i;j++){
        if(bus!==rows[j].bus)continue
        const prior=routes[j],clock=prior.clock&&info.clock
        const channels=prior.channels.filter(n=>info.channels.includes(n))
        if(!clock&&!channels.length)continue
        const a=prior.index,b=info.index
        conflicts.push({a,b,channels,clock})
        const overlap=[channels.length?'Ch '+channels.join(', '):'',clock?'clock':''].filter(Boolean)
        issues.push('Outputs '+a+' and '+b+' share '+overlap.join(' and ')+
          (cable?' on rehearsal cable '+cable+'.':' on the same port.'))
      }
    }
    return {routes,conflicts,missing,issues}
  }
  function inspect(routes){return inspectPlan(plan(routes))}

  // Ties, scene changes, conditions, linked turns, chords and rolls are evaluated
  // by the transport's event generator. For counting attacks only, the duration
  // of a gate beyond a scene boundary is immaterial. Accumulate pitches once
  // per song to avoid expanding the entire arrangement again for every output.
  function tally(project,bank,step,options,tick){
    const parts=project.scenes[step.scene]
    for(let i=0;i<parts.length;i++){
      const n=Score.timeAt(project,i,step.position)
      if(n===null)continue
      for(const event of Score.events(parts[i],i,n,Infinity,options)){
        bank[i].counts[event.note]++
        bank[i].attacks++
        if(bank[i].first===null)bank[i].first=(tick+event.offset)*1000
      }
    }
  }
  function measure(bank,rows){
    const parts={filtered:[],muted:[],routed:[],dropped:[]},channels=new Set()
    const routes=rows.map(({info})=>({index:info.index,notes:0,dropped:0,channels:new Set(),clock:info.clock}))
    let notes=0,dropped=0
    for(const [i,{counts,attacks,audible}] of bank.entries()){
      if(!attacks)continue
      let eligible=false,sent=false,skipped=false
      for(const [j,{lanes,config}] of rows.entries()){
        const ch=lanes[i]
        if(!ch)continue
        eligible=true
        if(!audible)continue
        const row=routes[j]
        for(let pitch=0;pitch<counts.length;pitch++){
          const count=counts[pitch]
          if(!count)continue
          if(config&&!MidiDevices.route(config,i,{note:pitch,velocity:96})){
            skipped=true;dropped+=count;row.dropped+=count
          }else{
            sent=true;notes+=count;row.notes+=count
            channels.add(ch);row.channels.add(ch)
          }
        }
      }
      if(!eligible)parts.filtered.push(i)
      else if(!audible)parts.muted.push(i)
      if(sent)parts.routed.push(i)
      if(skipped)parts.dropped.push(i)
    }
    for(const row of routes)row.channels=sorted(row.channels)
    return {notes,dropped,parts,channels:sorted(channels),routes,muted:parts.muted.length,filtered:parts.filtered.length}
  }
  function describe(row){
    const fields=[quantity(row.bars,'bar'),quantity(row.notes,'note')]
    if(row.dropped)fields.push(row.dropped+' out of range')
    if(row.filtered)fields.push(quantity(row.filtered,'filtered part'))
    if(row.muted)fields.push(quantity(row.muted,'muted part'))
    return fields.join(' · ')
  }
  function checkAbort(signal){
    if(signal?.aborted)throw new DOMException('MIDI check cancelled.','AbortError')
  }
  // Predict the optional "Send all lanes" pass from the beginning of each song.
  // A stored lane owns its CC even before its first point. In that gap, a
  // receiver could still hold the value from an earlier song in the set.
  function reviewSong(project,ticks,bank,song,rows,conflicts,controls,held){
    const first=rows[0],enabled=!!(controls&&first?.map)
    const attack=new Map(),mix=new Map(),lanes=[],armed=new Map(),carry=[]
    const eligible=new Set(MidiFile.audibleLanes(project,ticks))
    const activity=song.routes.map(r=>new Set(r.channels))
    for(const i of enabled?song.parts.routed:[]){
      const wire=first.lanes[i],at=bank[i].first
      attack.set(wire,Math.min(attack.get(wire)??Infinity,at))
      for(const [cc] of MidiFile.controls(i,project.mix[i])){
        const key=wire*128+cc
        mix.set(key,Math.min(mix.get(key)??Infinity,at))
      }
    }
    for(const lane of project.automation??[]){
      const {channel,cc,points}=lane
      let count=0
      while(count<points.length&&points[count][0]<ticks*1000)count++
      const status=!count?'outside':!eligible.has(lane)?'muted':!first?.info.notes?'notes-off':
        first.config?'profile':!enabled?'cc-off':'ready'
      const wire=first?.map?.[channel-1]??null,key=wire*128+cc
      const item={channel,wire,cc,count,skipped:points.length-count,status}
      if(status==='ready'){
        activity[0].add(wire)
        item.overrides=mix.has(key)
        item.late=attack.has(wire)&&points[0][0]>attack.get(wire)
        armed.set(key,item)
      }
      lanes.push(item)
    }
    // A silent intervening song does not clear a receiver. An automatic CC
    // generated before its first note does, unless a saved lane owns it.
    for(const [key,prior] of held){
      const {wire}=prior
      const late=armed.has(key)?armed.get(key).late:(mix.get(key)??Infinity)>attack.get(wire)
      if(attack.has(wire)&&late)
        carry.push(prior)
      if(mix.has(key))held.delete(key)
    }
    for(const [key,{wire,cc}] of armed)held.set(key,{from:song.index,wire,cc})
    const overlaps=conflicts.map(({a,b,channels,clock})=>({a,b,clock,
      active:channels.filter(ch=>activity[a-1].has(ch)&&activity[b-1].has(ch)),
      reserved:channels.filter(ch=>!activity[a-1].has(ch)||!activity[b-1].has(ch))}))
    const inactive=song.routes.filter((r,i)=>rows[i].info.notes&&!r.notes).map(r=>r.index)
    const generated=new Map()
    for(const key of mix.keys()){
      const wire=Math.floor(key/128)
      if(!generated.has(wire))generated.set(wire,[])
      generated.get(wire).push(key%128)
    }
    const controllers=sorted(generated.keys()).map(wire=>({wire,cc:sorted(generated.get(wire))}))
    return {lanes,carry,overlaps,inactive,controllers}
  }
  async function check(songs,routes,{signal,review=false,controls=false}={}){
    checkAbort(signal)
    if(!Array.isArray(songs)||!songs.length||songs.length>32)throw Error('Choose 1–32 songs.')
    const rows=plan(routes,review),result=inspectPlan(rows),held=new Map()
    if(review)result.review={songs:[],lanes:0,ready:0,carry:0}
    Object.assign(result,{songs:[],lines:[],bars:0,steps:0,notes:0,filtered:0,muted:0,dropped:0})
    let start=performance.now()
    for(const [index,score] of [...songs].entries()){
      // Hold one private snapshot per scan. Preserve the set order if it changes.
      const project=Score.clone(score),map=Score.timeline(project)
      const bank=Score.tracks.map((_,i)=>({
        counts:new Uint32Array(128),attacks:0,first:null,audible:Score.audible(project,i)
      }))
      const options={linked:project.linked}
      for(let j=0;j<map.steps.length;j++){
        tally(project,bank,map.steps[j],options,j*24)
        if(j%128===0&&performance.now()-start>=8){
          await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
          checkAbort(signal)
          start=performance.now()
        }
      }
      const song={index:index+1,bars:map.bars.length,steps:map.steps.length,...measure(bank,rows)}
      if(review){
        const detail=reviewSong(project,map.ticks,bank,song,rows,result.conflicts,controls,held)
        result.review.songs.push(detail)
        result.review.lanes+=detail.lanes.length
        result.review.ready+=detail.lanes.filter(l=>l.status==='ready').length
        result.review.carry+=detail.carry.length
      }
      result.songs.push(song)
      for(const key of ['bars','steps','notes','filtered','muted','dropped'])result[key]+=song[key]
      const destinations=song.routes.filter((_,i)=>rows[i].info.notes)
        .map(r=>'Out '+r.index+' · '+r.notes+(r.channels.length?' on Ch '+r.channels.join(', '):'')+
          (r.dropped?' ('+r.dropped+' out of range)':''))
      result.lines.push(['Song '+song.index,describe(song),...destinations].join(' · '))
    }
    result.summary=quantity(result.songs.length,'song')+' · '+describe(result)
    return result
  }
  const routing=(songs,routes,options)=>check(songs,routes,{...options,review:true})
  return Object.freeze({inspect,check,routing})
})()
