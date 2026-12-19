// Two independent, manually recorded units. No clock generation or port access.
'use strict'
globalThis.TribeSync=(()=>{
  const format='revival-monotribe-sync/1',sides=['A','B'],links=['AB','BA']
  const choices={handoff:['First','Following','Unlinked'],syncIn:['Rising','Falling'],
    syncOut:['Rising','Falling'],startup:['Saved','Initial','Demo'],half:['On','Off']}
  const empty=()=>({last:null,next:null,expected:null})
  function source(records,side,position){
    const record=records?.['monotribe-'+side.toLowerCase()+'/'+position]
    return {position,present:!!record,handoff:record?.handoff??null,syncIn:record?.syncIn??null,
      syncOut:record?.syncOut??null,startup:record?.startup??null,half:null}
  }
  function sheet(records={},a='1',b='1'){
    return {format,example:false,reference:'',units:{A:source(records,'A',a),B:source(records,'B',b)},
      transitions:{AB:empty(),BA:empty()}}
  }
  function example(){
    const row=sheet()
    row.example=true
    for(const k of sides)Object.assign(row.units[k],{present:true,handoff:k==='A'?'First':'Following',
      startup:'Saved',syncIn:'Rising',syncOut:'Rising',half:'Off'})
    row.transitions.AB={last:875,next:1000,expected:125}
    row.transitions.BA={last:1875,next:2003,expected:125}
    return row
  }
  const check=ok=>{if(!ok)throw Error('Invalid Monotribe SYNC worksheet.')}
  function fields(obj,names){
    check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k)))
  }
  function validate(w){
    fields(w,['format','example','reference','units','transitions'])
    check(w.format===format&&typeof w.example==='boolean'&&typeof w.reference==='string'&&
      w.reference.length<=160&&!/[\x00-\x1f\x7f\ud800-\udfff]/u.test(w.reference))
    fields(w.units,sides);fields(w.transitions,links)
    for(const k of sides){
      const unit=w.units[k]
      fields(unit,['position','present',...Object.keys(choices)])
      check(['1','live'].includes(unit.position)&&typeof unit.present==='boolean')
      for(const [key,values] of Object.entries(choices))
        check(unit[key]===null||(unit.present||key==='half')&&values.includes(unit[key]))
    }
    for(const timing of Object.values(w.transitions)){
      fields(timing,['last','next','expected'])
      for(const [key,v] of Object.entries(timing))
        check(v===null||Number.isFinite(v)&&v>=0&&v<=86400000&&(key!=='expected'||v>0))
    }
    return w
  }
  function parse(text){
    check(typeof text==='string'&&text.length<=8192)
    return validate(RecoveryRig.parse(text))
  }
  function review(w){
    validate(w)
    const {A,B}=w.units
    const order=A.handoff==='First'&&B.handoff==='Following'?'AB':
      B.handoff==='First'&&A.handoff==='Following'?'BA':null
    const problem=[A.handoff,B.handoff].includes('Unlinked')?'Unlinked unit':
      A.handoff&&B.handoff?'Conflicting roles':'Incomplete roles'
    const round=n=>Math.round(n*1000)/1000
    const directions=links.map(key=>{
      const from=w.units[key[0]],to=w.units[key[1]]
      const edge=!from.syncOut||!to.syncIn?'Unknown edge':from.syncOut===to.syncIn?'Same edge':'Opposite edges'
      const {last,next,expected}=w.transitions[key]
      const delta=last===null||next===null?null:round(next-last)
      const offset=delta===null||expected===null||next<last?null:round(next-last-expected)
      return {key,edge,delta,offset,reversed:last!==null&&next!==null&&next<last}
    })
    return {order,problem:order?null:problem,directions}
  }
  function mount(records){
    const dialog=$('tribeSync'),note=$('tsStatus')
    let w,edited=false,loading=false
    const msg=(s,bad=false)=>{note.textContent=s;note.classList.toggle('tsBad',bad)}
    const replace=()=>!edited||confirm('Discard this unsaved worksheet? The instrument records stay unchanged.')
    function draw(){
      const {order,problem,directions}=review(w)
      $('tsMode').textContent=w.example?'Synthetic example · no measurements':'Private worksheet · manual evidence'
      const timeline=$('tsTimeline')
      timeline.replaceChildren()
      $('tsOrder').textContent=order?'Expected link order · '+order[0]+' → '+order[1]+' → '+order[0]:
        problem+' · record First and Following on different units to show an order.'
      if(order)for(const unit of order){
        const strip=add(timeline,'div')
        for(let i=1;i<=8;i++)add(strip,'span','',unit+i)
      }
      for(const k of sides){
        const unit=w.units[k]
        $('tsUnit'+k).textContent=(unit.present?'':'No record · ')+(unit.position==='live'?'Live':'Saved')+
          ' · '+(unit.handoff||'Unknown role')+' · Startup '+(unit.startup||'unknown')
        $('tsEdges'+k).textContent='IN '+(unit.syncIn||'?')+' · OUT '+(unit.syncOut||'?')
      }
      for(const {key,edge,delta,offset,reversed} of directions){
        const out=$('tsResult'+key)
        out.classList.toggle('tsBad',reversed||edge==='Opposite edges')
        out.textContent=edge+' · '+(reversed?'Check timestamp order':delta===null?'Interval unknown':
          'Interval '+delta+' ms'+(offset===null?' · No reference interval':
          ' · Difference '+(offset>0?'+':'')+offset+' ms'))
      }
    }
    function use(next){
      w=validate(next);edited=false;$('tsSave').disabled=false
      $('tsRef').value=w.reference
      for(const k of sides){
        $('tsPosition'+k).value=w.units[k].position
        $('tsHalf'+k).value=w.units[k].half||''
      }
      for(const key of links)for(const [k,n] of Object.entries(w.transitions[key]))$('ts'+key+k).value=n??''
      draw()
    }
    function refresh(){
      if(!replace())return
      use(sheet(records(),$('tsPositionA').value,$('tsPositionB').value))
      msg('Copied the selected observations. Unrecorded values stay unknown.')
    }
    function edit(){
      edited=true
      try{
        const next=structuredClone(w)
        next.reference=$('tsRef').value
        for(const k of sides)next.units[k].half=$('tsHalf'+k).value||null
        for(const key of links)for(const k of Object.keys(next.transitions[key])){
          const field=$('ts'+key+k)
          check(!field.validity.badInput)
          next.transitions[key][k]=field.value===''?null:field.valueAsNumber
        }
        w=validate(next)
        draw();msg('Unsaved · save a separate private worksheet before closing.')
        $('tsSave').disabled=false
      }catch{
        for(const key of links)$('tsResult'+key).textContent='Check the time fields.'
        msg('Use non-negative times up to 24 hours in ms and a positive reference interval, or leave blank.',true)
        $('tsSave').disabled=true
      }
    }
    for(const k of sides){
      const box=add($('tsUnits'),'div','tsCard')
      add(box,'b','','Monotribe '+k)
      add(box,'p').id='tsUnit'+k
      add(box,'span').id='tsEdges'+k
      const label=add(box,'label','','Half Tempo')
      const select=add(label,'select')
      select.id='tsHalf'+k
      for(const s of ['','On','Off'])select.add(new Option(s||'Unknown',s))
      select.onchange=edit
    }
    for(const key of links){
      const box=add($('tsTimes'),'div','tsCard')
      add(box,'b','',key[0]+'8 → '+key[1]+'1')
      const row=add(box,'div','tsTimes')
      for(const [field,title] of [['last',key[0]+'8 start'],['next',key[1]+'1 start'],['expected','Expected gap']]){
        const label=add(row,'label','',title+' (ms)')
        const input=add(label,'input')
        Object.assign(input,{id:'ts'+key+field,type:'number',step:'any',min:'0',max:'86400000',placeholder:'Unknown',autocomplete:'off'})
        input.oninput=edit
      }
      add(box,'output').id='tsResult'+key
    }
    $('tsRef').oninput=edit
    $('tsExample').onclick=()=>{if(replace()){use(example());msg('Practice numbers only. The two example intervals are 125 and 128 ms.')}}
    $('tsRefresh').onclick=refresh
    $('tsSave').onclick=()=>{
      download('monotribe-sync.private.json',validate(w))
      edited=false;msg('Download prepared. Keep the worksheet with your source recording.')
    }
    $('tsOpen').onclick=()=>$('tsFile').click()
    $('tsFile').onchange=async()=>{
      const file=$('tsFile').files[0]
      $('tsFile').value=''
      if(!file||loading||!replace())return
      loading=true
      const controls=[...dialog.querySelectorAll('button:enabled,select:enabled,input:enabled')]
      controls.forEach(el=>el.disabled=true)
      try{
        check(file.size<=8192)
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
        use(parse(text));msg('Saved worksheet opened. Its snapshot is separate from current records.')
      }catch{msg('Invalid worksheet. Current observations unchanged.',true)}
      finally{controls.forEach(el=>el.disabled=false);loading=false}
    }
    dialog.oncancel=e=>{if(loading||!replace())e.preventDefault()}
    $('tsClose').onclick=()=>{if(!loading&&replace())dialog.close()}
    dialog.onclose=()=>{
      use(sheet());w=null;msg('')
    }
    $('prTribeOpen').onclick=()=>{
      use(sheet(records()))
      msg('The two saved positions were copied from My notes. Select Live and choose Read records for a different snapshot.')
      dialog.showModal();dialog.scrollTop=0
    }
  }
  return {sheet,example,review,parse,mount}
})()
