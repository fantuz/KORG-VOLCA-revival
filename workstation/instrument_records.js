// Manually observed settings stay separate from the demo rig and slot coverage.
'use strict'
globalThis.InstrumentRecords=(()=>{
  const P=Preservation
  const fieldId=key=>'prInst'+key[0].toUpperCase()+key.slice(1)
  // Both sides are observations of the same model. Keep absent observations
  // separate from off states, and never infer other lanes from VCO grouping.
  const isTribe=id=>id==='monotribe-a'||id==='monotribe-b'
  const comparable=id=>Object.hasOwn(P.instruments,id)
  // Aliases can change between dates. Only keys under the selected unit
  // identify candidates, even when both Monotribes use identical settings.
  function positions(id,records,except=''){
    if(!comparable(id))throw Error('Unknown instrument model.')
    const count=RecoveryRig.profiles.find(([unit])=>unit===id)[2]
    const result={}
    for(let i=1;i<=count+1;i++){
      const key=id+'/'+(i>count?'live':i)
      if(key!==except&&Object.hasOwn(records,key))result[key]=records[key]
    }
    return result
  }
  function compare(id,a,b,lane=''){
    if(!comparable(id))throw Error('Unknown instrument model.')
    const profile=P.instruments[id]
    if(!a?.masks||!b?.masks)throw Error('Both records are required.')
    if(lane&&!Object.hasOwn(profile.lanes,lane))throw Error('Unknown lane for this model.')
    const missing=v=>v===null||v===''
    function field(title,left,right){
      if(left===undefined||right===undefined)throw Error('Both records must belong to the chosen model.')
      const state=missing(left)&&missing(right)?'unknown':
        missing(left)||missing(right)?'gap':left===right?'same':'changed'
      return {title,left,right,state}
    }
    function group(rows){
      const counts={changed:0,gap:0,same:0,unknown:0}
      for(const row of rows)counts[row.state]++
      const state=counts.changed?'changed':counts.gap?'gap':counts.same?'same':'unknown'
      return {rows,counts,state}
    }
    const titles={unit:'Recorded alias',...P.observationFields}
    for(const [key,[title]] of Object.entries(profile.choices))titles[key]=title
    Object.assign(titles,profile.text,{notes:'Notes'})
    const settings=group(Object.entries(titles).map(([key,title])=>field(title,a[key],b[key])))
    const steps=Array.from({length:profile.steps},(_,i)=>{
      const rows=[]
      for(const [type,labels] of [['masks',profile.lanes],['annotations',profile.annotations]]){
        for(const [k,title] of Object.entries(labels||{})){
          const row=field(title,a[type]?.[k]?.[i],b[type]?.[k]?.[i])
          if(!lane||lane===k)rows.push(row)
        }
      }
      return group(rows)
    })
    const result={settings,steps}
    if(isTribe(id)){
      // Count enabled pads independently. Two parts may use different
      // Active Steps. A rest and a skipped step have different meanings.
      function counts(mask){
        const n=value=>mask.filter(v=>v===value).length
        return {on:n(true),off:n(false),unknown:n(null)}
      }
      result.activity=Object.entries(profile.lanes).filter(([k])=>!lane||lane===k)
        .map(([k,title])=>({title,left:counts(a.masks[k]),right:counts(b.masks[k])}))
    }
    return result
  }

  const symbols={changed:'≠',gap:'±',same:'=',unknown:'?'}
  const states={changed:'Different',gap:'One side only',same:'Match',unknown:'Unknown'}
  function comparison(root,editor,id,name,key,label,record,records){
    const toggle=button(root,'','Compare records','Compare '+name+' records',()=>{
      const opening=box.hidden
      toggle.setAttribute('aria-expanded',String(opening))
      box.hidden=!opening
      editor.hidden=opening
      box.replaceChildren()
      if(opening)open()
    })
    toggle.id='prCompareRecords'
    toggle.setAttribute('aria-expanded','false')
    const box=add(root,'div')
    box.id='prRecordCompare'
    box.hidden=true
    toggle.setAttribute('aria-controls',box.id)
    root.insertBefore(toggle,editor)
    root.insertBefore(box,editor)
    function open(){
      const R=RecoveryRig
      const tribe=isTribe(id)
      const caption=k=>k.endsWith('/live')?'Live':tribe?'Saved':'Slot '+fmt(+k.split('/')[1])
      const left=tribe?'Selected · '+caption(key):'A · '+label
      add(box,'h3','rcA',tribe?name+' · '+caption(key):'A · '+name+' · '+label)
      add(box,'p','',tribe?'Read only. Only '+name+' records are shown, including when you compare a file.':
        'Read only. Compare this position with another record or a JSON file from Save records.')
      const tools=add(box,'div','rcTools')
      const pick=add(add(tools,'label','rcB',tribe?'Compare with':'B · Compare with'),'select')
      pick.id='prRecordTarget'
      const load=button(tools,'','Compare file','Compare a separate records file',()=>file.click())
      load.id='prCompareFile'
      const file=add(tools,'input')
      file.type='file'
      file.accept='.json'
      file.hidden=true
      const currentRecords=positions(id,records,key)
      const local=button(tools,'','Use my records','Return to the current records',()=>choose(currentRecords,false))
      local.id='prUseCurrent'
      let lane
      if(id==='kick'||id==='beats'||tribe){
        lane=add(add(tools,'label','','Step lane'),'select')
        lane.id='prRecordLane'
        lane.add(new Option('All lanes',''))
        for(const [k,title] of Object.entries(P.instruments[id].lanes))lane.add(new Option(title,k))
        lane.onchange=show
      }
      const error=add(box,'p','rcNotice')
      error.id='prCompareError'
      error.setAttribute('role','alert')
      const output=add(box,'div')
      let source,external
      function choose(book,fromFile){
        error.textContent=''
        source=book
        external=fromFile
        local.hidden=!external
        pick.replaceChildren()
        for(const k of Object.keys(book)){
          pick.add(new Option((external?'File · ':'')+caption(k),k))
        }
        if(external&&book[key])pick.value=key
        pick.disabled=!pick.length
        if(lane)lane.disabled=pick.disabled
        if(!pick.length)pick.add(new Option('No other records',''))
        show()
      }
      file.onchange=async()=>{
        const chosen=file.files[0]
        file.value=''
        if(!chosen)return
        load.disabled=true
        try{
          if(chosen.size>R.limit)throw Error()
          const data=new Uint8Array(await chosen.arrayBuffer())
          if(!file.isConnected||!$('preserve').open)return
          const book=P.validate(R.parse(R.decode(data)))
          const subset=positions(id,book.instrumentRecords||{})
          if(!Object.keys(subset).length){
            error.textContent='This file has no '+name+' records. The comparison is unchanged.'
            return
          }
          choose(subset,true)
        }catch{
          error.textContent='Use a valid Save records JSON file up to 4 MiB. The comparison is unchanged.'
        }finally{load.disabled=false}
      }
      function show(){
        output.replaceChildren()
        if(!pick.value){
          add(output,'p','','Add another '+name+' record or compare a separate file, including a previous copy of this position.')
          return
        }
        const ref=source[pick.value]
        const {steps,settings,activity}=compare(id,record,ref,lane?.value)
        const right=(tribe?'Compared · ':'B · ')+pick.selectedOptions[0].text
        if(record.unit!==ref.unit)add(output,'p','rcNotice','The saved aliases differ. Check the original unit references.')
        if(id==='keys'&&(record.flux==='On'||ref.flux==='On')){
          add(output,'p','rcNotice','Flux is on in at least one record. Step numbers are landmarks. Check the continuous recording for exact timing.')
        }
        if(id==='bass'&&record.vcoGroup!==ref.vcoGroup){
          add(output,'p','rcNotice','Check VCO grouping before interpreting differences. Each lane shows its own observations.')
        }
        if(id==='kick')add(output,'p','','Check swing, tempo and volume separately. Kick leaves these controls out of sequence memory.')
        if(id==='beats'&&(record.stutter!==ref.stutter||record.stutterPart!==ref.stutterPart)){
          add(output,'p','rcNotice','Check the Stutter scope and selected part in Settings and sources before comparing the sound.')
        }
        if(tribe){
          add(output,'p','','Active steps can include rests. Check the recording for notes between pads, rolls and volume changes.')
          if([record,ref].some(r=>r.startup==='Demo'||r.startup==='Initial'))
            add(output,'p','rcNotice','Startup can load Initial or Demo. Check the saved sequence separately.')
          if(['handoff','syncIn','syncOut','partner'].some(k=>record[k]!==ref[k]))
            add(output,'p','rcNotice','Link or SYNC observations differ or have gaps. Check the handoff at step 8 on each unit.')
          const panel=add(output,'details','rcActive')
          panel.id='prRecordActivity'
          add(panel,'summary','','Active Steps by part')
          const totals=add(panel,'table')
          totals.setAttribute('aria-label','Active Steps by part')
          const headers=add(add(totals,'thead'),'tr')
          for(const text of ['Part',left,right])add(headers,'th','',text).scope='col'
          const body=add(totals,'tbody')
          for(const row of activity){
            const tr=add(body,'tr')
            add(tr,'th','',row.title).scope='row'
            for(const n of [row.left,row.right])add(tr,'td','',n.on+' on · '+n.off+' off · '+n.unknown+' unknown')
          }
        }
        const changed=steps.filter(s=>s.counts.changed).length,gaps=steps.filter(s=>s.counts.gap).length
        const size=steps.length
        const summary=add(output,'p','','Steps with differences '+changed+'/'+size+' · With gaps '+gaps+'/'+size)
        summary.id='prRecordSummary'
        summary.setAttribute('role','status')
        const grid=add(output,'div','rcSteps')
        grid.id='prRecordSteps'
        grid.setAttribute('role','group')
        grid.setAttribute('aria-label','Steps to inspect')
        let current=steps.findIndex(s=>s.counts.changed)
        if(current<0)current=steps.findIndex(s=>s.counts.gap)
        if(current<0)current=Math.max(0,steps.findIndex(s=>s.counts.same))
        const pads=steps.map(({state,counts},i)=>{
          const pad=button(grid,'',fmt(i+1)+' '+symbols[state],
            'Step '+fmt(i+1)+' · '+states[state]+(counts.gap&&counts.changed?' · One side only for some fields':''),()=>select(i,true))
          pad.dataset.match=state
          pad.onkeydown=e=>{
            const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length
            const to={Home:0,End:size-1,ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-cols,ArrowDown:i+cols}
            if(!Object.hasOwn(to,e.key))return
            e.stopPropagation()
            e.preventDefault()
            select(Math.max(0,Math.min(size-1,to[e.key])),true)
          }
          return pad
        })
        add(output,'p','','≠ Different · ± One side only · = Observed values agree · ? No data')
        const actions=add(output,'div','rcTools')
        function skip(type){
          for(let d=1;d<=size;d++){
            const i=(current+d)%size
            if(!steps[i].counts[type])continue
            if(type==='gap'&&scope.value==='changed'){
              scope.value='observed'
              table(settingsBody,settings,'Settings and sources')
            }
            return select(i,false)
          }
        }
        const different=button(actions,'','Next difference','Next step with differing values',()=>skip('changed'))
        different.id='prRecordNext'
        different.disabled=!changed
        const one=button(actions,'','Next gap','Next step with one-sided evidence',()=>skip('gap'))
        one.id='prRecordGap'
        one.disabled=!gaps
        const scope=add(add(actions,'label','','Fields'),'select')
        scope.id='prRecordFields'
        scope.add(new Option('Observed','observed'))
        scope.add(new Option('All fields','all'))
        scope.add(new Option('Differences','changed'))
        const heading=add(output,'h3')
        heading.id='prRecordStep'
        heading.setAttribute('aria-live','polite')
        const detail=add(output,'div')
        detail.id='prRecordData'
        const other=add(output,'details')
        other.id='prRecordSettings'
        add(other,'summary','','Settings and sources · '+settings.counts.changed+' different · '+settings.counts.gap+' one-sided')
        const settingsBody=add(other,'div')
        function table(node,group,title){
          node.replaceChildren()
          const rows=group.rows.filter(r=>scope.value==='all'||(scope.value==='observed'?r.state!=='unknown':r.state==='changed'))
          if(!rows.length){
            add(node,'p','',scope.value==='changed'?'No differences between recorded values.':'No observations here. Choose All fields to see unknowns.')
            return
          }
          const table=add(node,'table')
          table.setAttribute('aria-label',title)
          const headers=add(add(table,'thead'),'tr')
          for(const text of ['Field',left,right])add(headers,'th','',text).scope='col'
          const body=add(table,'tbody')
          for(const row of rows){
            const tr=add(body,'tr')
            const h=add(tr,'th','',row.title)
            h.scope='row'
            h.dataset.match=row.state
            add(h,'span','rcState',states[row.state])
            for(const value of [row.left,row.right]){
              const unknown=value===null||value===''
              add(tr,'td',unknown?'rcUnknown':'',unknown?'Unknown':typeof value==='boolean'?(value?'On':'Off'):value)
            }
          }
        }
        function select(i,focus){
          current=i
          pads.forEach((pad,j)=>{
            pressed(pad,i===j)
            pad.tabIndex=i===j?0:-1
          })
          const {counts}=steps[i]
          heading.textContent='Step '+fmt(i+1)
          add(heading,'span','rcStatus',counts.changed+' different · '+counts.gap+' one-sided · '+counts.same+' matching · '+counts.unknown+' unknown')
          table(detail,steps[i],'Step '+fmt(i+1))
          if(focus)pads[i].focus()
        }
        scope.onchange=()=>{
          select(current,false)
          table(settingsBody,settings,'Settings and sources')
        }
        scope.onchange()
      }
      pick.onchange=show
      choose(currentRecords,false)
    }
  }
  function render(root,book,id,position,imported,mark,report){
    const open=root.querySelector(':scope > details')?.open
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
    comparison(root,panel,id,name,key,label,record,records)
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
  return {render,compare,positions}
})()
