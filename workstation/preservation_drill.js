// Rehearse only on verified, independent copies. Keep the receipt anonymous.
'use strict'
globalThis.PreservationDrill=(()=>{
  const R=RecoveryRig,T=RecoveryTransaction,A=StudioArchive,P=Preservation
  const gaps={
    bass:'Check VCO grouping, slide and the live phrase. Controller storage is unverified.',
    keys:'Check motion, smoothing and tempo ratio. Controller storage is unverified.',
    beats:'Check stutter, part levels and motion. Sample and settings storage are unverified.',
    kick:'Check chain order, accents and motion. Persistent settings are unverified.',
    fm:'Check 32 voices, 16 sequence links and the edit buffer. Physical bank contents are unverified.',
    'monotribe-a':'Keep A’s startup, ribbon calibration and page evidence separate. Storage is unverified.',
    'monotribe-b':'Keep B’s startup, ribbon calibration and page evidence separate. Storage is unverified.'
  }
  function records(book,id){
    const other=Object.entries(book.instrumentRecords??{}).filter(([key])=>key.startsWith(id+'/'))
    return [book.manual[id],other.sort(([a],[b])=>a.localeCompare(b)),
      ...(id==='fm'?[book.bank,book.comparison,book.fmTakes]:[])]
  }
  function verifySections(actual,prior,saved,keys){
    const source=k=>keys.includes(k)?saved:prior
    const same=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Rehearsal changed an unexpected section.')}
    same(actual.studio,source('song').studio)
    same(actual.preservation.report,source('report').preservation.report)
    for(const [id] of R.profiles){
      same(actual.units[id],source(id).units[id])
      same(records(actual.preservation,id),records(source('record/'+id).preservation,id))
    }
  }
  async function run(baseline,archive,choices){
    const keys=Array.from(new Set(choices))
    const original=await R.backup(baseline,RigReferences)
    const prior=await T.stage(original,RigReferences)
    const saved=await T.stage(archive,RigReferences)
    const target=await R.backup(A.select(prior,saved,keys),RigReferences)
    const result=await T.stage(target,RigReferences)
    verifySections(result,prior,saved,keys)
    const drill=await T.rehearse(target,RigReferences,original)
    await T.verify(prior,original,RigReferences)
    const instruments=(await StudioInspection.inspect(target.data,target.pin)).report.instruments.map(({id,slots,coverage,observations})=>({
      id,slots,coverage,observations,working:result.preservation.manual[id].working,
      instrument:keys.includes(id)?'restore':'keep',records:keys.includes('record/'+id)?'restore':'keep',
      review:gaps[id]
    }))
    return {format:'revival-rehearsal/1',source:'selection',selection:keys, ...drill,
      verifiedRetry:true,physical_restore:'unverified',instruments}
  }
  function fixture(){
    const state=R.fixture(RigReferences)
    state.format='revival-virtual-rig/2'
    const book=state.preservation=P.empty()
    book.instrumentRecords={}
    for(const [id] of R.profiles){
      const row=book.manual[id]
      row.note='Example only · '+id
      row.slots[0]=id==='monotribe-b'?'conflict':id==='fm'?'recorded':'partial'
      if(id==='fm')book.fmTakes=[{...P.fmTake(row.alias,1),program:1}]
      else book.instrumentRecords[id+'/1']=P.instrumentRecord(id,row.alias)
    }
    P.setFormat(book)
    return state
  }
  // Optional acidtribe v43 observations from a separate recording. Do
  // not infer the active page from the visible one, or compare across cuts.
  function evidence(before,after){
    for(const r of [before,after]){
      if(!r||!['monotribe-a','monotribe-b'].includes(r.unit)||
        typeof r.source!=='string'||typeof r.segment!=='string'||
        !(r.edit===null||Number.isInteger(r.edit)&&r.edit>=1&&r.edit<=8)||
        ![null,1,2,4].includes(r.multiplier))throw Error('Invalid recording observation.')
    }
    if(before.unit!==after.unit||!before.segment.trim()||!before.source.trim()||
        before.source!==after.source||before.segment!==after.segment)return {continuity:'unknown'}
    const compare=k=>[before[k],after[k]].includes(null)?'unknown':before[k]===after[k]?'same':'changed'
    return {continuity:'same segment',edit:compare('edit'),multiplier:compare('multiplier')}
  }
  async function example(){
    const saved=fixture(),prior=fixture()
    prior.preservation=P.empty()
    for(const [id] of R.profiles)prior.units[id].live.steps[0]=0
    const file=await R.backup(saved,RigReferences)
    const keys=['bass','beats','fm','monotribe-a','record/keys','record/kick','record/fm','record/monotribe-b']
    const result=await run(prior,file,keys)
    const a={unit:'monotribe-a',source:'camera',segment:'1',edit:1,multiplier:1}
    const b={...a,unit:'monotribe-b'}
    return {...result,source:'example',observations:{
      a:evidence(a,{...a,segment:'2'}),
      b:evidence(b,{...b,edit:null,multiplier:2})}}
  }
  // Read only. The working pattern, numbered memories and actual power-on
  // observation are different evidence. Never derive one from another.
  function review(files){
    const set=files.find(StudioSetlist.isSet)
    const book=files.find(r=>r?.format?.startsWith('revival-preservation/'))
    const startup=files.find(r=>r?.format==='revival-startup/1')
    if(files.length!==(startup?3:2)||!book||!set)throw Error('Select one set and one private inventory.')
    const songs=StudioSetlist.decode(set).items.length
    P.validate(book)
    if(startup&&(Object.keys(startup).length!==2||Object.keys(startup.units??{}).length!==R.profiles.length))
      throw Error('Expected seven startup entries.')
    const units=R.profiles.map(([id,name])=>{
      const manual=book.manual[id],other=book.report?.units[id],entry=startup?.units[id]
      if(startup&&(!entry||Object.keys(entry).length!==2||entry.alias!==manual.alias||!P.states.includes(entry.state)))
        throw Error('Startup checklist does not match this inventory.')
      const compare=(one,two)=>{
        if(!other)return one
        if(other.alias!==manual.alias)return 'conflict'
        if(one===two)return one
        if(one==='conflict'||two==='conflict')return 'conflict'
        if(one==='unknown'||two==='unknown')return 'partial'
        return 'conflict'
      }
      const slots=manual.slots.map((s,i)=>compare(s,other?.slots[i]))
      const n=state=>slots.filter(v=>v===state).length
      return {id,name,alias:manual.alias,slots,startup:entry?.state??'unknown',
        working:compare(manual.working,other?.working),saved:n('recorded')+'/'+slots.length,
        missing:n('unknown'),partial:n('partial'),conflicts:n('conflict')}
    })
    return {songs,units}
  }
  function checklist({units}){
    return {format:'revival-startup/1',units:Object.fromEntries(units.map(r=>[r.id,{alias:r.alias,state:r.startup}]))}
  }
  // Keep date, private aliases and status only. No audio, projects or notes.
  // Only coverage states, never actual MIDI data, tuning values or device IDs.
  const aspects=Object.freeze(['Grouping','Waveform','Tuning','Controllers','Motion'])
  const panels=['bass','keys','beats']
  const fieldsFor=id=>[...(id==='beats'?['Stutter','PCM speed','Controllers']:aspects),'Recall','Startup slot']
  function validateReview(file){
    const fields=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
      Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
    const boundary=file?.format==='revival-review/7'
    const multi=boundary||file?.format==='revival-review/6'
    const cycles=multi||file?.format==='revival-review/5'
    const timed=cycles||file?.format==='revival-review/4'
    const extended=timed||file?.format==='revival-review/3'
    const panel=extended||file?.format==='revival-review/2'
    if(!fields(file,multi?['format','date','units','panel','context','cycles','passes']:cycles?['format','date','units','panel','context','cycles']:timed?['format','date','units','panel','context']:panel?['format','date','units','panel']:['format','date','units'])||
       (!panel&&file.format!=='revival-review/1')||
       typeof file.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(file.date)||
       !Number.isFinite(Date.parse(file.date))||new Date(file.date).toISOString().slice(0,10)!==file.date||
       !fields(file.units,R.profiles.map(r=>r[0])))throw Error('Expected a dated seven-unit review.')
    for(const [id,,size] of R.profiles){
      const row=file.units[id]
      if(!fields(row,['alias','working','startup','slots'])||!P.alias(row.alias)||
          !Array.isArray(row.slots)||row.slots.length!==size||
          ![row.working,row.startup,...row.slots].every(s=>P.states.includes(s)))
        throw Error('Invalid observation or slot count.')
    }
    if(panel){
      const ids=extended?panels:['bass','keys']
      if(!fields(file.panel,ids))throw Error('Missing panel observations.')
      for(const id of ids){
        const notes=file.panel[id],expected=extended?fieldsFor(id):aspects
        if(!Array.isArray(notes)||notes.length!==file.units[id].slots.length||
            Array.from(notes).some(r=>!fields(r,expected)||!expected.every(k=>P.states.includes(r[k]))))
          throw Error('Invalid panel observation.')
      }
    }
    if(timed){
      if(!fields(file.context,panels))throw Error('Missing observation context.')
      for(const id of panels){
        const rows=file.context[id]
        if(!Array.isArray(rows)||rows.length!==file.units[id].slots.length)
          throw Error('Invalid observation count.')
        for(const r of rows){
          if(!fields(r,['firmware','fromMs','toMs','input'])||typeof r.firmware!=='string'||
              (r.firmware!==''&&!/^[0-9]{1,2}\.[0-9]{1,3}$/.test(r.firmware))||
              !['unknown','quiet','active'].includes(r.input))throw Error('Invalid firmware or input state.')
          if(r.fromMs===null&&r.toMs===null&&r.input==='unknown')continue
          if(!Number.isSafeInteger(r.fromMs)||!Number.isSafeInteger(r.toMs)||r.fromMs<0||
              r.toMs<=r.fromMs||r.toMs>86400000)throw Error('Enter the observed interval in milliseconds.')
        }
      }
    }
    if(cycles){
      if(!fields(file.cycles,panels))throw Error('Missing cycle observations.')
      for(const id of panels){
        const rows=file.cycles[id]
        if(!Array.isArray(rows)||rows.length!==file.units[id].slots.length)throw Error('Invalid cycle count.')
        for(const r of rows){
          if(!fields(r,['channel','division','clock','startMs','endMs'])||
             r.channel!==null&&(!Number.isInteger(r.channel)||r.channel<1||r.channel>16)||
             !['unknown','internal','MIDI','SYNC'].includes(r.clock)||
             !(id==='keys'?['unknown','1/1','1/2','1/4']:['unknown']).includes(r.division))
            throw Error('Invalid channel, clock source or Keys division.')
          if(r.startMs===null&&r.endMs===null)continue
          if(!Number.isSafeInteger(r.startMs)||!Number.isSafeInteger(r.endMs)||r.startMs<0||
              r.endMs<=r.startMs||r.endMs>86400000)throw Error('Invalid cycle boundaries.')
        }
      }
    }
    if(multi){
      if(!fields(file.passes,panels))throw Error('Missing cycle log.')
      for(const id of panels){
        const slots=file.passes[id]
        if(!Array.isArray(slots)||slots.length!==file.units[id].slots.length)throw Error('Invalid cycle log.')
        for(let i=0;i<slots.length;i++){
          const list=slots[i],log=file.context[id][i],settings=file.cycles[id][i]
          if(!Array.isArray(list)||list.length>16)throw Error('Keep up to sixteen cycles per slot.')
          let end=0,prior=null
          for(const r of list){
            const states=['notes','pulse','transport']
            const extra=boundary?['gapMs','event']:[]
            if(!fields(r,['startMs','endMs',...states,...extra])||
               !Number.isSafeInteger(r.startMs)||!Number.isSafeInteger(r.endMs)||
               r.startMs<end||r.startMs>=r.endMs||r.endMs>86400000||
               states.some(k=>!['unknown','active','quiet'].includes(r[k])))
              throw Error('Enter ordered, non-overlapping cycles.')
            if(r.notes!=='unknown'&&settings.channel===null)throw Error('Specify the monitored channel.')
            if(states.some(k=>r[k]!=='unknown')&&(log.fromMs===null||log.fromMs>r.startMs||log.toMs<r.endMs))
              throw Error('Traffic requires coverage of the whole cycle.')
            if(log.input==='quiet'&&states.some(k=>r[k]==='active'))
              throw Error('Active events conflict with a quiet interval.')
            if(boundary){
              if(!['unknown','start','continue','stop','position'].includes(r.event)||
                 r.event!=='unknown'&&r.transport!=='active')
                throw Error('A boundary message requires active transport or position.')
              if(r.gapMs!==null&&(!Number.isSafeInteger(r.gapMs)||r.gapMs<1||
                  !prior||r.startMs!==prior.endMs||r.gapMs>r.endMs-prior.startMs||
                  prior.pulse!=='active'||r.pulse!=='active'))
                throw Error('Clock interval requires two adjacent passes with documented MIDI clock.')
            }
            prior=r
            end=r.endMs
          }
        }
      }
    }
    if(file.units['monotribe-a'].alias===file.units['monotribe-b'].alias)
      throw Error('Use distinct MONOTRIBE aliases.')
    return file
  }
  function panelSheet({units}){
    return Object.fromEntries(units.filter(r=>panels.includes(r.id)).map(r=>[r.id,
      r.slots.map(()=>Object.fromEntries(fieldsFor(r.id).map(k=>[k,'unknown'])))]))
  }
  function observationSheet({units}){
    return Object.fromEntries(units.filter(r=>panels.includes(r.id)).map(r=>[r.id,
      r.slots.map(()=>({firmware:'',fromMs:null,toMs:null,input:'unknown'}))]))
  }
  function cycleSheet({units}){
    return Object.fromEntries(units.filter(r=>panels.includes(r.id)).map(r=>[r.id,
      r.slots.map(()=>({channel:null,clock:'unknown',division:'unknown',startMs:null,endMs:null}))]))
  }
  function passSheet({units}){
    return Object.fromEntries(units.filter(r=>panels.includes(r.id)).map(r=>[r.id,r.slots.map(()=>[])]))
  }
  const marked=r=>r&&Object.values(r).some(x=>x!==null&&x!=='unknown')
  function recorded(r){return r&&(r.firmware||r.input!=='unknown'||r.fromMs!==null||r.toMs!==null)}
  function dated({units,panel,context,cycles,passes},date){
    const multi=passes&&Object.values(passes).some(slots=>slots.some(rows=>rows.length))
    const measured=multi||cycles&&Object.values(cycles).some(rows=>rows.some(marked))
    const timed=measured||context&&Object.values(context).some(rows=>rows.some(recorded))
    const detailed=panel&&Object.values(panel).some(positions=>positions.some(r=>Object.values(r).some(v=>v!=='unknown')))
    const extended=detailed&&Object.entries(panel).some(([id,rows])=>rows.some(row=>
      Object.entries(row).some(([key,v])=>v!=='unknown'&&(id==='beats'||!aspects.includes(key)))))
    const extra=timed?structuredClone({panel,context}):!detailed?{}:extended?{panel:structuredClone(panel)}:{panel:Object.fromEntries(['bass','keys'].map(id=>
      [id,panel[id].map(r=>Object.fromEntries(aspects.map(k=>[k,r[k]])))]))}

    if(measured)extra.cycles=structuredClone(cycles)
    if(multi)extra.passes=structuredClone(passes)
    const boundary=multi&&Object.values(extra.passes).some(slots=>slots.some(list=>
      list.some(r=>r.gapMs!=null||r.event!=null&&r.event!=='unknown')))
    if(multi)for(const slots of Object.values(extra.passes))for(const list of slots)for(const r of list){
      if(boundary){r.event??='unknown';r.gapMs??=null}
      else{delete r.event;delete r.gapMs}
    }
    return validateReview({format:boundary?'revival-review/7':multi?'revival-review/6':measured?'revival-review/5':timed?'revival-review/4':extended?'revival-review/3':detailed?'revival-review/2':'revival-review/1',...extra,date,units:Object.fromEntries(
      units.map(({id,alias,working,startup,slots})=>[id,{alias,working,startup,slots:[...slots]}]))})
  }
  function compareDates(a,b){
    validateReview(a);validateReview(b)
    if(a.date===b.date)throw Error('Choose reviews with different dates.')
    if(a.date>b.date)[a,b]=[b,a]
    const rows=R.profiles.map(([id,name])=>{
      const prev=a.units[id],next=b.units[id]
      if(prev.alias!==next.alias)throw Error('The unit aliases do not match.')
      // A later blank does not erase older evidence. A conflict remains visible
      // even if a later review lists every slot as recorded.
      const pair=(one,two)=>one===two?one:one+' → '+two
      const panel=[]
      if(panels.includes(id)&&(a.panel?.[id]||b.panel?.[id])){
        for(let i=0;i<prev.slots.length;i++)for(const k of fieldsFor(id)){
          const state=pair(a.panel?.[id]?.[i]?.[k]??'unknown',b.panel?.[id]?.[i]?.[k]??'unknown')
          if(state!=='unknown')panel.push((i+1)+' '+k+' '+state)
        }
        for(let i=0;i<prev.slots.length;i++){
          const x=a.context?.[id]?.[i],y=b.context?.[id]?.[i]
          const left=a.cycles?.[id]?.[i],right=b.cycles?.[id]?.[i]
          if(marked(left)||marked(right)){
            const value=k=>pair(left?.[k]??'unknown',right?.[k]??'unknown')
            const bounds=r=>r?.startMs==null?'unknown':r.startMs+'–'+r.endMs+' ms'
            const coverage=(r,log)=>{
              if(r?.startMs==null||log?.fromMs==null||log.input==='unknown')return 'unknown'
              const missing=r.endMs-r.startMs-Math.max(0,Math.min(r.endMs,log.toMs)-Math.max(r.startMs,log.fromMs))
              return missing?missing+' ms unresolved':'monitored throughout'
            }
            const fields=id==='keys'?['channel','clock','division']:['channel','clock']
            const matched=fields.every(k=>left?.[k]!=null&&left[k]!=='unknown'&&left[k]===right?.[k])
            panel.push('M'+(i+1)+' · Channel '+value('channel')+' · Clock '+value('clock')+
              (id==='keys'?' · Division '+value('division'):'')+' · Cycle '+pair(bounds(left),bounds(right))+
              ' · Input coverage '+pair(coverage(left,x),coverage(right,y)))
            if(!matched)panel.push('M'+(i+1)+' · Clock settings or monitored channel differ or remain unknown')
            if([coverage(left,x),coverage(right,y)].some(v=>v!=='monitored throughout'))
              panel.push('M'+(i+1)+' · Traffic outside the observed interval remains unknown')
          }
          const before=a.passes?.[id]?.[i]??[],after=b.passes?.[id]?.[i]??[]
          function boundaryCoverage(passes,log,n){
            const prev=passes[n-1],row=passes[n]
            if(!prev||!row)return 'no pair'
            if(log?.fromMs==null||log.fromMs>prev.startMs||log.toMs<row.endMs)return 'outside monitor coverage'
            if(prev.endMs!==row.startMs)return (row.startMs-prev.endMs)+' ms between logged passes'
            if([prev.pulse,row.pulse].includes('unknown'))return 'clock activity unknown'
            if([prev.pulse,row.pulse].includes('quiet'))return 'quiet clock pass'
            return row.gapMs==null?'active, interval unmeasured':'measured'
          }
          for(let n=0;n<Math.max(before.length,after.length);n++){
            const bounds=r=>r?r.startMs+'–'+r.endMs+' ms':'unknown'
            const compare=k=>pair(before[n]?.[k]??'unknown',after[n]?.[k]??'unknown')
            panel.push('M'+(i+1)+' · Pass '+(n+1)+' · '+pair(bounds(before[n]),bounds(after[n]))+
              ' · Notes/CC '+compare('notes')+' · MIDI clock '+compare('pulse')+' · Transport/position '+compare('transport'))
            if(n>0)panel.push('M'+(i+1)+' · Pass '+(n+1)+' · Clock evidence '+
              pair(boundaryCoverage(before,x,n),boundaryCoverage(after,y,n)))
            if(before[n]?.event||after[n]?.event){
              const interval=r=>r?.gapMs==null?'unknown':r.gapMs+' ms'
              panel.push('M'+(i+1)+' · Pass '+(n+1)+' boundary · Event '+compare('event')+
                ' · Clock interval '+pair(interval(before[n]),interval(after[n])))
            }
          }
          if(!recorded(x)&&!recorded(y))continue
          const span=r=>r?.fromMs==null?'unknown':r.fromMs+'–'+r.toMs+' ms'
          const input=r=>r?.input??'unknown'
          panel.push('M'+(i+1)+' · Firmware '+pair(x?.firmware||'unknown',y?.firmware||'unknown')+
            ' · Interval '+pair(span(x),span(y))+' · Input '+pair(input(x),input(y)))
          if(input(x)==='unknown'||input(y)==='unknown')
            panel.push('M'+(i+1)+' · Incoming traffic unresolved for at least one observation')
          else if(input(x)!==input(y)||span(x)!==span(y))
            panel.push('M'+(i+1)+' · Different input or coverage. Check both recordings.')
        }
        for(const [i,slot] of (b.panel?.[id]??[]).entries()){
          if(slot.Recall==='recorded'||slot['Startup slot']==='recorded'){
            if(slot.Controllers!=='recorded')panel.push('M'+(i+1)+' · Incoming automation unresolved')
            if(slot.Recall!=='recorded'||slot['Startup slot']!=='recorded')
              panel.push('M'+(i+1)+' · Recall and startup are not both documented')
          }
        }
      }
      return {name,panel,working:pair(prev.working,next.working),startup:pair(prev.startup,next.startup),
        slots:prev.slots.map((v,i)=>pair(v,next.slots[i]))}
    })
    return {from:a.date,to:b.date,rows}
  }
  return Object.freeze({run,example,fixture,evidence,review,checklist,dated,compareDates,panelSheet,observationSheet,cycleSheet,passSheet,aspects,fieldsFor})
})()
