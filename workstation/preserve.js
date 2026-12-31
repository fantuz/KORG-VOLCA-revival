// Recent history and undo live in this tab. Profile checkpoints are opt-in. Nothing in the library is sent to an output port.
'use strict'
globalThis.StudioPreservation=(()=>{
  const T=RecoveryTransaction,R=RecoveryRig,P=Preservation,refs=RigReferences,dlg=$('preserve')
  const A=StudioArchive
  const history=[],panels=['Inventory','FM','Backup']
  let book=P.empty(),rig,tab=panels[0],unit='bass',position=0,sequence=0
  let checkpoint=null,safety
  let current=0,pending=false,revision=0,notesDirty=false,bankDirty=false
  const report=(text='',bad=false)=>{
    $('prStatus').textContent=text
    $('prStatus').classList.toggle('prBad',bad)
  }
  function dirty(){
    $('prDirty').textContent=notesDirty||bankDirty?'Unsaved changes · Save a backup before leaving':'Save private records separately'
  }
  function mark(bank=false){
    if(rehearsal?.source==='selection')clearPractice()
    revision++
    safety?.edited()
    if(bank)bankDirty=true
    else notesDirty=true
    dirty()
    report()
  }
  function setOptions(el,pairs){
    el.replaceChildren(...pairs.map(([id,text])=>new Option(text,id)))
  }
  const numbered=(id,n)=>setOptions($(id),Array.from({length:n},(_,i)=>[i+1,fmt(i+1)]))
  const label=state=>state[0].toUpperCase()+state.slice(1)
  numbered('prSeq',16)
  numbered('prVoice',32)
  setOptions($('prState'),P.states.map(s=>[s,label(s)]))
  function toFile(name,obj){download(name,new Blob([obj],{type:'application/json'}))}
  function guard(){
    if(playing||recordPending||recorder?.active)throw Error('Stop playback and finish recording first.')
  }
  async function run(fn){
    if(pending)return
    pending=true
    report('Checking locally…')
    const focus=document.activeElement
    const enabled=[...dlg.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled')]
    enabled.forEach(el=>el.disabled=true)
    try{return await fn()}
    catch(e){
      const message=e instanceof SyntaxError?'Invalid JSON. Check the selected file.':e.message
      report(message,true)
      if(focus===$('prMigrate')||focus===$('prVerifyCopy'))migrationMessage(message,true)
    }
    finally{
      pending=false
      enabled.forEach(el=>el.disabled=false)
      renderPage()
      if(dlg.open&&focus?.isConnected&&!focus.disabled)focus.focus()
    }
  }
  function file(id,action,raw=false,encryptedOnly=false){
    $(id).onclick=()=>{
      const f=$('prFile')
      f.accept=encryptedOnly?'.vrs':raw?'.json,.vrs':'.json'
      f.onchange=()=>{
        const source=f.files[0]
        f.value=''
        if(!source)return
        run(async()=>{
          if(source.size>(raw?A.limit:R.limit))throw Error('Choose a backup with at most 4 MiB of content.')
          const data=new Uint8Array(await source.arrayBuffer())
          await action(raw?data:R.parse(R.decode(data)),source.name)
        })
      }
      f.click()
    }
  }
  function inventory(){
    const imported=$('prView').value==='report'&&!!book.report
    $('prView').options[1].disabled=!book.report
    $('prView').value=imported?'report':'manual'
    const units=imported?book.report.units:book.manual,row=units[unit]
    const summary=P.summary(units)
    $('prSummary').replaceChildren()
    for(const s of P.states){
      const tag=add($('prSummary'),'span','',summary[s]+' '+s)
      tag.dataset.state=s
    }
    $('prUnits').replaceChildren()
    for(const [id,name,n] of R.profiles){
      const recorded=units[id].slots.filter(s=>s==='recorded').length
      const b=button($('prUnits'),'',name,name+' · '+recorded+' of '+n+' recorded',()=>{
        unit=id;position=0;inventory();$('prUnits').querySelector('[aria-pressed=true]').focus()
      })
      add(b,'span','',recorded+' / '+n)
      pressed(b,unit===id)
      if(unit===id){
        $('prName').textContent=name
        $('prCount').textContent=recorded+' of '+n+' recorded'
      }
    }
    $('prSlots').replaceChildren()
    const states=[...row.slots,row.working]
    states.forEach((s,i)=>{
      const live=i===row.slots.length,text=live?'Live':fmt(i+1)
      const b=button($('prSlots'),'',text,(live?'Working phrase':'Slot '+text)+' · '+s,()=>{
        position=i;inventory();$('prSlots').children[i].focus()
      })
      b.dataset.state=s
      pressed(b,position===i)
    })
    $('prPosition').textContent=position===row.slots.length?'Working phrase':'Slot '+fmt(position+1)
    $('prState').value=states[position]
    $('prAlias').value=row.alias
    $('prState').disabled=$('prAlias').disabled=imported
    $('prNoteLabel').hidden=imported
    $('prNote').value=imported?'':row.note
    const linked=imported&&unit==='fm'&&position<16
    $('prReference').hidden=!linked
    if(linked){
      const n=book.report.references[position]
      $('prReference').textContent=n?'Recorded program '+n+' · '+book.report.programs[n-1]:'Program reference unknown or disputed.'
    }
    $('prExplain').textContent=imported?
      'Read-only coverage from your report. Keep the original for provenance. Recorded means a musical record exists.':
      'Select a slot or Live, then set its status. Only saved slots count toward the 58. Manual observations stay separate from imported records.'
    InstrumentRecords.render($('prInstrument'),book,unit,position,imported,mark,report)
  }
  $('prState').onchange=()=>{
    if($('prView').value!=='manual')return
    const row=book.manual[unit],value=$('prState').value
    if(position===row.slots.length)row.working=value
    else row.slots[position]=value
    mark();inventory()
  }
  $('prAlias').onchange=()=>{
    const next=$('prAlias').value.trim(),row=book.manual[unit]
    if(!P.alias(next)||Object.values(book.manual).some(r=>r!==row&&r.alias===next)){
      $('prAlias').value=row.alias
      report('Use a unique alias starting with a lowercase letter or digit. Hyphens and underscores are allowed.',true)
      return
    }
    row.alias=next
    mark();inventory()
  }
  $('prNote').oninput=()=>{book.manual[unit].note=$('prNote').value;mark()}
  $('prView').onchange=()=>{inventory();report()}
  file('prReport',source=>{
    const next=P.coverage(source)
    if(book.report&&!confirm('Replace the previous imported coverage view? My notes will stay unchanged.'))return report('Current report kept.')
    book.report=next
    $('prView').options[1].disabled=false
    $('prView').value='report'
    mark()
    report('Imported 58 sequence positions, seven working entries and 32 FM program statuses.')
  })
  file('prRecords',source=>{
    const next=P.validate(source)
    if(!confirm('Replace the current notes, coverage, instrument records, FM takes and private inventories? The song and virtual bank will stay unchanged.'))return report('Current records kept.')
    book=next
    $('prView').value='manual'
    revision++;notesDirty=false;safety?.edited()
    report('Private records opened. Your song is unchanged.')
  })
  $('prExport').onclick=()=>run(()=>{
    download('preservation.private.json',P.validate(book))
    notesDirty=false
    report('Keep the downloaded notes, FM takes and fingerprint records private. Use Backups for the song and virtual bank.')
  })
  function fm(){
    FMTakes.render($('prTakes'),book,sequence+1,mark,report)
    const patterns=rig.units.fm.patterns,chosen=patterns[sequence].program
    $('prSeq').value=sequence+1
    $('prVoice').value=chosen
    const numbers=patterns.map(s=>s.program)
    $('prProgramCount').textContent=new Set(numbers).size+' of 32 programs in use'
    $('prPrograms').replaceChildren()
    for(let i=1;i<=32;i++){
      const indices=numbers.flatMap((p,j)=>p===i?[j+1]:[])
      const b=button($('prPrograms'),'',fmt(i),'Assign program '+i+' to sequence '+(sequence+1),()=>{
        assign(i)
        $('prPrograms').children[i-1].focus()
      })
      b.classList.toggle('prUsed',!!indices.length)
      pressed(b,i===chosen)
    }
    $('prUsing').textContent='Program '+chosen+' is linked to '+numbers.flatMap((v,j)=>v===chosen?['S'+fmt(j+1)]:[]).join(', ')+'. Assignments affect the virtual backup only.'
    $('prCompare').disabled=!book.bank
    $('prDifferences').replaceChildren()
    $('prBankInfo').textContent=book.bank?'Original · '+book.bank.unit+' · '+book.bank.programs.filter(Boolean).length+' voices · '+book.bank.sequences.filter(Boolean).length+' sequences':
      'Load two original FM .case.json files for the same unit. Their fingerprints stay separate from the virtual bank.'
    if(!book.comparison)return
    const diff=P.compare(book.bank,book.comparison)
    const container=$('prDifferences')
    const line=(name,slots)=>name+' '+(slots.length?slots.join(', '):'none')
    add(container,'p','',diff.ok?'All 32 programs, 16 sequences and 16 sound links match.':
      line('Changed or missing programs',diff.programs)+' · '+line('Affected sequences',diff.sequences)+' · '+line('Voice links at risk',diff.links))
    for(const r of diff.rows){
      if(!diff.sequences.includes(r.slot)&&r.voice==='same')continue
      const found=r.voice!=='same'&&r.found.length?' · Original sound at '+r.found.join(', '):''
      add(container,'div','', 'S'+fmt(r.slot)+' · P'+(r.prior??'?')+' → P'+(r.next??'?')+' · Phrase '+r.phrase+' · Voice '+r.voice+found)
    }
  }
  function assign(n){
    rig.units.fm.patterns[sequence].program=n
    mark(true)
    fm()
  }
  $('prSeq').onchange=()=>{sequence=Number($('prSeq').value)-1;fm()}
  $('prVoice').onchange=()=>assign(Number($('prVoice').value))
  $('prSaveBank').onclick=()=>run(async()=>{
    download('virtual-fm.case.json',await R.inventory(rig.units.fm))
    report('Virtual fingerprints saved. No playable data included.')
  })
  file('prOriginal',source=>{
    P.inventory(source)
    if(book.bank&&!confirm('Replace both comparison records with this original inventory?'))return report('Kept current records.')
    book.bank=source;book.comparison=null;mark()
    report('Original loaded. Choose another inventory for the same unit.')
  })
  file('prCompare',source=>{
    P.compare(book.bank,source)
    book.comparison=source;mark()
    report('Compared the phrase, saved number and recalled sound separately.')
  })
  function beforeRestore(state){
    const diff=RestorePreview.compare({song:p,units:rig.units,records:book},state)
    const caption=diff.count===0?'No changes to the current workspace':
      diff.count+' change'+(diff.count===1?'':'s')+' before restore'
    $('prPreviewTitle').textContent=caption
    const target=$('prPreviewRows')
    target.replaceChildren()
    for(const section of diff.sections){
      const keep=section.name==='Private records'&&diff.keepsRecords
      const card=add(target,'section','prComparison')
      const heading=add(card,'h4','',section.name)
      let content=card
      if(section.rows.length>5){
        content=add(card,'article','prList')
        content.hidden=true
        const show=add(heading,'button','', 'Show '+section.rows.length+' changes')
        show.setAttribute('aria-expanded','false')
        show.onclick=()=>{
          content.hidden=!content.hidden
          show.textContent=(content.hidden?'Show ':'Hide ')+section.rows.length+' changes'
          show.setAttribute('aria-expanded',String(!content.hidden))
        }
      }
      if(keep)add(card,'div','','Kept · Original backups have no personal records.')
      else if(!section.rows.length)add(card,'div','','Unchanged')
      for(const row of section.rows){
        const line=add(content,'div')
        add(line,'strong','',row.title)
        add(line,'span','',row.text)
      }
    }
    return caption
  }
  function showTrials(h){
    $('prTrials').hidden=!h.trials
    const target=$('prTrialRows')
    target.replaceChildren()
    if(!h.trials)return
    for(const [id,text] of h.trials){
      const line=add(target,'div')
      add(line,'strong','',R.faults[id])
      add(line,'span','',text)
    }
  }
  const snapshot=()=>({format:'revival-virtual-rig/2',studio:JSON.stringify(p),
    units:S.clone(rig.units),preservation:S.clone(book)})
  const chosen=()=>[...$('prSections').querySelectorAll('input:checked')].map(el=>el.value)
  let rehearsal=null
  function clearPractice(){
    rehearsal=null
    $('prPracticeExport').disabled=true
    $('prPracticeRows').replaceChildren()
    $('prPracticeStatus').textContent='Virtual records only. No device access.'
  }
  async function practice(example){
    guard()
    clearPractice()
    const h=history[current]
    if(!example&&(!h?.checked||!h.trials))throw Error('Run the backup trials first.')
    $('prPracticeStatus').textContent='Checking seven instruments on temporary copies…'
    const prior=snapshot()
    try{
      const result=await (example?PreservationDrill.example():PreservationDrill.run(prior,h,chosen()))
      T.assertWorkspace(workspace(),prior,prior.preservation)
      const rows=$('prPracticeRows')
      for(const row of result.instruments){
        const card=add(rows,'div','prBox')
        const name=R.profiles.find(([id])=>id===row.id)[1],c=row.coverage
        add(card,'b','',name+' · '+row.instrument+' virtual data · '+row.records+' records')
        add(card,'p','',c.recorded+' recorded · '+c.partial+' partial · '+c.conflict+' conflicting · '+
          c.unknown+' unknown · working state '+row.working)
        add(card,'small','',row.review)
      }
      if(example)add(rows,'p','','Example recording review · MONOTRIBE A crosses a camera cut. '+
        'On B the edit page is '+result.observations.b.edit+' and the clock multiplier '+result.observations.b.multiplier+
        '. These observations remain outside the backup.')
      rehearsal=result
      $('prPracticeStatus').textContent=(example?'Example':'Selection')+' · '+result.selection.length+
        (result.selection.length===1?' section':' sections')+' · '+result.rollbacks+' of '+result.interruptions+
        ' rollbacks verified · retry passed'
      report('Rehearsal complete. Workspace and undo point unchanged.')
    }catch(e){clearPractice();throw e}
  }
  $('prPracticeDemo').onclick=()=>run(()=>practice(true))
  $('prPracticeSelection').onclick=()=>run(()=>practice(false))
  $('prPracticeExport').onclick=()=>{
    if(rehearsal)download('studio-rehearsal.json',rehearsal)
  }
  function describe(keys){
    const names=R.profiles.filter(([id])=>keys.includes(id)).map(([,name])=>name)
    const records=R.profiles.filter(([id])=>keys.includes('record/'+id)).map(([,name])=>name)
    return [keys.includes('song')?'Studio song':'',names.length?'virtual set ('+names.join(', ')+')':'',
      records.length?'private records ('+records.join(', ')+')':'',keys.includes('report')?'coverage report':''].filter(Boolean).join(' · ')
  }
  function scope(h){
    if($('prSections').childElementCount)return
    const grid=$('prSections')
    function item(key,label){
      const row=add(grid,'label'),box=add(row,'input')
      box.type='checkbox'
      box.value=key
      box.checked=true
      box.onchange=()=>{clearPractice();updatePreview(history[current])}
      add(row,'span','',label)
    }
    item('song','Studio song')
    if(h.v2)item('report','Coverage report')
    else add(grid,'small','','Original file · records kept')
    add(grid,'h4','','Virtual instruments')
    add(grid,'h4','',h.v2?'Private records':'')
    for(const [id,name] of R.profiles){
      item(id,name)
      grid.lastChild.firstChild.setAttribute('aria-label','Virtual '+name)
      if(h.v2){
        item('record/'+id,name)
        grid.lastChild.firstChild.setAttribute('aria-label',name+' records')
      }else add(grid,'span')
    }
    $('prOnlyNotes').disabled=!h.v2
  }
  function updatePreview(h){
    const keys=chosen(),all=keys.length===A.options(h.v2).length
    $('prScopeLabel').textContent=all?'Everything':keys.length+' selected'
    $('prRecover').textContent=all?'Restore in Studio':'Restore selection'
    $('prScopeError').hidden=true
    $('prRecover').disabled=!h.checked
    try{
      const saved=JSON.parse(R.decode(h.data))
      const result=all?saved:A.select(snapshot(),saved,keys)
      if(!h.v2)delete result.preservation
      beforeRestore(result)
    }catch(e){
      $('prRecover').disabled=true
      $('prScopeError').textContent=e.message
      $('prScopeError').hidden=false
      $('prPreviewRows').replaceChildren()
      $('prPreviewTitle').textContent='Check selection'
    }
    $('prPracticeSelection').disabled=$('prRecover').disabled||!h.trials
  }
  for(const id of ['prAll','prOnlySong','prOnlyNotes','prNone'])$(id).onclick=()=>{
    clearPractice()
    for(const box of $('prSections').querySelectorAll('input')){
      box.checked=id==='prAll'||(id==='prOnlySong'&&box.value==='song')||
        (id==='prOnlyNotes'&&(box.value==='report'||box.value.startsWith('record/')))
    }
    updatePreview(history[current])
  }
  function resetDetails(){
    if(rehearsal?.source==='selection')clearPractice()
    $('prSections').replaceChildren()
    $('prSelect').open=false
    $('prPreview').open=false
    $('prTrials').open=false
  }
  function backups(){
    $('prPracticeExport').disabled=!rehearsal
    $('prPracticeSelection').disabled=true
    $('prSong').textContent=p.name+' · '+p.scenes.length+' scenes'
    $('prUndoBox').hidden=!checkpoint
    $('prCheckpoint').textContent=checkpoint?checkpoint.name+' · '+checkpoint.time+' · Song, virtual set and private records':''
    $('prHistoryBox').hidden=!history.length
    if(!history.length){
      $('prPin').textContent=$('prEntry').textContent=$('prResult').textContent=''
      $('prHistory').replaceChildren()
      $('prPreviewRows').replaceChildren()
      $('prTrialRows').replaceChildren()
      resetDetails()
      return
    }
    setOptions($('prHistory'),history.map((x,i)=>[i,x.time+' · '+x.name+' · '+x.pin.slice(0,8)]))
    $('prHistory').value=current
    const h=history[current]
    $('prPin').textContent=h.pin
    $('prEntry').textContent=h.name+' · '+(h.v2?'With records':'Original format')
    $('prSize').textContent=Math.ceil(h.data.length/1024)+' KiB'
    $('prResult').textContent=h.result
    $('prDrillResult').textContent=h.drill||'Interrupt a test restore at each step and verify the previous set.'
    $('prCipher').hidden=!h.sealedPin
    $('prCipherPin').textContent=h.sealedPin||''
    scope(h)
    updatePreview(h)
    showTrials(h)
    $('prProject').disabled=$('prDrill').disabled=!h.checked
  }
  async function readback(h,fault='exact'){
    const result=await R.restore(h.data,h.pin,refs,fault)
    if(fault==='exact'&&!result.ok)throw Error('Virtual readback mismatch.')
    return result
  }
  async function rememberCopy(data,pin,rev){
    const clean=await readback({data,pin})
    const state=clean.restored,score=R.project(state.studio)
    const other=history.findIndex(h=>h.pin===pin)
    if(other===-1&&history.length===5&&!confirm('Forget the oldest in-memory backup to keep this one? Save that backup to disk first if needed.')){
      report('Recent backups kept.');return
    }
    if(other!==-1)history.splice(other,1)
    history.unshift({data,pin,revision:rev,time:new Date().toLocaleTimeString(),checked:true,
      name:score.name,v2:!!state.preservation,result:'Exact readback · 7 units · 58 slots · 16 FM links · '+S.sampleCount(score)+' sampled parts'})
    history.length=Math.min(5,history.length)
    current=0;resetDetails()
    report('Verified in memory. Save the file and keep the digest separately. Your song is unchanged.')
    return true
  }
  $('prHistory').onchange=()=>{current=Number($('prHistory').value);resetDetails();backups();report()}
  $('prCapture').onclick=()=>{
    try{guard()}catch(e){return report(e.message,true)}
    const snapshot=S.snapshot(p)
    chooseAudio('Private backup',[snapshot],include=>run(async()=>{
      const state={format:'revival-virtual-rig/2',units:rig.units,
        studio:JSON.stringify(include?snapshot:S.withoutSamples(snapshot)),preservation:book}
      const saved=await R.backup(state,refs)
      await rememberCopy(saved.data,saved.pin,revision)
    }))
  }
  function askKey(create,mode=''){
    const rotate=mode==='change',verify=mode==='verify',previous=$('prCurrent')
    const box=$('prLock'),form=$('prLockForm')
    const secret=$('prSecret'),again=$('prConfirm'),error=$('prLockError')
    error.textContent=''
    $('prPrevious').hidden=previous.disabled=!rotate
    previous.required=rotate
    secret.autocomplete=create?'new-password':'current-password'
    $('prPhraseLabel').textContent=rotate||verify?'New passphrase':'Passphrase'
    const inspecting=mode==='inspect'
    $('prLockTitle').textContent=inspecting?'Inspect encrypted backup':rotate?'Change passphrase on a copy':verify?'Verify downloaded copy':create?'Save encrypted backup':'Open encrypted backup'
    $('prLockHint').textContent=inspecting?
      'Unlock only for inspection. This leaves your song, private records and backup history unchanged.':rotate?
      'Use a different, unique passphrase of at least 12 characters. Save it separately. There is no reset. The original remains usable with its old passphrase.':
      verify?'Use the new passphrase. Studio will compare the downloaded file and its contents without loading either into your song.':create?
      'Use a long, unique passphrase of at least 12 characters. Keep it separately. Studio cannot recover a lost passphrase. This protects the exported file only.':
      'Enter the original passphrase exactly. Opening a file adds a decrypted copy to this tab without replacing your song.'
    $('prLockOK').textContent=inspecting?'Unlock and inspect':rotate?'Create encrypted copy':verify?'Verify copy':create?'Encrypt and save':'Unlock'
    $('prRepeat').hidden=again.disabled=!create
    again.required=create
    return new Promise(resolve=>{
      function finish(value){
        previous.value=secret.value=again.value=''
        form.onsubmit=box.oncancel=$('prLockCancel').onclick=null
        box.close()
        resolve(value)
      }
      $('prLockCancel').onclick=()=>finish(null)
      box.oncancel=e=>{e.preventDefault();finish(null)}
      form.onsubmit=e=>{
        e.preventDefault()
        try{
          A.password(secret.value).fill(0)
          if(create&&secret.value!==again.value)throw Error('Passphrases do not match.')
          if(rotate){
            A.password(previous.value).fill(0)
            if(previous.value===secret.value)throw Error('Choose a different new passphrase.')
          }
          finish(rotate?[previous.value,secret.value]:secret.value)
        }catch(err){error.textContent=err.message}
      }
      box.showModal()
      const first=rotate?previous:secret
      first.focus()
    })
  }
  let migration=null
  function migrationMessage(message,bad=false){
    $('prMigrationMessage').textContent=message
    $('prMigrationMessage').classList.toggle('prBad',bad)
    report(message,bad)
  }
  const saveEncrypted=(data,pin)=>download('studio-'+pin.slice(0,12)+'.vrs',new Blob([data],{type:'application/octet-stream'}))
  const saveDigest=pin=>download('studio-'+pin.slice(0,12)+'.sha256',new Blob([pin+'\n'],{type:'text/plain'}))
  file('prMigrate',async data=>{
    guard()
    if(!A.encrypted(data))return migrationMessage('Select a Studio encrypted backup (.vrs).',true)
    const expected=$('prDigest').value.trim().toLowerCase()
    if(expected&&await R.hash(data)!==expected)return migrationMessage('SHA-256 mismatch. Check the original file digest.',true)
    const keys=await askKey(true,'change')
    if(!keys)return migrationMessage('Passphrase change cancelled.')
    migrationMessage('Checking the original and verifying a new encrypted copy…')
    let result
    try{result=await A.migrate(data,keys[0],keys[1],expected)}
    catch(e){return migrationMessage(e.message,true)}
    finally{keys.fill('')}
    const {receipt}=result
    saveEncrypted(result.data,receipt.pin)
    migration=receipt
    $('prDigest').value=''
    $('prOriginalPin').textContent=receipt.sourcePin
    $('prNewPin').textContent=receipt.pin
    $('prMigrationResult').hidden=false
    $('prCopyStatus').textContent='Verified in memory. Now choose the downloaded copy to check it on disk.'
    migrationMessage('Encrypted copy prepared. Save the new digest separately.')
  },true,true)
  $('prMigrationDigest').onclick=()=>saveDigest(migration.pin)
  file('prVerifyCopy',async data=>{
    guard()
    if(!migration||await R.hash(data)!==migration.pin)
      return migrationMessage('This is not the new copy. Choose the file with the new SHA-256.',true)
    const pass=await askKey(false,'verify')
    if(pass===null)return migrationMessage('Verification cancelled.')
    migrationMessage('Checking the downloaded copy…')
    try{await A.verifyCopy(data,pass,migration)}
    catch(e){return migrationMessage(e.message,true)}
    $('prCopyStatus').textContent='Download verified. The decrypted contents match the original exactly.'
    migrationMessage('Verification complete. Store the new passphrase separately.')
  },true,true)
  $('prEncrypt').onclick=()=>run(async()=>{
    const h=history[current],pass=await askKey(true)
    if(pass===null)return report('Encryption cancelled.')
    report('Encrypting and verifying the exported file…')
    const sealed=await A.seal(h,pass)
    const checked=await A.unseal(sealed.data,pass,sealed.pin)
    if(checked.pin!==h.pin)throw Error('Encrypted readback failed.')
    saveEncrypted(sealed.data,sealed.pin)
    h.sealedPin=sealed.pin
    if(h.revision===revision)notesDirty=bankDirty=false
    report('Encrypted backup verified. Keep the encrypted digest and passphrase separately.')
  })
  $('prCipherReceipt').onclick=()=>{
    const pin=history[current].sealedPin
    saveDigest(pin)
  }
  // Keep the ordered inventory independent of the last five opened backups.
  TribeSync.mount(()=>book.instrumentRecords)
  StudioArchiveCompare.mount({run,guard,askKey,toFile,report})
  const ledger=StudioArchiveHistory
  let versions=[],listPin='',checkedFiles=null
  function ledgerMessage(text,bad=false){
    $('prLedgerMessage').textContent=text
    $('prLedgerMessage').classList.toggle('prBad',bad)
  }
  function drawLedger(){
    const rows=$('prLedgerRows')
    rows.replaceChildren()
    $('prLedgerCount').textContent=versions.length?' · '+versions.length+' / '+ledger.limit:''
    $('prLedgerData').hidden=!versions.length
    $('prLedgerPin').textContent=listPin
    versions.forEach((row,i)=>{
      const line=add(rows,'div'),first=versions.findIndex(v=>v.content===row.content)
      const id=add(line,'b','',fmt(i+1)+' · '+label(row.kind))
      id.title=row.file
      add(line,'span','',row.file.slice(0,12)+'… · '+Math.ceil(row.size/1024)+' KiB'+
        (first<i?' · Same contents as '+fmt(first+1):''))
      if(checkedFiles){
        const source=checkedFiles.matched[i]
        add(line,'strong',source?'':'prBad',source?'Matched file '+source:'Missing')
      }
    })
  }
  async function useLedger(next){
    const pin=await R.hash(ledger.encode(next))
    versions=next;listPin=pin;checkedFiles=null
    $('prLedgerExpected').value=''
    drawLedger()
    $('prLedger').open=true
    ledgerMessage('List ready in this tab. Save the list and its digest before leaving.')
  }
  file('prLedgerLoad',async data=>{
    guard()
    try{
      const next=await ledger.load(data,$('prLedgerExpected').value,versions)
      await useLedger(next)
      ledgerMessage('History SHA-256 matched. Choose backup files to verify each version.')
    }catch(e){ledgerMessage(e.message,true)}
  },true)
  $('prLedgerSave').onclick=()=>toFile('studio-history-'+listPin.slice(0,12)+'.json',ledger.encode(versions))
  $('prLedgerDigest').onclick=()=>download('studio-history-'+listPin.slice(0,12)+'.sha256',new Blob([listPin+'\n'],{type:'text/plain'}))
  $('prLedgerReset').onclick=()=>{
    if(!confirm('Clear this list in the tab? Save it first if needed. Files on disk stay unchanged.'))return
    versions=[];listPin='';checkedFiles=null
    $('prLedgerExpected').value=''
    drawLedger()
    ledgerMessage('List cleared in this tab.')
  }
  $('prLedgerCheck').onclick=()=>$('prLedgerFiles').click()
  $('prLedgerFiles').onchange=()=>{
    const files=Array.from($('prLedgerFiles').files)
    $('prLedgerFiles').value=''
    if(!files.length)return
    run(async()=>{
      guard()
      checkedFiles=null;drawLedger()
      ledgerMessage('Checking files locally…')
      try{
        const result=await ledger.verify(versions,files)
        checkedFiles=result
        drawLedger()
        const {missing,extra,duplicates}=result
        const unmatched=(name,items)=>items.length?' · '+name+' '+items.join(', '):''
        ledgerMessage(result.ok?'Exact file set · '+versions.length+' of '+versions.length+' matched.':
          (versions.length-missing.length)+' of '+versions.length+' matched'+unmatched('Missing entries',missing)+
          unmatched('Unlisted files',extra)+unmatched('Duplicate files',duplicates),!result.ok)
      }catch(e){ledgerMessage(e.message,true)}
    })
  }
  const inspection=$('prInspection')
  function clearInspection(){
    for(const suffix of ['Source','Song','Stats','Hint','Units','Private','Hashes'])$('prInspect'+suffix).replaceChildren()
    $('prInspectReport').onclick=null
    $('prLedgerAdd').onclick=null
    $('prLedgerAdded').textContent=''
    $('prInspectDigests').open=false
  }
  function showInspection(info,recent=false){
    clearInspection()
    const {report:counts,encrypted,title,positions,pin,filePin}=info
    const {song,instruments,privateData}=counts
    const source=recent?'Selected copy · Plain content checked':encrypted?'Encrypted file · Authenticated':'Plain file · SHA-256 matched'
    $('prInspectSource').textContent=source+' · Read only'
    $('prInspectSong').textContent=title
    const stats=$('prInspectStats')
    for(const [key,name] of [['bars','Active bars'],['scenes','Scenes'],['samples','Sampled parts'],
      ['patches','Edited patches'],['lanes','MIDI lanes'],['points','CC points']]){
      const tile=add(stats,'div')
      add(tile,'b','',String(song[key]))
      add(tile,'span','',name)
    }
    $('prInspectHint').textContent='Seven virtual instruments with 58 saved slots and seven Live edits. '+
      (privateData?'Expand each instrument to check your manual observations. A record does not imply full coverage.':
        'This original format has no private observations.')
    for(const [i,{id,slots,observations,coverage}] of instruments.entries()){
      const name=R.profiles[i][1]
      const caption=name+' · '+slots+' saved + Live'
      const hint=id==='fm'?'takes':'records'
      const units=$('prInspectUnits')
      if(!coverage){add(units,'div','inspectPlain',caption);continue}
      const details=add(units,'details')
      const header=add(details,'summary','',caption)
      add(header,'span','',observations+' '+hint)
      add(details,'p','',coverage.recorded+' recorded · '+coverage.partial+' partial · '+
          coverage.conflict+' conflict · '+coverage.unknown+' unknown in saved slots')
      const list=add(details,'div','inspectPositions')
      for(const {slot,status,observations:n} of positions[id]){
        const row=add(list,'div')
        add(row,'b','',slot==='live'?'Live':fmt(slot))
        add(row,'span','',label(status))
        if(n)add(row,'span','inspectEvidence',id==='fm'?n+' '+(n===1?'take':'takes'):'Record')
      }
    }
    const privateBox=$('prInspectPrivate'),v=privateData
    if(!v)privateBox.textContent='None included. Original backups keep the current private records during restore.'
    else privateBox.textContent=v.records+' position records · '+v.fmTakes+' FM takes · '+v.notes+
      ' unit notes. Coverage report '+(v.report?'included':'absent')+'. FM inventories '+(v.comparison?'both present':v.bank?'original only':'absent')+'.'
    const hashes=$('prInspectHashes')
    add(hashes,'p','',counts.archive+(counts.records?' · '+counts.records:''))
    if(encrypted){
      add(hashes,'span','','Encrypted file SHA-256')
      add(hashes,'code','',filePin)
    }
    add(hashes,'span','','Plain archive SHA-256')
    add(hashes,'code','',pin)
    $('prLedgerAdd').textContent=recent?'Add plain copy to history':'Add to history'
    $('prLedgerHint').textContent=recent?
      'This entry matches a plain JSON backup. Save that file separately. For an encrypted .vrs, choose Inspect file and select the actual download.':
      'History keeps private digests and sizes in this tab. Save the list and its digest separately.'
    $('prLedgerAdd').onclick=async()=>{
      const button=$('prLedgerAdd')
      button.disabled=true
      try{
        await useLedger(ledger.append(versions,info))
        $('prLedgerAdded').textContent='Added as entry '+fmt(versions.length)+'. Close this view and save the history list in Backups.'
      }catch(e){$('prLedgerAdded').textContent=e.message}
    }
    $('prLedgerAdd').disabled=false
    $('prInspectReport').onclick=()=>toFile('studio-counts.json',R.bytes(JSON.stringify(counts,null,2)+'\n'))
    report('Inspected without adding or restoring a backup.')
    inspection.showModal()
    inspection.scrollTop=0
  }
  $('prInspectClose').onclick=()=>inspection.close()
  inspection.addEventListener('close',clearInspection)
  file('prInspect',async(data,name)=>{
    guard()
    const pin=$('prDigest').value.trim().toLowerCase()
    let pass
    if(A.encrypted(data)){
      if(pin&&await R.hash(data)!==pin)throw Error('SHA-256 mismatch. Use the encrypted file digest.')
      pass=await askKey(false,'inspect')
      if(pass===null)return report('Inspection cancelled.')
    }else if(/\.vrs$/i.test(name))throw Error('Unsupported or damaged encrypted backup.')
    const result=await StudioInspection.inspect(data,pin,pass)
    $('prDigest').value=''
    showInspection(result)
  },true)
  $('prInspectRecent').onclick=()=>run(async()=>{
    guard()
    const h=history[current]
    showInspection(await StudioInspection.inspect(h.data,h.pin),true)
  })
  file('prOpen',async (data,name)=>{
    const pin=$('prDigest').value.trim().toLowerCase()
    if(A.encrypted(data)||/\.vrs$/i.test(name)){
      if(!A.encrypted(data))throw Error('Unsupported or damaged encrypted backup.')
      const pass=await askKey(false)
      if(pass===null)return report('Unlock cancelled.')
      report('Checking encrypted backup…')
      const opened=await A.unseal(data,pass,pin)
      if(await rememberCopy(opened.data,opened.pin,null)){
        history[current].sealedPin=opened.sealedPin
        report('Encrypted backup verified. Review the decrypted copy in this tab before restoring.')
      }
    }else await rememberCopy(data,pin,null)
    $('prDigest').value=''
  },true)
  $('prSave').onclick=()=>{
    const h=history[current]
    toFile('rig-'+h.pin.slice(0,12)+'.private.json',h.data)
    if(h.revision===revision){bankDirty=false;notesDirty=false;dirty()}
    report('Backup download requested. Keep this private file and save the digest separately.')
  }
  $('prReceipt').onclick=()=>{
    const pin=history[current].pin
    download('rig-'+pin.slice(0,12)+'.sha256',new Blob([pin+'\n'],{type:'text/plain'}))
    report('Keep this digest in a separate trusted location.')
  }
  $('prCheck').onclick=()=>run(async()=>{
    guard()
    clearPractice()
    const h=history[current]
    h.checked=false;h.result='Trial incomplete. Check the original file and digest.'
    h.trials=null
    const trials=[['exact','All archived bytes and FM links matched.']]
    let rejected=0
    for(const [id,title] of Object.entries(R.faults)){
      report('Checking · '+title)
      await new Promise(resolve=>setTimeout(resolve,0))
      if(id==='corrupt'){
        try{await readback(h,id)}catch(e){
          if(!e.message.startsWith('SHA-256 mismatch'))throw e
          trials.push([id,'Rejected by the separate SHA-256 before decoding.'])
          rejected++;continue
        }
        throw Error('Damaged file passed verification.')
      }
      const result=await readback(h,id)
      if(id==='exact')continue
      if(result.ok)throw Error('No difference detected for “'+title+'”. Check for identical source values.')
      let line=result.changes.join(' · ')
      if(['swapped','relinked','missing','bank'].includes(id)){
        line=RestorePreview.explainFM(result.before,result.after)
      }
      trials.push([id,line])
      rejected++
    }
    h.checked=true;h.trials=trials
    h.result='13 trials passed · exact restore and '+rejected+' detected faults.'
    report('The virtual set and Studio song match. Personal coverage remains a separate observation.')
  })
  $('prProject').onclick=()=>run(async()=>{
    const {restored}=await readback(history[current])
    const score=R.project(restored.studio)
    report('Verified the archived song. Its separate preservation records stay in the backup.')
    chooseAudio('Restored project',[score],include=>{
      if(include)toFile('restored.volca.json',R.bytes(restored.studio))
      else download('restored-no-audio.volca.json',S.withoutSamples(score))
    })
  })
  $('prDrill').onclick=()=>run(async()=>{
    guard()
    const h=history[current]
    h.drill='Incomplete test. Check the file before restoring.'
    report('Interrupting disposable copies and verifying each rollback…')
    const {interruptions,rollbacks}=await T.rehearse(h,refs)
    h.drill=rollbacks+' of '+interruptions+' interrupted restores rolled back and verified.'
    report('Rollback rehearsal complete. Your workspace is unchanged.')
  })
  const workspace=()=>({song:p,units:rig.units,records:book})
  async function applyRestore(target,undoing){
    guard()
    clearPractice()
    const keys=undoing?A.options(true):chosen()
    const whole=undoing||keys.length===A.options(target.v2).length
    const original=await T.stage(target,refs)
    const previous=snapshot()
    const state=whole?original:A.select(previous,original,keys)
    if(!whole)await T.verify(state,await R.backup(state,refs),refs)
    const next=R.project(state.studio)
    // Keep the safety copy private and separate from the five exportable backups.
    let prior=null
    if(!undoing){
      try{
        prior={...await R.backup(previous,refs),name:p.name,
          time:new Date().toLocaleTimeString(),notesDirty,bankDirty}
      }catch(error){
        throw Error('Cannot save a rollback copy of the current workspace. '+error.message)
      }
    }
    guard()
    T.assertWorkspace(workspace(),previous,previous.preservation)
    const warning=undoing?'Undo the last restore? This discards later song, virtual set and private record edits.':
      (!whole?'Replace only '+describe(keys)+'?':state.preservation?'This also replaces the virtual set, notes, report, instrument records, FM takes and inventories.':
        'This original backup replaces the virtual set and keeps your current personal records.')+
      (checkpoint?' This replaces your previous restore point.':' Undo is available in Backups until the next restore or tab close.')
    const {count:changes,sections}=RestorePreview.compare(workspace(),state)
    const install=()=>{
      const oldRig=rig,oldBook=book
      try{
        rig={units:S.clone(state.units)}
        if(state.preservation)book=S.clone(state.preservation)
        T.assertWorkspace(workspace(),state,previous.preservation)
      }catch(error){
        rig=oldRig;book=oldBook
        throw Error('Loaded workspace failed verification. Previous draft and records kept. '+error.message)
      }
    }
    const summary=changes+' workspace changes'
    let ok
    if(keys.includes('song'))ok=project(next,[summary,warning],install)
    else if(confirm(summary+'\n'+warning)){
      install()
      safety.edited()
      ok=true
    }
    if(!ok)return report('Restore cancelled. Current draft and records kept.')
    if(whole&&state.preservation)notesDirty=undoing?target.notesDirty:false
    if(whole)bankDirty=undoing?target.bankDirty:false
    else{
      if(sections[1].rows.length)bankDirty=true
      if(sections[2].rows.length)notesDirty=true
    }
    revision++
    checkpoint=prior
    $('prView').value='manual'
    const result=whole?(undoing?'Rolled back to ':'Restored ')+p.name+' · Workspace verified.':'Selection restored · Workspace verified.'
    report(result)
    message(result+(undoing?'':' Undo in Librarian → Backups.'))
    dlg.close()
  }
  $('prRecover').onclick=()=>run(()=>applyRestore(history[current],false))
  $('prUndo').onclick=()=>run(()=>applyRestore(checkpoint,true))
  $('prForget').onclick=()=>{
    if(!confirm('Forget this in-memory copy? Keep its file and digest before continuing.'))return
    history.splice(current,1);current=0;resetDetails()
    backups();report('Copy removed from this tab. Files on disk are unchanged.')
  }
  function renderPage(){
    for(const name of panels){
      $('pr'+name).hidden=name!==tab
      pressed($('prTab'+name),name===tab)
    }
    if(tab==='Inventory')inventory()
    if(tab==='FM')fm()
    if(tab==='Backup')backups()
    dirty()
  }
  for(const name of panels)$('prTab'+name).onclick=()=>{tab=name;report();renderPage()}
  $('openPreserve').onclick=()=>{
    if(playing||recordPending||recorder?.active)return message('Stop playback and finish recording before using Librarian.')
    rig??=R.fixture(refs)
    clearPractice()
    renderPage();report();dlg.showModal()
  }
  dlg.addEventListener('cancel',event=>{if(pending)event.preventDefault()})
  safety=StudioCheckpoints.mount({
    snapshot:()=>{
      guard()
      rig??=R.fixture(refs)
      return snapshot()
    },
    busy:()=>!!(pending||playing||recordPending||recorder?.active),
    review:copy=>run(async()=>{
      guard()
      if(!await rememberCopy(copy.data,copy.pin,null))return false
      $('prPreview').open=true
      report('Checkpoint verified. Review the changes, then choose Restore in Studio if ready.')
      return true
    })
  })
  if(location.hash==='#librarian')$('openPreserve').click()
  return {edited:safety.edited,get dirty(){return bankDirty||notesDirty}}
})()
