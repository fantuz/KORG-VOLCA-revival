// Keep an ordered group of snapshots in this tab, separate from the active draft.
'use strict'
globalThis.StudioSetlist=(()=>{
  const format='volca-revival/set-1',limit=32,maxBytes=32*1024*1024
  const bpm=us=>Number((60000000/us).toFixed(2))
  function time(seconds){
    const tenths=Math.round(seconds*10)
    return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10
  }
  function entry(data){
    const score=Score.clone(Score.upgrade(data))
    const map=Score.timeline(score)
    const tempos=[...new Set(map.events.filter(e=>e.us).map(e=>bpm(e.us)))]
    const meters=map.bars.filter((b,i)=>b.meter!==map.bars[i-1]?.meter).map(b=>b.meter)
    const low=Math.min(...tempos),high=Math.max(...tempos)
    const tempo=low===high?String(low):low+'–'+high
    const cues=map.bars.map(b=>'Bar '+b.bar+' · '+Score.letters[b.scene]+' · '+time(map.secondsAt(b.tick))+
      ' · '+b.meter+' · '+bpm(b.us)+' BPM')
    let bar=0
    for(const event of map.events){
      if(!event.us)continue
      while(map.bars[bar+1]?.tick<=event.tick)bar++
      const offset=event.tick-map.bars[bar].tick
      if(offset)cues[bar]+='  /  +'+offset+' ticks → '+bpm(event.us)+' BPM'
    }
    const path=meters.slice(0,4).join(' → ')+(meters.length>4?' → …':'')
    const summary=tempo+' BPM · '+path+' · '+cues.length+(cues.length===1?' bar':' bars')
    const scenes=map.bars.map(b=>Score.letters[b.scene]).join('')
    return {score,tempos,cues,summary,seconds:map.seconds,low,high,meters,scenes}
  }
  function matches(item,title,tempo){
    return item.score.name.toLowerCase().includes(title.trim().toLowerCase())&&
      (tempo===''||item.tempos.some(t=>Math.round(t)===Number(tempo)))
  }
  function titleOf(name){
    if(typeof name!=='string'||!name.trim()||name.length>64||/[\x00-\x1f\x7f]/.test(name))
      throw Error('Give the set a name of up to 64 characters.')
    return name.trim()
  }
  const isSet=data=>typeof data?.format==='string'&&data.format.startsWith('volca-revival/set-')
  function decode(data){
    if(!isSet(data))throw Error('Choose a .set.json file. Use Add files for individual projects.')
    if(data.format!==format)throw Error('Unsupported set version. Open it with a compatible version of Studio.')
    if(Object.keys(data).length!==3||!Array.isArray(data.projects)||
        !data.projects.length||data.projects.length>limit)throw Error('Choose a Studio set with 1–32 projects.')
    return {title:titleOf(data.title),items:data.projects.map((song,i)=>{
      try{return entry(song)}
      catch{throw Error('Invalid project at song '+(i+1)+'. The list and draft are unchanged.')}
    })}
  }
  // Rebuild the downloadable example without a network dependency in offline Studio.
  function evening(){
    const song=(name,bpm,chain,parts)=>{
      const score=Object.assign(Score.make(true),{name,bpm,chain,chaining:true,master:64})
      score.mix.forEach((m,i)=>{m.mute=!parts.includes(i)})
      return score
    }
    const intro=song('Night Transit',120,'AABCEFGH',[0,1,2,3,12,13,16,17,18,21])
    const cloud=song('Cloud Atlas',100,'ABB',[0,3,4,6,7,8,10,11,12,16])
    cloud.timing=[{bar:1,tick:0,meter:'3/4',us:600000},{bar:1,tick:48,us:400000},
      {bar:2,tick:0,meter:'7/8'},{bar:3,tick:0,meter:'4/4',us:500000}]
    cloud.fx.delay=24;cloud.mix[3].send=46
    cloud.mix[4].pan=-35;cloud.mix[8].pan=35;cloud.mix[0].cutoff=36
    const drive=song('Velvet Drive',132,'EEFFGGHHABCH',[0,2,3,4,7,8,10,11,13,14,15,16,18,19,20,21,22])
    drive.linked=true;drive.fx.drive=14
    for(const rows of drive.scenes){
      rows[16].length=7
      rows[13].steps[12].stutter=96
      rows[22].steps[6].roll='2/1'
    }
    return {format,title:'Evening set',projects:[intro,cloud,drive]}
  }
  function csv(items){
    if(!items.length||items.length>limit)throw Error('Choose 1–32 projects.')
    const field=value=>typeof value==='number'?String(value):'"'+value.replaceAll('"','""')+'"'
    const rows=[['Position','Title','Start (s)','Duration (s)','Min BPM','Max BPM','Meters','Scenes','Bars']]
    let start=0
    for(const [i,{score,seconds,low,high,meters,scenes}] of items.entries()){
      // Keep the only free-text column on one line. A visible label stays in
      // the cell even if a spreadsheet discards quotes on its next export.
      let name=score.name.replace(/[\r\n\u0085\u2028\u2029]/g,' ')
      if(/^[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]*[=+@−-]/u.test(name.normalize('NFKC')))
        name='Title · '+name
      // A bare "4/4" can be read as a date. Keep the full path for changes.
      const path=meters.length===1?meters[0]+' time':meters.join(' → ')
      rows.push([i+1,name,start,seconds,low,high,path,scenes,scenes.length])
      start+=seconds
    }
    return '\uFEFF'+rows.map(row=>row.map(field).join(',')).join('\r\n')+'\r\n'
  }
  function encode(title,items,privateDetails=false,includeAudio=true){
    if(!items.length||items.length>limit)throw Error('Choose 1–32 projects.')
    const projects=items.map(({score})=>{
      const song=includeAudio?score:Score.withoutSamples(score)
      return privateDetails?song:{...song,meta:{artist:'',notes:''}}
    })
    const text=JSON.stringify({format,title:titleOf(title),projects})
    if(new TextEncoder().encode(text).length>maxBytes)throw Error('Set exceeds 32 MiB. Split it into shorter sets.')
    return text
  }
  return {format,limit,maxBytes,entry,matches,encode,decode,time,isSet,evening,csv}
})()

