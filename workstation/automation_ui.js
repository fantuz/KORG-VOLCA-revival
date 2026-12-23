// The lane data travels with the song. Recording and sending are local arms
// that expire on Stop, Pause, Panic, route replacement or project changes.
'use strict'
globalThis.StudioAutomation=(()=>{
  const A=CCAutomation,root=$('ccEditor')
  root.innerHTML=`
    <div class="actions">
      <h2 id="ccHead" tabindex="-1">MIDI automation</h2>
      <button id="ccImport">Import MIDI CCs</button>
      <input id="ccFile" type="file" accept=".mid,.midi,audio/midi" hidden>
    </div>
    <p id="ccFileInfo" role="status" hidden></p>
    <section id="ccReview" aria-label="Review MIDI controller import" hidden>
      <p id="ccSource"></p>
      <p>Only controller lanes change. Check hardware mappings before sending. Studio labels CC 74 as cutoff, but instruments differ.</p>
      <div class="actions">
        <label>Start at <select id="ccStart"></select></label>
        <button id="ccCurves">Select new curves</button><button id="ccNone">Skip all</button>
      </div>
      <p>Select new curves to add changing values on unused lanes. Merge keeps other ticks. Replace clears the entire destination lane first.</p>
      <div id="ccPager" class="actions">
        <button id="ccPrevPage">Previous</button><span id="ccPage"></span><button id="ccNextPage">Next</button>
      </div>
      <div id="ccRows"></div>
      <div id="ccTotals" role="status"></div>
      <div class="actions">
        <button id="ccApply" class="light" disabled>Apply import</button><button id="ccCancel">Cancel</button>
      </div>
    </section>
    <div id="ccWorkspace">
    <div class="actions">
      <label>Studio channel <select id="ccChannel"></select></label>
      <label>Controller <select id="ccNumber"></select></label>
      <label>Saved lanes <select id="ccLanes"></select></label>
    </div>
    <div class="actions">
      <label>View <select id="ccView"></select></label>
      <span id="ccSummary"></span>
    </div>
    <div class="ccTimeline">
      <canvas id="ccPlot" tabindex="0" aria-label="Controller lane" aria-describedby="ccHelp"></canvas>
      <i id="ccHeadLine" hidden></i>
    </div>
    <div class="actions" id="ccPointTools">
      <button id="ccBack" aria-label="Previous point">‹</button>
      <button id="ccNext" aria-label="Next point">›</button>
      <label>Tick <input id="ccTick" type="number" min="0" step="0.001" value="0"></label>
      <label>Value <input id="ccValue" type="number" min="0" max="127" value="64"></label>
      <button id="ccAdd">Add / replace</button><button id="ccMove">Move</button>
      <button id="ccDelete">Delete</button><button id="ccClear">Clear lane</button>
    </div>
    <p id="ccHelp">Tap to add or drag to move. On the graph, use ← → to select, ↑ ↓ to adjust, Delete to remove. One quarter note is 96 ticks. Stop to edit.</p>
    <div class="actions" id="ccNormal">
      <button id="ccArm" aria-pressed="false">Record lane</button>
      <button id="ccSend" aria-pressed="false">Send all lanes</button>
      <button id="ccPlay" class="light">Play</button><button id="ccStop">Stop</button>
      <button id="ccCompare">Compare takes</button>
      <button id="ccThin" title="Select a lane with at least three points in this view">Thin points</button>
    </div>
    <p id="ccRoute"></p>
    <p id="ccInfo" role="status"></p>
    <section id="ccPair" hidden aria-label="Compare automation takes">
     <div id="ccTakeEdit">
      <div class="actions">
        <button id="ccTakeA" aria-pressed="false">A</button>
        <button id="ccTakeB" aria-pressed="false">B</button>
        <span id="ccTakeDiff"></span>
      </div>
      <p id="ccTakeHelp"></p>
      <div class="actions">
        <button id="ccListenTake">Listen locally</button>
        <button id="ccRecordTake" aria-pressed="false">Record take</button>
        <button id="ccStopTake" disabled>Stop</button>
      </div>
      <div class="actions">
        <button id="ccMerge">Merge a range</button>
        <button id="ccKeepTake" class="light">Keep take</button>
        <button id="ccDiscardTakes">Discard both</button>
      </div>
      <p>Keep replaces this whole lane as one edit. Closing MIDI discards both temporary copies.</p>
     </div>
     <div id="ccMergePanel" hidden>
      <div class="actions">
        <strong id="ccMergeSource"></strong>
        <label>Outside the range <select id="ccMergeBase">
          <option value="other">Other take</option>
          <option value="original">Original lane</option>
        </select></label>
      </div>
      <div class="actions">
        <label>From tick <input type="number" id="ccMergeFrom" step="0.001"></label>
        <label>Until tick <input type="number" id="ccMergeTo" step="0.001"></label>
        <button id="ccMergeView">Use view</button>
      </div>
      <p id="ccMergeInfo" role="status"></p>
      <p id="ccMergeEdges"></p>
      <p id="ccMergeWarning"></p>
      <div class="actions">
        <button id="ccMergeListen">Listen to merge</button>
        <button id="ccMergeStop" disabled>Stop</button>
        <button id="ccMergeCancel">Back to takes</button>
        <button id="ccMergeKeep" class="light">Keep merged lane</button>
      </div>
     </div>
     <div id="ccThinPanel" hidden>
      <div class="actions">
        <label id="ccThinScopeLabel">Apply to <select id="ccThinScope">
          <option value="current">Current lane</option>
          <option value="chosen">Current + selected</option>
          <option value="all">All saved lanes</option>
        </select></label>
        <label>Maximum error <input id="ccThinLimit" type="number" min="0" max="127" step="1" value="0" aria-describedby="ccThinHelp"></label>
        <span>CC units · 0–127</span>
      </div>
      <div id="ccThinChoices" class="actions" hidden></div>
      <p id="ccThinInfo" role="status"></p>
      <div id="ccThinRows" hidden></div>
      <p id="ccThinHelp">Zero removes only repeated values. The first and last points in this view stay in place. Keep repeated messages if your receiver uses them as triggers.</p>
      <div class="actions">
        <button id="ccThinOriginal">Listen to original</button>
        <button id="ccThinListen">Listen to preview</button>
        <button id="ccThinStop" disabled>Stop</button>
      </div>
      <div class="actions">
        <button id="ccThinCancel">Cancel</button>
        <button id="ccThinKeep" class="light">Apply thinning</button>
      </div>
     </div>
     <progress id="ccTakeProgress" aria-label="Take progress" hidden></progress>
     <p id="ccTakeInfo" role="status"></p>
    </section>
    <details id="ccAudition">
      <summary>Map &amp; audition · Bass and Keys</summary>
      <p id="ccMeanings"></p>
      <div class="actions">
        <label>Instrument <select id="ccProfile"><option value="bass">volca bass</option><option value="keys">volca keys</option></select></label>
        <label>Preview CC <select id="ccTarget"></select></label>
      </div>
      <p id="ccMapping"></p>
      <details id="ccPresets">
        <summary>Preview presets</summary>
        <div class="actions">
          <label>Name <input id="ccPresetName" maxlength="40" autocomplete="off" placeholder="Keys sweep"></label>
          <button id="ccPresetSave">Save preset</button>
        </div>
        <div class="actions">
          <label>Saved <select id="ccPresetList"></select></label>
          <button id="ccPresetRecall">Recall</button>
          <button id="ccPresetRemove">Delete</button>
        </div>
        <p id="ccPresetDetail"></p>
        <div class="actions">
          <button id="ccPresetExport">Export presets</button>
          <button id="ccPresetImport">Import presets</button>
          <input type="file" accept=".json,application/json" id="ccPresetFile" hidden>
        </div>
        <p>Stored here in this profile. Recall selects a Studio channel, CC and preview destination. MIDI stays disarmed. Import skips existing names.</p>
        <p id="ccPresetInfo" role="status"></p>
      </details>
      <div class="actions">
        <label>From tick <input id="ccFrom" type="number" min="0" step="0.001"></label>
        <label>Until tick <input id="ccTo" type="number" min="0.001" step="0.001"></label>
        <button id="ccUseView">Use view</button>
      </div>
      <p id="ccRange"></p>
      <div class="actions">
        <button id="ccListen" class="light">Listen locally</button>
        <button id="ccArmRange" aria-pressed="false">Arm MIDI range</button>
        <button id="ccPlayRange" disabled>Send range once</button>
        <button id="ccStopRange" disabled>Stop range</button>
      </div>
      <progress id="ccProgress" aria-label="Range progress" hidden></progress>
      <p id="ccRangeInfo" role="status"></p>
      <p>Local pitch follows the value. MIDI sends this CC alone. Play a key on the receiver to hear the effect. It may keep the last value. The song and exports stay unchanged.</p>
    </details>
    </div>`
  const graph=$('ccPlot'),g=graph.getContext('2d')
  const names={1:'Modulation',7:'Level',10:'Pan',11:'Expression',71:'Color',74:'Cutoff',75:'Decay',94:'Send'}
  for(let n=1;n<=14;n++)option('ccChannel',n,n+' · '+(n===10?'Beats':nameOf(MidiFile.inverse(n-1,36)).replace('Volca ','')))
  for(let n=1;n<=119;n++)if(S.automation.accepts(n))option('ccNumber',n,n+(names[n]?' · '+names[n]:''))
  $('ccNumber').value='74'
  const channel=()=>+$('ccChannel').value,cc=()=>+$('ccNumber').value
  const points=()=>A.find(pair?.current??p,channel(),cc())?.points??[]
  const info=text=>$('ccInfo').textContent=text
  let selected=null,capture,playback,timer,entry,drag,audition,pair,takeRecording,merging=false,mergePlan,thinning
  const armed=()=>!!(capture||playback||audition||takeRecording)
  const previewing=()=>merging||!!thinning
  const locked=()=>playing||armed()||previewing()
  const busy=()=>playing||armed()||recorder?.active||recordPending||$('play').disabled
  let review,opening=0
  const pageSize=6
  const quantity=(n,label)=>n+' '+label+(n===1?'':'s')
  function notice(text=''){
    $('ccFileInfo').hidden=!text
    $('ccFileInfo').textContent=text
  }
  function clearReview(){
    opening++
    review=null
    $('ccSource').textContent=$('ccTotals').textContent=''
    $('ccRows').replaceChildren()
    $('ccReview').hidden=true
    $('ccWorkspace').hidden=false
    $('ccApply').disabled=true
    notice()
  }
  function showHead(){
    $('ccHead').focus({preventScroll:true})
    $('ccHead').scrollIntoView({block:'start'})
  }
  function scan(){
    const {source,choices}=review,map=arrangementMap()
    return A.planImport(p,source,choices,{at:map.bars[+$('ccStart').value-1].tick,ticks:map.ticks})
  }
  function showReview(focus){
    drag=null
    const {source,choices,page}=review,plan=scan()
    const list=$('ccRows'),first=page*pageSize,end=Math.min(first+pageSize,choices.length)
    list.replaceChildren()
    $('ccPager').hidden=choices.length<=pageSize
    $('ccPage').textContent=(first+1)+'–'+end+' of '+choices.length
    $('ccPrevPage').disabled=!first
    $('ccNextPage').disabled=end===choices.length
    for(let i=first;i<end;i++){
      const lane=source.lanes[i],row=plan.rows[i],choice=choices[i]
      const box=add(list,'article'),name='Track '+lane.track+' · Ch '+lane.channel+' · CC '+lane.cc
      add(box,'strong',null,(i+1)+'. '+name+(lane.name?' · '+lane.name:''))
      const data=lane.points
      if(lane.blocked){
        add(box,'p','ccWarn',lane.events+' events · '+lane.blocked)
        continue
      }
      const line=add(box,'div','actions')
      const ch=add(add(line,'label',null,'To'),'select'),action=add(add(line,'label',null,'Action'),'select')
      ch.id='ccTo'+i;action.id='ccMode'+i
      ch.setAttribute('aria-label',name+' destination')
      action.setAttribute('aria-label',name+' action')
      if(lane.channel>14)ch.add(new Option('Choose channel','0'))
      for(const item of $('ccChannel').options)ch.add(new Option(item.text,item.value))
      ch.value=choice.channel
      action.add(new Option('Skip','skip'))
      action.add(new Option(row.existing?'Merge · keep current':'Add lane','keep'))
      if(row.existing){
        action.add(new Option('Merge · file wins','merge'))
        action.add(new Option('Replace lane','replace'))
      }
      action.value=choice.action
      action.disabled=!choice.channel
      ch.onchange=()=>{choice.channel=+ch.value;choice.action='skip';showReview(ch.id)}
      action.onchange=()=>{choice.action=action.value;showReview(action.id)}
      const values=data.map(pair=>pair[1])
      const lo=Math.min(...values),hi=Math.max(...values)
      const parts=[quantity(data.length,'point'),
        'value '+lo+(hi===lo?'':'–'+hi),
        'source tick '+data[0][0]/1000+'–'+data.at(-1)[0]/1000+' at 96 PPQ']
      if(lane.repeated)parts.push(quantity(lane.repeated,'repeated tick')+' · last value used')
      if(row.outside)parts.push(row.outside+' beyond playback')
      add(box,'p',null,parts.join(' · '))
      if(row.error)add(box,'p','ccWarn',row.error)
      else if(row.existing){
        const e=row.example
        const detail=e?' · tick '+e.tick+' now '+e.current+', file '+e.file:''
        add(box,'p',row.conflicts?'ccWarn':'',quantity(row.existing,'current point')+' · '+quantity(row.conflicts,'conflicting tick')+detail)
      }
      if(choice.action!=='skip'&&!row.error)
        add(box,'p','ccDelta',row.added+' added · '+row.changed+' changed · '+row.removed+' removed')
    }
    $('ccTotals').textContent=plan.selected+' selected · '+plan.lanes+' / 32 lanes · '+plan.points+' / 8,192 points. '+
      (plan.error||plan.added+' added · '+plan.changed+' changed · '+plan.removed+' removed.'+
      (plan.outside?' Beyond playback · '+quantity(plan.outside,'source point')+'. Extend the arrangement to use later points.':''))
    review.canApply=!!plan.automation
    $('ccApply').disabled=!!busy()||!review.canApply
    if(focus)$(focus).focus({preventScroll:true})
  }
  $('ccImport').onclick=()=>{if(!busy()&&!pair)$('ccFile').click()}
  $('ccFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    clearReview()
    const token=opening
    try{
      if(file.size>16*1024*1024)throw Error('Select a MIDI file up to 16 MiB.')
      const bytes=await file.arrayBuffer()
      if(token!==opening||!$('io').open||pair)return
      if(busy())throw Error('Stop playback and recording and disarm automation first.')
      const source=MidiFile.readAutomation(bytes)
      if(!source.lanes.length)throw Error('No supported controller lanes. '+quantity(source.skipped,'reserved CC message')+' skipped.')
      const map=arrangementMap()
      review={source,choices:A.importChoices(source),song:p,map,initial:JSON.stringify(p.automation),page:0}
      $('ccStart').replaceChildren()
      for(const b of map.bars)option('ccStart',b.bar,'Bar '+b.bar+' · '+b.meter)
      $('ccSource').textContent=file.name+' · Type '+source.format+' · '+source.ppq+' PPQ · '+
        quantity(source.lanes.length,'source lane')+' · '+quantity(source.skipped,'reserved CC message')+' skipped. '+
        (source.embedded?'This reads the MIDI events. Use Open for the exact embedded project. ':'')+source.warnings.join(' ')
      $('ccWorkspace').hidden=true
      $('ccReview').hidden=false
      showReview()
    }catch(error){clearReview();notice(error.message)}
    showHead()
  }
  $('ccStart').onchange=()=>showReview()
  $('ccNone').onclick=()=>{for(const c of review.choices)c.action='skip';showReview()}
  $('ccCurves').onclick=()=>{
    const plan=scan()
    review.choices.forEach((choice,i)=>{
      const lane=review.source.lanes[i],row=plan.rows[i]
      if(!row.error&&!row.existing&&lane.points.some(([,v])=>v!==lane.points[0][1]))choice.action='keep'
    })
    showReview()
  }
  for(const [id,step] of [['ccPrevPage',-1],['ccNextPage',1]])
    $(id).onclick=()=>{review.page+=step;showReview();$('ccPager').scrollIntoView({block:'center'})}
  $('ccCancel').onclick=()=>{clearReview();refresh();showHead()}
  $('io').addEventListener('close',clearReview)
  $('ccApply').onclick=()=>{
    if(!review||busy())return
    if(review.song!==p||review.map!==arrangementMap()||review.initial!==JSON.stringify(p.automation)){
      clearReview();refresh();notice('The project changed. Reopen the MIDI file for a new preview.');showHead();return
    }
    const plan=scan()
    if(!plan.automation)return showReview()
    const first=plan.rows.findIndex((r,i)=>review.choices[i].action!=='skip'&&(r.added||r.changed||r.removed))
    const target=review.choices[first].channel,number=review.source.lanes[first].cc
    change(()=>{p.automation=plan.automation})
    clearReview()
    $('ccChannel').value=target;$('ccNumber').value=number;$('ccView').value=0
    selected=null;refresh();showHead()
    notice('Imported MIDI CCs · '+plan.added+' added · '+plan.changed+' changed · '+plan.removed+' removed. Close MIDI to undo.')
  }
  function bounds(){
    const map=arrangementMap(),bar=map.bars[+$('ccView').value-1]
    return bar?[bar.tick*1000,(bar.tick+bar.steps*24)*1000]:[0,map.ticks*1000]
  }
  const panel=$('ccAudition'),progress=$('ccProgress')
  const rangeInfo=text=>$('ccRangeInfo').textContent=text
  let chartKey,viewMap
  function useView(){
    const [lo,hi]=bounds()
    $('ccFrom').value=lo/1000
    $('ccTo').value=hi/1000
  }
  function clip(){
    return A.range(A.find(p,channel(),cc()),arrangementMap(),$('ccFrom').valueAsNumber,$('ccTo').valueAsNumber)
  }
  function outputReady(){
    return A.Audition.ready(ports)&&$('pendingRoute').hidden&&
      MidiFile.audibleLanes(p,arrangementMap().ticks).includes(A.find(p,channel(),cc()))
  }
  const presetList=$('ccPresetList'),presetName=$('ccPresetName')
  const presetInfo=text=>$('ccPresetInfo').textContent=text
  let storedPresets=[],presetRaw,presetRead=false,presetLoad=0
  function selectedPreset(){return storedPresets.find(r=>r.name===presetList.value)}
  function presetUI(){
    if(!$('ccPresets').open)return
    const choice=selectedPreset(),blocked=!!(busy()||pair||!presetRead)
    $('ccPresetDetail').textContent=choice?'Studio '+choice.channel+' / CC '+choice.cc+' → volca '+
      choice.profile+' / CC '+choice.target+' · '+A.targets[choice.profile][choice.target]:''
    for(const id of ['Name','List','Import','Save','Recall','Remove','Export'])
      $('ccPreset'+id).disabled=blocked
    $('ccPresetRecall').disabled=$('ccPresetRemove').disabled=blocked||!choice
    $('ccPresetExport').disabled=blocked||!storedPresets.length
  }
  function presetError(e){
    presetInfo(e instanceof DOMException?'Cannot use storage in this profile. Other projects and mappings are unchanged.':
      e instanceof SyntaxError?'Invalid preview file. No presets changed.':e.message)
  }
  function readPresets(name=presetList.value){
    presetRead=false
    storedPresets=[]
    presetList.replaceChildren()
    option('ccPresetList','','Choose preset')
    presetInfo('')
    try{
      presetRaw=localStorage.getItem(A.presets.key)
      storedPresets=A.presets.decode(presetRaw)
      for(const row of storedPresets)option('ccPresetList',row.name,row.name)
      presetList.value=storedPresets.some(row=>row.name===name)?name:''
      presetRead=true
    }catch(e){presetError(e)}
    presetUI()
  }
  function savePresets(rows,name,message){
    if(!presetRead||busy()||pair)return
    try{
      A.presets.update(localStorage,presetRaw,rows)
      readPresets(name)
      if(presetRead)presetInfo(message)
    }catch(e){readPresets();presetError(e)}
  }
  $('ccPresets').ontoggle=()=>{
    presetLoad++
    if($('ccPresets').open)readPresets()
  }
  window.addEventListener('storage',e=>{
    if($('ccPresets').open&&(e.key===null||e.key===A.presets.key))readPresets()
  })
  presetList.onchange=()=>{presetInfo('');presetUI()}
  $('ccPresetSave').onclick=()=>{
    if(busy()||pair)return
    try{
      const row=A.presets.validate({name:presetName.value.trim(),channel:channel(),cc:cc(),
        profile:$('ccProfile').value,target:+$('ccTarget').value})
      const rows=storedPresets.slice(),i=rows.findIndex(r=>r.name===row.name)
      if(i>=0&&!confirm('Replace the preset “'+row.name+'”?'))return
      rows[i<0?rows.length:i]=row
      savePresets(rows,row.name,'Saved “'+row.name+'” in this profile.')
    }catch(e){presetError(e)}
  }
  $('ccPresetRecall').onclick=()=>{
    const row=selectedPreset()
    if(!row||busy()||pair||!panel.open)return
    $('ccChannel').value=row.channel
    $('ccNumber').value=row.cc
    $('ccProfile').value=row.profile
    selected=null
    refresh()
    $('ccTarget').value=row.target
    rangeInfo('')
    rangeUI()
    presetInfo('Recalled “'+row.name+'”. '+(points().length?'Check the current route and tick range.':'No points on this lane yet.'))
  }
  $('ccPresetRemove').onclick=()=>{
    const row=selectedPreset()
    if(!row||busy()||pair||!confirm('Delete the preset “'+row.name+'”?'))return
    savePresets(storedPresets.filter(r=>r!==row),'','Preset deleted.')
  }
  $('ccPresetExport').onclick=()=>{
    if(storedPresets.length&&!busy()&&!pair)download('Studio-CC-previews.json',{format:A.presets.format,presets:storedPresets})
  }
  $('ccPresetImport').onclick=()=>$('ccPresetFile').click()
  $('ccPresetFile').onchange=async e=>{
    const file=e.target.files[0],token=++presetLoad
    e.target.value=''
    if(!file)return
    try{
      if(file.size>32768)throw Error('Choose a preview preset file up to 32 KiB.')
      const text=await file.text()
      if(token!==presetLoad||!panel.open||!$('io').open||busy()||pair)return
      const imported=A.presets.decode(text)
      const {rows,added,skipped}=A.presets.merge(storedPresets,imported)
      const message=added+' added · '+skipped+' skipped.'
      if(!added)return presetInfo(message)
      savePresets(rows,rows.at(-1).name,message+' Recall a preset to preview it.')
    }catch(e){presetError(e)}
  }
  function rangeUI(){
    if(!panel.open||pair)return
    presetUI()
    const profile=$('ccProfile').value,chart=A.targets[profile],source=cc()
    const key=[channel(),source,profile].join('-'),target=$('ccTarget'),map=arrangementMap()
    if(key!==chartKey){
      chartKey=key
      target.replaceChildren()
      option('ccTarget','','Choose destination')
      for(const [n,label] of Object.entries(chart))option('ccTarget',n,n+' · '+label)
      target.value=chart[source]?source:''
      rangeInfo('')
    }
    if(viewMap!==map){
      viewMap=map
      $('ccFrom').max=map.ticks-.001
      $('ccTo').max=map.ticks
      useView()
    }
    const meaning=chart=>chart[source]||'unassigned'
    $('ccMeanings').textContent='Source CC '+source+' · Bass '+meaning(A.targets.bass)+' · Keys '+meaning(A.targets.keys)+
      (profile==='bass'?' · Bass has no direct cutoff CC.':'')
    const wire=ports.channels[channel()-1],dest=chart[target.value]
    $('ccMapping').textContent='Studio '+channel()+' / CC '+source+' → '+
      (dest?'Ch '+wire+' / CC '+target.value+' · '+dest+' · same values':'choose a chart destination for MIDI')+
      (outputReady()?' · '+(ports.output.name||ports.output.id):'. MIDI needs an applied Studio CC output, internal timing and an audible channel.')
    let plan
    try{
      plan=audition?.clip??clip()
      $('ccRange').textContent=quantity(plan.events.length,'value')+(plan.chase?' including the previous held value':'')+
        ' · '+(plan.duration/1000).toFixed(3)+' s · end tick excluded'
    }catch(error){$('ccRange').textContent=error.message}
    for(const key of ['Profile','Target','From','To','UseView'])$('cc'+key).disabled=locked()
    $('ccListen').disabled=!!busy()||!plan
    const ready=!!audition?.midi&&!audition.running
    $('ccArmRange').disabled=!ready&&(!!busy()||!plan||!dest||!outputReady())
    $('ccArmRange').textContent=ready?'Disarm MIDI':audition?.midi?'Sending range…':'Arm MIDI range'
    pressed($('ccArmRange'),!!audition?.midi)
    $('ccPlayRange').disabled=!ready
    $('ccStopRange').disabled=!audition
    progress.hidden=!audition?.running
  }
  function endRange(text='Range stopped.',finished=false){
    const run=audition
    if(!run)return
    audition=null
    clearInterval(run.timer)
    if(run.midi?.stop(finished)===false)text='Could not clear the MIDI queue. Check the receiver.'
    if(run.osc){run.osc.stop();run.osc.disconnect()}
    transport()
    if(run.take)takeInfo(text)
    else rangeInfo(text)
  }
  function beginRange(run,now){
    const {duration}=run.clip
    const meter=run.take?$('ccTakeProgress'):progress
    meter.max=duration
    meter.value=0
    const origin=now()+15
    function advance(){
      if(run!==audition)return
      if(playing||(!run.take&&!panel.open)||!$('io').open||document.hidden||run.midi&&!outputReady())return endRange()
      const elapsed=now()-origin
      try{
        run.midi?.pump(elapsed,origin)
        if(elapsed>=duration)return endRange(run.midi?'Range finished. MIDI disarmed.':'Local range finished.',true)
        meter.value=Math.max(0,elapsed)
      }catch(error){endRange(error.message)}
    }
    run.timer=setInterval(advance,12)
    advance()
    return origin/1000
  }
  async function listen(clip,take=false){
    if(busy())return
    const say=take?takeInfo:rangeInfo
    if(!p.master)return say('Raise the Studio master level to hear the reference tone.')
    const run=audition={clip,take,running:true}
    transport()
    say('Playing local reference tone · no MIDI.')
    try{
      await audio()
      if(run!==audition)return
      const origin=beginRange(run,()=>ctx.currentTime*1000)
      if(run!==audition)return
      const osc=run.osc=ctx.createOscillator(),gain=ctx.createGain()
      osc.connect(gain).connect(ctx.destination)
      const {events,duration}=run.clip
      const first=origin+events[0].ms/1000,last=origin+duration/1000,fade=Math.min(.005,(last-first)/2)
      for(const {ms,value} of events)osc.frequency.setValueAtTime(110*2**(3*value/127),origin+ms/1000)
      const level=.035*p.master/100
      gain.gain.setValueAtTime(0,first).linearRampToValueAtTime(level,first+fade)
        .setValueAtTime(level,last-fade).linearRampToValueAtTime(0,last)
      osc.start(first);osc.stop(last)
    }catch(error){if(run===audition)endRange(error.message)}
  }
  $('ccListen').onclick=()=>{if(!pair&&!busy())listen(clip())}
  $('ccArmRange').onclick=()=>{
    if(pair)return
    if(audition)return endRange('MIDI disarmed.')
    if(busy()||!outputReady())return
    try{
      const plan=clip(),midi=new A.Audition(ports,plan,$('ccProfile').value,+$('ccTarget').value)
      audition={clip:plan,midi}
      transport()
      rangeInfo('MIDI armed. Verify the output and channel, then choose Send range once.')
    }catch(error){rangeInfo(error.message)}
  }
  $('ccPlayRange').onclick=()=>{
    if(!audition?.midi||audition.running)return
    audition.running=true
    transport()
    rangeInfo('Sending selected CC only.')
    beginRange(audition,()=>performance.now())
  }
  $('ccStopRange').onclick=()=>endRange()
  $('ccUseView').onclick=()=>{useView();rangeInfo('');rangeUI()}
  for(const key of ['Profile','Target','From','To'])$('cc'+key).oninput=()=>{
    endRange();rangeInfo('');rangeUI()
  }
  panel.ontoggle=()=>{if(panel.open)rangeUI();else if(!pair)endRange()}
  function clearPair(){
    pair=thinning=mergePlan=null
    merging=false
  }
  $('io').addEventListener('close',()=>{drag=null;presetLoad++;stopPreview();clearPair()})
  $('routes').addEventListener('input',()=>{stopPreview();transport()})
  $('play').addEventListener('click',stopPreview,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()})
  window.addEventListener('pagehide',stopPreview)

  const takeInfo=text=>$('ccTakeInfo').textContent=text
  const opposite=()=>pair.side==='A'?'B':'A'
  function takeWindow(){
    const [a,b]=bounds()
    return [a/1000,b/1000]
  }
  function previewThin(){
    if(thinning.map!==arrangementMap())throw Error('The arrangement changed. Cancel and try again.')
    const limit=$('ccThinLimit').valueAsNumber,scope=$('ccThinScope').value
    if(scope==='current')return pair.thin(p,thinning.map,...takeWindow(),limit)
    if(pair.song!==p||JSON.stringify(p.automation)!==thinning.original)
      throw Error('The destination changed. Cancel and try again.')
    const selected=[pair,...thinning.extra.filter(r=>scope==='all'||r.box.checked)]
    const plan=A.thinLanes(p,thinning.map,...takeWindow(),limit,selected)
    plan.lane=A.find(plan,pair.channel,pair.cc)??pair.lane('A')
    return plan
  }
  function thinUI(){
    const plan=thinning.plan,blocked=!!busy()
    $('ccHelp').textContent='Mint shows the preview. The dashed line shows the original. Listening uses a local tone and sends no MIDI.'
    $('ccSummary').textContent='Preview · ticks '+takeWindow().join('–')
    $('ccThinScope').disabled=$('ccThinLimit').disabled=$('ccThinCancel').disabled=blocked
    $('ccThinChoices').hidden=$('ccThinScope').value!=='chosen'
    for(const {box} of thinning.extra)box.disabled=blocked
    $('ccThinListen').disabled=$('ccThinOriginal').disabled=blocked||!(plan?.rows?.[0].before??plan?.before)
    $('ccThinKeep').disabled=blocked||!plan?.automation
    $('ccThinKeep').textContent=plan?.rows?'Apply to '+quantity(plan.rows.length,'lane'):'Apply thinning'
    $('ccThinStop').disabled=!audition
  }
  function updateThin(){
    if(!thinning||busy())return
    const out=$('ccThinInfo')
    const rows=$('ccThinRows')
    rows.replaceChildren()
    rows.hidden=true
    takeInfo('')
    thinning.plan=null
    try{
      const plan=thinning.plan=previewThin()
      const {before,after,removed,peak,worst}=plan
      out.textContent=(plan.rows?quantity(plan.rows.length,'lane')+' · one undo · ':'')+
        before+' → '+quantity(after,'point')+' in view · '+removed+' removed · peak error '+peak+
        (worst?' at tick '+worst.tick+' (original '+worst.value+', preview '+worst.held+')':'')+'.'+
        (before<3?' Choose a view with at least three points.':!removed?' No change at this limit.':'')
      if(plan.rows){
        rows.hidden=false
        for(const [i,r] of plan.rows.entries())add(rows,'p',null,'Ch '+r.channel+' · CC '+r.cc+
          ' · '+r.before+' → '+r.after+' · peak error '+r.peak+(r.worst?' at tick '+r.worst.tick:'')+
          (i?'':' · Graph and listening'))
      }
    }catch(e){out.textContent=e.message}
    thinUI();draw()
  }
  $('ccThin').onclick=()=>{
    if(pair||busy()||review)return
    pair=new A.TakePair(p,channel(),cc())
    thinning={map:arrangementMap(),original:JSON.stringify(p.automation),extra:[]}
    $('ccThinScope').value='current'
    const choices=$('ccThinChoices')
    choices.replaceChildren()
    for(const {channel,cc} of p.automation??[]){
      if(channel===pair.channel&&cc===pair.cc)continue
      const label=add(choices,'label'),box=add(label,'input')
      box.type='checkbox'
      label.append('Ch '+channel+' · CC '+cc)
      thinning.extra.push({channel,cc,box})
    }
    $('ccThinScopeLabel').hidden=!thinning.extra.length
    drag=null
    $('ccThinLimit').value=0
    transport();updateThin()
    $('ccThinLimit').focus()
  }
  $('ccThinLimit').oninput=updateThin
  $('ccThinScope').onchange=$('ccThinChoices').onchange=updateThin
  for(const id of ['ccThinOriginal','ccThinListen'])$(id).onclick=()=>{
    if(!thinning?.plan||busy())return
    const lane=id==='ccThinOriginal'?pair.lane('A'):thinning.plan.lane
    try{listen(A.range(lane,thinning.map,...takeWindow()),true)}catch(e){takeInfo(e.message)}
  }
  $('ccThinStop').onclick=()=>{if(thinning)stopPreview()}
  $('ccThinCancel').onclick=()=>{
    if(!thinning||busy())return
    clearPair();refresh()
    info('Thinning cancelled. The project is unchanged.')
    $('ccThin').focus()
  }
  $('ccThinKeep').onclick=()=>{
    if(!thinning?.plan?.automation||busy())return
    try{
      const next=previewThin()
      if(JSON.stringify(next)!==JSON.stringify(thinning.plan)){
        updateThin()
        return takeInfo('The preview changed. Review the new result before applying.')
      }
      clearPair()
      change(()=>{p.automation=next.automation})
      refresh()
      info('Removed '+quantity(next.removed,'point')+' · peak error '+next.peak+'. Close MIDI to undo.')
    }catch(e){takeInfo(e.message)}
  }
  function useMergeView(){
    const [left,right]=takeWindow()
    const from=$('ccMergeFrom'),until=$('ccMergeTo')
    from.value=from.min=left
    from.max=right-.001
    until.min=left+.001
    until.value=until.max=right
  }
  function previewMerge(){
    const start=$('ccMergeFrom').valueAsNumber,end=$('ccMergeTo').valueAsNumber
    const [left,right]=takeWindow()
    if(start<left||end>right)throw Error('Choose ticks within this view · '+left+'–'+right+'.')
    return pair.merge(p,arrangementMap(),start,end,$('ccMergeBase').value)
  }
  function mergeUI(){
    const blocked=!!busy()
    $('ccMergeSource').textContent='Use '+pair.side+' inside'
    $('ccMergeBase').options[0].textContent='Take '+opposite()
    for(const id of ['From','To','Base','View','Cancel'])$('ccMerge'+id).disabled=blocked
    const details=$('ccMergeInfo'),edges=$('ccMergeEdges'),warning=$('ccMergeWarning')
    $('ccHelp').textContent='Mint shows the merged lane. The dashed line shows the outside lane. The shaded range excludes the end tick.'
    edges.textContent=warning.textContent=''
    mergePlan=null
    try{
      mergePlan=previewMerge()
      const {lane,base,inside,added,removed,changed,startTick,endTick,carry,restore,noReturn,firstValue}=mergePlan
      details.textContent='Against '+base+' · '+added+' added · '+removed+' removed · '+changed+
        ' replaced at matching ticks · '+quantity(lane.points.length,'point')+' in the result.'
      const notes=[]
      if(carry!==null)notes.push('Start with held '+carry+' at tick '+startTick+'.')
      if(firstValue!==null)notes.push('No earlier '+inside+' value. The first message in this range is at tick '+firstValue+'.')
      if(restore!==null)notes.push('Return to '+base+' value '+restore+' at tick '+endTick+'.')
      notes.push('Listen includes up to 96 ticks on either side. Keep saves the whole merged lane as one edit.')
      edges.textContent=notes.join(' ')
      if(!mergePlan.automation)warning.textContent='The merged lane already matches the project.'
      else if(noReturn)warning.textContent='No outside value to restore. The last value holds until the next message.'
    }catch(e){details.textContent=e.message}
    $('ccSummary').textContent=mergePlan?'Preview · '+mergePlan.startTick+'–'+mergePlan.endTick:'Choose a range'
    $('ccMergeListen').disabled=blocked||!mergePlan
    $('ccMergeKeep').disabled=blocked||!mergePlan?.automation
    $('ccMergeStop').disabled=!audition
  }
  $('ccMerge').onclick=()=>{
    if(!pair||busy()||previewing())return
    drag=null;merging=true
    $('ccMergeBase').value='other'
    useMergeView()
    takeInfo('')
    transport();draw()
    $('ccMergeFrom').focus()
  }
  function updateMerge(){
    if(!merging||busy())return
    takeInfo('')
    mergeUI();draw()
  }
  for(const id of ['From','To','Base'])$('ccMerge'+id).oninput=updateMerge
  $('ccMergeView').onclick=()=>{useMergeView();updateMerge()}
  $('ccMergeCancel').onclick=()=>{
    if(!merging||busy())return
    merging=false;mergePlan=null
    takeInfo('Both temporary takes are unchanged.')
    transport();draw()
    $('ccMerge').focus()
  }
  $('ccMergeListen').onclick=()=>{
    if(!merging||!mergePlan||busy())return
    const {lane,startTick,endTick}=mergePlan,map=arrangementMap()
    const start=Math.max(0,Math.round(startTick*1000)-96000)/1000
    const end=Math.min(map.ticks*1000,Math.round(endTick*1000)+96000)/1000
    try{listen(A.range(lane,map,start,end),true)}catch(e){takeInfo(e.message)}
  }
  $('ccMergeStop').onclick=()=>{if(merging)stopPreview()}
  $('ccMergeKeep').onclick=()=>{
    if(!merging||!mergePlan?.automation||busy())return
    try{
      const next=previewMerge()
      if(JSON.stringify(next)!==JSON.stringify(mergePlan)){
        updateMerge()
        return takeInfo('The preview changed. Review the new result before keeping it.')
      }
      merging=false;mergePlan=pair=null
      change(()=>{p.automation=next.automation})
      refresh()
      info('Kept '+next.inside+' from tick '+next.startTick+' until '+next.endTick+
        ', with '+next.base+' outside. Close MIDI to undo.')
    }catch(e){takeInfo(e.message)}
  }
  function takeReady(){
    const filter=ports.player?.options,wire=ports.channels[channel()-1]
    return ports.input&&ports.input.state!=='disconnected'&&!ports.opening&&
      $('pendingRoute').hidden&&ports.mode!=='follow'&&filter?.mode!=='bridge'&&
      (!filter?.channel||filter.channel===wire)
  }
  function takeUI(){
    $('ccPair').hidden=!pair
    $('ccTakeEdit').hidden=$('ccPointTools').hidden=previewing()
    $('ccMergePanel').hidden=!merging
    $('ccThinPanel').hidden=!thinning
    for(const id of ['ccNormal','ccRoute','ccInfo','ccAudition'])$(id).hidden=!!pair
    if(!pair)return
    $('ccPair').setAttribute('aria-label',thinning?'Thin controller points':'Compare automation takes')
    $('ccTakeProgress').hidden=!takeRecording&&!audition
    if(thinning)return thinUI()
    if(merging)return mergeUI()
    const {side}=pair,blocked=!!busy(),[left,right]=takeWindow()
    $('ccHelp').textContent='Editing temporary take '+side+' in mint. The dashed line shows '+opposite()+'. The project stays unchanged until Keep.'
    for(const key of ['A','B']){
      const control=$('ccTake'+key)
      control.textContent=key+' · '+quantity(pair.lane(key)?.points.length??0,'point')
      control.disabled=blocked
      pressed(control,side===key)
    }
    const {onlyA,onlyB,changed,first}=pair.compare()
    $('ccTakeDiff').textContent=first==null?'Identical points':
      onlyA+' only in A · '+onlyB+' only in B · '+changed+' changed · first difference at tick '+first
    $('ccTakeHelp').textContent='View · ticks '+left+'–'+right+'. '+
      (takeReady()?'First CC '+cc()+' on input channel '+ports.channels[channel()-1]+' replaces this view on the selected take.':
        'To record a take, apply a keyboard input for channel '+ports.channels[channel()-1]+' with internal timing before comparing.')
    $('ccListenTake').textContent='Listen to '+side
    $('ccListenTake').disabled=blocked||!A.lower(points(),right*1000)
    $('ccRecordTake').textContent='Record '+side
    $('ccRecordTake').disabled=blocked||!takeReady()
    pressed($('ccRecordTake'),!!takeRecording)
    $('ccStopTake').disabled=!takeRecording&&!audition
    $('ccMerge').disabled=blocked||!A.lower(points(),right*1000)
    $('ccKeepTake').textContent='Keep '+side
    $('ccKeepTake').disabled=blocked||!points().length
    $('ccDiscardTakes').disabled=!!(takeRecording||audition)
  }
  const ordinaryHelp=$('ccHelp').textContent
  function chooseSide(side){
    drag=null
    pair.side=side
    const [left,right]=bounds(),point=points()[A.lower(points(),left)]
    if(point&&point[0]<right)select(point[0])
    else{selected=null;$('ccTick').value=left/1000;transport();draw()}
    takeInfo('')
  }
  $('ccCompare').onclick=()=>{
    if(pair||busy()||review)return
    pair=new A.TakePair(p,channel(),cc())
    chooseSide('B')
    takeInfo('A and B start as copies of this lane. Draw a variation or record a pass.')
    $('ccPair').scrollIntoView({block:'nearest'})
  }
  for(const side of ['A','B'])$('ccTake'+side).onclick=()=>{
    if(pair&&!previewing()&&!busy())chooseSide(side)
  }
  $('ccListenTake').onclick=()=>{
    if(!pair||previewing()||busy())return
    try{listen(A.range(pair.lane(),arrangementMap(),...takeWindow()),true)}
    catch(e){takeInfo(e.message)}
  }
  function finishTake(message){
    if(!takeRecording)return
    const run=takeRecording
    takeRecording=null
    clearInterval(run.timer)
    chooseSide(pair.side)
    takeInfo(message||(run.start==null?'Stopped before the first value. Take unchanged.':'Recorded to temporary take '+pair.side+'.'))
  }
  function stopPreview(){
    if(takeRecording)finishTake()
    if(audition)endRange()
  }
  $('ccRecordTake').onclick=()=>{
    if(!pair||previewing()||busy()||!takeReady())return
    const run=takeRecording=new A.TakeCapture(pair,arrangementMap(),...takeWindow(),performance.now())
    const meter=$('ccTakeProgress')
    meter.max=run.duration
    meter.value=0
    transport()
    takeInfo('Waiting for CC '+cc()+'. The first movement starts the pass. No transport or output.')
    run.timer=setInterval(()=>{
      if(takeRecording!==run)return
      if(!takeReady()||playing||!$('io').open||document.hidden)return finishTake()
      if(run.start==null)return
      const elapsed=performance.now()-run.start
      if(elapsed>=run.duration)return finishTake()
      meter.value=Math.max(0,elapsed)
      if(run.dirty){run.dirty=false;draw()}
    },32)
  }
  $('ccStopTake').onclick=stopPreview
  $('ccKeepTake').onclick=()=>{
    if(!pair||previewing()||busy())return
    try{
      const next=pair.plan(p),side=pair.side
      pair=null
      if(next)change(()=>{p.automation=next})
      refresh()
      info('Kept '+side+'. '+(next?'Close MIDI to undo.':'The original lane was unchanged.'))
    }catch(e){takeInfo(e.message)}
  }
  $('ccDiscardTakes').onclick=()=>{
    if(!pair||previewing()||takeRecording||audition)return
    pair=null;refresh()
    info('Discarded both temporary takes. Project unchanged.')
  }
  function drawLane(data,left,right,x,y,ghost){
    const first=A.lower(data,left),end=A.lower(data,right)
    let v=data[first-1]?.[1]
    g.beginPath()
    if(v!=null)g.moveTo(x(left),y(v))
    for(let i=first;i<end;i++){
      const [at,next]=data[i]
      if(v!=null)g.lineTo(x(at),y(v))
      else g.moveTo(x(at),y(next))
      g.lineTo(x(at),y(next))
      v=next
    }
    if(v!=null)g.lineTo(x(right),y(v))
    g.strokeStyle=ghost?'#f6ce72':'#79dec3'
    g.setLineDash(ghost?[5,4]:[])
    g.lineWidth=1.6;g.stroke()
    if(ghost)return
    g.fillStyle='#79dec3'
    for(let i=first;i<end;i++){
      const [at,value]=data[i]
      g.fillRect(x(at)-2.5,y(value)-2.5,5,5)
    }
  }
  function draw(){
    const w=graph.clientWidth,h=graph.clientHeight
    if(!w||!h)return
    const d=window.devicePixelRatio||1
    graph.width=Math.round(w*d);graph.height=Math.round(h*d)
    g.scale(d,d)
    const [left,right]=bounds(),data=points()
    const x=t=>28+(w-40)*(t-left)/(right-left)
    const y=v=>10+(h-34)*(127-v)/127
    g.font='11px monospace'
    g.fillStyle='#a8b1bd';g.strokeStyle='#343e48'
    for(const v of [0,32,64,96,127]){
      g.fillText(v,3,y(v)+4)
      g.beginPath();g.moveTo(x(left),y(v));g.lineTo(x(right),y(v));g.stroke()
    }
    const bars=arrangementMap().bars
    const inBar=+$('ccView').value||bars.length===1
    const marks=inBar?Array.from({length:(right-left)/24000},(_,i)=>(left+i*24000)/1000):bars.map(b=>b.tick)
    const stride=2**Math.max(0,Math.ceil(Math.log2(marks.length*53/(w-40))))
    for(let i=0;i<marks.length;i+=inBar?1:stride){
      const px=x(marks[i]*1000)
      g.strokeStyle=inBar&&i%4?'#232b32':'#404950'
      g.beginPath();g.moveTo(px,y(127));g.lineTo(px,y(0));g.stroke()
      if(!(i%stride))g.fillText(inBar?marks[i]:'Bar '+(i+1),px,h-6)
    }
    if(thinning){
      drawLane(data,left,right,x,y,true)
      if(thinning.plan)drawLane(thinning.plan.lane.points,left,right,x,y,false)
      return
    }
    if(merging){
      if(!mergePlan)return
      const start=x(mergePlan.startTick*1000),end=x(mergePlan.endTick*1000)
      g.fillStyle='rgba(121,222,195,.12)'
      g.fillRect(start,10,end-start,h-34)
      g.fillStyle='rgba(121,222,195,.65)'
      for(const edge of [start,end])g.fillRect(edge,10,1,h-34)
      drawLane(mergePlan.outside,left,right,x,y,true)
      drawLane(mergePlan.lane.points,left,right,x,y,false)
      return
    }
    if(pair)drawLane(pair.lane(opposite())?.points??[],left,right,x,y,true)
    drawLane(data,left,right,x,y,false)
    const focus=drag?.next??data[A.lower(data,selected)]
    if(focus&&(drag||focus[0]===selected)&&focus[0]>=left&&focus[0]<right){
      g.fillStyle='#ff8554';g.beginPath();g.arc(x(focus[0]),y(focus[1]),6,0,Math.PI*2);g.fill()
    }
    playhead(shown?.tick)
  }
  function playhead(tick){
    const head=$('ccHeadLine')
    if(!playing||tick==null){head.hidden=true;return}
    const [a,b]=bounds(),t=tick*1000
    head.hidden=t<a||t>=b
    if(!head.hidden)head.style.left=28+(graph.clientWidth-40)*(t-a)/(b-a)+'px'
  }
  function transport(){
    if(locked()&&drag){drag=null;draw()}
    $('ccImport').disabled=!!busy()||!!pair
    $('ccCompare').disabled=!!busy()||!!pair
    if(review)$('ccApply').disabled=!!busy()||!review.canApply
    const filter=ports.player?.options,wire=ports.channels[channel()-1]
    const input=ports.input&&filter?.mode!=='bridge'&&(!filter?.channel||filter.channel===wire)
    const send=ports.output&&ports.controls&&!ports.device
    const data=points(),index=A.lower(data,selected)
    const chosen=selected!=null&&data[index]?.[0]===selected
    const [left,right]=bounds()
    $('ccThin').disabled=!!busy()||!!pair||A.lower(data,right)-A.lower(data,left)<3
    for(const key of ['Channel','Number','Lanes'])$('cc'+key).disabled=locked()||!!pair
    for(const key of ['Add','Tick','Value'])$('cc'+key).disabled=locked()
    $('ccView').disabled=!!(takeRecording||audition)
    $('ccBack').disabled=locked()||!chosen||!index
    $('ccNext').disabled=locked()||!chosen||index===data.length-1
    $('ccDelete').disabled=$('ccMove').disabled=locked()||!chosen
    $('ccClear').disabled=locked()||!data.length
    $('ccArm').disabled=!!pair||playing||!!playback||!!audition||!input
    $('ccSend').disabled=!!pair||playing||!!capture||!!audition||!send||!(p.automation?.length||p.monotribeMotion?.length)
    $('ccArm').textContent=capture?'Record armed':'Record lane'
    $('ccSend').textContent=playback?'Send armed':'Send all lanes'
    pressed($('ccArm'),!!capture);pressed($('ccSend'),!!playback)
    $('ccPlay').textContent=playing?'Pause':'Play'
    $('ccPlay').disabled=!!pair||!!audition||!playing&&ports.mode==='follow'
    if(!playing)$('ccHeadLine').hidden=true
    $('ccRoute').textContent=(input?'Record CC '+cc()+' from input channel '+wire+'. ':'Apply a keyboard input accepting channel '+wire+' to record. ')+
      (send?'Send uses the primary output and the applied Studio channel map. ':'Enable note output and Studio CCs to send. ')+
      (ports.mode==='follow'?'Arm before external Start. ':'Arm before Play. ')+
      'Stop or Pause disarms both. These lanes affect MIDI only.'
    $('ccSummary').textContent=(chosen?'Point '+(index+1)+' of '+data.length:data.length+' points')+
      (pair?' · Temporary '+pair.side:' · '+A.count(p)+' / 8,192 total')
    if(!pair)$('ccHelp').textContent=ordinaryHelp
    takeUI()
    rangeUI()
  }
  function select(t){
    drag=null
    const data=points()
    const pair=data[Math.min(A.lower(data,t),data.length-1)]
    selected=pair?.[0]??null
    $('ccTick').value=(selected??bounds()[0])/1000
    $('ccTick').max=(arrangementMap().ticks*1000-1)/1000
    $('ccValue').value=pair?.[1]??64
    if(selected!=null&&+$('ccView').value){
      const [lo,hi]=bounds()
      if(selected<lo||selected>=hi)$('ccView').value=0
    }
    transport();draw()
  }
  function refresh(){
    // A second touch can change lanes or leave comparison while the first
    // pointer is still captured. Its eventual release must not commit an edit.
    drag=null
    stopPreview()
    if(pair&&pair.song!==p)clearPair()
    const lanes=$('ccLanes'),view=$('ccView'),bar=+view.value
    lanes.replaceChildren();option('ccLanes','','Choose lane')
    for(const {channel,cc,points} of p.automation??[])
      option('ccLanes',channel+'-'+cc,'Ch '+channel+' · CC '+cc+' ('+points.length+')')
    lanes.value=A.find(p,channel(),cc())?channel()+'-'+cc():''
    view.replaceChildren();option('ccView',0,'Whole song')
    for(const b of arrangementMap().bars)option('ccView',b.bar,'Bar '+b.bar+' · '+b.meter)
    view.value=bar<view.length?bar:0
    select(selected)
    if(!armed())info('Edits are saved with the project. MIDI files include all audible lanes.')
  }
  $('toAutomation').onclick=()=>{
    refresh()
    $('ccHead').focus({preventScroll:true})
    $('ccHead').scrollIntoView({block:'start'})
  }
  $('ccChannel').onchange=$('ccNumber').onchange=()=>{selected=null;refresh()}
  $('ccLanes').onchange=()=>{
    if(!$('ccLanes').value)return
    const [ch,n]=$('ccLanes').value.split('-')
    $('ccChannel').value=ch;$('ccNumber').value=n
    selected=null;refresh()
  }
  $('ccView').onchange=()=>{
    drag=null
    if(merging){useMergeView();updateMerge();return}
    const [lo,hi]=bounds()
    const point=points()[A.lower(points(),lo)]
    if(point&&point[0]<hi)select(point[0])
    else{selected=null;$('ccTick').value=lo/1000;transport();draw()}
    if(thinning)updateThin()
  }
  function put(t,value,previous){
    if(locked())return
    try{
      if(t>=arrangementMap().ticks*1000)throw Error('Choose a tick inside the song.')
      if(pair){
        A.put(pair.current,channel(),cc(),t,value,previous)
        select(t);takeInfo('');return
      }
      A.put(p,channel(),cc(),t,value,previous,remember)
      selected=t;persist();render();refresh()
    }catch(error){(pair?takeInfo:info)(error.message);draw()}
  }
  function enter(move){
    const t=$('ccTick').valueAsNumber
    put(Math.round(t*1000),$('ccValue').valueAsNumber,move?selected:null)
  }
  $('ccAdd').onclick=()=>enter(false)
  $('ccMove').onclick=()=>enter(true)
  function remove(all){
    if(locked()||all&&!confirm(pair?'Clear all of temporary take '+pair.side+'?':
        'Clear this controller lane? You can undo this change.'))return
    if(pair){
      A.remove(pair.current,channel(),cc(),all?null:selected)
      chooseSide(pair.side);return
    }
    change(()=>A.remove(p,channel(),cc(),all?null:selected))
    refresh()
  }
  $('ccDelete').onclick=()=>remove(false)
  $('ccClear').onclick=()=>remove(true)
  for(const [id,dir] of [['ccNext',1],['ccBack',-1]])
    $(id).onclick=()=>select(points()[A.lower(points(),selected)+dir][0])
  graph.onkeydown=e=>{
    if(locked())return
    if(e.key==='ArrowLeft')$('ccBack').click()
    else if(e.key==='ArrowRight')$('ccNext').click()
    else if(e.key==='Delete')$('ccDelete').click()
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      const pair=points()[A.lower(points(),selected)]
      if(pair&&selected!=null)put(selected,Math.max(0,Math.min(127,pair[1]+(e.key==='ArrowUp'?1:-1))))
    }else return
    e.preventDefault()
  }
  function pointer(e){
    const {left,top,width,height}=graph.getBoundingClientRect(),[a,b]=bounds()
    const t=Math.round(a+(e.clientX-left-28)*(b-a)/(width-40))
    const v=Math.round(127-127*(e.clientY-top-10)/(height-34))
    return [Math.max(a,Math.min(b-1,t)),Math.max(0,Math.min(127,v))]
  }
  graph.onpointerdown=e=>{
    if(locked()||e.button||drag)return
    const [t,v]=pointer(e),[a,b]=bounds(),data=points()
    let previous=null,best=12
    for(let i=A.lower(data,a);i<data.length&&data[i][0]<b;i++){
      const [at,value]=data[i]
      const distance=Math.hypot((at-t)*(graph.clientWidth-40)/(b-a),(value-v)*(graph.clientHeight-34)/127)
      if(distance<best){best=distance;previous=at}
    }
    graph.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,previous,next:previous==null?[t,v]:data[A.lower(data,previous)]}
    draw()
  }
  graph.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    drag.next=pointer(e);draw()
  }
  graph.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const {previous,next}=drag
    drag=null
    if($('io').open&&!review)put(...next,previous)
  }
  graph.onpointercancel=graph.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;draw()}
  }
  new ResizeObserver(draw).observe(graph)

  function flush(){
    if(timer==null)return
    clearTimeout(timer);timer=null
    persist()
    if($('io').open){transport();draw()}
  }
  function stop(){
    if(audition||takeRecording)return stopPreview()
    const active=armed()
    capture=playback=entry=null
    flush()
    if(active){
      if($('io').open)refresh()
      $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
      info('Automation disarmed.')
    }
  }
  window.addEventListener('beforeunload',flush,{capture:true})
  $('ccPlay').onclick=()=>$('play').click()
  $('ccStop').onclick=()=>audition?endRange():$('stop').click()
  $('ccArm').onclick=()=>{
    if(armed())return stop()
    capture=new A.Capture()
    transport();info('Ready. Press Play, then turn CC '+cc()+'. Existing points are kept unless their times match.')
  }
  $('ccSend').onclick=()=>{
    if(armed())return stop()
    playback=new A.Playback()
    transport();info('Ready. Play will send all audible lanes to the primary output.')
  }
  function receive(ch,n,value,time){
    if(pair&&ch===pair.channel&&n===pair.cc){
      // Do not let this controller fall through to an existing knob binding
      // while comparing. Only an explicit record pass changes either copy.
      const run=takeRecording
      if(!run||!takeReady()||!$('io').open||playing)return true
      try{
        const t=run.receive(time,value)
        if(t!=null){
          if(run.start===time)takeInfo('Recording temporary take '+pair.side+'. Stop to review.')
          selected=t;run.dirty=true
        }
      }catch(e){finishTake(e.message)}
      return true
    }
    if(!capture||!playing||ch!==channel()||n!==cc())return false
    const t=capture.position(time)
    if(t==null)return true
    try{
      A.put(p,ch,n,t,value,null,()=>{
        if(!entry||entry!==undo.at(-1)){remember();entry=undo.at(-1)}
      })
      selected=t
      if(timer==null)timer=setTimeout(flush,120)
    }catch(error){stop();info(error.message)}
    return true
  }
  function step(tick,stamp,elapsed,ticks,cursor){
    capture?.step(tick,stamp,elapsed)
    playback?.step(p,ports,tick,stamp,elapsed,ticks,cursor)
  }
  return {refresh,stop,step,transport,playhead,receive,get armed(){return armed()},get sending(){return !!playback},
    owns:(wire,n)=>playback?.owns(wire,n)}
})()
