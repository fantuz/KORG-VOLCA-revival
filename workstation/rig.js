// Additional destinations are session-only. A check never opens a port.
'use strict'
globalThis.StudioRig=(()=>{
  const rows=[]
  let scan=null,trial=null,receipt=null
  function invalidate(){
    scan?.abort()
    $('rigStatus').textContent=''
    $('rigResults').hidden=true
    $('rigResults').replaceChildren()
  }
  function portsFor(select){
    const previous=select.value
    select.replaceChildren(new Option('Off',''))
    if(ports.access)for(const port of ports.access.outputs.values()){
      if(port.state==='connected')select.add(new Option(port.name||port.id,port.id))
    }
    select.disabled=!ports.access
    select.value=previous
    if(select.selectedIndex===-1)select.selectedIndex=0
  }
  function refresh(){
    invalidate()
    for(const row of rows)portsFor(row.port)
  }
  function addRow(){
    const root=add($('extraOutputs'),'fieldset','extraOut')
    const title=add(root,'legend')
    const grid=add(root,'div','extraFields')
    const input=(text,key,tag='select')=>add(add(grid,'label',null,text),tag,key)
    const port=input('Port','port'),profile=input('Send to','profile'),source=input('Part','sourcePart')
    const channel=input('Channel','channel'),shift=input('Transpose','shift','input'),fixed=input('Velocity','fixed','input')
    portsFor(port)
    for(const d of MidiDevices.profiles)profile.add(new Option(d.label,d.id))
    for(let ch=1;ch<=16;ch++)channel.add(new Option(ch,ch))
    Object.assign(shift,{type:'number',value:'0',min:-24,max:24})
    Object.assign(fixed,{type:'number',value:'0',min:0,max:127,title:'0 follows the pattern'})
    const bar=add(root,'div','actions')
    function toggle(label,cls,checked){
      const el=add(bar,'label')
      const input=add(el,'input',cls)
      input.type='checkbox';input.checked=checked;el.append(label)
      return input
    }
    const notes=toggle('Notes','notesOut',true),clock=toggle('Clock','clockOut',false)
    const remove=add(bar,'button','removeOut','Remove')
    const hint=add(root,'small')
    function update(e){
      const d=MidiDevices.profiles.find(d=>d.id===profile.value),before=e?.target===profile?'':source.value
      source.replaceChildren()
      if(d.tracks){
        for(const i of d.tracks)source.add(new Option(nameOf(i).replace('Volca ',''),i))
        source.value=before!==''&&d.tracks.includes(+before)?before:String(d.defaultTrack??3)
      }
      for(const [field,on] of [[profile,true],[source,d.tracks],[channel,d.channel],[shift,d.transpose],[fixed,d.velocity]])
        field.parentElement.hidden=field.disabled=!notes.checked||!on
      hint.textContent=notes.checked?d.hint+(d.velocity?' Velocity 0 follows the part.':''):'Clock and transport only.'
    }
    profile.onchange=notes.onchange=update
    const row={port,title,remove,read(){
      if(!notes.checked&&!clock.checked)throw Error(title.textContent+' needs Notes or Clock. Remove it to skip it.')
      const config=notes.checked?MidiDevices.prepare({id:profile.value,track:+source.value,channel:+channel.value,
        transpose:shift.valueAsNumber,velocity:fixed.valueAsNumber}):null
      return {id:port.value,config,notes:notes.checked,clock:clock.checked}
    }}
    function renumber(){
      rows.forEach((r,i)=>{
        r.title.textContent='Output '+(i+2)
        r.remove.setAttribute('aria-label','Remove output '+(i+2))
      })
      settingsChanged()
    }
    remove.onclick=()=>{
      rows.splice(rows.indexOf(row),1);root.remove();renumber()
      $('addOutput').focus()
    }
    rows.push(row)
    update();renumber()
    ;(port.disabled?profile:port).focus()
  }
  function extra(){return rows.map(r=>r.read())}
  async function check(set){
    invalidate()
    if(playing||recordPending||recorder?.active||$('play').disabled||trial){
      $('rigStatus').textContent='Stop playback, recording and timing tests before checking a set.'
      return
    }
    const job=scan=new AbortController()
    $('cancelScan').hidden=false
    try{
      const songs=set?StudioSetlist.scores():[p]
      if(!songs.length)throw Error('Open or create a set list first. Check song works on the editor alone.')
      const notes=$('sendNotes').checked
      const proposals=[{id:$('midiOut').value,config:notes?deviceChoice():null,notes,
        channels:channels.map(el=>+el.value),clock:$('sync').value==='send'},...extra()]
      if(!proposals.some(r=>r.notes||r.clock))throw Error('Enable notes or clock for a proposed output first. You can check without ports.')
      for(const r of proposals)r.available=ports.access?.outputs.get(r.id)?.state==='connected'
      $('rigStatus').textContent='Checking '+songs.length+' song(s)…'
      const result=await StudioPreflight.check(songs,proposals,{signal:job.signal})
      if(job.signal.aborted)return
      if($('sync').value==='follow'&&proposals.some(r=>r.clock))result.issues.push('Switch to internal timing before sending MIDI clock.')
      if($('sync').value==='follow'&&!$('midiIn').value)result.issues.push('Choose an input to follow its clock.')
      $('rigStatus').textContent=result.summary+' · '+(result.issues.length?'Review output settings':'No output conflicts')
      const out=$('rigResults')
      out.hidden=false
      for(const issue of result.issues)add(out,'p','routeIssue',issue)
      for(const row of result.routes)if(row.notes||row.clock)
        add(out,'div','routeCheck','Output '+row.index+' · '+[row.channels.length?'Ch '+row.channels.join(', '):'',row.clock?'clock':'',row.missing?'no port':''].filter(Boolean).join(' · '))
      for(const line of result.lines)add(out,'p',null,line)
      out.scrollTop=0
    }catch(e){if(!job.signal.aborted)$('rigStatus').textContent=e.message}
    finally{if(job===scan){scan=null;$('cancelScan').hidden=true}}
  }
  $('checkSong').onclick=()=>check(false)
  $('checkSet').onclick=()=>check(true)
  $('cancelScan').onclick=invalidate
  $('addOutput').onclick=addRow
  function repeatedTiming(reports,alternate){
    const title={reference:'Reference',dense:'Dense',sustained:'Sustained'}[reports[0].workload]
    const lines=[title+' · '+reports.length+' pairs']
    for(const mode of ['balanced',alternate]){
      const takes=reports.map(r=>r[mode])
      const good=takes.filter(r=>r.status==='ok')
      const measured=takes.filter(r=>Number.isFinite(r.steps))
      const sum=key=>measured.reduce((n,r)=>n+r[key],0)
      const fields=[mode[0].toUpperCase()+mode.slice(1),good.length+'/'+takes.length+' complete']
      if(good.length)fields.push(Math.max(...good.map(r=>r.maxResidualMs))+' ms worst deviation')
      if(measured.length)fields.push(sum('late')+'/'+sum('steps')+' late steps',sum('restarts')+' restart'+(sum('restarts')===1?'':'s'))
      const problems=new Set(takes.filter(r=>r.status!=='ok').map(r=>r.reason))
      const warning=StudioBenchmark.traceWarning?.(takes.map(t=>t.traceCheck))??''
      lines.push([...fields,...problems].join(' · ')+warning)
    }
    return lines.join('\n')
  }
  $('io').addEventListener('close',()=>{invalidate();trial?.abort()})
  window.addEventListener('pagehide',()=>trial?.abort())
  $('cancelTiming').onclick=()=>trial?.abort()
  $('saveTiming').onclick=()=>{
    if(receipt)download(Array.isArray(receipt)?'Studio-timing-'+receipt.length+'.json':'Studio-timing.json',receipt)
  }
  $('timingLoad').onchange=()=>{
    const seconds=$('timingLoad').value==='sustained'?17:6
    for(const option of $('timingRuns').options){
      const count=Number(option.value)
      option.textContent=count+' pair'+(count===1?'':'s')+' · ~'+seconds*count+' s'
    }
  }
  $('runTiming').onclick=async()=>{
    const out=$('benchResult')
    if(trial)return
    if(playing||recordPending||recorder?.active||ports.input||ports.output||ports.opening||testController||$('play').disabled){
      out.textContent='Stop playback and recording, finish loopback and disconnect MIDI first.'
      return
    }
    invalidate()
    receipt=null
    trial=new AbortController()
    const dense=$('timingLoad').value==='dense',alternate=$('timingPair').value
    const sustained=$('timingLoad').value==='sustained'
    const runs=Number($('timingRuns').value),count=[3,4].includes(runs)?runs:1
    const locks=['grant','connect','probe','runTiming','checkSong','checkSet','timingLoad','timingPair','timingRuns'].map($)
    const before=locks.map(el=>el.disabled)
    for(const el of locks)el.disabled=true
    StudioTimingCompare.busy(true)
    $('saveTiming').hidden=true;$('cancelTiming').hidden=false
    try{
      const edition=$('edition').textContent.trim(),reports=[]
      for(let i=1;i<=count;i++){
        const first=i%2?'balanced':alternate
        out.textContent=(count===1?'Running two silent takes':'Pair '+i+' of '+count)+'. Keep Studio in the foreground…'
        const report=await StudioBenchmark.run({signal:trial.signal,dense,sustained,alternate,first})
        if(trial.signal.aborted){out.textContent='Timing check cancelled.';return}
        reports.push({edition,...report})
      }
      receipt=count===1?reports[0]:reports.map((report,i)=>({run:i+1,...report}))
      StudioTimingCompare.offer(receipt)
      out.textContent=count===1?StudioBenchmark.describe(receipt):repeatedTiming(reports,alternate)
      $('saveTiming').hidden=false
    }catch(e){out.textContent=e.message}
    finally{
      trial=null
      locks.forEach((el,i)=>el.disabled=before[i])
      StudioTimingCompare.busy(false)
      $('cancelTiming').hidden=true
    }
  }
  return {refresh,invalidate,extra}
})()
