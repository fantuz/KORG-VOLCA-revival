// Work entirely from worksheet snapshots. No media decoding or instrument access.
'use strict'
globalThis.TribeRanges=(()=>{
  const format='revival-monotribe-timeline/1',limit=16,bytes=512*1024
  const observedFormat='revival-monotribe-timeline/2'
  const units=['A','B']
  const options={
    save:{unknown:'Save unknown',confirmed:'Save confirmed',saving:'Still saving',ready:'Record ready only'},
    power:{unknown:'Power unknown',cycled:'Power cycled'},
    startup:{unknown:'Choice unknown',initial:'Initial',saved:'Saved',demo:'Demo'}
  }
  const keys=Object.keys(options)
  const savingFormat='revival-monotribe-timeline/3'
  const packet=clips=>({format:clips.some(c=>units.some(u=>c?.observations?.[u]?.save==='ready'))?
    'revival-monotribe-timeline/5':clips.some(c=>c&&Object.hasOwn(c,'segment'))?
    'revival-monotribe-timeline/4':clips.some(c=>units.some(u=>c?.observations?.[u]?.save==='saving'))?
    savingFormat:clips.some(c=>c&&Object.hasOwn(c,'observations'))?observedFormat:format,clips})
  const parts=['Synth','Kick','Snare','Hat']
  const check=ok=>{if(!ok)throw Error('Invalid MONOTRIBE recording timeline.')}
  const fields=(o,keys)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&
    Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)))
  function validate(data){
    fields(data,['format','clips'])
    const {clips}=data
    check(Array.isArray(clips)&&clips.length>0&&clips.length<=limit&&data.format===packet(clips).format)
    for(const row of clips){
      const observed=row&&Object.hasOwn(row,'observations')
      const segmented=row&&Object.hasOwn(row,'segment')
      fields(row,['source','start','end','worksheet',...(segmented?['segment']:[]),...(observed?['observations']:[])])
      if(observed){
        fields(row.observations,units)
        for(const u of units){
          const obs=row.observations[u]
          fields(obs,keys)
          for(const k of keys)check(typeof obs[k]==='string'&&Object.hasOwn(options[k],obs[k]))
        }
      }
      const {source,start,end,worksheet:w}=row
      check(typeof source==='string'&&source.length<=100&&!/[\0-\x1f\x7f\ud800-\udfff]/u.test(source))
      if(segmented)check(source.trim()&&typeof row.segment==='string'&&row.segment.trim()===row.segment&&
        row.segment.length>0&&row.segment.length<=48&&!/[\0-\x1f\x7f\ud800-\udfff]/u.test(row.segment))
      check(start===null&&end===null||source.trim()&&Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&
        start>=0&&start<end&&end<=86400000)
      TribeSync.validate(w)
      check(w.panel&&w.example===clips[0].worksheet.example)
    }
    return data
  }
  const build=clips=>structuredClone(validate(packet(clips)))
  function parse(text){
    check(typeof text==='string'&&text.length<=bytes)
    return validate(RecoveryRig.parse(text))
  }
  function entry(worksheet,source='',start=null,end=null,observations,segment){
    const clip={source,start,end,worksheet}
    if(segment!==undefined)clip.segment=segment
    if(observations!==undefined)clip.observations=observations
    return build([clip]).clips[0]
  }
  function example(){
    const {earlier,later}=TribeSync.examplePair()
    const middle=TribeSync.selectView(earlier,'A','Unknown')
    middle.reference='Clip 1 · hand over buttons, 00:09'
    middle.panel.A.lights[2]='Unknown'
    return build([entry(earlier,'Set camera',3000,5000),entry(middle,'Set camera',9000,11000),
      entry(later,'Set camera',18000,20000)])
  }
  const norm=s=>s.trim().normalize('NFC').toLowerCase()
  function review(data,unit){
    validate(data)
    check(unit==='A'||unit==='B')
    const rows=data.clips.map(({source,segment,start,end,worksheet:w})=>{
      const {lights,lanes}=w.panel[unit],view=TribeSync.viewOf(w,unit)
      const sets=lights.map((light,i)=>TribeSync.assignments(lanes.map(r=>r[i]),light,view))
      return {view,lights,sets,position:w.units[unit].position,source:norm(source),segment,ref:norm(w.reference),start,end}
    })
    const mixed=rows.some(r=>r.position!==rows[0].position)
    const warnings=[],comparisons=[],continuity=[]
    // Three descriptions of one instant can each agree in pairs yet
    // have no common mask. Check every shared time span at its left edge.
    const groups=rows.flatMap(a=>[
      rows.filter(b=>a.ref&&a.ref===b.ref&&a.source===b.source&&a.segment===b.segment),
      rows.filter(b=>a.start!==null&&b.start!==null&&a.source===b.source&&a.segment===b.segment&&
        b.start<=a.start&&a.start<b.end)
    ]).filter(g=>g.length>1)
    for(const [i,a] of rows.entries()){
      for(let j=i+1;j<rows.length;j++){
        const b=rows[j],same=a.source&&a.source===b.source&&a.segment===b.segment
        const overlap=same&&a.start!==null&&b.start!==null&&a.start<b.end&&b.start<a.end
        const reused=a.ref&&a.ref===b.ref
        const repeated=reused&&a.source===b.source&&a.segment===b.segment
        // A reference label can be reused after a cut or on a second
        // camera. Flag it separately. It cannot join the two timelines.
        if(reused&&!repeated)continuity.push({a:i+1,b:j+1})
        const reversed=same&&a.start!==null&&b.start!==null&&a.start>b.start
        if(!(overlap||repeated||reversed))continue
        const disagree=[]
        if(a.position===b.position)for(let k=0;k<8;k++){
          const x=a.sets[k],y=b.sets[k]
          if(x.length&&y.length&&!x.some(v=>y.includes(v)))disagree.push(k+1)
        }
        const warning={a:i+1,b:j+1,overlap:!!overlap,repeated:!!repeated,reversed:!!reversed,disagree}
        // A range can contain successive states. Keep each original observation
        // and flag a possible conflict without inferring that a save failed.
        if(overlap||repeated){
          const changes=[]
          for(const key of ['save','startup']){
            const left=data.clips[i].observations?.[unit]?.[key],right=data.clips[j].observations?.[unit]?.[key]
            if(left&&right&&left!=='unknown'&&right!=='unknown'&&left!==right)
              changes.push({key,left,right})
          }
          if(changes.length)warning.observations=changes
        }
        warnings.push(warning)
      }
    }
    // An intersection is the set of masks which could be constant over
    // this whole section. Once empty, every explanation needs a change.
    // Finishing the longest feasible prefix minimizes the number of runs.
    function minimum(sets){
      let common=sets[0],count=0
      for(const values of sets.slice(1)){
        common=common.filter(x=>values.includes(x))
        if(!common.length){count++;common=values}
      }
      return count
    }
    for(let i=0;i<8;i++){
      const sets=rows.map(r=>r.sets[i])
      const invalid=sets.flatMap((s,n)=>s.length?[]:[n+1])
      const uncertainOrder=warnings.some(w=>w.reversed)
      const conflict=!mixed&&!invalid.length&&groups.some(g=>!g[0].sets[i].some(v=>g.every(r=>r.sets[i].includes(v))))
      const blocked=invalid.length||mixed||uncertainOrder||conflict
      comparisons.push({invalid,uncertainOrder,conflict,minimum:blocked?null:minimum(sets),
        common:blocked?null:sets[0].filter(v=>sets.every(s=>s.includes(v))).length,
        parts:blocked?[]:parts.flatMap((name,k)=>{
          const count=minimum(sets.map(s=>s.map(x=>(x>>k)&1)))
          return count?[{name,count}]:[]
        })})
    }
    return {rows,warnings,mixed,comparisons,continuity}
  }

  // A clip is an interval, not a timestamp for each individual event.
  // Keep sources independent even if their time ranges happen to match.
  function eventOrder(data,unit){
    validate(data)
    check(units.includes(unit))
    const groups=new Map(),unknown=[]
    for(const [index,clip] of data.clips.entries()){
      const o=clip.observations?.[unit]
      if(!o)continue
      const labels=keys.filter(k=>o[k]!=='unknown').map(k=>
        (k==='startup'?'Startup · ':'')+options[k][o[k]])
      if(!labels.length)continue
      const {source,start,end,segment}=clip
      const entry={clip:index+1,start,end,labels,...(segment?{segment}:{})}
      if(start===null){unknown.push({...entry,source});continue}
      const key=JSON.stringify([norm(source),segment])
      if(!groups.has(key))groups.set(key,{source,segment,spans:[]})
      groups.get(key).spans.push(entry)
    }
    const sources=[]
    for(const {source,segment,spans} of groups.values()){
      const intervals=[]
      for(const entry of spans.sort((a,b)=>a.start-b.start||a.end-b.end)){
        const last=intervals.at(-1)
        if(!last||entry.start>=last.end)intervals.push({start:entry.start,end:entry.end,events:[entry]})
        else{
          last.end=Math.max(last.end,entry.end)
          last.events.push(entry)
        }
      }
      sources.push({source,intervals,...(segment?{segment}:{})})
    }
    return {sources,unknown}
  }
  // Use half-open intervals for the actual overlap. A long clip can bridge
  // two unrelated events in the order view. Only direct overlap counts here.
  function conflicts(data,unit){
    validate(data)
    check(units.includes(unit))
    const groups=new Map(),result=[]
    for(const [index,c] of data.clips.entries()){
      if(c.start===null||!c.observations)continue
      const key=JSON.stringify([norm(c.source),c.segment])
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push({...c,clip:index+1})
    }
    for(const [key,group] of groups){
      const [source,segment]=JSON.parse(key)
      for(const field of ['save','startup']){
        const known=group.filter(c=>c.observations[unit][field]!=='unknown')
        const edges=[...new Set(known.flatMap(c=>[c.start,c.end]))].sort((a,b)=>a-b)
        for(let i=1;i<edges.length;i++){
          const start=edges[i-1],end=edges[i]
          const active=known.filter(c=>c.start<=start&&c.end>=end)
          if(new Set(active.map(c=>c.observations[unit][field])).size<2)continue
          const entries=active.map(c=>({clip:c.clip,value:c.observations[unit][field]}))
          result.push({unit,source,segment,start,end,field,entries})
        }
      }
    }
    const cmp=(a,b)=>a<b?-1:a>b?1:0
    return result.sort((a,b)=>cmp(a.source,b.source)||cmp(a.segment||'',b.segment||'')||
      a.start-b.start||a.end-b.end||cmp(a.field,b.field))
  }
  function mount(current,busy){
    let clips=[],unit='A',step=2,index=0,dirty=false,pending=false,reading=false
    const node=s=>$('tr'+s)
    const inputs=[]
    for(const u of units)for(const k of keys){
      const id=u+k
      inputs.push(id)
      for(const [v,label] of Object.entries(options[k]))node(id).add(new Option(label,v))
    }
    function status(text,bad=false){
      node('Status').textContent=text
      node('Status').classList.toggle('tsBad',bad)
    }
    const discard=()=>!pending||confirm('Discard unapplied clip edits?')
    const mayClose=()=>!reading&&(!(dirty||pending)||confirm('Discard unsaved recording timeline changes?'))
    function setClip(n){
      index=n
      const clip=clips[index]
      node('Clip').value=String(n)
      node('Source').value=clip?.source??''
      node('Segment').value=clip?.segment??''
      node('Start').value=clip?.start??''
      node('End').value=clip?.end??''
      for(const u of units)for(const k of keys)node(u+k).value=clip?.observations?.[u][k]??'unknown'
      node('Up').disabled=n===0
      node('Down').disabled=n>=clips.length-1
      node('Apply').disabled=true
      pending=false
      node('Save').disabled=!clip
    }
    function display(){
      node('Body').hidden=!clips.length
      node('Clear').hidden=!clips.length
      node('Count').textContent=clips.length?(clips[0].worksheet.example?'Example':'Private')+' · '+clips.length+' / '+limit:'Empty'
      node('Add').disabled=clips.length===limit
      node('Clip').replaceChildren()
      clips.forEach((_,i)=>node('Clip').add(new Option('Clip '+(i+1),i)))
      setClip(index)
      render()
    }
    function render(){
      for(const k of ['Grid','Rows','Note','Warning','Conflicts'])node(k).replaceChildren()
      if(!clips.length)return
      const {rows,warnings,mixed,comparisons,continuity}=review(packet(clips),unit)
      for(const u of ['A','B'])node(u).setAttribute('aria-pressed',String(u===unit))
      comparisons.forEach((r,i)=>{
        const b=add(node('Grid'),'button','',String(i+1))
        const value=r.minimum===null?'!':r.minimum
        add(b,'b','',String(value))
        b.dataset.state=value==='!'?'check':value?'changed':'open'
        b.setAttribute('aria-pressed',String(i===step))
        b.setAttribute('aria-label','Step '+(i+1)+' · '+(value==='!'?'Review evidence':value+' minimum changes'))
        b.onclick=()=>{step=i;render();node('Grid').children[i].focus({preventScroll:true})}
      })
      const r=comparisons[step]
      const title=unit+' · Step '+(step+1)+' · '
      const note=r.invalid.length?'Recheck the light and notes in clip '+r.invalid.join(', ')+'.':
        mixed?'Saved and Live differ. Compare the same position for this unit.':
        r.uncertainOrder?'Check the order of clips from the same recording.':
        r.conflict?'Contradictory references. Check the source and time ranges.':
        clips.length===1?'Add a second recording to compare.':
        r.minimum===0?r.common+(r.common===1?' setting fits':' settings fit')+' every clip. No change proven.':
        'At least '+r.minimum+(r.minimum===1?' change. ':' changes. ')+
          (r.parts.length?'Required by part · '+r.parts.map(p=>p.name+' × '+p.count).join(', '):'The part is uncertain.')
      node('Note').textContent=title+note
      node('Note').classList.toggle('tsBad',r.minimum===null)
      for(const [i,row] of rows.entries()){
        const label=clips[i],w=label.worksheet
        const line=add(node('Rows'),'div','trRow')
        const pick=add(line,'button','',String(i+1))
        pick.setAttribute('aria-label','Edit range for clip '+(i+1))
        pick.setAttribute('aria-pressed',String(i===index))
        pick.onclick=()=>{if(discard()){setClip(i);render();node('Source').focus()}}
        const meta=add(line,'div')
        add(meta,'b','',w.reference||'No original reference')
        add(meta,'small','',(label.source||'Unmarked range')+(label.segment?' · '+label.segment:'')+
          (row.start===null?'':' · '+row.start+'–'+row.end+' ms')+' · '+(row.position==='1'?'Saved':'Live'))
        const obs=label.observations?.[unit]
        if(obs){
          const marks=keys.filter(k=>obs[k]!=='unknown').map(k=>
            (k==='startup'?'Startup · ':'')+options[k][obs[k]])
          if(marks.length)add(meta,'small','',unit+' · '+marks.join(' · '))
        }
        const evidence=add(line,'div')
        add(evidence,'b','',row.view+' · '+row.lights[step])
        const n=row.sets[step].length
        add(evidence,'small','',n?n+(n===1?' possible setting':' possible settings'):'Check evidence')
      }
      const issues=warnings.map(w=>'Clips '+w.a+' and '+w.b+' · '+
        [w.repeated?'repeated reference':'',w.overlap?'overlapping ranges':'',w.reversed?'out of order':'',
          w.disagree.length?'incompatible steps '+w.disagree.join(', '):'',
          ...(w.observations||[]).map(({key,left,right})=>unit+' '+key+' differs ('+
            options[key][left]+' / '+options[key][right]+'). Check the event order.')].filter(Boolean).join(' · '))
      for(const pair of continuity)issues.push('Clips '+pair.a+' and '+pair.b+
        ' · same reference across sources or segments. Continuity unknown. Review separately.')
      node('Warning').textContent=issues.join('\n')
      node('Warning').hidden=!issues.length
      const overlaps=conflicts(packet(clips),unit)
      node('Overlap').hidden=!overlaps.length
      node('OverlapTitle').textContent=unit+' · Review overlapping events ('+overlaps.length+')'
      for(const span of overlaps){
        const line=add(node('Conflicts'),'div')
        const label=clips[span.entries[0].clip-1].source
        add(line,'b','',label+(span.segment?' · '+span.segment:'')+' · '+span.start+'–'+span.end+' ms')
        const controls=add(line,'div','actions')
        for(const e of span.entries){
          const text='Clip '+e.clip+' · '+(span.field==='startup'?'Startup · ':'')+options[span.field][e.value]
          const button=add(controls,'button','',text)
          button.setAttribute('aria-pressed',String(index===e.clip-1))
          button.onclick=()=>{
            if(pending&&!discard())return
            setClip(e.clip-1)
            render()
            node('Events').open=true
            node(unit+span.field).focus()
          }
        }
      }
      const order=eventOrder(packet(clips),unit),lines=[]
      const describe=e=>'Clip '+e.clip+' · '+e.labels.join(' + ')
      for(const {source,segment,intervals} of order.sources){
        lines.push(unit+' · '+source+(segment?' · Segment '+segment:' · Continuity unknown'))
        for(const {start,end,events} of intervals){
          const ambiguous=events.length>1||events[0].labels.length>1
          lines.push(start+'–'+end+' ms · '+events.map(describe).join(' / ')+
            (ambiguous?' · Order within range unknown':''))
        }
      }
      for(const e of order.unknown)lines.push(unit+' · Untimed · '+(e.source||'No source')+(e.segment?' · '+e.segment:'')+' · '+describe(e))
      node('Order').textContent=lines.join('\n')
      node('Evidence').hidden=!lines.length
    }
    function reset(next=[],changed=false){
      clips=next;unit='A';step=2;index=0;dirty=changed;display();status('')
    }
    node('Example').onclick=()=>{
      if(!mayClose())return
      reset(example().clips)
      status('Three example clips. A3 must change, even with an unknown middle light.')
    }
    node('Clear').onclick=()=>{if(mayClose())reset()}
    for(const u of ['A','B'])node(u).onclick=()=>{unit=u;render()}
    function append(rows){
      const next=build([...clips,...rows])
      index=clips.length
      clips=next.clips;dirty=true;display()
      status('Added to this timeline. Check clip order and enter ranges if known.')
    }
    node('Add').onclick=()=>{
      if(!discard())return
      try{append([entry(current())])}
      catch{status('Choose a valid worksheet with light observations. Keep private and example clips separate.',true)}
    }
    node('Clip').onchange=()=>{
      if(!discard()){node('Clip').value=String(index);return}
      setClip(Number(node('Clip').value));render()
    }
    for(const id of ['Source','Segment','Start','End',...inputs])node(id).oninput=()=>{
      pending=true;node('Save').disabled=true;node('Apply').disabled=false
      status('Apply the clip to keep your edits.')
    }
    node('Apply').onclick=()=>{
      const time=id=>{
        const el=node(id)
        check(el.validity.valid)
        return el.value===''?null:el.valueAsNumber
      }
      try{
        const observations={A:{},B:{}}
        for(const u of units)for(const k of keys)observations[u][k]=node(u+k).value
        const marked=inputs.some(id=>node(id).value!=='unknown')
        clips[index]=entry(clips[index].worksheet,node('Source').value,time('Start'),time('End'),
          marked?observations:undefined,node('Segment').value.trim()||undefined)
        dirty=true;display();status('Clip updated. The original worksheet stays unchanged.')
      }catch{status('Give each segment a recording name. Use two whole milliseconds in increasing order, up to 24 hours, or clear both times.',true)}
    }
    function move(by){
      if(!discard()||index+by<0||index+by>=clips.length)return
      const [row]=clips.splice(index,1)
      index+=by;clips.splice(index,0,row);dirty=true;display();status('Clip order changed.')
    }
    node('Up').onclick=()=>move(-1)
    node('Down').onclick=()=>move(1)
    node('Remove').onclick=()=>{
      if(!confirm('Remove this clip from the timeline? The original file stays unchanged.'))return
      clips.splice(index,1);index=Math.max(0,Math.min(index,clips.length-1))
      dirty=true;display();status('Clip removed from this timeline.')
    }
    node('Save').onclick=()=>{
      if(pending||!clips.length)return
      download('monotribe-timeline.private.json',build(clips))
      dirty=false;status('Timeline prepared for download. Keep this unencrypted file private.')
    }
    for(const id of ['Open','Import']){
      const input=node(id+'File'),opening=id==='Open'
      node(id).onclick=()=>input.click()
      input.onchange=async()=>{
        const files=Array.from(input.files)
        input.value=''
        if(!files.length||busy()||reading||!(opening?mayClose():discard()))return
        reading=true
        const controls=Array.from($('tribeSync').querySelectorAll('button:enabled,select:enabled,input:enabled'))
        controls.forEach(el=>el.disabled=true)
        let next
        try{
          check(files.length<=(opening?1:limit-clips.length))
          const rows=[]
          for(const file of files){
            check(file.size<=(opening?bytes:65536))
            const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
            if(opening)next=parse(text).clips
            else{
              const data=TribeSync.openFile(text)
              if(data.earlier)rows.push(entry(data.earlier))
              rows.push(entry(data.later))
            }
          }
          if(!opening)next=build([...clips,...rows]).clips
        }catch{status(opening?'Invalid timeline. Nothing changed.':'Choose worksheets with lights or pairs of one kind, up to 16 clips total. Nothing changed.',true)}
        finally{controls.forEach(el=>el.disabled=false);reading=false}
        if(next){
          if(opening)reset(next)
          else{index=clips.length;clips=next;dirty=true;display()}
          status(opening?'Timeline opened. The main worksheet is unchanged.':'Clips appended. Check their order and assign recording ranges.')
        }
      }
    }
    reset()
    return {reset,mayClose,reading:()=>reading}
  }
  return {format,limit,bytes,build,parse,entry,example,review,eventOrder,conflicts,mount}
})()
