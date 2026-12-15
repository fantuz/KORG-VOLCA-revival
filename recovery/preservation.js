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
  // A take records observations, independently of both virtual and imported assignments.
  // Never fill in unknown settings from a different take or the currently selected voice.
  const maxTakes=128
  const synthRecords=records=>Object.keys(records).some(key=>key.startsWith('bass/')||key.startsWith('keys/'))
  function setFormat(book){
    const records=book.instrumentRecords
    book.format='revival-preservation/'+(records?(synthRecords(records)?4:3):book.fmTakes?2:1)
  }
  const takeLimits={title:64,firmware:48,tempo:80,chain:64,evidence:160,notes:400}
  const takeChoices={clock:['Internal','MIDI','SYNC IN'],ratio:['1/1','1/2','1/4'],
    transport:['Start','Continue','Positioned Continue'],warp:['On','Off'],
    motion:['On','Off'],smooth:['On','Off'],shortMessages:['On','Off']}
  function fmTake(unit,slot){
    const take={unit,slot,program:null,active:Array(16).fill(null),cc41:null}
    for(const key of Object.keys(takeLimits))take[key]=''
    for(const key of Object.keys(takeChoices))take[key]=null
    return take
  }
  function verifyTakes(takes){
    check(Array.isArray(takes)&&takes.length>=1&&takes.length<=maxTakes,'Expected 1 to '+maxTakes+' FM takes.')
    const keys=Object.keys(fmTake())
    for(const t of takes){
      check(fields(t,keys)&&alias(t.unit)&&Number.isInteger(t.slot)&&t.slot>=1&&t.slot<=16&&
        (t.program===null||reference(t.program))&&list(t.active,16,v=>v===null||typeof v==='boolean'),
        'Invalid FM take, sequence, program or active steps.')
      for(const [key,max] of Object.entries(takeLimits)){
        const value=t[key]
        check(typeof value==='string'&&value.length<=max&&!/[\ud800-\udfff]/u.test(value)&&
          !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)&&(key==='notes'||!/[\n\r]/.test(value)),
          'Invalid FM take text.')
      }
      for(const [key,choices] of Object.entries(takeChoices))
        check(t[key]===null||choices.includes(t[key]),'Unknown FM take setting.')
      check(t.cc41===null||(Array.isArray(t.cc41)&&t.cc41.length<=128&&
        t.cc41.every(n=>Number.isInteger(n)&&n>=0&&n<=127)),'Invalid FM CC41 values.')
    }
  }
  // Nominal length in full-speed step periods. A period count cannot identify the settings.
  function periods(t){
    if(!t.ratio||!t.warp||t.active.includes(null)||!t.active.some(Boolean))return null
    return (t.warp==='On'?16:t.active.filter(Boolean).length)*Number(t.ratio.slice(-1))
  }
  // One private observation per saved position or live edit. The fixed unit ID
  // identifies the position even if the editable alias changes after the take.
  const tribe={
    steps:8,
    lanes:{synth:'Synth active',bd:'Bass drum active',sd:'Snare active',hh:'Hi-hat active'},
    choices:{startup:['Startup',['Initial','Saved','Demo']],flux:['Flux',['On','Off']],
      automation:['Synth volume automation',['Present','Absent']],handoff:['Link role',['First','Following','Unlinked']],
      syncIn:['SYNC IN edge',['Rising','Falling']],syncOut:['SYNC OUT edge',['Rising','Falling']]},
    text:{partner:'Link partner and handoff',substeps:'Between-step notes and rolls'}
  }
  const onOff=['On','Off']
  const synthClock={
    clock:['Clock source',takeChoices.clock],syncUnit:['SYNC interval',['1 step','2 steps']],
    shortMessages:['RX short MIDI',onOff]
  }
  const bass={
    steps:16,lanes:{},
    choices:{...synthClock,vcoGroup:['VCO grouping',['1+2+3','1+2 / 3','1 / 2 / 3']]},
    text:{knobs:'Panel and pitch offsets',controls:'MIDI controls and timing'},
    annotations:{},
    hint:'Grouped oscillators share sequence data. Enter only the parts you observed. Mark a slide on the step it leaves.'
  }
  for(let i=1;i<=3;i++){
    const part='VCO '+i
    bass.choices['mute'+i]=[part+' mute',onOff]
    bass.choices['wave'+i]=[part+' wave',['Sawtooth','Square']]
    bass.lanes['active'+i]=part+' active'
    bass.lanes['note'+i]=part+' note'
    bass.lanes['slide'+i]=part+' slide'
    bass.annotations['pitch'+i]=part+' pitch and gate'
  }
  const instruments={
    bass,
    keys:{
      steps:16,
      lanes:{active:'Active step',note:'Note or chord',motion:'Knob motion'},
      choices:{...synthClock,voice:['Voice',['Poly','Unison','Octave','Fifth','Unison ring','Poly ring']],
        ratio:['Tempo ratio',takeChoices.ratio],flux:['Flux',onOff],stepTrigger:['Step trigger',onOff],
        motion:['Motion',onOff],smooth:['Smooth',onOff],tempoDelay:['Tempo delay',onOff]},
      text:{knobs:'Panel including PEAK',controls:'MIDI controls and timing',
        fluxNotes:'Flux notes and timing reference',motionSource:'Motion recording reference'},
      annotations:{chord:'Notes and offsets',motion:'Knobs and offsets'},
      hint:'With Flux on, step numbers are only landmarks. Keep the continuous recording separately. Step trigger applies only with Flux off.'
    },
    kick:{
      steps:16,
      lanes:{trigger:'Trigger',active:'Active step',accent:'Accent',slide:'Slide',reverse:'Bend reverse'},
      choices:{motion:['Motion playback',['On','Off']]},
      text:{swing:'Swing',volume:'Volume',chain:'Chain range',knobs:'Knobs and motion reference'}
    },
    beats:{
      steps:16,
      lanes:{kick:'Kick',snare:'Snare',lowTom:'Low tom',highTom:'High tom',closedHat:'Closed hi-hat',
        openHat:'Open hi-hat',clap:'Clap',claves:'Claves',agogo:'Agogo',crash:'Crash',active:'Active step'},
      choices:{stutter:['Stutter scope',['Selected part','Global']],
        stutterMotion:['Stutter motion',['Present','Absent']],pcmMotion:['PCM speed motion',['Present','Absent']]},
      text:{stutterPart:'Stutter part',stutterTime:'Stutter time',stutterDepth:'Stutter depth',pcmSpeed:'PCM speed by part'}
    },
    'monotribe-a':tribe,'monotribe-b':tribe
  }
  const observationFields={evidence:'Evidence reference',firmware:'Firmware',tempo:'Tempo or clock'}
  function instrumentRecord(id,unit){
    const profile=instruments[id]
    const row={unit,notes:'',masks:{}}
    for(const k of Object.keys({...observationFields,...profile.text}))row[k]=''
    for(const k of Object.keys(profile.choices))row[k]=null
    for(const k of Object.keys(profile.lanes))row.masks[k]=Array(profile.steps).fill(null)
    if(profile.annotations){
      row.annotations={}
      for(const k of Object.keys(profile.annotations))row.annotations[k]=Array(profile.steps).fill('')
    }
    return row
  }
  function validObservation(v,multiline=false){
    return typeof v==='string'&&v.length<=(multiline?400:160)&&
      !/[\ud800-\udfff]/u.test(v)&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)&&
      (multiline||!/[\n\r]/.test(v))
  }
  function verifyInstrumentRecords(records){
    check(records&&typeof records==='object'&&!Array.isArray(records)&&Object.keys(records).length>0,
      'Expected instrument records.')
    for(const [key,row] of Object.entries(records)){
      const id=key.split('/')[0]
      const count=RecoveryRig.profiles.find(([unit])=>unit===id)?.[2]
      check(Object.hasOwn(instruments,id)&&
        (key===id+'/live'||Array.from({length:count},(_,i)=>id+'/'+(i+1)).includes(key)),
        'Unknown instrument or position.')
      const profile=instruments[id]
      check(fields(row,Object.keys(instrumentRecord(id)))&&alias(row.unit)&&
        fields(row.masks,Object.keys(profile.lanes))&&
        Object.values(row.masks).every(v=>list(v,profile.steps,s=>s===null||typeof s==='boolean')),
        'Invalid instrument record or step mask.')
      for(const [name,[,values]] of Object.entries(profile.choices))
        check(row[name]===null||values.includes(row[name]),'Unknown instrument setting.')
      for(const name of ['notes',...Object.keys(observationFields),...Object.keys(profile.text)])
        check(validObservation(row[name],name==='notes'),'Invalid instrument record text.')
      if(profile.annotations)check(fields(row.annotations,Object.keys(profile.annotations))&&
        Object.values(row.annotations).every(v=>list(v,profile.steps,s=>validObservation(s))),
        'Invalid step transcription.')
    }
  }
  function validate(book){
    const keys=['format','manual','report','bank','comparison']
    const withSynth=book?.format==='revival-preservation/4'
    const withRecords=book?.format==='revival-preservation/3'||withSynth
    const withTakes=book?.format==='revival-preservation/2'||(withRecords&&Object.hasOwn(book,'fmTakes'))
    if(withRecords)keys.push('instrumentRecords')
    if(withTakes)keys.push('fmTakes')
    check(fields(book,keys)&&(withRecords||withTakes||book.format==='revival-preservation/1'),
      'Invalid preservation records.')
    if(withRecords){
      verifyInstrumentRecords(book.instrumentRecords)
      check(withSynth===synthRecords(book.instrumentRecords),'Instrument records do not match the file version.')
    }
    if(withTakes)verifyTakes(book.fmTakes)
    verifyUnits(book.manual,true)
    if(book.report!==null)verifyMap(book.report)
    if(book.bank!==null)inventory(book.bank)
    if(book.comparison!==null)compare(book.bank,book.comparison)
    return book
  }
  return {states,alias,empty,validate,summary,coverage,inventory,compare,
    maxTakes,takeLimits,takeChoices,fmTake,periods,setFormat,instruments,observationFields,instrumentRecord}
})()