if(typeof document!=='undefined'){
  const list=StudioSetlist,dialog=$('sets')
  dialog.setAttribute('aria-labelledby','setHeading')
  // Only static controls are HTML. All user-supplied labels enter as text.
  dialog.innerHTML=[
    '<button class="close">Close</button><h2 id="setHeading">Set list</h2>',
    '<div class="setTools"><input id="setTitle" aria-label="Set name" maxlength="64" value="Live set">',
    '<button id="setNew">New set</button><button id="setOpen">Open set</button><button id="setSave" class="light">Save set</button>',
    '<button id="setPrint">Print sheet</button><button id="setCsv" title="Download every song in order without artist or notes">Export CSV</button></div>',
    '<input hidden id="setFile" type="file" accept=".json">',
    '<input hidden multiple id="setFiles" type="file" accept=".json">',
    '<div class="setTools setEdit"><button id="setAdd">+ Add current</button>',
    '<button id="setImport">Add files…</button>',
    '<input id="setQuery" type="search" placeholder="Find a title" aria-label="Filter by project title">',
    '<input id="setBpm" type="number" min="40" max="240" placeholder="BPM" aria-label="Filter by a tempo used, rounded to whole BPM"></div>',
    '<div class="setTools"><span id="setCount"></span><button id="setDemo">Try Evening set</button><button id="setCheck">Check routing</button><button id="setNext" hidden></button></div><ol id="setRows"></ol>',
    '<div id="setNotice" role="status"></div>',
    '<details id="setRun" hidden><summary>Rehearse the whole show</summary>',
    '<p>Play the list in order on a separate audio clock, including filtered songs. Scene changes follow each chain. MIDI controls are counted locally. No messages leave Studio.</p>',
    '<input hidden id="showFile" type="file" accept=".json">',
    '<div class="setTools"><button id="showAdd">Queue another set…</button><button id="showClear" hidden>Clear queue</button>',
    '<span id="showList"></span></div>',
    '<div class="setTools"><label><input id="showPrepare" type="checkbox" checked>Prepare opening</label>',
    '<label><input id="showRepeat" type="checkbox">Two passes</label>',
    '<label><input id="showMonitor" type="checkbox">Listen to the mix</label>',
    '<button id="showStart" class="light">Start rehearsal</button><button id="showPause" hidden>Pause</button>',
    '<button id="showSave" disabled>Save report</button></div>',
    '<progress id="showBar" max="1" value="0" aria-label="Show rehearsal progress"></progress>',
    '<div id="showState" role="status">Muted by default. Closing the set list stops rehearsal.</div>',
    '<div id="showSummary"></div>',
    '<p>Extra sets are for rehearsal only. Save set, CSV and print use the first list. Replacing it clears the queue.</p></details>',
    '<details id="showRecords"><summary>Check a saved set and instrument records</summary>',
    '<p>Choose a saved set and the Librarian’s private records together. Add a startup checklist if available. This local review leaves your work unchanged.</p>',
    '<input hidden multiple id="inventoryFiles" type="file" accept=".json">',
    '<div class="setTools"><button id="inventoryOpen">Choose files…</button><button id="inventorySave" hidden>Save startup checklist</button></div>',
    '<div id="inventoryNote" role="status"></div><div id="inventoryRows"></div>',
    '<div id="inventoryDateTools" hidden><label>Observation date <input type="date" id="reviewDate"></label> <button id="saveReview">Save private review</button></div>',
    '<p>Keep the same unit aliases. Compare two dated reviews locally. These show observation status only. An unknown entry leaves earlier evidence unresolved.</p>',
    '<div id="panelObservations"></div>',
    '<button id="openReviews">Compare two reviews…</button><input hidden multiple type="file" id="datedReviews" accept=".json">',
    '<div id="dateNote" role="status"></div><div id="dateRows"></div></details>',
    '<label><input id="setPrivate" type="checkbox">Include artist and project notes in the set file</label>',
    '<p>Save before leaving this tab. Set files contain editable copies of all songs. Printed sheets and CSV omit artist and notes.</p>'
  ].join('')
  const rows=$('setRows'),title=$('setTitle'),query=$('setQuery'),tempo=$('setBpm')
  const print=add(document.body,'article')
  print.id='setSheet'
  const status=text=>$('setNotice').textContent=text
  let items=[],loaded=null,busy=false,generation=0
  let player=null,receipt=null,queue=[]
  function queueView(){
    const songs=queue.reduce((n,q)=>n+q.items.length,items.length)
    $('showList').textContent=queue.length?[title.value,...queue.map(q=>q.title)].join(' → ')+' · '+songs+' songs':''
    $('showClear').hidden=!queue.length
    $('showAdd').disabled=queue.length===3||songs>=list.limit
    $('showStart').disabled=songs>list.limit
    if(songs>list.limit)$('showList').textContent+=' · Clear the queue to stay within 32 songs.'
  }
  $('showAdd').onclick=()=>{if(!busy)$('showFile').click()}
  $('showClear').onclick=()=>{if(!busy){queue=[];resetShow()}}
  $('showFile').onchange=async e=>{
    const file=e.target.files[0],ticket=generation
    e.target.value=''
    if(!file||busy)return
    busy=true
    try{
      if(queue.length>=3||queue.reduce((n,q)=>n+q.bytes,file.size)>list.maxBytes)
        throw Error('Queue up to three more sets totalling 32 MiB.')
      const next=list.decode(JSON.parse(await file.text()))
      if(!dialog.open||ticket!==generation)return
      if(queue.reduce((n,q)=>n+q.items.length,items.length+next.items.length)>list.limit)
        throw Error('Use up to 32 songs across all sets.')
      queue.push({...next,bytes:file.size})
      resetShow()
    }catch(err){if(ticket===generation)$('showState').textContent=err instanceof SyntaxError?'Invalid set. Queue unchanged.':err.message}
    finally{busy=false}
  }
  let inventory
  $('inventoryOpen').onclick=()=>{if(!busy)$('inventoryFiles').click()}
  $('inventoryFiles').onchange=async e=>{
    const files=Array.from(e.target.files),ticket=generation
    e.target.value=''
    if(!files.length||busy)return
    busy=true
    const note=$('inventoryNote'),rows=$('inventoryRows')
    try{
      if(files.length<2||files.length>3||files.some(f=>f.size>list.maxBytes))
        throw Error('Choose two or three files, up to 32 MiB each.')
      const review=PreservationDrill.review(await Promise.all(files.map(async f=>JSON.parse(await f.text()))))
      if(!dialog.open||generation!==ticket)return
      inventory=review
      rows.replaceChildren()
      for(const row of review.units){
        const line=add(rows,'div'),label=add(line,'label',null,row.name+' · Startup')
        const choice=add(label,'select')
        for(const state of Preservation.states)choice.add(new Option(state,state))
        choice.value=row.startup
        choice.onchange=()=>{row.startup=choice.value}
        add(line,'span',null,'Working '+row.working+' · Saved '+row.saved+' · '+row.missing+' unknown · '+row.partial+' partial · '+row.conflicts+' conflicts')
      }
      review.context=PreservationDrill.observationSheet(review)
      review.cycles=PreservationDrill.cycleSheet(review)
      review.passes=PreservationDrill.passSheet(review)
      review.panel=PreservationDrill.panelSheet(review)
      const panel=$('panelObservations')
      panel.replaceChildren()
      for(const [id,positions] of Object.entries(review.panel)){
        const details=add(panel,'details')
        add(details,'summary',null,({bass:'Bass',keys:'Keys',beats:'Beats'})[id]+' · Optional panel observations')
        add(details,'p',null,'For each position, distinguish selection from startup. Mark Controllers recorded only with evidence of the incoming stream, including known silence. Leave unresolved settings unknown.')
        const position=add(add(details,'label',null,'Position '),'select')
        positions.forEach((_,i)=>position.add(new Option('M'+(i+1),i)))
        const controls=add(details,'div')
        position.onchange=()=>{
          const row=positions[+position.value]
          controls.replaceChildren()
          for(const label of PreservationDrill.fieldsFor(id)){
            const choice=add(add(controls,'label',null,label+' '),'select')
            for(const state of Preservation.states)choice.add(new Option(state,state))
            choice.value=row[label]
            choice.onchange=()=>{row[label]=choice.value}
          }
          const context=review.context[id][+position.value]
          add(controls,'p',null,'Optional · Use recording offsets. Quiet means you monitored the input for that interval and observed no incoming traffic.')
          for(const [key,title] of [['firmware','Firmware'],['fromMs','Start ms'],['toMs','End ms']]){
            const field=add(add(controls,'label',null,title+' '),'input')
            field.type=key==='firmware'?'text':'number'
            if(key==='firmware')field.maxLength=6
            else{field.min=0;field.max=86400000}
            field.placeholder='Unknown'
            field.value=context[key]??''
            field.oninput=()=>{context[key]=key==='firmware'?field.value.trim():
              field.validity.badInput?NaN:field.value===''?null:field.valueAsNumber}
          }
          const cycle=review.cycles[id][+position.value]
          add(controls,'p',null,'Use the same recording offsets for one observed cycle. Leave uncertain boundaries blank. A channel describes the monitored notes and controls. MIDI clock is shared.')
          for(const [key,title] of [['channel','Monitored channel'],['startMs','Cycle start ms'],['endMs','Cycle end ms']]){
            const field=add(add(controls,'label',null,title+' '),'input')
            field.type='number'
            field.min=key==='channel'?1:0;field.max=key==='channel'?16:86400000
            field.placeholder='Unknown';field.value=cycle[key]??''
            field.oninput=()=>{cycle[key]=field.validity.badInput?NaN:field.value===''?null:field.valueAsNumber}
          }
          for(const [key,title,options] of [['clock','Clock source',['internal','MIDI','SYNC']],['division','Tempo division',['1/1','1/2','1/4']]]){
            if(key==='division'&&id!=='keys')continue
            const menu=add(add(controls,'label',null,title+' '),'select')
            for(const value of ['unknown',...options])menu.add(new Option(value,value))
            menu.value=cycle[key];menu.onchange=()=>{cycle[key]=menu.value}
          }
          const passes=review.passes[id][+position.value],group=add(controls,'div','cyclePasses')
          add(group,'p',null,'Optional cycle log · Use one recording and channel. Enter up to 16 non-overlapping cycles. Leave gaps unknown unless two adjacent cycles have recorded clock. Measure from the last tick before the boundary to the first at or after it.')
          const list=add(group,'div'),append=add(group,'button',null,'Add observed cycle')
          function paintPasses(){
            list.replaceChildren();append.disabled=passes.length>=16
            passes.forEach((pass,index)=>{
              const box=add(list,'fieldset')
              add(box,'legend',null,'Pass '+(index+1))
              for(const [key,label] of [['startMs','Start ms'],['endMs','End ms']]){
                const f=add(add(box,'label',null,label+' '),'input')
                f.type='number';f.min=0;f.max=86400000
                f.value=pass[key]??''
                f.oninput=()=>{pass[key]=f.valueAsNumber}
              }
              for(const [key,label] of [['notes','Notes/CC'],['pulse','MIDI clock'],['transport','Transport/position']]){
                const menu=add(add(box,'label',null,label+' '),'select')
                for(const value of ['unknown','quiet','active'])menu.add(new Option(value,value))
                menu.value=pass[key];menu.onchange=()=>{pass[key]=menu.value}
              }
              const boundary=add(add(box,'label',null,'At start '),'select','boundaryEvent')
              for(const x of ['unknown','start','continue','stop','position'])boundary.add(new Option(x,x))
              boundary.value=pass.event??'unknown'
              boundary.onchange=()=>{pass.event=boundary.value}
              if(index){
                const interval=add(add(box,'label',null,'Clock interval (ms) '),'input','boundaryGap')
                interval.type='number';interval.min=1;interval.max=86400000
                interval.placeholder='Unknown';interval.value=pass.gapMs??''
                interval.oninput=()=>{pass.gapMs=interval.value===''?null:interval.valueAsNumber}
              }
              add(box,'button',null,'Remove pass').onclick=()=>{passes.splice(index,1);if(passes[index])delete passes[index].gapMs;paintPasses()}
            })
          }
          append.onclick=()=>{
            passes.push({startMs:null,endMs:null,notes:'unknown',pulse:'unknown',transport:'unknown'})
            paintPasses()
          }
          paintPasses()
          const traffic=add(add(controls,'label',null,'Incoming MIDI '),'select')
          for(const state of ['unknown','quiet','active'])traffic.add(new Option(state,state))
          traffic.value=context.input
          traffic.onchange=()=>{context.input=traffic.value}
        }
        position.onchange()
      }
      $('inventorySave').hidden=false
      $('reviewDate').value=''
      $('inventoryDateTools').hidden=false
      note.textContent=review.songs+' songs opened with seven unit records. Startup refers to observed behavior. Physical restore unverified.'
    }catch{if(ticket===generation)note.textContent='Could not verify this selection. Choose a set, private records and optionally a matching startup checklist. Previous review unchanged.'}
    finally{busy=false}
  }
  $('inventorySave').onclick=()=>{if(inventory)download('startup.private.json',PreservationDrill.checklist(inventory))}
  $('saveReview').onclick=()=>{
    if(!inventory||busy)return
    try{
      const dated=PreservationDrill.dated(inventory,$('reviewDate').value)
      download('review-'+dated.date+'.private.json',dated)
    }catch{$('inventoryNote').textContent='Check the date, distinct aliases and firmware (e.g. 1.04). Known traffic requires start and end times in ms, within 24 hours. Check channel 1–16 and non-overlapping cycles. Only covered cycles can report traffic. Active events conflict with a quiet interval.'}
  }
  $('openReviews').onclick=()=>{if(!busy)$('datedReviews').click()}
  $('datedReviews').onchange=async e=>{
    const files=Array.from(e.target.files),ticket=generation
    e.target.value=''
    if(!files.length||busy)return
    busy=true
    const note=$('dateNote')
    try{
      if(files.length!==2||files.some(f=>f.size>32768))throw Error()
      const pair=PreservationDrill.compareDates(...await Promise.all(files.map(async f=>JSON.parse(await f.text()))))
      if(!dialog.open||generation!==ticket)return
      const rows=$('dateRows')
      rows.replaceChildren()
      note.textContent=pair.from+' → '+pair.to+' · Seven matched units. No changes applied.'
      for(const r of pair.rows){
        const row=add(rows,'details')
        const count=r.slots.filter(v=>v!=='recorded').length
        add(row,'summary',null,r.name+' · Working '+r.working+' · Startup '+r.startup+' · '+count+' saved positions to review')
        if(r.panel.length)add(row,'p',null,r.panel.join(' · '))
        add(row,'p',null,r.slots.map((s,i)=>(i+1)+' '+s).join(' · '))
      }
    }catch{if(ticket===generation)note.textContent='Choose two valid private reviews from different dates with matching unit aliases. Previous comparison unchanged.'}
    finally{busy=false}
  }
  function resetShow(){
    queueView()
    receipt=null
    $('showSave').disabled=true
    $('showBar').value=0
    $('showSummary').textContent=''
    $('showState').textContent='Muted by default. Closing the set list stops rehearsal.'
  }
  function lockShow(running){
    busy=running
    for(const el of dialog.querySelectorAll('button,input,select')){
      if(el.matches('.close,#showStart,#showPause,#showSave'))continue
      if(running&&!el.disabled){el.disabled=true;el.dataset.showLock='yes'}
      else if(!running&&el.dataset.showLock){el.disabled=false;delete el.dataset.showLock}
    }
    $('showStart').textContent=running?'Stop':'Start rehearsal'
    $('showPause').hidden=!running
    $('showPause').disabled=false
    $('showPause').textContent='Pause'
  }
  const cancelShow=()=>{
    if(!player)return
    player.stop()
    player=null
    lockShow(false)
    $('showState').textContent='Stopped. The set and draft are unchanged.'
  }
  dialog.addEventListener('close',cancelShow)
  list.interrupt=cancelShow
  window.addEventListener('pagehide',cancelShow)
  $('showRepeat').onchange=resetShow
  $('showPrepare').onchange=resetShow
  $('showSave').onclick=()=>{if(receipt)download('studio-show.json',receipt)}
  $('showPause').onclick=async()=>{
    const session=player
    if(!session)return
    const button=$('showPause'),resume=session.paused||session.state!=='running'
    button.disabled=true
    try{
      if(resume)await session.resume()
      else await session.pause()
      if(player!==session)return
      button.textContent=resume?'Pause':'Resume'
      $('showState').textContent=resume?'Playing · waiting for the next bar':'Paused · resume from this position'
    }catch{if(player===session)cancelShow()}
    finally{if(player===session)button.disabled=false}
  }
  $('showStart').onclick=async()=>{
    if(player)return cancelShow()
    if(busy||!items.length)return
    if(playing||recordPending||recorder?.active||$('play').disabled)
      return status('Stop playback and finish recording before rehearsing.')
    resetShow()
    let session
    const label=$('showState')
    try{
      label.textContent='Preparing the show…'
      const monitor=$('showMonitor').checked
      const sets=[items,...queue.map(q=>q.items)],all=sets.flat()
      session=StudioShow.session(all.map(item=>item.score),{passes:$('showRepeat').checked?2:1,monitor,
        lengths:sets.map(set=>set.length),prepare:$('showPrepare').checked,
        progress:e=>{
          if(session!==player)return
          if(e.state==='interrupted'){
            label.textContent='Audio interrupted. Resume when the output is ready.'
            $('showPause').textContent='Resume'
          }else if(e.state==='playing'){
            $('showBar').max=e.total
            $('showBar').value=e.id
            label.textContent=(monitor?'Listening':'Muted')+' · Pass '+e.pass+' · Set '+e.set+' / '+sets.length+
              ' · Song '+e.localSong+' / '+sets[e.set-1].length+' · '+all[e.song-1].score.name+' · Bar '+e.bar+' · Scene '+e.scene
          }
        }})
      player=session
      lockShow(true)
      const result=await session.run()
      if(player!==session||!result)return
      receipt=result
      $('showSave').disabled=false
      label.textContent=(result.ordered?'Complete':'Check marker order')+' · '+result.markers.length+
        ' / '+result.expected+' bar markers · '+result.changes+' scene changes · '+result.controllers+' CC messages'
      $('showSummary').textContent=result.voices+' voices · '+result.lateVoices+' late · '+result.retimed+
        ' timing resets · Longest gap '+result.maxGapMs+' ms · Max error '+result.maxErrorFrames+
        ' frames · '+result.missing+' missing · '+result.duplicates+' duplicate · Shift '+result.shiftMs+' ms'+
        (result.signal?'':' · No mix signal detected')
    }catch(error){if(!session||session===player)label.textContent=error.message}
    finally{if(session&&session===player){player=null;lockShow(false)}}
  }
  list.scores=()=>items.map(item=>item.score)
  list.dirty=false
  title.oninput=()=>{list.dirty=items.length>0;queueView()}
  const count=()=>items.length+(items.length===1?' song':' songs')+' · '+
    list.time(items.reduce((n,item)=>n+item.seconds,0))+' per pass'
  function clearFilters(){query.value=tempo.value=''}
  function edit(index,delta){
    if(busy)return
    const target=index+delta,item=items[index]
    if(!delta&&!confirm('Remove “'+item.score.name+'” from this set?'))return
    items.splice(index,1)
    if(delta)items.splice(target,0,item)
    list.dirty=items.length>0
    if(loaded===item&&!delta)loaded=null
    resetShow()
    draw()
    const buttons=rows.querySelector('[data-index="'+target+'"] .setButtons')
    const focus=buttons?.querySelector('button:enabled')??$('setAdd')
    focus.focus()
    status(delta?'Moved to position '+(target+1)+'.':'Removed from this set.')
  }
  function load(item){
    if(busy)return
    if(playing||recordPending||recorder?.active||$('play').disabled)
      return status('Stop playback and finish recording before loading a song.')
    const copy=Score.clone(item.score)
    project(copy)
    if(p!==copy)return
    loaded=item
    dialog.close()
    message('Loaded '+copy.name+' from the set. Press Play when ready.')
  }
  function draw(){
    rows.replaceChildren()
    const filtered=query.value.trim()!==''||tempo.value!==''
    let visible=0
    items.forEach((item,i)=>{
      if(!list.matches(item,query.value,tempo.value))return
      visible++
      const row=add(rows,'li')
      row.dataset.index=i
      if(loaded===item)row.setAttribute('aria-current','true')
      const name=item.score.name
      add(row,'b','setNumber',fmt(i+1))
      const info=add(row,'div','setSong')
      add(info,'strong',null,name)
      const detail=add(info,'details')
      add(detail,'summary',null,item.summary)
      detail.ontoggle=()=>{
        if(detail.open&&detail.childElementCount===1)
          for(const cue of item.cues)add(detail,'div',null,cue)
      }
      const controls=add(row,'div','setButtons')
      add(controls,'span','setTime',list.time(item.seconds))
      button(controls,'setLoad','Load','Load '+name,()=>load(item))
      button(controls,'','↑','Move '+name+' up',()=>edit(i,-1)).disabled=filtered||!i
      button(controls,'','↓','Move '+name+' down',()=>edit(i,1)).disabled=filtered||i===items.length-1
      button(controls,'','×','Remove '+name,()=>edit(i,0))
    })
    const current=items.indexOf(loaded),next=items[current+1]
    $('setCount').textContent=(filtered?visible+' shown · ':'')+count()+
      (current>=0?' · Last loaded '+fmt(current+1):'')
    $('setNext').hidden=current<0||!next||filtered
    $('setDemo').hidden=items.length>0
    $('setCheck').hidden=!items.length
    $('setRun').hidden=!items.length
    $('setNext').textContent='Load next · '+fmt(current+2)
    $('setNext').onclick=()=>load(next)
    if(!visible)add(rows,'li','setEmpty',items.length?'No songs match these filters.':
      'Add the current project or choose several .volca.json files.')
    $('setSave').disabled=$('setPrint').disabled=$('setCsv').disabled=!items.length
    $('setAdd').disabled=$('setImport').disabled=items.length===list.limit
  }
  function append(entries){
    if(items.length+entries.length>list.limit)throw Error('Use up to 32 songs per set.')
    items.push(...entries)
    resetShow()
    list.dirty=true
    clearFilters();draw()
    rows.lastElementChild.scrollIntoView({block:'nearest'})
    status('Added '+entries.length+(entries.length===1?' snapshot.':' snapshots.')+' Save the set to keep this order.')
  }
  function show(notice){
    generation++
    clearFilters()
    $('setPrivate').checked=false
    status(notice)
    draw()
    if(!dialog.open)dialog.showModal()
    rows.scrollTop=0
    rows.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
  }
  function openSet(data){
    const next=list.decode(data)
    if(items.length&&!confirm('Replace the set list? Save the current list first to keep it.')){
      status('Current list kept.')
      return false
    }
    items=next.items;title.value=next.title;loaded=null;queue=[]
    resetShow()
    list.dirty=false
    show('Set opened. Choose Load to replace your draft with a song, then press Play.')
    message('Opened '+next.title+'. Your draft is unchanged.')
    return true
  }
  list.open=data=>!busy&&!dialogOpen()&&openSet(data)
  async function read(input,replace){
    const files=Array.from(input.files)
    input.value=''
    if(!files.length||busy)return
    const batch=generation
    busy=true
    status('Reading local files…')
    try{
      if(!replace&&files.length+items.length>list.limit)throw Error('Use up to 32 songs per set.')
      if(files.some(f=>f.size>(replace?list.maxBytes:4194304)))throw Error('Use projects up to 4 MiB and sets up to 32 MiB.')
      // Validate the entire batch before changing the list. Never load a song here.
      if(replace){
        const data=JSON.parse(await files[0].text())
        if(dialog.open&&batch===generation)openSet(data)
      }else{
        const additions=[]
        for(const f of files){
          const data=JSON.parse(await f.text())
          if(list.isSet(data))throw Error('Use Open set for a set list. Add files accepts individual projects.')
          additions.push(list.entry(data))
        }
        if(dialog.open&&batch===generation)append(additions)
      }
    }catch(e){
      status(e instanceof SyntaxError?'Invalid JSON. The list is unchanged.':e.message)
    }finally{busy=false}
  }
  function sheet(){
    print.replaceChildren()
    if(!dialog.open||!items.length)return
    add(print,'h1',null,title.value.trim()||'Live set')
    add(print,'p',null,count()+' · One pass per song · Cue times from each start · 96 ticks per quarter note')
    for(const [i,item] of items.entries()){
      add(print,'h2',null,fmt(i+1)+'   '+item.score.name+'   /   '+list.time(item.seconds))
      for(const cue of item.cues)add(print,'div',null,cue)
    }
  }
  window.addEventListener('beforeprint',sheet)
  window.addEventListener('afterprint',()=>print.replaceChildren())
  $('setPrint').onclick=()=>{sheet();window.print()}
  $('setAdd').onclick=()=>{
    if(!busy)try{append([list.entry(p)])}catch(e){status(e.message)}
  }
  $('setNew').onclick=()=>{
    if(busy||items.length&&!confirm('Clear this set list? Save it first to keep the songs in this order.'))return
    items=[];loaded=null;title.value='Live set';queue=[]
    resetShow()
    list.dirty=false
    $('setPrivate').checked=false
    clearFilters();draw()
    status('New set. Your draft is unchanged.')
    title.select()
  }
  $('setImport').onclick=()=>{if(!busy)$('setFiles').click()}
  $('setOpen').onclick=()=>{if(!busy)$('setFile').click()}
  $('setFiles').onchange=e=>read(e.target,false)
  $('setFile').onchange=e=>read(e.target,true)
  const filename=()=>'Studio-'+(title.value.trim().replace(/[^A-Za-z0-9_-]+/g,'-')||'Set')
  $('setCsv').onclick=()=>{
    if(busy)return
    try{
      download(filename()+'.csv',new Blob([list.csv(items)],{type:'text/csv;charset=utf-8'}))
      status('Exported '+items.length+(items.length===1?' song':' songs')+' in show order. Artist and project notes omitted.')
    }catch(e){status(e.message)}
  }
  $('setSave').onclick=()=>{
    if(busy)return
    chooseAudio('This set',list.scores(),include=>{
      try{
        const text=list.encode(title.value,items,$('setPrivate').checked,include)
        download(filename()+(include?'':'-no-audio')+'.set.json',new Blob([text],{type:'application/json'}))
        if(include)list.dirty=false
        status('Saved all '+items.length+' songs '+($('setPrivate').checked?'with':'without')+' artist and project notes.'+(include?'':' Sample audio omitted.'))
      }catch(e){status(e.message)}
    })
  }
  query.oninput=tempo.oninput=()=>{
    draw()
    status(query.value.trim()||tempo.value?'Clear filters to reorder. Save, print and CSV include every song.':'')
  }
  dialog.querySelector('.close').onclick=()=>dialog.close()
  $('openSets').onclick=()=>show('Load replaces the draft after confirmation. Expand a song’s tempo for bar cues.')
  $('setDemo').onclick=()=>{if(!busy)openSet(list.evening())}
  $('setCheck').onclick=()=>{
    if(busy||!items.length)return
    dialog.close()
    $('midi').click()
    $('checkSet').click()
    $('checkSet').focus()
    $('checkSet').scrollIntoView({block:'center'})
  }
  if(location.hash==='#evening')list.open(list.evening())
  if(location.hash==='#glass')list.open({format:list.format,title:'Glass Arcade',projects:[Score.glass()]})
  if(location.hash==='#prism')list.open({format:list.format,title:'Prism Circuit',projects:[Score.prism()]})
  if(location.hash==='#ribbon')list.open({format:list.format,title:'Ribbon Relay',projects:[TribeStudio.ribbonDemo()]})
}
