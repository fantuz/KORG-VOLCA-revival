'use strict'
// Hear a single arrangement bar without committing a change, advancing the
// transport or opening a MIDI output. Each audition owns its audio source.
globalThis.SceneCue=(()=>{
  const range=KickCapture.range
  async function prepare(ctx,p,scene,bpm=p.bpm,occurrence=0){
    const {q,bar,time,seconds,meter}=range(p,scene,bpm,occurrence)
    const blob=await StudioMix.render(q,-1,bar,bar)
    const buffer=await ctx.decodeAudioData(await blob.arrayBuffer())
    return {buffer,seconds,meter,bar,time}
  }
  function source(ctx,output,clip,repeat=false){
    const node=ctx.createBufferSource()
    node.buffer=clip.buffer;node.loop=repeat;node.loopEnd=clip.seconds
    const gain=ctx.createGain();gain.gain.value=repeat?.55:.85
    node.connect(gain).connect(output)
    node.start()
    return node
  }
  function overview(target,p){
    const table=document.createElement('table')
    const row=(name,values)=>{
      const line=table.insertRow()
      for(const t of [name,...values])line.insertCell().textContent=t
    }
    const scenes=Array.from(Score.letters.slice(0,8))
    row('Source',scenes)
    for(const k of ['keys','beats']){
      const maps=SoloParts.slots(p,k).map(entry=>entry?.map??SoloParts.mapping(p,k))
      row(k==='keys'?'Keys':'BEATS',scenes.map((_,i)=>{
        const id=maps.findIndex(m=>m[i]>=0)
        return id<0?'–':(id+1)+'/'+(maps[id][i]+1)
      }))
    }
    for(let i=0;i<3;i++)row('FM '+(i+1),scenes.map((_,j)=>{
      const r=FMCapture.slot(p,j,i)
      return r?(p.fmTakes.indexOf(r)+1)+'/'+(j-r.at+1):'–'
    }))
    if(p.kickSolo)row('Kick',scenes.map((_,i)=>i===p.kickSolo.scene?'Solo':'–'))
    target.replaceChildren(table)
  }
  return {range,prepare,source,overview}
})()
;(()=>{
  const dialog=$('soloReview'),status=$('soloStatus'),stop=$('soloStop')
  let node,bus,watched,epoch=0,registered=new WeakMap()
  const R=SoloParts
  let selected=R.kind(p)
  const current=()=>p.soloPair?selected:R.kind(p)
  globalThis.StudioSolo={get selected(){return current()}}
  const take=()=>R.take(p,current())
  $('takeOriginal').onclick=()=>download((current()==='keys'?'Keys':'Beats')+'-Solo.take.json',take())
  $('takePatch').onclick=()=>current()==='keys'?download('Keys-Solo.voice.json',KeysVoice.patchFile(p.keysTake.patch)):
    download('Volca-Beats.kit.json',{format:'volca-beats-kit/1',kit:p.beatsTake.kit})
  let sceneNode,sceneId=0
  function stopScene(){
    sceneId++;sceneNode?.stop();sceneNode?.disconnect();sceneNode=null
    $('soloHear').textContent='Hear destination'
  }
  function proposed(){
    return R.merge(p,pending.input,{place:settings(),reuse:pending.reuse,
      keep:$('soloKeep').checked,native:$('soloBoth').checked,extend:$('soloExtend').checked})
  }
  $('soloHear').onclick=async()=>{
    if(sceneNode){stopScene();return}
    if(!pending||busy()||pending.owner!==p)return
    cancel()
    const id=sceneId
    $('soloHear').textContent='Preparing…'
    try{
      const {project}=proposed(),scene=settings().at
      await audio()
      if(id!==sceneId)return
      const owner=ctx,clip=await SceneCue.prepare(owner,project,scene)
      if(id!==sceneId||!dialog.open||busy()||owner!==ctx)return
      sceneNode=SceneCue.source(owner,monitorBus,clip)
      $('soloHear').textContent='Stop destination'
      sceneNode.onended=()=>{if(sceneId===id)stopScene()}
      status.textContent='Proposed scene '+S.letters[scene]+' · bar '+clip.bar+' · '+clip.meter+' with tail. Project unchanged.'
    }catch{if(id===sceneId){stopScene();status.textContent='Could not preview this destination.'}}
  }
  function interrupted(){if(watched&&watched.state!=='running')cancel()}
  function cancel(){
    stopScene();epoch++
    watched?.removeEventListener('statechange',interrupted);watched=null
    if(node){node.port.postMessage('stop');node.port.close();node.disconnect();node=null}
    bus?.disconnect();bus=null;stop.disabled=true
    for(const id of ['soloSource','soloGrid','soloEdited','soloFrozen'])$(id).setAttribute('aria-pressed','false')
    status.textContent='Stopped. No MIDI sent.'
  }
  const busy=()=>playing||recorder?.active||recordPending
  async function audition(id){
    const grid=id==='soloGrid',key=selected,source=R.select(p,key)
    cancel()
    if(busy()){status.textContent='Stop playback and recording first.';return}
    const ticket=epoch,project=p
    stop.disabled=false
    status.textContent='Preparing the Solo sound…'
    try{
      await audio()
      const owner=ctx
      if(epoch!==ticket)return
      if(!owner?.audioWorklet)throw Error('AudioWorklet unavailable. Try desktop Chrome or Edge.')
      if(!registered.has(owner)){
        const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(SoloPlayback.worklet())
        const loading=owner.audioWorklet.addModule(url).catch(e=>{registered.delete(owner);throw e})
        registered.set(owner,loading)
      }
      await registered.get(owner)
      if(epoch!==ticket)return
      if(!dialog.open||project!==p||ctx!==owner||owner.state!=='running'||busy())return cancel()
      watched=owner;watched.addEventListener('statechange',interrupted)
      const plan=SoloPlayback.plan(source,owner.sampleRate,grid,id==='soloFrozen'||grid&&source.soloStatic,id==='soloEdited'||grid)
      plan.loop=$('soloLoop').checked
      node=new AudioWorkletNode(owner,'solo-audition',{numberOfInputs:0,numberOfOutputs:1,
        outputChannelCount:[1],processorOptions:plan})
      node.port.onmessage=()=>{if(epoch===ticket){cancel();status.textContent='Finished. No MIDI sent.'}}
      node.onprocessorerror=()=>{if(epoch===ticket){cancel();status.textContent='Playback interrupted.'}}
      bus=owner.createGain();bus.gain.value=p.master/100
      node.connect(bus).connect(monitorBus)
      $(id).setAttribute('aria-pressed','true')
      status.textContent=$(id).textContent.slice(2)+' · Playing the Solo '+(key==='keys'?'patch':'kit')+' locally.'
    }catch(e){if(epoch===ticket){cancel();status.textContent=e.message}}
  }
  function route(){
    const r=R.route(p,selected)
    $('soloSound').value=r.native?'native':'studio'
    $('soloMotion').checked=!r.frozen
    $('soloRouteNote').textContent=r.native?
      'Solo engine active in Play, WAV and stems. Mixer levels, pan and sends still apply.':
      'Studio voices active. Choose Solo sound to hear the patch, kit and automation in the song.'
    $('soloUndo').disabled=!undo.length
    $('soloRedo').disabled=!redo.length
    $('soloApply').textContent=r.grid?'Restore detailed playback':'Use grid in Studio'
  }
  const param=()=>$('soloParameter').value
  const rows=()=>R.lane(p,selected,param())
  const menu=()=>selected==='keys'&&KeysVoice.menus[param()]
  const initial=()=>(take().patch||take().kit)[param()]
  const canvas=$('soloTrace')
  let point=0,drag,pending,importId=0
  function plot(data=rows(),preview=null){
    const id=param(),choices=menu(),limit=R.length(take())
    const norm=v=>choices?choices.indexOf(v)/(choices.length-1):v/100
    const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
    const x=at=>10+at*(w-20)/limit,y=v=>h-12-(h-24)*norm(v)
    g.clearRect(0,0,w,h)
    g.fillStyle='#35404c'
    for(let i=1;i<(take().bars||1)*4;i++){
      g.fillStyle=i%4?'#1d2933':'#435361'
      g.fillRect(x(i*limit/((take().bars||1)*4)),0,2,h)
    }
    for(let i=1;i<=3;i++)g.fillRect(0,12+(h-24)*i/4,w,1)
    const edited=p.soloCurves?.[selected]?.[id],frozen=R.route(p,selected).frozen
    function line(list,color,dash){
      let value=initial()
      g.beginPath();g.moveTo(0,y(value));g.setLineDash(dash)
      for(const row of list){
        g.lineTo(x(row.at),y(value));value=row.value;g.lineTo(x(row.at),y(value))
      }
      g.lineTo(w,y(value));g.lineWidth=3;g.strokeStyle=color;g.stroke()
    }
    if(edited)line(R.points(take()).filter(e=>e.id===id),'#b4baca',[7,6])
    line(data,frozen?'#ffb680':'#78d6c2',[])
    data.forEach((row,i)=>{
      g.beginPath();g.arc(x(row.at),y(row.value),i===point?9:5,0,2*Math.PI)
      g.fillStyle=preview?.includes(row)?'#ffb680':i===point?'#fff':'#78d6c2';g.fill()
    })
    const info=data.length+(data.length===1?' change':' changes')+' · Start '+initial()+' · End '+(data.at(-1)?.value??initial())+
      (frozen?' · Frozen':edited?' · Edited, original dashed':' · Recorded')+' · Drag a point or use the fields.'
    canvas.setAttribute('aria-label',id+' · '+info)
    $('soloTraceInfo').textContent=info
  }
  function fields(row){
    const choices=menu()
    $('soloAt').max=(R.length(take())-1)/1000
    $('soloAt').value=(row?.at??0)/1000
    $('soloChoice').hidden=!choices;$('soloValue').hidden=!!choices
    if(choices){
      const list=$('soloChoice')
      list.replaceChildren(...choices.map((value,i)=>new Option(String(value),i)))
      list.value=choices.indexOf(row?.value??initial())
    }else $('soloValue').value=row?.value??initial()
  }
  function rangePreview(){
    const data=rows(),button=$('rangeApply')
    if(!$('soloBatch').open){plot(data);return}
    try{
      const action=R.range(take(),data,{from:$('rangeFrom').valueAsNumber-1,to:$('rangeTo').valueAsNumber-1,
        beats:$('rangeShift').valueAsNumber,snap:+$('rangeSnap').value,copy:$('rangeCopy').checked})
      const a=action.moved
      $('rangeInfo').textContent='Preview · '+a.length+' points · '+a[0].at/1000+' to '+a.at(-1).at/1000+' ms. Apply to hear this change.'
      button.disabled=false
      plot(action.list,a);return action
    }catch(e){button.disabled=true;$('rangeInfo').textContent=e.message;plot(data)}
  }
  for(const id of ['rangeFrom','rangeTo','rangeShift','rangeCopy','rangeSnap'])$(id).oninput=rangePreview
  $('soloBatch').ontoggle=()=>{if(dialog.open&&take())rangePreview()}
  $('rangeApply').onclick=()=>{
    const action=rangePreview()
    if(action){$('soloBatch').open=false;commit(action.list,action.moved[0])}
  }
  function trace(){
    drag=null
    const data=rows(),list=$('soloPoint')
    point=Math.max(0,Math.min(point,data.length-1))
    list.replaceChildren(...data.map((_,i)=>new Option(i+1,i)))
    list.value=point
    list.disabled=$('soloUpdate').disabled=$('soloDelete').disabled=!data.length
    $('soloRestore').disabled=!p.soloCurves?.[selected]?.[param()]
    fields(data[point])
    for(const id of ['rangeFrom','rangeTo']){$(id).max=data.length;$(id).value=point+1}
    rangePreview()
  }
  function automation(t,keep){
    const list=$('soloParameter'),before=keep?list.value:null
    const ids=new Set([...R.points(t).map(e=>e.id),...Object.keys(p.soloCurves?.[selected]??{}),
      ...Object.keys(t.patch||t.kit).filter(id=>!['octave','ribbon'].includes(id))])
    list.replaceChildren()
    for(const id of ids){
      const label=selected==='keys'?KeysVoice.labels[id]:id.startsWith('level')?BeatsVoice.names[+id.slice(5)]+' level':null
      list.add(new Option(label||id[0].toUpperCase()+id.slice(1),id))
    }
    if(before&&ids.has(before))list.value=before
    $('soloAutomation').hidden=false
    trace()
  }
  function commit(data,active=null){
    cancel();dismiss()
    if(busy())return
    const next=S.snapshot(p)
    R.setLane(next,selected,param(),data)
    try{S.validate(next)}catch{status.textContent='Invalid point or more than 2,048 control changes. Original kept.';trace();return}
    if(active)point=[...data].sort((a,b)=>a.at-b.at).indexOf(active)
    change(()=>{if(next.soloCurves)p.soloCurves=next.soloCurves;else delete p.soloCurves})
    trace();route()
    status.textContent=data?'Edited the project copy. Original take retained.':'Original curve restored.'
  }
  function readPoint(){
    const at=Math.round($('soloAt').valueAsNumber*1000),choices=menu()
    const value=choices?choices[+$('soloChoice').value]:$('soloValue').valueAsNumber
    if(!Number.isSafeInteger(at)||at<0||at>=R.length(take())||(!choices&&(!Number.isInteger(value)||value<0||value>100))){
      status.textContent='Enter a time inside the take and a valid value from 0 to 100.';return
    }
    return {at,value}
  }
  $('soloParameter').onchange=()=>{point=0;trace()}
  $('soloPoint').onchange=()=>{point=+$('soloPoint').value;trace()}
  $('soloUpdate').onclick=()=>{
    const data=rows().slice(),next=readPoint()
    if(next&&data[point]){data[point]=next;commit(data,next)}
  }
  $('soloInsert').onclick=()=>{
    const data=rows().slice(),next=readPoint()
    if(!next)return
    if(data.some(e=>e.at===next.at)){
      const later=data.find(e=>e.at>next.at)?.at??R.length(take())
      if(later-next.at<=1){status.textContent='Choose another time for the new point.';return}
      next.at=Math.floor((next.at+later)/2)
    }
    data.push(next);commit(data,next)
  }
  $('soloDelete').onclick=()=>{const list=rows().slice();list.splice(point,1);commit(list)}
  $('soloRestore').onclick=()=>commit(null)
  function cursor(e){
    const r=canvas.getBoundingClientRect(),limit=R.length(take()),choices=menu()
    const at=Math.round(((e.clientX-r.left)/r.width*1100-10)*limit/1080)
    const ratio=Math.min(1,Math.max(0,(178-(e.clientY-r.top)/r.height*190)/166))
    return {at:Math.max(0,Math.min(limit-1,at)),value:choices?choices[Math.round(ratio*(choices.length-1))]:Math.round(ratio*100)}
  }
  canvas.onpointerdown=e=>{
    if(e.button||drag)return
    $('soloBatch').open=false
    const data=rows(),pos=cursor(e)
    if(!data.length){fields(pos);return}
    let nearest=0
    for(let i=1;i<data.length;i++)if(Math.abs(data[i].at-pos.at)<Math.abs(data[nearest].at-pos.at))nearest=i
    point=nearest;trace()
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,data:data.slice(),x:e.clientX,y:e.clientY}
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<2)return
    const pos=cursor(e)
    pos.at=Math.max(drag.data[point-1]?.at??0,Math.min(pos.at,drag.data[point+1]?.at??Infinity))
    drag.data[point]=pos;drag.moved=true
    fields(pos);plot(drag.data)
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const old=drag;drag=null
    if(old.moved)commit(old.data,old.data[point])
  }
  canvas.onlostpointercapture=()=>{if(drag)trace()}
  function setting(key,enabled){
    cancel();dismiss()
    if(!busy())change(()=>R.setting(p,selected,key,enabled))
    route();plot()
    status.textContent='Saved in the project. Undo restores the previous setting.'
  }
  $('soloSound').onchange=()=>setting('native',$('soloSound').value==='native')
  $('soloMotion').onchange=()=>setting('frozen',!$('soloMotion').checked)
  function refresh(keep=false){
    SceneCue.overview($('soloOverview'),p)
    if(!R.take(p,selected))selected=R.kind(p)
    if(!take()){dialog.close();return}
    $('soloSelected').hidden=$('soloPlace').hidden=false
    $('soloBatch').open=false
    const t=take(),bars=t.bars||1,keys=selected==='keys',song=R.select(p,selected)
    $('soloKeys').hidden=!p.keysTake;$('soloBeats').hidden=!p.beatsTake
    $('soloKeys').setAttribute('aria-pressed',keys);$('soloBeats').setAttribute('aria-pressed',!keys)
    $('soloAdd').textContent='Add take…'
    const list=R.slots(p,selected)
    $('soloPick').hidden=$('soloRemove').hidden=list.length===1
    options('soloSlot',list.length,list.indexOf(null),i=>{
      const e=list[i]??R.entry(p,selected)
      const scenes=e.map.map((b,j)=>b>=0?S.letters[j]:'').join('')
      return (i+1)+' · '+(scenes||'Unplaced')+' · '+e.take.bpm+' BPM'
    })
    if(!keep)point=0
    route();automation(t,keep)
    $('soloHeading').textContent=(keys?'Keys':'BEATS')+' · '+bars+(bars===1?' bar':' bars')+' · '+t.bpm+' BPM'
    const mapping=R.mapping(p,selected)
    $('soloSummary').textContent='Source bars · Original above, first grid copy below. Preview at capture tempo.'
    const counts=$('soloCounts'),plans=[false,true].map(grid=>SoloPlayback.plan(song,48000,grid))
    counts.replaceChildren()
    for(let bar=0;bar<bars;bar++){
      const item=add(counts,'div')
      add(item,'b',null,(bar+1)+' · '+mapping.map((v,i)=>v===bar?S.letters[i]:'').join(''))
      for(const plan of plans){
        const n=plan.events.filter(e=>e.velocity&&Math.min(bars-1,Math.floor(e.frame*bars/plan.frames))===bar).length
        add(item,'span',null,n)
      }
    }
    $('soloLimits').textContent=(keys?'Grid can shorten chords, merge repeats and restart held notes.':'Grid can merge flams and omit mute cuts.')+
      ' Edited rows use grid timing. Original and Edited use the captured notes. Frozen holds the opening settings.'
    status.textContent='Studio timing · '+SoloPlayback.mode(song)+'. Previewing leaves your project unchanged.'
  }
  function dismiss(){
    stopScene()
    pending=null;importId++;$('soloImport').hidden=true
  }
  $('compareTake').onclick=()=>{
    if(busy()){message('Stop playback and recording before comparing.');return}
    dismiss();refresh();dialog.showModal()
  }
  for(const k of R.kinds)$(k==='keys'?'soloKeys':'soloBeats').onclick=()=>{
    cancel();dismiss();selected=k;refresh();render()
  }
  function chooseTake(index,remove=false){
    if(busy())return
    cancel();dismiss()
    try{
      const next=R.switchTake(p,selected,index,remove)
      change(()=>{p=next})
      refresh()
    }catch(e){refresh();status.textContent=e.message}
  }
  $('soloSlot').onchange=e=>chooseTake(+e.target.value)
  $('soloRemove').onclick=()=>{
    const list=R.slots(p,selected)
    if(!confirm('Remove this original and its curve edits? Its rows stay on the grid. Undo restores it.'))return
    const mapped=list.findIndex(x=>x?.map.some(i=>i>=0))
    chooseTake(mapped<0?list.findIndex(Boolean):mapped,true)
  }
  function options(id,n,value,label=i=>i+1){
    const list=$(id)
    list.replaceChildren(...Array.from({length:n},(_,i)=>new Option(label(i),i)))
    list.value=Math.min(n-1,value)
  }
  function settings(){
    return {at:+$('soloDest').value,first:+$('soloFirst').value,size:+$('soloSize').value+1,times:+$('soloTimes').value+1}
  }
  function previewPlacement(){
    if(!pending)return
    stopScene();SceneCue.overview($('soloOverview'),p)
    const {input,k,reuse}=pending,bars=input.bars||1,box=$('soloPlan')
    const {at,first,size,times}=settings()
    options('soloSize',Math.min(bars-first,8-at),size-1)
    options('soloTimes',Math.floor((8-at)/settings().size),times-1)
    const plan=R.placement(input,settings()),replaced=!reuse&&R.take(p,k)
    const old=R.mapping(p,k),keep=$('soloKeep').checked
    const list=R.slots(p,k),active=list.indexOf(null)
    const label=keep?'Add independent take':reuse?'Place bars':replaced?'Replace selected take':'Add take'
    $('soloCommit').textContent=label
    $('soloHear').disabled=$('soloCommit').disabled=keep&&list.length>=4
    box.replaceChildren()
    for(let i=0;i<8;i++){
      const target=plan.find(x=>x.scene===i)
      const cell=add(box,'span',target?'target':'')
      add(cell,'strong',null,S.letters[i])
      const source=list.findIndex(x=>x&&x.map[i]>=0)
      cell.append(target?'Bar '+(target.bar+1):source>=0?'Take '+(source+1):
        (!replaced||keep)&&old[i]>=0?'T'+(active+1)+' · '+(old[i]+1):'–')
    }
    $('soloImportSummary').textContent='Replace '+(k==='keys'?'the Keys row':'all ten BEATS rows')+
      ' in '+plan.map(x=>S.letters[x.scene]).join(', ')+', including grid edits and locks.'+
      (keep&&list.length>=4?' Four takes stored. Remove one or reuse a slot.':
       keep?' Keeps the other originals. Only one take per instrument plays in each scene. Curves on the new take are independent.':
       replaced?' The previous take and its curve edits will be replaced. Its other rows will play from the grid.':
       reuse?' All copies share this take and its curves. Other scenes keep their rows.':'')+
      ' Tempo and mixer stay unchanged. Undo is available.'
  }
  $('soloBoth').onchange=$('soloExtend').onchange=$('soloKeep').onchange=previewPlacement
  for(const id of ['soloDest','soloFirst','soloSize','soloTimes'])$(id).onchange=previewPlacement
  function review(input,reuse=false){
    const {k,bars,replacing}=R.merge(p,input)
    pending={input,owner:p,k,reuse}
    const name=k==='keys'?'Keys':'BEATS'
    $('soloSelected').hidden=!take()
    $('soloPlace').hidden=!take()
    $('soloKeys').hidden=!p.keysTake;$('soloBeats').hidden=!p.beatsTake
    if(!take())$('soloHeading').textContent='Import into '+p.name
    $('soloImport').hidden=false
    $('soloKeepRow').hidden=!replacing
    $('soloKeep').checked=!!replacing&&!reuse
    $('soloKeepLabel').textContent=reuse?' Make an independent copy with separate curves':' Keep the selected take and its edits'
    $('soloImportName').textContent=(reuse?'Place ':replacing?'Replace ':'Add ')+name+' · '+bars+' bar(s) at '+input.bpm+' BPM'
    options('soloDest',8,reuse?p.scene:0,i=>S.letters[i])
    options('soloFirst',bars,0);options('soloSize',bars,bars-1);options('soloTimes',8,0)
    $('soloBoth').checked=!replacing
    $('soloBoth').parentElement.hidden=reuse
    $('soloBoth').nextSibling.textContent=R.take(p,k==='keys'?'beats':'keys')?' Use Solo sound for both instruments':' Use Solo sound'
    $('soloExtend').checked=!p.chaining||p.chain===S.letters.slice(0,p.chain.length)
    $('soloCommit').textContent=(reuse?'Place ':replacing?'Replace ':'Add ')+name
    previewPlacement()
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
    status.textContent='Review the highlighted destinations before importing.'
  }
  $('soloPlace').onclick=()=>{cancel();dismiss();review(take(),true)}
  $('placeSolo').onclick=()=>{
    if(busy()){message('Stop playback and recording before importing.');return}
    dismiss();$('soloFile').click()
  }
  $('soloAdd').onclick=()=>{cancel();dismiss();$('soloFile').click()}
  $('soloFile').onchange=async e=>{
    const file=e.target.files[0],owner=p,ticket=++importId,wasOpen=dialog.open
    e.target.value=''
    if(!file)return
    try{
      if(file.size>4194304)throw Error()
      const input=JSON.parse(await file.text())
      if(ticket!==importId||p!==owner||wasOpen!==dialog.open||busy())return
      review(input)
    }catch{
      if(ticket!==importId)return
      const text='Choose a valid Keys or BEATS Solo take. Project unchanged.'
      if(dialog.open)status.textContent=text
      else message(text)
    }
  }
  $('soloCancel').onclick=()=>{dismiss();if(!take())dialog.close();status.textContent='Import cancelled. Project unchanged.'}
  $('soloCommit').onclick=()=>{
    if(!pending||busy()||pending.owner!==p){dismiss();return}
    try{
      const {project:next,k}=proposed()
      cancel();dismiss();halt(true);globalThis.StudioRehearsal?.reset()
      selected=k;change(()=>{p=next})
      refresh()
      status.textContent='Placed '+(k==='keys'?'Keys':'BEATS')+'. Arrangement '+(p.chaining?p.chain:S.letters[p.scene])+'. Undo to revert.'
    }catch{status.textContent='Cannot apply this arrangement. Check the song length and timing map.'}
  }
  for(const [id,src,dst] of [['soloUndo',undo,redo],['soloRedo',redo,undo]])$(id).onclick=()=>{
    if(busy())return
    cancel();dismiss();historyMove(src,dst);refresh(true);render()
  }
  for(const id of ['soloSource','soloGrid','soloEdited','soloFrozen'])$(id).onclick=()=>audition(id)
  $('soloLoop').onchange=cancel
  $('soloApply').onclick=()=>{
    if(busy())return
    setting('grid',!R.route(p,selected).grid)
    dialog.close()
    message('Playback · '+SoloPlayback.mode(R.select(p,selected))+'. Original take retained. Undo to revert.')
  }
  stop.onclick=cancel
  $('soloClose').onclick=()=>dialog.close()
  dialog.addEventListener('close',()=>{cancel();dismiss()})
  window.addEventListener('pagehide',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)cancel()})
  document.addEventListener('freeze',cancel)
})()
