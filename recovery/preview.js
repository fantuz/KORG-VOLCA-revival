// Local, read-only comparison of validated Studio data. No song, note, alias,
// fingerprint or sample content is included in the returned report.
'use strict'
globalThis.RestorePreview=(()=>{
  function same(a,b){
    if(a===b)return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
    const keys=Object.keys(a)
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
  }
  const changed=(a,b)=>a.flatMap((v,i)=>same(v,b[i])?[]:[i+1])
  const numbers=xs=>xs.join(', ')
  const lane=i=>Score.groups[Score.tracks[i].group]+' '+Score.tracks[i].label
  const phrase=p=>p&&[p.steps,p.motion]
  const presence=(x,y)=>!x?'added':!y?'removed':'changed'
  function project(a,b,add){
    const fields={name:'Title',meta:'Artist or notes',master:'Master level',scene:'Selected scene',
      chain:'Scene order',chaining:'Chain switch',linked:'Linked playback',fx:'Effects',timing:'Tempo or meter map',automation:'MIDI automation'}
    if(a.bpm!==b.bpm)add('Tempo',a.bpm+' → '+b.bpm+' BPM')
    for(const [key,name] of Object.entries(fields))if(!same(a[key],b[key]))add(name,'Changed')
    a.mix.forEach((left,i)=>{
      const right=b.mix[i]
      if(same(left,right))return
      const {sample:x,patch:patchA,voice:voiceA,...mixA}=left
      const {sample:y,patch:patchB,voice:voiceB,...mixB}=right
      const parts=[]
      if(x?.pcm!==y?.pcm)parts.push('Sample audio '+presence(x,y))
      if(x&&y&&x.gain!==y.gain)parts.push('Sample gain changed')
      if(voiceA!==voiceB||!same(patchA,patchB))parts.push('Sound or patch changed')
      if(!same(mixA,mixB))parts.push('Mixer changed')
      add(lane(i),parts.join(' · ')||'Part settings changed')
    })
    a.scenes.forEach((parts,s)=>parts.forEach((left,i)=>{
      const right=b.scenes[s][i]
      if(same(left,right))return
      const changes=[]
      if(left.length!==right.length)changes.push('Length '+left.length+' → '+right.length)
      for(const [name,k] of [['Steps','steps'],['Locks','locks']]){
        const slots=changed(left[k],right[k])
        if(slots.length)changes.push(name+' '+numbers(slots))
      }
      add('Scene '+Score.letters[s]+' · '+lane(i),changes.join(' · ')||'Pattern changed')
    }))
  }
  // The selected number, the phrase, and the resulting sound are independent.
  // An unresolved link is never a sound match, even if both sides lack the voice.
  function sounds(before,after){
    const diff=Preservation.compare(before,after)
    const slots=filter=>diff.rows.filter(filter).map(r=>r.slot)
    return {programs:diff.programs,phrases:slots(r=>r.phrase!=='same'),
      references:slots(r=>r.prior!==r.next),links:diff.links,
      unresolved:slots(r=>r.voice==='unknown')}
  }
  function virtual(a,b,add){
    for(const [id,label] of RecoveryRig.profiles){
      const x=a[id],y=b[id]
      if(!same(x.firmware,y.firmware))add(label,'Firmware identity changed')
      const settings=Object.keys(x.config).filter(k=>x.config[k]!==y.config[k])
      if(settings.length)add(label,'Settings · '+settings.join(', '))
      if(!same(x.live,y.live))add(label,'Working phrase changed')
      const patterns=changed(x.patterns.map(phrase),y.patterns.map(phrase))
      if(patterns.length)add(label,'Saved phrases '+numbers(patterns))
    }
    const x=a.fm,y=b.fm
    if(!same(x.currentVoice,y.currentVoice))add('Original FM','Working voice changed')
    const programs=changed(x.programs,y.programs)
    if(programs.length)add('Original FM','Program locations '+numbers(programs))
    x.patterns.forEach(({program:m},i)=>{
      const n=y.patterns[i].program,old=x.programs[m-1],next=y.programs[n-1]
      const matched=same(old,next)
      if(m===n&&matched)return
      const found=matched?[]:y.programs.flatMap((v,j)=>same(old,v)?[j+1]:[])
      add('FM sequence '+(i+1),'P'+m+' → P'+n+' · '+(matched?'Same voice':'Different voice')+
        (found.length?' · Old voice at '+numbers(found):''))
    })
  }
  function observations(before,after,add,review=false){
    if(!after)return // A version 1 restore keeps the current private records.
    if(!before)before=Preservation.empty()
    function slots(x,y,scope){
      for(const [id,name] of RecoveryRig.profiles){
        const a=x[id],b=y[id],label=scope+' · '+name
        if(a.alias!==b.alias)add(label,'Different unit alias')
        const positions=changed(a.slots,b.slots)
        if(positions.length)add(label,'Slot status '+numbers(positions))
        if(a.working!==b.working)add(label,'Working status '+a.working+' → '+b.working)
        if(a.note!==b.note)add(label,'Private note '+presence(a.note,b.note))
      }
    }
    slots(before.manual,after.manual,'My notes')
    for(const [id,label,count] of RecoveryRig.profiles){
      for(let i=1;i<=count+1;i++){
        const key=id+'/'+(i<=count?i:'live')
        const x=before.instrumentRecords?.[key],y=after.instrumentRecords?.[key]
        if(same(x,y))continue
        const title=label+' · '+(i<=count?'Slot '+i:'Live')
        if(!x||!y){add(title,'Private record '+presence(x,y));continue}
        const lanes=Object.keys(x.masks).filter(k=>!same(x.masks[k],y.masks[k])).length
        const changes=[]
        if(lanes)changes.push(lanes+' step '+(lanes===1?'lane':'lanes')+' changed')
        if(!same(x.annotations,y.annotations))changes.push('Step transcription changed')
        if(Object.keys(x).some(k=>k!=='masks'&&k!=='annotations'&&x[k]!==y[k]))changes.push('Private observations changed')
        add(title,changes.join(' · '))
      }
    }
    let takesChanged=false
    for(let slot=1;slot<=16;slot++){
      const takes=book=>(book.fmTakes||[]).filter(t=>t.slot===slot)
      const x=takes(before),y=takes(after)
      if(same(x,y))continue
      takesChanged=true
      const count=x.length+' → '+y.length
      add('FM takes · S'+slot,x.length===y.length?count+' · Performance records changed':count+' private takes')
    }
    if(!takesChanged&&!same(before.fmTakes||[],after.fmTakes||[]))add('FM takes','Order changed')
    const a=before.report,b=after.report
    if(a&&b){
      slots(a.units,b.units,'Report')
      for(const [key,name] of [['programs','FM program status'],['references','FM links']]){
        const locations=changed(a[key],b[key])
        if(locations.length)add('Report',name+' '+numbers(locations))
      }
    }else if(a||b)add('Imported report',a?'Removed':'Added')
    for(const [k,name] of [['bank','FM original'],['comparison','FM copy']]){
      const u=before[k],v=after[k]
      if(same(u,v))continue
      if(!u||!v){add(name,u?'Removed':'Added');continue}
      if(u.unit!==v.unit){add(name,review?'Different unit alias':'Different unit alias · current inventory will be replaced');continue}
      const programs=changed(u.programs,v.programs)
      if(programs.length)add(name,'Changed program records '+numbers(programs))
      const diff=Preservation.compare(u,v)
      for(const row of diff.rows){
        const i=row.slot-1,from=u.sequences[i],to=v.sequences[i]
        if(same(from,to)&&(!from||same(u.programs[from.program-1],v.programs[to.program-1])))continue
        add(name+' · S'+row.slot,'P'+(row.prior??'?')+' → P'+(row.next??'?')+
          ' · Phrase '+row.phrase+' · Voice '+row.voice)
      }
    }
  }
  function compare({song,units,records},saved){
    const sections=[],next=RecoveryRig.project(saved.studio)
    const group=(name,compare)=>{
      const rows=[]
      compare((title,text)=>rows.push({title,text}))
      sections.push({name,rows})
    }
    group('Studio song',add=>project(song,next,add))
    group('Virtual set',add=>virtual(units,saved.units,add))
    group('Private records',add=>observations(records,saved.preservation,add))
    return {sections,keepsRecords:!saved.preservation,
      count:sections.reduce((n,group)=>n+group.rows.length,0)}
  }
  function explainFM(before,after){
    const d=sounds(before,after)
    return ['Programs '+(numbers(d.programs)||'unchanged'),
      d.phrases.length?'Phrases changed or missing at '+numbers(d.phrases):'Phrases unchanged',
      d.references.length?'Numbers changed in sequences '+numbers(d.references):'Numbers unchanged',
      d.links.length?'Wrong or missing sound in sequences '+numbers(d.links):'All 16 FM sound links match',
      d.unresolved.length?'Unresolved at '+numbers(d.unresolved):''].filter(Boolean).join(' · ')
  }
  // Two archives have no current workspace. Absence of observations is
  // meaningful on either side, unlike a v1 restore that keeps today's records.
  function archives(a,b){
    const rows=[],song=RecoveryRig.project(a.studio),other=RecoveryRig.project(b.studio)
    const section=(name,x,y,details)=>{
      const changed=!same(x,y),items=[]
      if(changed)details((title,text)=>items.push({title,text}))
      if(changed&&!items.length)items.push({title:name,text:'Other stored fields changed'})
      rows.push({name,changed,rows:items})
    }
    section('Studio song',song,other,add=>{
      project(song,other,add)
      const index=s=>new Map((s.automation||[]).map(l=>[l.channel+'/'+l.cc,l.points]))
      const left=index(song),right=index(other)
      for(const key of new Set([...left.keys(),...right.keys()])){
        const x=left.get(key),y=right.get(key)
        if(same(x,y))continue
        const [ch,cc]=key.split('/'),label='Channel '+ch+' · CC '+cc
        if(!x||!y){add(label,(x?'Removed':'Added')+' · '+(x||y).length+' points');continue}
        const u=new Map(x),v=new Map(y)
        let added=0,removed=0,edited=0
        for(const [t,value] of u){
          if(!v.has(t))removed++
          else if(v.get(t)!==value)edited++
        }
        for(const t of v.keys())if(!u.has(t))added++
        add(label,added+' added · '+removed+' removed · '+edited+' edited')
      }
    })
    section('Virtual set',a.units,b.units,add=>virtual(a.units,b.units,add))
    section('Private records',a.preservation,b.preservation,add=>{
      if(!a.preservation||!b.preservation){
        add('Records section','Only in '+(a.preservation?'A':'B')+' · the original format omits private data')
        return
      }
      observations(a.preservation,b.preservation,add,true)
    })
    return rows
  }
  return {compare,sounds,explainFM,archives,same}
})()
