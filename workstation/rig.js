// Additional destinations are session-only. A check never opens a port.
'use strict'
globalThis.StudioRig=(()=>{
  const rows=[]
  let scan=null,trial=null,receipt=null
  function invalidate(){
    scan?.abort()
    plans.invalidate()
    $('rigStatus').textContent=''
    $('rigResults').hidden=true
    $('rigResults').replaceChildren()
  }
  // Offline cable choices are local to this review. Never pass them to
  // extra(), settingsChanged() or the live port plan.
  const cables=document.createElement('details')
  cables.id='rigCables'
  $('extraOutputs').after(cables)
  add(cables,'summary',null,'Rehearse shared cables offline')
  add(cables,'p',null,'Give unassigned outputs the same cable number to check for collisions. A selected MIDI port takes precedence. These choices only affect checks.')
  const cableFields=add(cables,'div','extraFields'),choices=new WeakMap()
  const proposedPorts=()=>[$('midiOut'),...rows.map(r=>r.port)]
  function drawCables(){
    cableFields.replaceChildren()
    const ports=proposedPorts()
    for(const [i,port] of ports.entries()){
      const label=add(cableFields,'label',null,'Output '+(i+1))
      const field=add(label,'select','rigCable')
      field.add(new Option(port.value?'Uses MIDI port':'Unassigned',''))
      const previous=choices.get(port)||0
      for(let n=1;n<=Math.max(ports.length,previous);n++)field.add(new Option('Cable '+n,n))
      field.disabled=!!port.value
      if(!port.value&&previous)field.value=String(previous)
      field.onchange=()=>{choices.set(port,+field.value);invalidate()}
    }
  }
  cables.oninput=cables.onchange=e=>e.stopPropagation()
  cables.ontoggle=()=>{if(cables.open)drawCables()}
  $('routes').addEventListener('change',e=>{
    if(cables.open&&proposedPorts().includes(e.target))drawCables()
  })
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
    if(cables.open)drawCables()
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
    const row={port,title,remove,read(review=false){
      if(!review&&!notes.checked&&!clock.checked)throw Error(title.textContent+' needs Notes or Clock. Remove it to skip it.')
      const config=notes.checked?MidiDevices.prepare({id:profile.value,track:+source.value,channel:+channel.value,
        transpose:shift.valueAsNumber,velocity:fixed.valueAsNumber}):null
      return {id:port.value,config,notes:notes.checked,clock:clock.checked}
    }}
    function renumber(){
      rows.forEach((r,i)=>{
        r.title.textContent='Output '+(i+2)
        r.remove.setAttribute('aria-label','Remove output '+(i+2))
      })
      if(cables.open)drawCables()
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
  const plans=(()=>{
    const panel=document.createElement('details')
    panel.id='rigPlan'
    $('scanHint').after(panel)
    const title=add(panel,'summary',null,'Routing plan')
    add(panel,'p',null,'Check a song or set, then save the proposed outputs. A reference compares both plans on the same music. No settings are applied.')
    const bar=add(panel,'div','actions')
    const save=add(bar,'button',null,'Save plan'),hold=add(bar,'button',null,'Use as reference')
    const open=add(bar,'button',null,'Open plan'),clear=add(bar,'button',null,'Clear reference')
    const report=add(bar,'button',null,'Save changes')
    report.id='saveRouteChanges'
    save.id='saveRoutePlan';hold.id='holdRoutePlan';open.id='openRoutePlan';clear.id='clearRoutePlan'
    const file=add(panel,'input')
    Object.assign(file,{type:'file',id:'routePlanFile',hidden:true,accept:'.json'})
    // Choosing a local file must not notify the live input/change handlers.
    panel.oninput=panel.onchange=e=>e.stopPropagation()
    const status=add(panel,'output')
    status.id='rigPlanStatus';status.setAttribute('role','status')
    const saved=add(panel,'details'),diff=add(panel,'div')
    diff.id='rigPlanDiff'
    add(panel,'p',null,'Port groups show shared outputs only. Names, identifiers, songs and permission states stay out of the file. A reference lasts until cleared or reloaded.')
    add(panel,'p',null,'Save changes includes changed output settings and anonymous totals from both checks. Open plan accepts plans only.')
    let reference=null,last=null,read=0
    function buttons(){
      hold.disabled=save.disabled=!last
      report.disabled=!last?.changes||!!scan
      open.disabled=!!scan
      clear.disabled=!!scan||!reference
      saved.hidden=!reference
      title.textContent='Routing plan'+(reference?' · reference loaded':'')
    }
    function invalidate(){
      read++;last=null;diff.replaceChildren()
      status.textContent=reference?'Check a song or set to compare this reference.':'Check a song or set to save a plan.'
      buttons()
    }
    function describe(output){
      if(!output)return 'No output'
      const {group,cable,clock,profile,channels}=output
      const fields=[group?'Port group '+group:cable?'Cable '+cable:'Unassigned']
      if(profile){
        fields.push(MidiDevices.profiles.find(d=>d.id===profile.id).label)
        if(profile.track!==null)fields.push(nameOf(profile.track))
        if(profile.channel)fields.push('Ch '+profile.channel)
        if(profile.transpose)fields.push('transpose '+profile.transpose)
        if(profile.velocity)fields.push('fixed velocity '+profile.velocity)
      }else if(channels)fields.push('Studio channels '+channels.join(', '))
      else fields.push('notes off')
      if(clock)fields.push('clock')
      return fields.join(' · ')
    }
    const settings=p=>(p.follow?'Follow input clock':p.outputs[0].clock?'Send clock':'Internal clock')+
      ' · Studio CCs '+(p.controls?'on':'off')
    function replace(plan){
      read++;reference=plan
      if(last)last.changes=null
      saved.replaceChildren()
      diff.replaceChildren()
      buttons()
      if(!plan){
        status.textContent='Reference cleared.'
        return
      }
      add(saved,'summary',null,'Reference outputs · '+plan.outputs.length)
      add(saved,'p',null,settings(plan))
      plan.outputs.forEach((output,i)=>add(saved,'p',null,'Out '+(i+1)+' · '+describe(output)))
      if(last)check(last.set)
      else status.textContent='Reference ready. Check a song or set to compare.'
    }
    function pair(out,label,a,b){
      const line=add(out,'div','rigPair')
      add(line,'strong',null,label)
      add(line,'span',null,'Reference · '+a)
      add(line,'span',null,'Proposed · '+b)
    }
    const count=(n,label)=>n+' '+label+(n===1?'':'s')
    function forecast(result,i){
      const {notes,dropped,filtered,muted}=result.songs[i],d=result.review.songs[i]
      const warnings=d.overlaps.filter(o=>o.active.length||o.clock).length
      return [count(notes,'note'),dropped+' dropped',filtered+' filtered',muted+' muted',
        count(d.lanes.filter(l=>l.status==='ready').length,'eligible CC'),count(d.carry.length,'held CC'),
        count(warnings,'active conflict')].join(' · ')
    }
    function compare(songs,{reference,proposed,changed,same,before,after}){
      status.textContent=same?'Same output plan. Physical ports are not identified.':'Output plan changed.'
      if(same)return
      if(settings(reference)!==settings(proposed))pair(diff,'Transport and CCs',settings(reference),settings(proposed))
      for(const i of changed)pair(diff,'Out '+i,describe(reference.outputs[i-1]),describe(proposed.outputs[i-1]))
      const totals=r=>[count(r.notes,'note'),count(r.conflicts.length,'conflict'),count(r.review.carry,'possible held CC')].join(' · ')
      pair(diff,'One pass over the same music',totals(before),totals(after))
      const list=add(diff,'details')
      add(list,'summary',null,'Song forecasts · '+songs.length)
      for(const [i,s] of songs.entries())pair(list,'Song '+(i+1)+' · '+s.name,forecast(before,i),forecast(after,i))
    }
    function checked(set,songs,routes,options,comparison){
      try{
        last={set,plan:comparison?.proposed??StudioPreflight.routePlan(routes,options),
          changes:comparison&&!comparison.same?StudioPreflight.planChanges(comparison):null}
        if(comparison)compare(songs,comparison)
        else status.textContent='Ready to save or compare.'
      }catch(e){status.textContent=e.message}
      buttons()
    }
    hold.onclick=()=>{if(last)replace(last.plan)}
    clear.onclick=()=>replace(null)
    save.onclick=()=>{if(last)download('Studio-routing-plan.json',last.plan)}
    report.onclick=()=>{if(last?.changes&&!scan)download('Studio-routing-changes.json',last.changes)}
    open.onclick=()=>file.click()
    file.onchange=async()=>{
      const chosen=file.files[0]
      file.value=''
      if(!chosen||scan)return
      const revision=++read
      try{
        if(!chosen.size||chosen.size>StudioPreflight.planLimit)throw Error()
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await chosen.arrayBuffer())
        if(revision===read)replace(StudioPreflight.parsePlan(text))
      }catch{
        if(revision===read)status.textContent='Invalid plan. Choose Studio routing JSON up to 64 KiB. Reference unchanged.'
      }
    }
    invalidate()
    return {invalidate,checked,buttons,get reference(){return reference}}
  })()
  function drawReview(out,songs,result){
    const review=add(out,'div'),{lanes,ready,carry}=result.review
    review.id='rigReview'
    const reasons={outside:'outside song',muted:'muted or soloed out','notes-off':'Output 1 notes off',
      profile:'instrument profile','cc-off':'Studio CCs off',ready:'if armed'}
    if(lanes){
      add(review,'p','routeCheck',ready+' of '+lanes+' saved CC lanes eligible · '+carry+' possible held value'+(carry===1?'':'s'))
      add(review,'p',null,'Forecast from the start of each song. Send all lanes requires separate arming after each load. Checks never arm it.')
    }
    for(const [i,detail] of result.review.songs.entries()){
      const song=result.songs[i],box=add(review,'details','rigSong')
      const flags=[]
      if(detail.inactive.length)flags.push('no notes on Out '+detail.inactive.join(', '))
      if(detail.carry.length)flags.push('check held CCs')
      if(detail.overlaps.some(o=>o.active.length))flags.push('active overlap')
      if(detail.lanes.length)flags.push(detail.lanes.length+' CC lane'+(detail.lanes.length===1?'':'s'))
      if(detail.lanes.some(l=>l.late))flags.push('late first CC')
      add(box,'summary',null,[result.lines[i],songs[i].name,...flags].join(' · '))
      const line=(text,warning)=>add(box,'p',warning?'rigWarning':null,text)
      for(const {a,b,active,reserved,clock} of detail.overlaps){
        const fields=[active.length?'both use Ch '+active.join(', '):'',
          reserved.length?'reserved on both · Ch '+reserved.join(', '):'',clock?'duplicate clock':'']
        line('Out '+a+' + '+b+' · '+fields.filter(Boolean).join(' · '),true)
      }
      for(const [key,label] of [['routed','Routed'],['filtered','No matching output'],['muted','Muted or soloed out'],['dropped','Out of range']]){
        const parts=song.parts[key]
        if(parts.length)line(label+' · '+parts.map(nameOf).join(', '),key==='dropped')
      }
      if(!song.notes&&!song.filtered&&!song.muted&&!song.dropped)line('No sequenced notes.')
      for(const {wire,cc} of detail.controllers)
        line('Out 1 Ch '+wire+' · Mix CCs before lane overrides · '+cc.join(', '))
      for(const {from,wire,cc} of detail.carry)
        line('Ch '+wire+' CC '+cc+' may hold its value from song '+from+'. Set an initial value before the first note.',true)
      for(const lane of detail.lanes){
        const {channel,wire,cc,count,skipped,status,late,overrides}=lane
        const fields=['Studio '+channel+(wire?' → Out 1 Ch '+wire:''),'CC '+cc,reasons[status],
          count+' point'+(count===1?'':'s'),skipped?skipped+' past end':'',
          overrides?'replaces mix CC when armed':'',late?'first point after first note':'']
        line(fields.filter(Boolean).join(' · '),late||status!=='ready')
      }
    }
  }
  async function check(set){
    invalidate()
    if(playing||recordPending||recorder?.active||$('play').disabled||trial){
      $('rigStatus').textContent='Stop playback, recording and timing tests before checking a set.'
      return
    }
    const job=scan=new AbortController()
    plans.buttons()
    $('cancelScan').hidden=false
    try{
      const songs=set?StudioSetlist.scores():[p]
      if(!songs.length)throw Error('Open or create a set list first. Check song works on the editor alone.')
      const notes=$('sendNotes').checked,controls=$('sendCC').checked
      const remap=LiveMidi.validateChannels(channels.map(el=>+el.value))
      const proposals=[{id:$('midiOut').value,config:notes?deviceChoice():null,notes,
        channels:remap,clock:$('sync').value==='send'},...rows.map(row=>row.read(true))]
      for(const [i,port] of proposedPorts().entries()){
        const r=proposals[i]
        r.available=ports.access?.outputs.get(r.id)?.state==='connected'
        if(!r.id)r.cable=choices.get(port)
      }
      $('rigStatus').textContent='Checking '+songs.length+' song(s)…'
      const options={signal:job.signal,controls,follow:$('sync').value==='follow'}
      const comparison=plans.reference?await StudioPreflight.comparePlan(songs,plans.reference,proposals,options):null
      const result=comparison?.after??await StudioPreflight.routing(songs,proposals,options)
      if(job.signal.aborted)return
      plans.checked(set,songs,proposals,options,comparison)
      if(!proposals.some(r=>r.notes||r.clock))
        result.issues.push('All outputs are off. Enable notes or clock to preview a route without ports.')
      for(const row of result.routes.slice(1))if(!row.notes&&!row.clock)
        result.issues.push('Output '+row.index+' needs Notes or Clock. Remove it to skip it.')
      if(controls&&!notes)result.issues.push('Enable note output before adding controllers.')
      if(($('receiveCC').checked||$('programs').checked)&&!$('midiIn').value)
        result.issues.push('Select an input for controller or program messages.')
      if($('sync').value==='follow'&&proposals.some(r=>r.clock))result.issues.push('Switch to internal timing before sending MIDI clock.')
      if($('sync').value==='follow'&&!$('midiIn').value)result.issues.push('Choose an input to follow its clock.')
      $('rigStatus').textContent=result.summary+' · '+(result.issues.length?'Review output settings':'No output conflicts')
      const out=$('rigResults')
      out.hidden=false
      for(const issue of result.issues)add(out,'p','routeIssue',issue)
      for(const row of result.routes){
        const cable=proposals[row.index-1].cable
        const fields=[row.channels.length?'Ch '+row.channels.join(', '):'',row.clock?'clock':'',
          row.missing?'no port':'',!row.notes&&!row.clock?'off':cable?'rehearsal cable '+cable:'']
        add(out,'div','routeCheck','Output '+row.index+' · '+fields.filter(Boolean).join(' · '))
      }
      drawReview(out,songs,result)
      out.scrollTop=0
    }catch(e){if(!job.signal.aborted)$('rigStatus').textContent=e.message}
    finally{if(job===scan){scan=null;plans.buttons();$('cancelScan').hidden=true}}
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
    if(preparingTake){out.textContent='Finish or cancel recording preparation first.';return}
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
