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
    <div class="actions">
      <button id="ccBack" aria-label="Previous point">‹</button>
      <button id="ccNext" aria-label="Next point">›</button>
      <label>Tick <input id="ccTick" type="number" min="0" step="0.001" value="0"></label>
      <label>Value <input id="ccValue" type="number" min="0" max="127" value="64"></label>
      <button id="ccAdd">Add / replace</button><button id="ccMove">Move</button>
      <button id="ccDelete">Delete</button><button id="ccClear">Clear lane</button>
    </div>
    <p id="ccHelp">Tap to add or drag to move. On the graph, use ← → to select, ↑ ↓ to adjust, Delete to remove. One quarter note is 96 ticks. Stop to edit.</p>
    <div class="actions">
      <button id="ccArm" aria-pressed="false">Record lane</button>
      <button id="ccSend" aria-pressed="false">Send all lanes</button>
      <button id="ccPlay" class="light">Play</button><button id="ccStop">Stop</button>
    </div>
    <p id="ccRoute"></p>
    <p id="ccInfo" role="status"></p>
    <details id="ccAudition">
      <summary>Map &amp; audition · Bass and Keys</summary>
      <p id="ccMeanings"></p>
      <div class="actions">
        <label>Instrument <select id="ccProfile"><option value="bass">volca bass</option><option value="keys">volca keys</option></select></label>
        <label>Preview CC <select id="ccTarget"></select></label>
      </div>
      <p id="ccMapping"></p>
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
  const points=()=>A.find(p,channel(),cc())?.points??[]
  const info=text=>$('ccInfo').textContent=text
  let selected=null,capture,playback,timer,entry,drag,audition
  const armed=()=>!!(capture||playback||audition)
  const locked=()=>playing||armed()
  const busy=()=>locked()||recorder?.active||recordPending||$('play').disabled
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
  $('ccImport').onclick=()=>{if(!busy())$('ccFile').click()}
  $('ccFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    clearReview()
    const token=opening
    try{
      if(file.size>16*1024*1024)throw Error('Select a MIDI file up to 16 MiB.')
      const bytes=await file.arrayBuffer()
      if(token!==opening||!$('io').open)return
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
  function rangeUI(){
    if(!panel.open)return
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
    rangeInfo(text)
  }
  function beginRange(run,now){
    const {duration}=run.clip
    progress.max=duration
    progress.value=0
    const origin=now()+15
    function advance(){
      if(run!==audition)return
      if(playing||!panel.open||!$('io').open||document.hidden||run.midi&&!outputReady())return endRange()
      const elapsed=now()-origin
      try{
        run.midi?.pump(elapsed,origin)
        if(elapsed>=duration)return endRange(run.midi?'Range finished. MIDI disarmed.':'Local range finished.',true)
        progress.value=Math.max(0,elapsed)
      }catch(error){endRange(error.message)}
    }
    run.timer=setInterval(advance,12)
    advance()
    return origin/1000
  }
  $('ccListen').onclick=async()=>{
    if(busy())return
    if(!p.master)return rangeInfo('Raise the Studio master level to hear the reference tone.')
    const run=audition={clip:clip(),running:true}
    transport()
    rangeInfo('Playing local reference tone · no MIDI.')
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
  $('ccArmRange').onclick=()=>{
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
  panel.ontoggle=()=>{if(panel.open)rangeUI();else endRange()}
  $('io').addEventListener('close',()=>endRange())
  $('routes').addEventListener('input',()=>{endRange();rangeUI()})
  $('play').addEventListener('click',()=>endRange(),true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endRange()})
  window.addEventListener('pagehide',()=>endRange())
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
    g.strokeStyle='#79dec3';g.lineWidth=1.6;g.stroke()
    g.fillStyle='#79dec3'
    for(let i=first;i<end;i++){
      const [at,value]=data[i]
      g.fillRect(x(at)-2.5,y(value)-2.5,5,5)
    }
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
    $('ccImport').disabled=!!busy()
    if(review)$('ccApply').disabled=!!busy()||!review.canApply
    const filter=ports.player?.options,wire=ports.channels[channel()-1]
    const input=ports.input&&filter?.mode!=='bridge'&&(!filter?.channel||filter.channel===wire)
    const send=ports.output&&ports.controls&&!ports.device
    const data=points(),index=A.lower(data,selected)
    const chosen=selected!=null&&data[index]?.[0]===selected
    for(const key of ['Channel','Number','Lanes','Add','Tick','Value'])$('cc'+key).disabled=locked()
    $('ccBack').disabled=locked()||!chosen||!index
    $('ccNext').disabled=locked()||!chosen||index===data.length-1
    $('ccDelete').disabled=$('ccMove').disabled=locked()||!chosen
    $('ccClear').disabled=locked()||!data.length
    $('ccArm').disabled=playing||!!playback||!!audition||!input
    $('ccSend').disabled=playing||!!capture||!!audition||!send||!p.automation?.length
    $('ccArm').textContent=capture?'Record armed':'Record lane'
    $('ccSend').textContent=playback?'Send armed':'Send all lanes'
    pressed($('ccArm'),!!capture);pressed($('ccSend'),!!playback)
    $('ccPlay').textContent=playing?'Pause':'Play'
    $('ccPlay').disabled=!!audition||!playing&&ports.mode==='follow'
    if(!playing)$('ccHeadLine').hidden=true
    $('ccRoute').textContent=(input?'Record CC '+cc()+' from input channel '+wire+'. ':'Apply a keyboard input accepting channel '+wire+' to record. ')+
      (send?'Send uses the primary output and the applied Studio channel map. ':'Enable note output and Studio CCs to send. ')+
      (ports.mode==='follow'?'Arm before external Start. ':'Arm before Play. ')+
      'Stop or Pause disarms both. These lanes affect MIDI only.'
    $('ccSummary').textContent=(chosen?'Point '+(index+1)+' of '+data.length:data.length+' points')+
      ' · '+A.count(p)+' / 8,192 total'
    rangeUI()
  }
  function select(t){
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
    endRange()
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
    const [lo,hi]=bounds()
    const point=points()[A.lower(points(),lo)]
    if(point&&point[0]<hi)select(point[0])
    else{selected=null;$('ccTick').value=lo/1000;transport();draw()}
  }
  function put(t,value,previous){
    if(locked())return
    try{
      if(t>=arrangementMap().ticks*1000)throw Error('Choose a tick inside the song.')
      A.put(p,channel(),cc(),t,value,previous,remember)
      selected=t;persist();render();refresh()
    }catch(error){info(error.message);draw()}
  }
  function enter(move){
    const t=$('ccTick').valueAsNumber
    put(Math.round(t*1000),$('ccValue').valueAsNumber,move?selected:null)
  }
  $('ccAdd').onclick=()=>enter(false)
  $('ccMove').onclick=()=>enter(true)
  function remove(all){
    if(locked()||all&&!confirm('Clear this controller lane? You can undo this change.'))return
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
    drag=null;put(...next,previous)
  }
  graph.onpointercancel=graph.onlostpointercapture=()=>{drag=null;draw()}
  new ResizeObserver(draw).observe(graph)

  function flush(){
    if(timer==null)return
    clearTimeout(timer);timer=null
    persist()
    if($('io').open){transport();draw()}
  }
  function stop(){
    if(audition)return endRange()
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
  function step(tick,stamp,elapsed,ticks){
    capture?.step(tick,stamp,elapsed)
    playback?.step(p,ports,tick,stamp,elapsed,ticks)
  }
  return {refresh,stop,step,transport,playhead,receive,get armed(){return armed()},
    owns:(wire,n)=>playback?.owns(wire,n)}
})()
