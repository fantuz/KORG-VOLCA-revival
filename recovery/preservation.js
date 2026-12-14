// Private slot observations and recorded FM fingerprints never come from the virtual fixture.
'use strict'
globalThis.Preservation=(()=>{
  const states=['unknown','recorded','partial','conflict']
  const status=s=>states.includes(s)
  const alias=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(s)
  const reference=n=>Number.isInteger(n)&&n>=1&&n<=32
  const fingerprint=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
  const list=(v,n,ok)=>Array.isArray(v)&&v.length===n&&v.every(ok)
  const fields=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&
    Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
  function check(ok,message){if(!ok)throw Error(message)}
  function empty(){
    const manual={}
    for(const [id,,count] of RecoveryRig.profiles){
      manual[id]={alias:id==='fm'?'fm-a':id.startsWith('monotribe-')?id.slice(4):id+'-1',
        slots:Array(count).fill('unknown'),working:'unknown',note:''}
    }
    return {format:'revival-preservation/1',manual,report:null,bank:null,comparison:null}
  }
  function verifyUnits(units,manual){
    check(fields(units,RecoveryRig.profiles.map(p=>p[0])),'Keep all seven instruments separate.')
    const names=new Set()
    for(const [id,label,n] of RecoveryRig.profiles){
      const row=units[id],keys=['alias','slots','working']
      if(manual)keys.push('note')
      check(fields(row,keys)&&alias(row.alias)&&list(row.slots,n,status)&&status(row.working),
        'Invalid '+label+' inventory.')
      if(manual)check(typeof row.note==='string'&&row.note.length<=400&&!/[\ud800-\udfff]/u.test(row.note)&&
        !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(row.note),'Use up to 400 characters per unit.')
      check(!names.has(row.alias),'Use a different alias for each instrument.')
      names.add(row.alias)
    }
  }
  function summary(units){
    const slots=Object.values(units).flatMap(u=>u.slots)
    return Object.fromEntries(states.map(s=>[s,slots.filter(v=>v===s).length]))
  }
  function verifyMap(report){
    check(fields(report,['units','programs','references'])&&list(report.programs,32,status)&&
      list(report.references,16,n=>n===null||reference(n)),'Expected 32 FM program positions and 16 links.')
    verifyUnits(report.units,false)
    report.references.forEach((program,i)=>{
      if(report.units.fm.slots[i]==='recorded')
        check(program!==null&&report.programs[program-1]==='recorded',
          'Recorded FM sequences require a documented voice in the selected position.')
    })
  }
  // Retain the coverage view only. Raw media records, paths and provenance stay in the source report.
  function coverage(source){
    check(source?.format==='revival-coverage/1'&&source.physical_restore==='unverified',
      'Choose a revival-coverage/1 report.')
    const {units,programs,references}=source, result={units,programs,references}
    verifyMap(result)
    const groups={slots:Object.values(units).flatMap(u=>u.slots),
      working:Object.values(units).map(u=>u.working),programs}
    for(const [key,rows] of Object.entries(groups))
      for(const state of states)check(source.summary?.[key]?.[state]===rows.filter(s=>s===state).length,
        'Coverage totals disagree with the rows.')
    return result
  }
  function inventory(data){
    check(fields(data,['format','model','unit','programs','sequences'])&&
      data.format==='revival-fm-slots/1'&&data.model==='fm'&&alias(data.unit)&&
      list(data.programs,32,v=>v===null||fingerprint(v))&&
      list(data.sequences,16,s=>s===null||(fields(s,['sha256','program'])&&
        fingerprint(s.sha256)&&reference(s.program))),
      'Choose a complete original FM inventory. Keep gaps as null.')
    return data
  }
  function compare(a,b){
    inventory(a);inventory(b)
    check(a.unit===b.unit,'Use two inventories for the same original FM alias.')
    const programs=[],sequences=[],links=[],rows=[]
    a.programs.forEach((digest,i)=>{if(!digest||b.programs[i]!==digest)programs.push(i+1)})
    a.sequences.forEach((x,i)=>{
      const y=b.sequences[i],prior=x?.program??null,next=y?.program??null
      const expected=prior?a.programs[prior-1]:null,actual=next?b.programs[next-1]:null
      const samePhrase=!!x&&x.sha256===y?.sha256
      const voice=!expected||!actual?'unknown':expected===actual?'same':'different'
      if(!samePhrase||prior!==next)sequences.push(i+1)
      if(voice!=='same')links.push(i+1)
      const found=expected?b.programs.flatMap((v,n)=>v===expected?[n+1]:[]):[]
      rows.push({slot:i+1,prior,next,phrase:!x||!y?'unknown':samePhrase?'same':'different',voice,found})
    })
    return {ok:!programs.length&&!sequences.length&&!links.length,programs,sequences,links,rows}
  }
  function validate(book){
    check(fields(book,['format','manual','report','bank','comparison'])&&book.format==='revival-preservation/1',
      'Invalid preservation records.')
    verifyUnits(book.manual,true)
    if(book.report!==null)verifyMap(book.report)
    if(book.bank!==null)inventory(book.bank)
    if(book.comparison!==null)compare(book.bank,book.comparison)
    return book
  }
  return {states,alias,empty,validate,summary,coverage,inventory,compare}
})()
