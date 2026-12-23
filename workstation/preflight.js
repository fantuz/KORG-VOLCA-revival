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
      for(const event of Score.playEvents(project,step.scene,i,n,Infinity,{...options,midi:true,chase:tick===0})){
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
  function forecast(routes,review,controls){
    const rows=plan(routes,review),result=inspectPlan(rows),held=new Map()
    if(review)result.review={songs:[],lanes:0,ready:0,carry:0}
    Object.assign(result,{songs:[],lines:[],bars:0,steps:0,notes:0,filtered:0,muted:0,dropped:0})
    function record(index,project,map,bank){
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
    return {result,record}
  }
  // Tally the notes once. Both forecasts read the very same snapshot of each
  // song, but track their own held controllers across the set.
  async function scan(songs,forecasts,signal){
    if(!Array.isArray(songs)||!songs.length||songs.length>32)throw Error('Choose 1–32 songs.')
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
      for(const item of forecasts)item.record(index,project,map,bank)
    }
    for(const {result} of forecasts)result.summary=quantity(result.songs.length,'song')+' · '+describe(result)
  }
  async function check(songs,routes,{signal,review=false,controls=false}={}){
    checkAbort(signal)
    const item=forecast(routes,review,controls)
    await scan(songs,[item],signal)
    return item.result
  }
  const routing=(songs,routes,options)=>check(songs,routes,{...options,review:true})

  // Plans contain output settings only. Port groups record which rows share
  // one destination, with no names, identifiers or remembered permission.
  const format='studio-routing-plan/1',maxOutputs=64,planLimit=65536
  function expect(ok){
    if(!ok)throw Error('Invalid routing plan. Choose a Studio routing plan JSON file.')
  }
  function fields(obj,names){
    expect(obj&&typeof obj==='object'&&!Array.isArray(obj)&&
      Object.keys(obj).length===names.length&&names.every(key=>Object.hasOwn(obj,key)))
  }
  function validatePlan(file){
    fields(file,['format','controls','follow','outputs'])
    const {controls,follow,outputs}=file
    expect(file.format===format&&typeof controls==='boolean'&&typeof follow==='boolean'&&
      Array.isArray(outputs)&&outputs.length>0&&outputs.length<=maxOutputs)
    let groups=0
    const rows=Array.from(outputs,(row,i)=>{
      fields(row,['group','cable','clock','profile','channels'])
      const {group,cable,clock,profile,channels}=row
      expect(Number.isInteger(group)&&group>=0&&group<=groups+1&&
        Number.isInteger(cable)&&cable>=0&&cable<=maxOutputs&&!(group&&cable)&&
        typeof clock==='boolean'&&!(i===0&&clock&&follow))
      if(group>groups)groups=group
      let config=null
      if(profile!==null){
        const keys=['id','track','channel','transpose','velocity']
        fields(profile,keys)
        config=MidiDevices.prepare(profile)
        // Do not retain hidden or ignored fields from a disabled control.
        expect(keys.every(k=>profile[k]===config[k]))
      }
      expect(channels===null||(!profile&&Array.isArray(channels)))
      return {group,cable,clock,profile:config,channels:channels===null?null:LiveMidi.validateChannels(channels)}
    })
    return {format,controls,follow,outputs:rows}
  }
  function routePlan(routes,{controls=false,follow=false}={}){
    if(!Array.isArray(routes)||!routes.length||routes.length>maxOutputs)
      throw Error('Routing plans support 1–'+maxOutputs+' outputs.')
    const ports=new Map()
    const outputs=plan(routes,true).map(({id,cable,config,map,info})=>{
      if(id&&!ports.has(id))ports.set(id,ports.size+1)
      return {group:ports.get(id)??0,cable:cable??0,clock:info.clock,profile:config,channels:map}
    })
    return validatePlan({format,controls,follow,outputs})
  }
  function parsePlan(text){
    expect(typeof text==='string'&&text.length<=planLimit)
    return validatePlan(RecoveryRig.parse(text))
  }
  async function comparePlan(songs,saved,routes,options={}){
    checkAbort(options.signal)
    const reference=validatePlan(saved),proposed=routePlan(routes,options)
    // Evaluate both plans on the same ordered set. Group numbers are
    // synthetic keys for inspectPlan, never passed to LiveMidi or a port.
    const previous=reference.outputs.map(({group,cable,clock,profile,channels})=>({
      id:group?String(group):'',cable,clock,config:profile,channels,notes:!!(profile||channels)
    }))
    const a=forecast(previous,true,reference.controls),b=forecast(routes,true,proposed.controls)
    await scan(songs,[a,b],options.signal)
    const changed=[]
    for(let i=0;i<Math.max(previous.length,proposed.outputs.length);i++){
      if(JSON.stringify(reference.outputs[i])!==JSON.stringify(proposed.outputs[i]))changed.push(i+1)
    }
    const same=!changed.length&&reference.follow===proposed.follow&&reference.controls===proposed.controls
    return {reference,proposed,before:a.result,after:b.result,changed,same}
  }
  // A shareable report is deliberately distinct from a reusable plan.
  // Never copy the scan, private song labels or physical destination data.
  function planChanges({reference,proposed,before,after}){
    const a=validatePlan(reference),b=validatePlan(proposed)
    const settings=p=>({controls:p.controls,follow:p.follow})
    const changes=[]
    for(let i=0;i<Math.max(a.outputs.length,b.outputs.length);i++){
      const left=a.outputs[i]??null,right=b.outputs[i]??null
      if(JSON.stringify(left)!==JSON.stringify(right))
        changes.push({output:i+1,reference:left,proposed:right})
    }
    const totals=r=>{
      const counts={songs:r.songs.length,notes:r.notes,dropped:r.dropped,filtered:r.filtered,
        muted:r.muted,conflicts:r.conflicts.length,eligibleLanes:r.review.ready,held:r.review.carry}
      expect(Object.values(counts).every(n=>Number.isSafeInteger(n)&&n>=0))
      return counts
    }
    expect(before.songs.length===after.songs.length&&before.songs.length>0&&before.songs.length<=32)
    return {format:'studio-routing-changes/1',settings:{reference:settings(a),proposed:settings(b)},
      changes,totals:{reference:totals(before),proposed:totals(after)}}
  }
  return Object.freeze({inspect,check,routing,routePlan,parsePlan,comparePlan,planChanges,planLimit})
})()
