// Manually observed settings stay separate from the demo rig and slot coverage.
'use strict'
globalThis.InstrumentRecords=(()=>{
  const P=Preservation
  const fieldId=key=>'prInst'+key[0].toUpperCase()+key.slice(1)
  function render(root,book,id,position,imported,mark,report){
    const open=root.querySelector('details')?.open
    const previous=root.querySelector('#prInstLane')?.value
    root.replaceChildren()
    root.hidden=imported||!Object.hasOwn(P.instruments,id)
    if(root.hidden)return
    const profile=P.instruments[id],unit=book.manual[id]
    const n=unit.slots.length
    const key=id+'/'+(position===n?'live':position+1)
    const label=position===n?'Live':'Slot '+fmt(position+1)
    const name=RecoveryRig.profiles.find(([k])=>k===id)[1]
    const records=book.instrumentRecords||{},record=records[key]
    const count=Object.keys(records).filter(k=>k.startsWith(id+'/')).length
    const panel=add(root,'details')
    panel.open=!!open
    const summary=add(panel,'summary','',name+' · '+label+' · '+(record?'Edit record':'Add record'))
    const body=add(panel,'div','prBox')
    const line=()=>add(body,'div','prLine')
    const controls=line()
    add(controls,'h3','',count+' of '+(n+1)+' positions with notes')
    if(!record){
      const create=button(controls,'prPrimary','Add record','Add record for '+name+' '+label,()=>{
        records[key]=P.instrumentRecord(id,unit.alias)
        book.instrumentRecords=records
        P.setFormat(book)
        mark()
        render(root,book,id,position,imported,mark,report)
        $('prInstEvidence').focus()
      })
      create.id='prInstAdd'
      add(body,'p','','Keep settings and step observations for this position. Coverage status stays separate.')
      return
    }
    const remove=button(controls,'','Remove','Remove record for '+name+' '+label,()=>{
      if(!confirm('Remove the private record for '+name+' · '+label+'? Saved files stay unchanged.'))return
      delete records[key]
      if(!Object.keys(records).length)delete book.instrumentRecords
      P.setFormat(book)
      mark()
      render(root,book,id,position,imported,mark,report)
      root.querySelector('summary').focus()
    })
    remove.id='prInstRemove'
    add(body,'p','','Recorded as '+record.unit+' · '+label+'. Leave unobserved details blank. Save the source files separately.')
    if(profile.hint)add(body,'p','',profile.hint)
    function text(row,k,title,placeholder='Unknown'){
      const field=add(add(row,'label','prWide',title),k==='notes'?'textarea':'input')
      field.id=fieldId(k)
      field.autocomplete='off'
      field.placeholder=placeholder
      field.maxLength=k==='notes'?400:160
      field.value=record[k]
      field.oninput=()=>{record[k]=field.value;mark()}
    }
    text(line(),'evidence',P.observationFields.evidence,'Recording, panel photo or log ID')
    const source=line()
    for(const k of ['firmware','tempo'])text(source,k,P.observationFields[k])
    const settings=line()
    for(const [k,[title,values]] of Object.entries(profile.choices)){
      const select=add(add(settings,'label','',title),'select')
      select.id=fieldId(k)
      select.add(new Option('Unknown',''))
      for(const value of values)select.add(new Option(value,value))
      select.value=record[k]??''
      select.onchange=()=>{record[k]=select.value||null;mark()}
    }
    const observations=line()
    for(const [k,title] of Object.entries(profile.text))text(observations,k,title)
    const row=line()
    const lane=add(add(row,'label','prWide','Step lane'),'select')
    lane.id='prInstLane'
    for(const k of Object.keys(profile.lanes))lane.add(new Option('',k))
    if(Object.hasOwn(profile.lanes,previous))lane.value=previous
    const reset=button(row,'','Reset lane','Reset only this lane to unknown',()=>{
      if(!confirm('Reset '+profile.lanes[lane.value]+' to unknown for '+name+' · '+label+'?'))return
      record.masks[lane.value].fill(null)
      mark()
      describe()
    })
    reset.id='prInstReset'
    const grid=add(body,'div','actions')
    grid.id='prInstrumentSteps'
    const steps=Array.from({length:profile.steps},(_,i)=>button(grid,'','','',()=>{
      const mask=record.masks[lane.value]
      mask[i]=mask[i]===null?true:mask[i]?false:null
      mark()
      describe()
    }))
    const hint=add(body,'p')
    hint.setAttribute('aria-live','polite')
    function describe(){
      for(const option of lane.options){
        const observed=record.masks[option.value].filter(v=>v!==null).length
        option.textContent=profile.lanes[option.value]+' · '+observed+'/'+profile.steps+' known'
      }
      const mask=record.masks[lane.value]
      mask.forEach((state,i)=>{
        const b=steps[i]
        b.textContent=fmt(i+1)+' '+(state===null?'?':state?'On':'Off')
        b.dataset.state=state===null?'unknown':state?'recorded':'partial'
        b.title=profile.lanes[lane.value]+' · Step '+(i+1)+' · '+(state===null?'unknown':state?'on':'off')
        b.setAttribute('aria-label',b.title)
      })
      hint.textContent=mask.filter(Boolean).length+' on · '+mask.filter(v=>v===false).length+' off · '+
        mask.filter(v=>v===null).length+' unknown. Press a step to cycle through these states.'
    }
    lane.onchange=describe
    describe()
    if(profile.annotations){
      const row=line()
      const step=add(add(row,'label','','Transcription'),'select')
      step.id='prInstStep'
      const fields={}
      for(const [k,title] of Object.entries(profile.annotations)){
        const input=fields[k]=add(add(row,'label','prWide',title),'input')
        input.id=fieldId('step'+k[0].toUpperCase()+k.slice(1))
        input.autocomplete='off'
        input.placeholder='Unknown'
        input.maxLength=160
        input.oninput=()=>{
          record.annotations[k][step.selectedIndex]=input.value
          updateLabel(step.selectedIndex)
          mark()
        }
      }
      function updateLabel(i){
        const entered=Object.values(record.annotations).some(lane=>lane[i])
        step.options[i].textContent='Step '+fmt(i+1)+(entered?' · noted':'')
      }
      for(let i=0;i<profile.steps;i++){
        step.add(new Option('',i+1))
        updateLabel(i)
      }
      step.onchange=()=>{
        for(const [k,input] of Object.entries(fields))input.value=record.annotations[k][step.selectedIndex]
      }
      step.onchange()
    }
    text(line(),'notes','Notes for this position','What changed, or what still needs checking?')
    add(body,'p','','This private record leaves the virtual pattern and coverage status unchanged.')
  }
  return {render}
})()
