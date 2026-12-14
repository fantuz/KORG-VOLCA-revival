// Read-only routing analysis. The caller supplies port availability. No MIDI access here.
'use strict'
globalThis.StudioPreflight=(()=>{
  const sorted=set=>[...set].sort((a,b)=>a-b)
  const quantity=(n,label)=>n+' '+label+(n===1?'':'s')
  function plan(routes){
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
      return {id:r.id,config,lanes,info:{index:i+1,channels,notes:r.notes,clock:r.clock,missing}}
    })
  }
  function inspectPlan(rows){
    const routes=rows.map(row=>row.info),conflicts=[],missing=[],issues=[]
    for(const [i,{id,info}] of rows.entries()){
      if(info.missing){
        missing.push(info.index)
        issues.push('Output '+info.index+(id?' is unavailable.':' needs a port.'))
      }
      if(!id)continue
      for(let j=0;j<i;j++){
        if(id!==rows[j].id)continue
        const prior=routes[j],clock=prior.clock&&info.clock
        const channels=prior.channels.filter(n=>info.channels.includes(n))
        if(!clock&&!channels.length)continue
        const a=prior.index,b=info.index
        conflicts.push({a,b,channels,clock})
        const overlap=[channels.length?'Ch '+channels.join(', '):'',clock?'clock':''].filter(Boolean)
        issues.push('Outputs '+a+' and '+b+' share '+overlap.join(' and ')+' on the same port.')
      }
    }
    return {routes,conflicts,missing,issues}
  }
  function inspect(routes){return inspectPlan(plan(routes))}

  // Ties, scene changes, conditions, linked turns, chords and rolls are evaluated
  // by the transport's event generator. For counting attacks only, the duration
  // of a gate beyond a scene boundary is immaterial. Accumulate pitches once
  // per song to avoid expanding the entire arrangement again for every output.
  function tally(project,bank,step,options){
    const parts=project.scenes[step.scene]
    for(let i=0;i<parts.length;i++){
      const n=Score.timeAt(project,i,step.position)
      if(n===null)continue
      for(const event of Score.events(parts[i],i,n,Infinity,options)){
        bank[i].counts[event.note]++
        bank[i].attacks++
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
  async function check(songs,routes,{signal}={}){
    checkAbort(signal)
    if(!Array.isArray(songs)||!songs.length||songs.length>32)throw Error('Choose 1–32 songs.')
    const rows=plan(routes),result=inspectPlan(rows)
    Object.assign(result,{songs:[],lines:[],bars:0,steps:0,notes:0,filtered:0,muted:0,dropped:0})
    let start=performance.now()
    for(const [index,score] of [...songs].entries()){
      // Hold one private snapshot per scan. Preserve the set order if it changes.
      const project=Score.clone(score),map=Score.timeline(project)
      const bank=Score.tracks.map((_,i)=>({
        counts:new Uint32Array(128),attacks:0,audible:Score.audible(project,i)
      }))
      const options={linked:project.linked}
      for(let j=0;j<map.steps.length;j++){
        tally(project,bank,map.steps[j],options)
        if(j%128===0&&performance.now()-start>=8){
          await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
          checkAbort(signal)
          start=performance.now()
        }
      }
      const song={index:index+1,bars:map.bars.length,steps:map.steps.length,...measure(bank,rows)}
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
  return Object.freeze({inspect,check})
})()
