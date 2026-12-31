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
      return {id,name,alias:manual.alias,startup:entry?.state??'unknown',
        working:compare(manual.working,other?.working),saved:n('recorded')+'/'+slots.length,
        missing:n('unknown'),partial:n('partial'),conflicts:n('conflict')}
    })
    return {songs,units}
  }
  function checklist({units}){
    return {format:'revival-startup/1',units:Object.fromEntries(units.map(r=>[r.id,{alias:r.alias,state:r.startup}]))}
  }
  return Object.freeze({run,example,fixture,evidence,review,checklist})
})()
