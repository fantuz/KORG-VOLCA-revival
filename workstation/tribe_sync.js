// Two independent, manually recorded units. No clock generation or port access.
'use strict'
globalThis.TribeSync=(()=>{
  const format='revival-monotribe-sync/1',sides=['A','B'],links=['AB','BA']
  const choices={handoff:['First','Following','Unlinked'],syncIn:['Rising','Falling'],
    syncOut:['Rising','Falling'],startup:['Saved','Initial','Demo'],half:['On','Off']}
  const empty=()=>({last:null,next:null,expected:null})
  const repeated='revival-monotribe-sync/2',maxCycles=32
  const observed='revival-monotribe-sync/3'
  const parts=['synth','bd','sd','hh'],names=['Synth','Kick','Snare','Hat']
  const lamps=['Unknown','Lit','Blinking','Dark']
  const scoped='revival-monotribe-sync/4',pairFormat='revival-monotribe-comparison/1'
  const views=['All parts',...names,'Unknown']
  const hasPanel=w=>w.format===observed||w.format===scoped
  const viewOf=(w,k)=>w.format===scoped?w.views[k]:views[0]
  function selectView(w,k,view){
    validate(w)
    check(hasPanel(w)&&sides.includes(k)&&views.includes(view))
    const next=structuredClone(w)
    next.views??={A:views[0],B:views[0]}
    next.views[k]=view
    if(sides.every(s=>next.views[s]===views[0])){
      delete next.views
      next.format=observed
    }else next.format=scoped
    return validate(next)
  }
  // Each integer represents one assignment to Synth, BD, SD and HH.
  // Unknown display context contributes no constraints. A blinking
  // individual step is a reason to review the observation, never an edit.
  function assignments(values,lamp,view){
    check(views.includes(view)&&lamps.includes(lamp)&&Array.isArray(values)&&values.length===4)
    const matches=[]
    for(let bits=0;bits<16;bits++){
      const state=view==='Unknown'?null:view==='All parts'?(bits===0?'Dark':bits===15?'Lit':'Blinking'):
        (bits&(1<<names.indexOf(view)))?'Lit':'Dark'
      if(view!=='Unknown'&&lamp!=='Unknown'&&lamp!==state)continue
      if(values.every((v,i)=>v===null||v===!!(bits&(1<<i))))matches.push(bits)
    }
    return matches
  }
  function possibilities(values,lamp,view=views[0]){
    const matches=assignments(values,lamp,view)
    const implied=[]
    if(matches.length)for(const [i,value] of values.entries()){
      if(value===null&&matches.every(bits=>!((bits^matches[0])&(1<<i))))
        implied.push({part:names[i],active:!!(matches[0]&(1<<i))})
    }
    return {count:matches.length,implied}
  }
  function comparePanel(earlier,later,unit){
    for(const w of [earlier,later]){
      validate(w)
      check(hasPanel(w)&&sides.includes(unit))
    }
    check(earlier.example===later.example)
    const sameSource=earlier.units[unit].position===later.units[unit].position
    const compatible=(w,i)=>{
      const {lights,lanes}=w.panel[unit]
      return assignments(lanes.map(row=>row[i]),lights[i],viewOf(w,unit))
    }
    return Array.from({length:8},(_,i)=>{
      const a=compatible(earlier,i),b=compatible(later,i)
      if(!a.length||!b.length)return {state:'Conflict',earlier:!a.length,later:!b.length}
      if(!sameSource)return {state:'Different sources'}
      const common=a.filter(x=>b.includes(x))
      if(common.length)return {state:a.length===1&&b.length===1?'Same':'Uncertain',common:common.length}
      // Disjoint assignment sets need not force a particular part to change.
      const forced=names.filter((_,j)=>a.every(x=>b.every(y=>(x^y)&(1<<j))))
      return {state:'Changed',forced}
    })
  }
  function pair(earlier,later){
    comparePanel(earlier,later,'A')
    return structuredClone({format:pairFormat,earlier,later})
  }
  function openFile(text){
    check(typeof text==='string'&&text.length<=65536)
    const row=RecoveryRig.parse(text)
    if(row?.format===pairFormat){
      fields(row,['format','earlier','later'])
      return pair(row.earlier,row.later)
    }
    check(text.length<=24576)
    return {earlier:null,later:validate(row)}
  }
  function examplePair(){
    const earlier=withLights(example())
    earlier.reference='Clip 1 · opening, 00:03'
    const later=selectView(earlier,'A','Hat')
    later.reference='Clip 2 · return, 00:18'
    // Earlier A3 was inferred off. Later A3 is known on in the Hat view.
    later.panel.A.lights=['Lit','Dark','Lit','Dark','Unknown','Lit','Dark','Unknown']
    later.panel.B.lights[2]='Blinking'
    return pair(earlier,later)
  }
  function snapshot(w,records){
    const result={}
    for(const side of sides){
      const key='monotribe-'+side.toLowerCase()+'/'+w.units[side].position
      const masks=records?.[key]?.masks
      result[side]={lights:Array(8).fill('Unknown'),
        lanes:parts.map(k=>masks?[...masks[k]]:Array(8).fill(null))}
    }
    return result
  }
  function withLights(w,saved){
    validate(w)
    check(!hasPanel(w))
    const next=structuredClone(w)
    next.format=observed
    next.cycles??=[]
    next.panel=structuredClone(saved)
    if(w.example){
      next.panel=snapshot(w)
      next.panel.A.lights=['Lit','Blinking','Blinking','Dark','Unknown','Lit','Dark','Blinking']
      next.panel.A.lanes=[[true,true,true,false,null,true,false,true],
        [true,null,true,false,null,true,false,false],[true,null,true,false,null,true,null,true],
        [true,null,null,false,null,null,false,null]]
      next.panel.B.lights=['Blinking','Dark','Lit','Unknown','Lit','Blinking','Unknown','Lit']
    }
    return validate(next)
  }
  const cycles=w=>[w.transitions,...(w.cycles||[])]
  function append(w){
    validate(w)
    check(cycles(w).length<maxCycles)
    return {...structuredClone(w),format:hasPanel(w)?w.format:repeated,cycles:[...structuredClone(w.cycles||[]),
      {AB:{last:null,next:null},BA:{last:null,next:null}}]}
  }
  function remove(w,index){
    validate(w)
    check(w.cycles?.length&&Number.isInteger(index)&&index>=0&&index<w.cycles.length+1)
    const next=structuredClone(w),rows=cycles(next)
    rows.splice(index,1)
    for(const key of links)Object.assign(next.transitions[key],rows[0][key])
    next.cycles=rows.slice(1)
    if(!next.cycles.length&&!hasPanel(next)){delete next.cycles;next.format=format}
    return validate(next)
  }
  function series(w){
    validate(w)
    return links.map(key=>{
      const expected=w.transitions[key].expected
      const values=cycles(w).map(row=>{
        const {last,next}=row[key]
        return last===null||next===null?null:next<last?'reversed':next-last
      })
      const intervals=values.filter(Number.isFinite)
      const n=intervals.length,avg=n?intervals.reduce((s,x)=>s+x,0)/n:null
      const round=x=>Math.round(x*1000)/1000
      return {key,expected,valid:n,total:values.length,missing:values.filter(v=>v===null).length,
        reversed:values.filter(v=>v==='reversed').length,average:n?round(avg):null,
        difference:n&&expected!==null?round(avg-expected):null,
        spread:n>1?round(Math.max(...intervals)-Math.min(...intervals)):null,
        worst:n&&expected!==null?round(Math.max(...intervals.map(i=>Math.abs(i-expected)))):null}
    })
  }
  // Keep cycle indices intact. A missing or reversed observation breaks
  // adjacency, even if a later cycle has complete measurements again.
  function changes(w){
    validate(w)
    const rows=cycles(w)
    const round=n=>Math.round(n*1000)/1000
    return links.map(key=>{
      const gaps=rows.map(row=>{
        const {last,next}=row[key]
        return last===null||next===null||next<last?null:next-last
      })
      const deltas=gaps.slice(1).map((v,i)=>v===null||gaps[i]===null?null:round(v-gaps[i]))
      const valid=deltas.filter(Number.isFinite)
      const peak=valid.length?Math.max(...valid.map(Math.abs)):null
      const at=peak===null?null:deltas.findIndex(x=>x!==null&&Math.abs(x)===peak)
      return {key,deltas,compared:valid.length,changed:valid.filter(x=>x!==0).length,
        largest:at===null?null:{from:at+1,to:at+2,delta:deltas[at]},
        endpoints:gaps.length<2||gaps[0]===null||gaps.at(-1)===null?null:round(gaps.at(-1)-gaps[0])}
    })
  }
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
    const selected=w?.format===scoped,panel=selected||w?.format===observed,multi=panel||w?.format===repeated
    fields(w,['format','example','reference','units','transitions',...(multi?['cycles']:[]),...(panel?['panel']:[]),
      ...(selected?['views']:[])])
    if(selected){
      fields(w.views,sides)
      for(const k of sides)check(views.includes(w.views[k]))
    }
    check((multi||w.format===format)&&typeof w.example==='boolean'&&typeof w.reference==='string'&&
      w.reference.length<=160&&!/[\x00-\x1f\x7f\ud800-\udfff]/u.test(w.reference))
    fields(w.units,sides);fields(w.transitions,links)
    for(const k of sides){
      const unit=w.units[k]
      fields(unit,['position','present',...Object.keys(choices)])
      check(['1','live'].includes(unit.position)&&typeof unit.present==='boolean')
      for(const [key,values] of Object.entries(choices))
        check(unit[key]===null||(unit.present||key==='half')&&values.includes(unit[key]))
    }
    if(panel){
      fields(w.panel,sides)
      for(const side of sides){
        const item=w.panel[side]
        fields(item,['lights','lanes'])
        check(Array.isArray(item.lights)&&item.lights.length===8&&[...item.lights].every(v=>lamps.includes(v)))
        check(Array.isArray(item.lanes)&&item.lanes.length===4)
        for(const row of item.lanes)check(Array.isArray(row)&&row.length===8&&
          [...row].every(v=>v===null||w.units[side].present&&typeof v==='boolean'))
      }
    }
    if(multi)check(Array.isArray(w.cycles)&&(panel||w.cycles.length>0)&&w.cycles.length<maxCycles)
    else check(!w.cycles)
    for(const row of cycles(w)){
      fields(row,links)
      for(const timing of Object.values(row)){
        fields(timing,row===w.transitions?['last','next','expected']:['last','next'])
        for(const [key,v] of Object.entries(timing))
          check(v===null||Number.isFinite(v)&&v>=0&&v<=86400000&&(key!=='expected'||v>0))
      }
    }
    return w
  }
  function parse(text){
    check(typeof text==='string'&&text.length<=24576)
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
    let w,selected=0,edited=false,loading=false,validInput=true,saved,side='A',pad=0
    const msg=(s,bad=false)=>{note.textContent=s;note.classList.toggle('tsBad',bad)}
    const timeline=TribeRanges.mount(()=>validInput?w:null,()=>loading)
    const replace=()=>!edited||confirm('Discard this unsaved worksheet? The instrument records stay unchanged.')
    const active=()=>cycles(w)[selected]
    function populate(){
      const picker=$('tsCycle')
      picker.replaceChildren()
      cycles(w).forEach((row,i)=>picker.add(new Option('Cycle '+(i+1),i)))
      picker.value=String(selected)
      for(const key of links)for(const [k,n] of Object.entries({...w.transitions[key],...active()[key]}))
        $('ts'+key+k).value=n??''
      draw()
    }
    function refreshControls(valid){
      validInput=valid
      $('tsCycle').disabled=!valid
      $('tsAdd').disabled=!valid||cycles(w).length===maxCycles
      $('tsRemove').disabled=!valid||cycles(w).length===1
      $('tsSave').disabled=$('tsPairSave').disabled=!valid
    }
    function totals(){
      const root=$('tsTotals')
      const expanded=root.querySelector('details')?.open
      root.replaceChildren()
      for(const r of series(w)){
        const items=[r.key[0]+' → '+r.key[1]+' · '+r.valid+'/'+r.total+' measured']
        if(r.missing)items.push(r.missing+' incomplete')
        if(r.reversed)items.push(r.reversed+' reversed')
        if(r.average!==null)items.push('Mean gap '+r.average+' ms')
        if(r.spread!==null)items.push('Range width '+r.spread+' ms')
        if(r.difference!==null)items.push('Mean difference '+(r.difference>0?'+':'')+r.difference+' ms','Largest absolute difference '+r.worst+' ms')
        add(root,'p','',items.join(' · '))
      }
      if(!w.cycles?.length)return
      const summaries=changes(w)
      const signed=v=>v===null?'Unknown':(v>0?'+':'')+v+' ms'
      const label=r=>r.key[0]+' → '+r.key[1]
      for(const r of summaries){
        const peak=r.largest
        const message=[label(r)+' · '+r.changed+(r.changed===1?' change':' changes')+
          ' in '+r.compared+(r.compared===1?' adjacent pair':' adjacent pairs')]
        if(r.deltas.length>r.compared)message.push((r.deltas.length-r.compared)+' unknown')
        if(peak?.delta)message.push('Largest change '+signed(peak.delta)+' at cycles '+peak.from+'–'+peak.to)
        message.push('First to last '+signed(r.endpoints))
        add(root,'p','',message.join(' · '))
      }
      const list=add(root,'details')
      list.id='tsChanges'
      list.open=!!expanded
      add(list,'summary','','Gap changes by cycle')
      add(list,'p','','Each change compares consecutive gaps in worksheet order. Positive means longer. Check timestamps against the same recording.')
      summaries[0].deltas.forEach((_,i)=>{
        add(list,'p','','Cycles '+(i+1)+'–'+(i+2)+' · '+summaries.map(r=>label(r)+' '+signed(r.deltas[i])).join(' · '))
      })
    }
    $('tsCycle').onchange=()=>{selected=Number($('tsCycle').value);populate()}
    $('tsAdd').onclick=()=>{
      w=append(w);selected=w.cycles.length;edited=true
      populate();msg('New cycle · both expected gaps apply to every cycle.')
      $('tsABlast').focus()
    }
    $('tsRemove').onclick=()=>{
      if(!confirm('Remove cycle '+(selected+1)+'? The reference intervals stay the same.'))return
      w=remove(w,selected);selected=Math.min(selected,cycles(w).length-1);edited=true
      populate();msg('Cycle removed. Save the updated worksheet to keep this change.')
    }
    function draw(){
      const current=structuredClone(w)
      if(selected)for(const key of links)Object.assign(current.transitions[key],active()[key])
      const {order,problem,directions}=review(current)
      refreshControls(true)
      totals()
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
    let earlier=null
    for(const view of views)$('tsView').add(new Option(view,view))
    function comparison(){
      const active=!!earlier
      $('tsBeforeAfter').hidden=$('tsPairSave').hidden=$('tsForget').hidden=!active
      $('tsCompareHint').hidden=active
      $('tsPairSave').disabled=!validInput
      const list=$('tsVerdicts'),sources=$('tsSources')
      list.replaceChildren();sources.replaceChildren()
      if(!active){
        $('tsVerdict').textContent=$('tsSummary').textContent=''
        return
      }
      const results=comparePanel(earlier,w,side)
      for(const [tag,clip] of [['Earlier',earlier],['Current',w]]){
        const row=add(sources,'div')
        add(row,'b','',tag)
        const source=clip.units[side].position==='live'?'Live':'Saved'
        add(row,'strong','',side+' · '+source+' · '+viewOf(clip,side)+' · '+clip.panel[side].lights[pad])
        add(row,'small','',clip.reference||'No recording reference')
      }
      const keys={Changed:'Δ',Same:'=',Uncertain:'?',Conflict:'!', 'Different sources':'–'}
      for(const [i,r] of results.entries()){
        const b=add(list,'button','',String(i+1))
        b.type='button';b.dataset.state=r.state
        b.setAttribute('aria-label','Step '+(i+1)+' · '+r.state)
        b.setAttribute('aria-pressed',String(i===pad))
        add(b,'b','',keys[r.state])
        b.onclick=()=>{pad=i;showLights();list.children[i].focus({preventScroll:true})}
      }
      const r=results[pad]
      let detail
      if(r.state==='Conflict')detail='Check the '+(r.earlier&&r.later?'two recordings':r.earlier?'earlier recording':'current recording')+'. The light conflicts with the view or notes.'
      if(r.state==='Different sources')detail='Saved and Live are separate sources. Compare the same position.'
      if(r.state==='Same')detail='All four active step settings must match.'
      if(r.state==='Uncertain')detail='Uncertain. '+r.common+(r.common===1?' combination fits':' combinations fit')+' both recordings.'
      if(r.state==='Changed')detail=r.forced.length?'Active step changed for '+r.forced.join(', ')+'.':'At least one active step setting changed. Which part is unknown.'
      $('tsVerdict').textContent=side+' · Step '+(pad+1)+' · '+detail
      $('tsSummary').textContent=Object.entries(keys).map(([state,symbol])=>{
        const n=results.filter(x=>x.state===state).length
        return n?symbol+' '+n+' '+state.toLowerCase():''
      }).filter(Boolean).join('   ·   ')
    }
    function pairMessage(text,bad=false){
      $('tsPairStatus').textContent=text
      $('tsPairStatus').classList.toggle('tsBad',bad)
    }
    $('tsView').onchange=()=>{
      w=selectView(w,side,$('tsView').value);edited=true
      showLights();msg('View changed for all eight lights on '+side+'. Original part notes retained.')
    }
    $('tsForget').onclick=()=>{
      earlier=null;comparison()
      pairMessage('Earlier worksheet removed. The current recording is unchanged.')
    }
    $('tsPairSave').onclick=()=>{
      if(!validInput||!earlier)return
      download('monotribe-comparison.private.json',pair(earlier,w))
      edited=false
      pairMessage('Both worksheets saved together. Retain the original recordings.')
    }
    $('tsPairDemo').onclick=()=>{
      if(!replace())return
      const demo=examplePair()
      use(demo.later,undefined,demo.earlier)
      pad=2;showLights()
      $('tsCompare').scrollIntoView({block:'center'})
      msg('Two synthetic recordings. Choose steps 2 and 3, then check unit B.')
    }
    function showLights(){
      const visible=hasPanel(w)
      $('tsStartLights').hidden=visible
      $('tsLampPanel').hidden=!visible
      $('tsStartLights').textContent=w.example?'Load sample lights':'Add light observations'
      const grid=$('tsLampGrid')
      grid.replaceChildren()
      comparison()
      if(!visible)return
      const unit=w.units[side],{lights,lanes}=w.panel[side]
      const view=viewOf(w,side)
      $('tsView').value=view
      $('tsViewHint').textContent=view==='All parts'?'Blinking means the parts disagree. A question mark is an unknown part note.':
        view==='Unknown'?'Lights are retained but cannot constrain the notes until the view is known.':
        'Lit means active and dark means skipped for '+view+' only. Check blinking steps against the original clip.'
      const source=unit.position==='live'?'Live':'Saved'
      for(const k of sides)$('tsLamp'+k).setAttribute('aria-pressed',String(k===side))
      const results=lights.map((v,i)=>possibilities(lanes.map(r=>r[i]),v,view))
      const conflicts=results.flatMap((r,i)=>r.count?[]:[i+1])
      $('tsLampSource').textContent=(w.example?'Example · ':'')+side+' · '+source+' · '+
        lights.filter(l=>l!=='Unknown').length+'/8 lights observed'+(conflicts.length?' · Check '+conflicts.join(', '):'')
      add(grid,'b','','Step')
      for(const [i,lamp] of lights.entries()){
        const b=add(grid,'button','',String(i+1))
        b.type='button'
        b.id='tsLampStep'+(i+1)
        b.dataset.lamp=lamp
        b.setAttribute('aria-pressed',String(i===pad))
        b.setAttribute('aria-label',side+' step '+(i+1)+' · '+lamp+(results[i].count?'':' · conflict'))
        b.classList.toggle('tsClash',results[i].count===0)
        b.onclick=()=>{pad=i;showLights();$(b.id).focus({preventScroll:true})}
      }
      for(const [n,row] of lanes.entries()){
        add(grid,'b','',names[n])
        for(const [i,v] of row.entries()){
          const cell=add(grid,'span',i===pad?'tsPicked':'',v===null?'?':v?'On':'Off')
          cell.dataset.value=String(v)
        }
      }
      $('tsLampStep').textContent='Step '+(pad+1)
      for(const lamp of lamps)$('tsSet'+lamp).setAttribute('aria-pressed',String(lights[pad]===lamp))
      const {count,implied}=results[pad]
      const hint=implied.map(v=>v.part+(v.active?' on':' off')).join(', ')
      const result=$('tsLampResult')
      result.classList.toggle('tsBad',!count)
      result.textContent=!count?'Conflict. Recheck the light and part notes from the same performance.':
        count>1?count+' possible combinations. '+(hint?'All imply '+hint+'.':'The missing parts remain uncertain.'):
        hint?'One possibility implies '+hint+'. The original notes stay unchanged.':'All four parts recorded. No conflict.'
    }
    $('tsStartLights').onclick=()=>{
      w=withLights(w,saved);edited=true;showLights()
      msg('Lights and part notes will be saved only in this private worksheet. Reopen with Studio 2.29 or later.')
    }
    for(const k of sides)$('tsLamp'+k).onclick=()=>{side=k;showLights()}
    for(const lamp of lamps){
      const button=add($('tsLampChoices'),'button','',lamp)
      button.id='tsSet'+lamp
      button.onclick=()=>{w.panel[side].lights[pad]=lamp;edited=true;showLights()}
    }
    function use(next,source,previous=null){
      w=validate(next);edited=false;selected=0
      earlier=previous;pairMessage('')
      saved=snapshot(w,source)
      side='A';pad=0
      $('tsLights').open=hasPanel(w)
      showLights()
      $('tsRef').value=w.reference
      for(const k of sides){
        $('tsPosition'+k).value=w.units[k].position
        $('tsHalf'+k).value=w.units[k].half||''
      }
      populate()
    }
    function refresh(){
      if(!replace())return
      const source=records()
      use(sheet(source,$('tsPositionA').value,$('tsPositionB').value),source)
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
          const row=k==='expected'?next.transitions:cycles(next)[selected]
          row[key][k]=field.value===''?null:field.valueAsNumber
        }
        w=validate(next)
        draw();comparison();msg('Unsaved · save a separate private worksheet before closing.')
        $('tsSave').disabled=false
      }catch{
        for(const key of links)$('tsResult'+key).textContent='Check the time fields.'
        msg('Use non-negative times up to 24 hours in ms and a positive reference interval, or leave blank.',true)
        $('tsTotals').replaceChildren()
        refreshControls(false)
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
    async function readSheet(input,compare){
      const file=input.files[0]
      input.value=''
      if(!file||loading||timeline.reading()||(!compare&&!replace()))return
      loading=true
      const controls=[...dialog.querySelectorAll('button:enabled,select:enabled,input:enabled')]
      controls.forEach(el=>el.disabled=true)
      try{
        check(file.size<=(compare?24576:65536))
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
        if(compare){
          const previous=parse(text)
          comparePanel(previous,w,side)
          earlier=previous
          comparison()
          pairMessage('Earlier recording loaded. Save comparison to keep both worksheets together.')
        }else{
          const data=openFile(text)
          use(data.later,undefined,data.earlier)
          msg(data.earlier?'Comparison opened. Both original references retained.':'Saved worksheet opened. Its snapshot is separate from current records.')
        }
      }catch{
        if(compare)pairMessage('Choose a single worksheet with lights. Keep examples separate from private recordings. Nothing changed.',true)
        else msg('Invalid worksheet. Current observations unchanged.',true)
      }finally{controls.forEach(el=>el.disabled=false);loading=false;refreshControls(validInput)}
    }
    $('tsOpen').onclick=()=>$('tsFile').click()
    $('tsFile').onchange=()=>readSheet($('tsFile'),false)
    $('tsEarlier').onclick=()=>$('tsEarlierFile').click()
    $('tsEarlierFile').onchange=()=>readSheet($('tsEarlierFile'),true)
    dialog.oncancel=e=>{if(loading||timeline.reading()||!replace()||!timeline.mayClose())e.preventDefault()}
    $('tsClose').onclick=()=>{if(!loading&&!timeline.reading()&&replace()&&timeline.mayClose())dialog.close()}
    dialog.onclose=()=>{
      timeline.reset();$('trPanel').open=false
      use(sheet());w=null;msg('')
    }
    $('prTribeOpen').onclick=()=>{
      const source=records()
      use(sheet(source),source)
      msg('The two saved positions were copied from My notes. Select Live and choose Read records for a different snapshot.')
      dialog.showModal();dialog.scrollTop=0
    }
  }
  return {sheet,example,review,parse,mount,append,remove,series,changes,maxCycles,snapshot,withLights,possibilities,
    selectView,comparePanel,pair,openFile,examplePair,assignments,viewOf,validate}
})()
