// The comparison owns its own verified copies. None is a restore target.
'use strict'
globalThis.StudioArchiveCompare=(()=>{
  // The copies have already passed full schema validation. Never substitute the
  // current workspace or a blank record for a missing private section.
  function instruments(a,b){
    const units=[]
    for(const [id,name,count] of RecoveryRig.profiles){
      const x=a.units[id],y=b.units[id],u=a.preservation,v=b.preservation,areas=[]
      const area=(position,label,fn)=>{
        const rows=[]
        const add=(field,left,right)=>{
          if(!Object.is(left,right))rows.push({field,left,right})
        }
        fn(add)
        if(rows.length)areas.push({position,label,rows})
      }
      const keys=(left,right,add)=>{
        for(const key of Object.keys(left))add(key,left[key],right[key])
      }
      area('settings','Settings',add=>{
        keys(x.config,y.config,add)
        if(!u||!v){
          add('Private section',u?'Available':'Unavailable',v?'Available':'Unavailable')
        }else{
          add('Alias',u.manual[id].alias,v.manual[id].alias)
          add('Notes',u.manual[id].note,v.manual[id].note)
          add('Report alias',u.report?.units[id].alias,v.report?.units[id].alias)
          if(id==='fm'){
            const slots=book=>(book.fmTakes||[]).map(t=>t.slot).join(' → ')||'None'
            add('Take slot order',slots(u),slots(v))
          }
        }
      })
      for(let i=0;i<=count;i++){
        const live=i===count,pos=live?'live':String(i+1),key=id+'/'+pos
        area(pos,live?'Live':'Slot '+pos,add=>{
          const phrase=unit=>live?unit.live:unit.patterns[i]
          const p=phrase(x),q=phrase(y)
          for(const k of ['steps','motion'])p[k].forEach((n,j)=>add((k==='steps'?'Virtual step ':'Motion ')+(j+1),n,q[k][j]))
          if(id==='fm'){
            add('Virtual program',p.program,q.program)
            const sound=unit=>unit.programs[phrase(unit).program-1]
            if(!RestorePreview.same(sound(x),sound(y)))add('Linked sound','Original','Different in B')
          }
          if(!u||!v){
            if(u?.instrumentRecords?.[key]||v?.instrumentRecords?.[key])
              add('Private record',u?'Recorded':'Unavailable',v?'Recorded':'Unavailable')
            return
          }
          const coverage=record=>live?record.working:record.slots[i]
          for(const [src,title] of [['manual','My notes'],['report','Report']]){
            const source=book=>src==='manual'?book.manual:book.report?.units
            const status=book=>source(book)?coverage(source(book)[id]):null
            add(title+' coverage',status(u),status(v))
          }
          if(id==='fm'){
            if(live)return
            const takes=book=>(book.fmTakes||[]).filter(t=>t.slot===i+1)
            const l=takes(u),r=takes(v)
            add('Private take count',l.length,r.length)
            for(let j=0;j<Math.min(l.length,r.length);j++)
              if(!RestorePreview.same(l[j],r[j]))add('Take in position '+(j+1),'Original','Changed or reordered')
            add('Report program',u.report?.references[i],v.report?.references[i])
            return
          }
          const l=u.instrumentRecords?.[key],r=v.instrumentRecords?.[key]
          if(!l||!r){
            add('Private record',l?'Recorded':'Unavailable',r?'Recorded':'Unavailable')
            return
          }
          const comparison=InstrumentRecords.compare(id,l,r)
          const fields=(group,prefix)=>group.rows.forEach(row=>add(prefix+row.title,row.left,row.right))
          fields(comparison.settings,'')
          comparison.steps.forEach((group,j)=>fields(group,'Step '+(j+1)+' · '))
        })
      }
      if(id==='fm')area('sounds','FM sounds',add=>{
        const different=(title,l,r)=>{if(!RestorePreview.same(l,r))add(title,'Original','Different in B')}
        x.programs.forEach((voice,i)=>different('Virtual program '+(i+1),voice,y.programs[i]))
        different('Live sound',x.currentVoice,y.currentVoice)
        if(u&&v){
          for(let i=0;i<32;i++)add('Report P'+(i+1),u.report?.programs[i],v.report?.programs[i])
          for(const k of ['bank','comparison']){
            const label=k==='bank'?'Private inventory':'Comparison inventory'
            if(u[k]&&v[k])different(label,u[k],v[k])
            else add(label,u[k]?'Recorded':'Unavailable',v[k]?'Recorded':'Unavailable')
          }
        }
      })
      if(areas.length)units.push({id,name,areas})
    }
    return units
  }
  function inspectUnits(root,items){
    if(!items.length)return
    const box=add(root,'details')
    box.id='prUnitChanges'
    add(box,'summary','','Inspect changed instruments · '+items.length)
    add(box,'p','','Private view · matched by unit and position. Verify aliases and recording sources separately.')
    const tools=add(box,'div','prPairGrid')
    function picker(title,id){
      const field=add(add(tools,'label','',title),'select')
      field.id=id
      return field
    }
    const model=picker('Instrument','prUnitModel'),area=picker('Position','prUnitArea')
    items.forEach(item=>model.add(new Option(item.name,item.id)))
    const rows=add(box,'div','prList')
    rows.id='prUnitFields'
    rows.setAttribute('aria-live','polite')
    function value(n){
      if(n==null||n==='')return 'Unknown'
      if(typeof n==='boolean')return n?'On':'Off'
      return String(n)
    }
    function show(){
      rows.replaceChildren()
      const group=items[model.selectedIndex].areas[area.selectedIndex]
      for(const change of group.rows){
        const line=add(rows,'div')
        add(line,'b','',change.field)
        const sources=add(line,'div')
        add(sources,'div','','A · '+value(change.left))
        add(sources,'div','','B · '+value(change.right))
      }
    }
    function choose(){
      area.replaceChildren()
      for(const g of items[model.selectedIndex].areas)area.add(new Option(g.label+' · '+g.rows.length,g.position))
      show()
    }
    model.onchange=choose
    area.onchange=show
    choose()
  }
  class Pair{
    #sides={}
    clear(){this.#sides={}}
    swap(){const {A,B}=this.#sides;this.#sides={A:B,B:A}}
    info(side){
      const file=this.#sides[side]
      if(!file)return null
      return {kind:file.encrypted?'Encrypted':'Plain',size:file.size,version:file.state.format,
        song:RecoveryRig.project(file.state.studio).name,pin:file.filePin}
    }
    async put(side,data,pin,pass){
      if(side!=='A'&&side!=='B')throw Error('Choose A or B.')
      const target=this.#sides
      const file=await StudioInspection.verified(data,pin,pass)
      if(target!==this.#sides)return
      target[side]=file
    }
    instruments(){
      const {A,B}=this.#sides
      return A&&B?instruments(A.state,B.state):[]
    }
    result(){
      const {A,B}=this.#sides
      if(!A||!B)return null
      const sections=RestorePreview.archives(A.state,B.state)
      const fileSame=A.filePin===B.filePin,contentSame=A.pin===B.pin
      // An export deliberately excludes the titles, positions, CCs, values and fingerprints.
      const report={format:'revival-backup-comparison/1',fileSame,contentSame,
        sections:sections.map(s=>({name:s.name,changed:s.changed,details:s.rows.length}))}
      return {report,sections}
    }
  }
  function mount({run,guard,askKey,toFile,report}){
    const pair=new Pair(),panel=$('prCompareBackups'),status=$('prPairStatus')
    const state=(text,bad=false)=>{status.textContent=text;status.classList.toggle('prBad',bad)}
    let result,revision=0
    function show(){
      for(const side of ['A','B']){
        const x=pair.info(side)
        $('prPairLabel'+side).textContent=x?x.song+' · '+x.kind+' · '+Math.ceil(x.size/1024)+' KiB · '+x.pin.slice(0,12)+'…':'No verified file'
      }
      const body=$('prPairRows')
      body.replaceChildren()
      result=pair.result()
      $('prPairActions').hidden=!result
      if(!result){state('Choose two backups to compare.');return}
      const {report,sections}=result
      state(report.fileSame?'Identical files.':report.contentSame?'Different files · identical plain backup bytes.':
        sections.some(s=>s.changed)?'Different contents · changes from A to B.':'Different bytes · equivalent decoded fields.')
      inspectUnits(body,pair.instruments())
      for(const section of sections){
        const box=add(body,'details')
        add(box,'summary','',section.name+' · '+(section.changed?section.rows.length+(section.rows.length===1?' detail':' details'):'Unchanged'))
        if(!section.changed)add(box,'p','','The decoded fields match.')
        const list=add(box,'div','prList')
        for(const {title,text} of section.rows){
          const row=add(list,'div')
          add(row,'b','',title)
          add(row,'span','',text)
        }
        box.open=section.changed
      }
    }
    function reset(){
      revision++
      pair.clear()
      $('prPairDigestA').value=$('prPairDigestB').value=''
      show()
    }
    panel.addEventListener('toggle',()=>{if(!panel.open)reset()})
    $('preserve').addEventListener('close',()=>{panel.open=false;reset()})
    $('prPairClear').onclick=reset
    $('prPairSwap').onclick=()=>{
      pair.swap()
      $('prPairDigestA').value=$('prPairDigestB').value=''
      show()
    }
    $('prPairExport').onclick=()=>{
      if(result)toFile('studio-comparison-counts.json',RecoveryRig.bytes(JSON.stringify(result.report,null,2)+'\n'))
    }
    for(const side of ['A','B']){
      const input=$('prPairFile'+side),expected=$('prPairDigest'+side)
      $('prPairChoose'+side).onclick=()=>input.click()
      input.onchange=()=>{
        const file=input.files[0]
        input.value=''
        if(!file)return
        run(async()=>{
          guard()
          const current=revision,pin=expected.value.trim().toLowerCase()
          const active=()=>current===revision&&panel.open&&$('preserve').open
          state('Verifying copy '+side+'…')
          try{
            if(!file.size||file.size>StudioArchive.limit)throw Error('Choose a Studio backup with up to 4 MiB of content.')
            const bytes=new Uint8Array(await file.arrayBuffer())
            let pass
            if(StudioArchive.encrypted(bytes)){
              if(pin&&await RecoveryRig.hash(bytes)!==pin)throw Error('Encrypted file SHA-256 mismatch.')
              if(!active())return
              pass=await askKey(false,'inspect')
              if(pass===null)return state('Cancelled. Previous selection unchanged.')
            }else if(/\.vrs$/i.test(file.name))throw Error('Damaged or unsupported encrypted file.')
            if(!active())return
            await pair.put(side,bytes,pin,pass)
            if(!active())return
            expected.value=''
            show()
          }catch(e){
            const hint=/mismatch|64-digit|Cannot unlock|4 MiB/.test(e.message)?e.message:'Invalid or unreadable backup.'
            if(active())state(side+' unchanged. '+hint,true)
          }finally{report()}
        })
      }
    }
    reset()
  }
  return {Pair,mount}
})()
