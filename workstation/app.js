'use strict'
const S=Score, $=id=>document.getElementById(id)
const colors=['#ff986b','#76dec3','#bb9af1','#76bffa','#f6ce72','#f797bc']
const storageKey='volca-revival-studio-v1'
const keys='AWSEDFTGYHUJ'
const undo=[],redo=[],lines=[],bank=[],ruler=[],machines=[]
const dialogOpen=()=>document.querySelector('dialog[open]')
const message=text=>$('status').textContent=text
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on))
const nameOf=i=>S.groups[S.tracks[i].group]+' '+S.tracks[i].label
const fmt=n=>String(n).padStart(2,'0')
const stamp=()=>new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')
function add(parent,tag,cls,label){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(label!==undefined)el.textContent=label
  parent.append(el)
  return el
}
function button(parent,cls,label,title,action){
  const b=add(parent,'button',cls,label)
  b.title=title;b.setAttribute('aria-label',title)
  b.onclick=action
  return b
}
function download(filename,object){
  const url=URL.createObjectURL(object instanceof Blob?object:new Blob([JSON.stringify(object,null,object?.rackClips?0:2)+'\n'],{type:'application/json'}))
  const a=document.createElement('a')
  a.download=filename;a.href=url;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
// Explicit opt-in on each portable export, including samples in hidden set entries.
function chooseAudio(kind,scores,save){
  const n=scores.reduce((total,score)=>total+S.sampleCount(score),0)
  if(!n)return save(true)
  const d=$('shareAudio')
  if(d.open)return
  $('shareWhat').textContent=kind+' contains '+n+' sampled part'+(n===1?'':'s')+
    '. Including audio shares the trimmed clips, even on muted lanes.'
  const clear=()=>{for(const id of ['shareCancel','shareStrip','shareInclude'])$(id).onclick=null}
  const finish=value=>{
    clear();d.close()
    if(value!==null)save(value)
  }
  $('shareCancel').onclick=()=>finish(null)
  $('shareStrip').onclick=()=>finish(false)
  $('shareInclude').onclick=()=>finish(true)
  d.oncancel=clear
  d.showModal()
}
function safeName(){
  return p.name.replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60)||'session'
}
const embedded=document.getElementById('studio-snapshot')
const missingAudio=[]
if(typeof AudioContext==='undefined')missingAudio.push('playback and recording')
if(typeof OfflineAudioContext==='undefined')missingAudio.push('WAV rendering and A/B loops')
if(missingAudio.length){
  $('audioWarning').hidden=false
  $('audioWarning').textContent='This browser lacks Web Audio support for '+missingAudio.join(', ')+
    '. Project and MIDI files still work. Try a current desktop version of Chrome, Edge or Firefox for audio.'
}
const desktopApp=location.protocol==='file:'&&location.search==='?desktop'
if(desktopApp){
  $('edition').textContent='VOLCA REVIVAL  /  Desktop 2.51'
  document.title='Volca Revival Studio 2.51 · Desktop'
}
let draftText=null,draftPaused=false,draftOffered,unsavedProject=false,unsavedTake=false
function pauseDraft(reason,stored){
  draftPaused=true
  draftOffered=stored
  $('saved').textContent='Save to file'
  $('draftWarning').hidden=false
  $('draftReason').textContent=reason+' Autosave paused. Use Save project to keep this tab’s edits.'
  $('draftOriginal').hidden=stored==null
  $('draftOriginal').onclick=()=>download('Stored-draft.volca.json',new Blob([stored],{type:'application/json'}))
}
function conflict(stored){
  if(draftText!==null)unsavedProject=true
  pauseDraft('The stored draft changed outside this tab.',stored)
}
function initial(){
  if(embedded){
    $('saved').textContent='Save to file'
    return importLibrary(JSON.parse(embedded.textContent)).project
  }
  try{
    draftText=localStorage.getItem(storageKey)
    if(draftText!==null)return S.upgrade(JSON.parse(draftText))
  }catch{
    if(draftText!==null)pauseDraft('Studio could not open the stored draft. The example is open.',draftText)
    else pauseDraft('Browser storage is unavailable.')
  }
  return S.make(true)
}
let p=initial(),scene=p.scene,part=0,selected=0,octave=3,write=false
let playing=false,clock=null,shown=null,timer,when=0,frames=[],lastScene=null
let ctx,voices,graph,meter,monitorBus,levels,recorder,takeURL,recordPending=false,preparingTake=null
let rack='melody',externalTempo=0
let activeMap,activeBar,measureMap
function tempoScore(){
  if(ports.mode==='follow')return {...p,bpm:externalTempo||p.bpm}
  return playing&&shown?.us&&p.timing?.length?{...p,bpm:60000000/shown.us}:p
}
function arrangementMap(){
  if(!activeMap||activeMap.rows!==p.timing||activeMap.chain!==p.chain||
     activeMap.chaining!==p.chaining||activeMap.bpm!==p.bpm)
    activeMap={rows:p.timing,chain:p.chain,chaining:p.chaining,bpm:p.bpm,map:S.timeline(p)}
  return activeMap.map
}
const localPos=(i,n)=>S.timeAt(p,i,n)
const lane=()=>p.scenes[scene][part]
const step=()=>lane().steps[selected]
function persist(){
  globalThis.StudioPreservation?.edited()
  unsavedProject=true
  if(embedded||draftPaused)return
  try{
    const next=JSON.stringify(p)
    const stored=localStorage.getItem(storageKey)
    if(stored!==draftText)return conflict(stored)
    localStorage.setItem(storageKey,next)
    draftText=next;draftOffered=undefined;unsavedProject=false
    $('saved').textContent='Local draft'
    $('draftWarning').hidden=true
    $('draftOriginal').onclick=null
  }catch{pauseDraft('Browser storage could not save your changes.',draftText)}
}
if(!embedded)window.addEventListener('storage',e=>{
  if(e.key!==null&&e.key!==storageKey)return
  try{
    const stored=localStorage.getItem(storageKey)
    if(draftPaused||stored!==draftText)conflict(stored)
  }catch{pauseDraft('Browser storage is unavailable.',draftText)}
})
$('draftResume').onclick=()=>{
  if(embedded||!draftPaused)return
  try{
    const stored=localStorage.getItem(storageKey)
    if(stored!==(draftOffered??null))return conflict(stored)
    if(!confirm('Use the project in this tab for autosave? This replaces the stored draft. Download it first to keep a copy.'))return
    draftText=stored;draftPaused=false
    persist()
  }catch{pauseDraft('Browser storage is unavailable.',draftText)}
}
// Browsers decide whether a close warning can be shown. Never save over a conflict on exit.
window.addEventListener('beforeunload',event=>{
  if(!unsavedProject&&!unsavedTake&&!recordPending&&!recorder?.active&&!globalThis.StudioSetlist?.dirty&&
     !globalThis.StudioPreservation?.dirty)return
  event.preventDefault()
  event.returnValue=true
})
function remember(){
  undo.push(S.snapshot(p))
  if(undo.length>64)undo.shift()
  redo.length=0
}
function change(fn){
  remember();fn();persist();render()
}
function historyMove(src,dest){
  if(!src.length)return
  if(globalThis.StudioAutomation?.armed||playing&&(p.rackClips||src.at(-1).rackClips||p.kickSolo||src.at(-1).kickSolo||p.fmTakes||src.at(-1).fmTakes||p.soloBank||src.at(-1).soloBank||p.soloPlacement||src.at(-1).soloPlacement||p.soloPair||src.at(-1).soloPair||p.soloCurves||src.at(-1).soloCurves||p.soloNative!==src.at(-1).soloNative))halt(false)
  if(clock&&JSON.stringify(p.timing)!==JSON.stringify(src.at(-1).timing)){
    if(recorder?.active){message('Finish recording before changing the timing map.');return}
    halt(true)
  }
  liveEdits.end(src===undo?'Undo before read':'Redo before read')
  dest.push(p);p=src.pop()
  $('editFeedback').textContent=''
  if(!clock)scene=p.scene
  persist();render()
}
function project(next,warnings=[],checkLoaded){
  if(recorder?.active||recordPending){message('Finish recording before changing projects.');return}
  const notice=warnings.length?warnings.slice(0,8).join('\n')+'\n\n':''
  if(!confirm(notice+'Replace the current draft? Save a project file first to keep this version.'))return
  globalThis.StudioRehearsal?.reset()
  portsOff();rack='melody'
  halt(true)
  // Verify the installed draft synchronously, before clearing history or autosaving.
  const prior=p
  p=next
  try{checkLoaded?.()}catch(error){p=prior;throw error}
  scene=p.scene;part=0;selected=0;octave=3;write=false
  if(p.keysTake){part=3;octave=4}
  if(p.beatsTake){part=12;rack='drums'}
  if(p.monotribeFlux||p.monotribeDrums||p.monotribeMotion){
    rack='tribes';part=4;octave=6
    document.querySelector('[data-view="early"]').click()
  }
  clearLiveEdits()
  undo.length=redo.length=0
  persist();render()
  message('Opened '+p.name+'. '+(warnings[0]||'Save a project file to keep a portable copy.'))
  return true
}
$('new').onclick=()=>project(S.make())
$('demo').onclick=()=>project(S.make(true))
$('glass').onclick=()=>project(S.glass())
$('prism').onclick=()=>project(S.prism())
$('relay').onclick=()=>project(TribeStudio.ribbonDemo())
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
    if(/\.midi?$/i.test(file.name)){
      if(file.size>16*1024*1024)throw Error('MIDI exceeds 16 MiB.')
      openMidi(new Uint8Array(await file.arrayBuffer()),$('importNotes').checked)
    }else{
      if(file.size>StudioSetlist.maxBytes)throw Error('Use projects up to 4 MiB and sets up to 32 MiB.')
      const data=JSON.parse(await file.text())
      if(StudioSetlist.isSet(data)){
        if(!StudioSetlist.open(data))message('Current set and draft kept.')
        return
      }
      if(file.size>4194304)throw Error('Project or library exceeds 4 MiB.')
      if(data?.format===FMCapture.format){
        const t=FMCapture.validate(data),song=S.make()
        song.bpm=t.bpm;song.name='FM Solo'
        project(FMCapture.place(song,t,0,0),['FM Solo · '+t.notes.length+' notes. The recorded patch and detailed timings are preserved on Bass VCO 1.'])
      }else if(BeatsCapture.accepts(data)){
        const draft=BeatsCapture.project(data,S)
        const warnings=['BEATS Solo · '+data.bars+' bar(s). Studio plays audible hits at 96 PPQ. Use Compare take to hear the original kit, stutter and mutes. Editing a row switches it to the simpler grid.']
        if(data.expression||data.trimmed)warnings.push('Input trimmed or some gestures omitted. Check the original take.')
        project(draft,warnings)
      }else if(KeysCapture.accepts(data)){
        const draft=KeysCapture.project(data,S)
        const warnings=['Keys Solo · '+data.notes.length+' notes. Studio uses its own sound at 96 PPQ and rearticulates holds across scenes. Compare take plays the original patch. Editing notes switches that row to the grid.']
        if(data.expression||data.trimmed)warnings.push('Some gestures may be missing. Held notes end at the recording boundary.')
        if(data.notes.some(n=>n.pitch%100||n.pitch>12700))warnings.push('Studio rounds pitches to MIDI notes. The take retains the original pitches.')
        project(draft,warnings)
      }else if(['revival-library/1','revival-library/2'].includes(data?.format)){
        const restored=importLibrary(data)
        project(restored.project,restored.warnings)
      }else project(S.upgrade(data))
    }
  }catch(error){message('Cannot open this file. '+error.message.slice(0,150))}
}
$('save').onclick=()=>chooseAudio('This project',[p],include=>{
  download(safeName()+(include?'':'-no-audio')+'.volca.json',include?p:S.withoutSamples(p))
  if(include)unsavedProject=false
  message(include?'Project exported. Save recordings separately as WAV files.':'Exported a copy without sample audio.')
})
$('fullDraft').onclick=()=>chooseAudio('This library',[p],include=>{
  download(safeName()+(include?'':'-no-audio')+'.revival.json',exportLibrary(include?p:S.withoutSamples(p)))
  message(include?'Full library saved with all scenes, settings and project details. Save WAVs separately.':'Library copy saved without sample audio.')
})
$('draft').onclick=()=>{
  download(safeName()+'-'+S.letters[scene]+'.revival.json',exportScene(p,scene))
  message('Library sketch exported. Keep the project for synth, mix and arrangement.')
}
$('help').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
$('undo').onclick=()=>historyMove(undo,redo)
$('redo').onclick=()=>historyMove(redo,undo)
$('title').onchange=e=>{
  const value=e.target.value.trim().replace(/[\x00-\x1f\x7f]/g,'')
  if(value)change(()=>p.name=value)
  else e.target.value=p.name
}
$('bpm').onchange=e=>{
  const value=Number(e.target.value)
  if(Number.isInteger(value)&&value>=40&&value<=240)change(()=>p.bpm=value)
  else e.target.value=p.bpm
}
$('order').onchange=e=>{
  const chain=e.target.value.toUpperCase()
  if(/^[A-H]{1,256}$/.test(chain))change(()=>p.chain=chain)
  else{e.target.value=p.chain;message('Use 1 to 256 scene letters A to H.')}
}
$('chain').onclick=()=>{
  change(()=>p.chaining=!p.chaining)
  if(clock){clock.queued=null;clock.index=-1;delete clock.resumeBars;delete clock.resumeLaunch}
  if(!p.chaining)p.scene=scene
  persist();sceneState()
  message(p.chaining?'One letter per bar. The chain starts on the next unscheduled downbeat.':'Repeating the current scene.')
}
$('copy').onclick=()=>$('destination').showModal()
$('cancel').onclick=()=>$('destination').close()
$('reset').onclick=()=>change(()=>p.mix.forEach(m=>{m.solo=false;m.mute=false}))
// Score.advance can consume a request before scheduleOne reads the downbeat.
// Until that read a new choice can still replace it. Bar zero is the initial
// scene, even while waiting for the very first external clock pulse.
const canLaunchHere=c=>c.step===0&&c.bar>0
const nextSceneBar=()=>clock.resumeBars?.length?clock.resumeBars.at(-1).bar+1:
  canLaunchHere(clock)?clock.bar:clock.bar+1
let sceneLaunch=null,displayedLaunchBar=null
function paintLaunch(){
  const bar=playing?nextSceneBar():null
  if(displayedLaunchBar!==bar){
    displayedLaunchBar=bar
    $('sceneTiming').hidden=bar===null
    $('nextLaunch').textContent=bar===null?'':'Next launch · Bar '+fmt(bar+1)
  }
  if(!sceneLaunch)return
  if(!playing||p.chaining){
    sceneLaunch=null
    $('sceneLaunch').textContent=''
    return
  }
  const cue=sceneLaunch
  const state=bar<=cue.bar?'Queued':shown&&shown.bar>=cue.bar?'Reached':'Scheduled'
  if(cue.state===state)return
  cue.state=state
  $('sceneLaunch').textContent='Scene '+S.letters[cue.scene]+' · Bar '+fmt(cue.bar+1)+' · '+state+cue.detail
}
function selectScene(s){
  p.chaining=false;p.scene=s
  if(playing){
    // Resolve this click from the cursor, even between animation frames.
    const bar=nextSceneBar(),now=ctx.currentTime
    const prior=frames.find(f=>!f.step&&f.when>now&&f.bar===sceneLaunch?.bar)
      ??clock.resumeBars?.at(-1)??frames.findLast(f=>canLaunchHere(f)&&f.when>now)
    const replaced=sceneLaunch?.bar===bar&&sceneLaunch.scene!==s
    const detail=(replaced?' · Replaced '+S.letters[sceneLaunch.scene]:'')+
      (prior?' · '+S.letters[prior.scene]+' already scheduled for bar '+fmt(prior.bar+1):'')
    sceneLaunch={scene:s,bar,detail}
    timing.cancelRollPair()
    clock.queued=s
  }else{
    if(clock)halt(true)
    scene=s;render()
  }
  persist();sceneState()
}
for(const [s,letter] of [...S.letters].entries()){
  bank.push(button($('bank'),'sceneButton',letter,'Scene '+letter,()=>selectScene(s)))
  button($('targets'),'',letter,'Copy to '+letter,()=>{
    $('destination').close()
    if(scene!==s){change(()=>p.scenes[s]=S.clone(p.scenes[scene]));message('Copied to scene '+letter+'.')}
  })
}
function sceneState(){
  paintLaunch()
  const queued=playing&&!p.chaining?(sceneLaunch?.scene??clock.queued):null
  bank.forEach((b,s)=>{
    pressed(b,s===scene)
    b.classList.toggle('queued',queued===s&&sceneLaunch?.state!=='Reached')
  })
  pressed($('chain'),p.chaining)
}
function focusPart(i,n=0){
  if(i!==part)octave=Math.floor(S.tracks[i].pitch/12)
  if(S.tracks[i].size===8 && $('grid').dataset.view==='late')document.querySelector('[data-view="early"]').click()
  part=i;selected=n;render()
}
function slider(id,setter){
  const slider=typeof id==='string'?$(id):id
  let started=false
  slider.oninput=()=>{
    if(!started){remember();started=true}
    slider.title=slider.value;setter(+slider.value);persist();applyMix()
    $('undo').disabled=false;$('redo').disabled=true
  }
  slider.onchange=slider.onblur=()=>{started=false}
}
slider('master',n=>p.master=n)
for(const prop of ['color','cutoff','decay'])slider(prop,n=>(lane().locks[selected]??p.mix[part])[prop]=n)
for(const prop of ['pan','send'])slider(prop,n=>p.mix[part][prop]=n)
for(const prop of ['delay','feedback','drive'])slider(prop,n=>p.fx[prop]=n)

// Use score coordinates so an Undo that replaces the score doesn't orphan
// queued voices. Each lane has its own loop length and Monotribe phase.
const cellId=(s,i,n)=>`${s}:${i}:${n}`
const liveEdits=new StudioEditHistory()
const editAddress=e=>'Scene '+S.letters[e.scene]+' · '+nameOf(e.part)+' · step '+fmt(e.step+1)
function visitLabel({visit,route,scene}){
  const path=!route||route===S.letters[scene]?'':' · '+(route.length===1?'in '+route:[...route].join(' → '))
  if(typeof visit==='string')return visit+path
  const count=visit.attacks
  const result=count?count+(count===1?' attack':' attacks'):visit.active?'no attack':'step off'
  return 'Read '+fmt(visit.bar+1)+'.'+fmt(visit.step+1)+' · '+(visit.changed?'changed · ':'')+result+path
}
// Apply read results on paint, without replacing a focused list, scrolling
// to its beginning or repeating the edit announcement on every pass.
function paintEditVisits(){
  const promoted=liveEdits.promoted
  liveEdits.promoted=false
  liveEdits.dirty=false
  if($('editHistory').hidden)return
  if(promoted){
    // A previously hidden next-read row now belongs in Deferred only.
    const list=$('editList'),top=list.scrollTop
    showLiveEdits()
    list.scrollTop=top
    return
  }
  for(const entry of liveEdits.entries){
    if(!entry.deferred)continue
    const node=$('visit-'+entry.number)
    const label=visitLabel(entry)
    if(node&&node.textContent!==label)node.textContent=label
  }
}
function editRow(e){
  const row=document.createElement('li')
  if(e.deferred)row.className='deferred'
  add(row,'span','editWhen','#'+e.number+' · '+(e.bar===null?'Lead-in':fmt(e.bar+1)+'.'+fmt(e.beat+1)))
  add(row,'span','editWhat',editAddress(e))
  add(row,'strong','',e.action)
  const result=add(row,'span','editResult',e.text)
  const last=e.previous
  const lead=last?.leadMs
  add(result,'span','editTiming',last?
    'Last read '+fmt(last.bar+1)+'.'+fmt(last.step+1)+' · '+last.ageMs+' ms before edit · '+
    (lead>0?lead+' ms to that step':lead<0?-lead+' ms past that step':'at that step'):'No prior read recorded')
  if(e.deferred)add(result,'span','editVisit',visitLabel(e)).id='visit-'+e.number
  return row
}
function showLiveEdits(latest){
  const list=$('editList'),only=$('deferredEdits').checked
  const total=liveEdits.entries.length
  $('editCount').textContent=total+' recent · '+liveEdits.deferred+' deferred'
  if(latest){
    // A hidden new edit can still push a visible one out of the last 32.
    if(!only||latest.deferred)list.prepend(editRow(latest))
    if(list.childElementCount>(only?liveEdits.deferred:total))list.lastChild.remove()
  }else{
    list.replaceChildren(...liveEdits.entries.filter(e=>!only||e.deferred).map(editRow))
    list.scrollTop=0
  }
  list.hidden=!list.childElementCount
  $('editEmpty').hidden=!list.hidden
  if(list.hidden)$('editEmpty').textContent=total?'No deferred edits in this history.':
    'Toggle a step or edit a chord or roll during playback to see what Studio queued.'
}
function clearLiveEdits(){
  liveEdits.clear()
  $('editFeedback').textContent=''
  $('deferredEdits').checked=false
  showLiveEdits()
}
$('showEdits').onclick=()=>{
  const panel=$('editHistory')
  panel.hidden=!panel.hidden
  $('showEdits').setAttribute('aria-expanded',String(!panel.hidden))
  if(!panel.hidden)showLiveEdits()
  else $('editList').replaceChildren()
}
$('deferredEdits').onchange=()=>showLiveEdits()
$('clearEdits').onclick=clearLiveEdits
// One polite message per edit. The moving playhead never refreshes it.
function reportEdit(outcome,action,prepared,stamp){
  const decision=StudioMix.editDecision(p,frames,shown,stamp?.at??ctx.currentTime,scene,part,selected,outcome)
  decision.previous=stamp?.previous??null
  const latest=liveEdits.add(decision,action,step(),prepared)
  $('editFeedback').textContent=latest.text+' · '+editAddress(latest)
  if(!$('editHistory').hidden)showLiveEdits(latest)
}
function queueEdit(replace,action,stamp){
  const blocked=ports.notes||!timing.local(ports,write)
  let prepared
  const outcome=graph.editQueued(p,frames,scene,part,selected,true,cellId(scene,part,selected),{
    replace,blocked,onFirst:frame=>{if(frame.sceneCommit)timing.sceneDeferrals++},
    onRead:(frame,attacks)=>{
      liveEdits.markRead(frame,part,selected,ctx.currentTime,frame.when)
      prepared??={bar:frame.bar,step:frame.step,attacks,active:true}
    }
  })
  reportEdit(outcome,action,prepared,stamp)
}
// Only for synchronous, single-cell edits. Let the queue check its real
// deadline before copying all eight scenes. Restore the old cell in Undo.
function changeCell(fn){
  if(!playing)return change(fn)
  const at=ctx.currentTime,s=scene,i=part,n=selected
  const prior={...step()},previous=liveEdits.previous(s,i,n,at)
  try{fn({at,previous})}
  finally{
    remember()
    undo.at(-1).scenes[s][i].steps[n]=prior
  }
  persist();render()
}
function toggle(i,n){
  if(i!==part)octave=Math.floor(S.tracks[i].pitch/12)
  part=i;selected=n
  changeCell(stamp=>{
    const cell=step(),t=S.tracks[i]
    let outcome
    // Never clear a MIDI port to retract one note. Keep transmitted
    // notes and their local sound paired.
    if(playing&&!ports.notes&&S.active(cell,i)){
      if(voices.cancelCell(cellId(scene,i,n)))outcome='removed'
      graph.editQueued(p,frames,scene,i,n,false)
    }
    if(t.drum)cell.velocity=cell.velocity?0:105
    else if(S.active(cell,i)){
      cell.note=null
      if(t.type==='synth')cell.half=null
    }else cell.note=t.pitch
    if(playing){
      if(S.active(cell,i))queueEdit(false,'Step on',stamp)
      else reportEdit(ports.notes?'midi':outcome,'Step off',null,stamp)
    }
  })
  if(playing)return
  if(n>=lane().length)message('This note is stored outside the active loop. Increase Length to hear it.')
  else if(S.active(step(),part))preview(part,n)
}
for(let j=0;j<16;j++)ruler.push(button($('ruler'),'',j+1,'Inspect step '+(j+1),()=>{
  if(j<S.tracks[part].size)focusPart(part,j)
}))
let section
S.tracks.forEach((t,i)=>{
  const first=i===0 || t.group!==S.tracks[i-1].group
  if(first){
    section=add($('grid'),'section')
    section.style.setProperty('--tone',colors[t.group])
  }
  section.dataset.group=t.group
  const line=add(section,'div','gridline')
  const title=S.groups[t.group]
  if(first)machines.push(button(line,'machine',title,'Mute '+title,()=>change(()=>{
    const group=p.mix.filter((_,j)=>S.tracks[j].group===t.group)
    const mute=!group.every(m=>m.mute)
    group.forEach(m=>m.mute=mute)
  })))
  else add(line,'div','spacer')
  const label=button(line,'part',t.label,'Select '+nameOf(i),()=>focusPart(i,Math.min(selected,t.size-1)))
  const toggles=add(line,'div','toggles')
  const mute=button(toggles,'','M','Mute '+nameOf(i),()=>change(()=>p.mix[i].mute=!p.mix[i].mute))
  const solo=button(toggles,'','S','Solo '+nameOf(i),()=>change(()=>p.mix[i].solo=!p.mix[i].solo))
  const gain=add(line,'input')
  gain.type='range';gain.min=0;gain.max=100;gain.setAttribute('aria-label',nameOf(i)+' level')
  slider(gain,n=>p.mix[i].level=n)
  const cells=add(line,'div',t.size===8?'cells short':'cells')
  const pads=Array.from({length:t.size},(_,n)=>{
    const b=button(cells,'','',nameOf(i)+' step '+(n+1),e=>e.shiftKey?focusPart(i,n):toggle(i,n))
    b.oncontextmenu=e=>{e.preventDefault();focusPart(i,n)}
    return b
  })
  const summary=t.size===8?add(cells,'div','loopLabel'):null
  lines.push({line,label,mute,solo,gain,pads,summary})
})
// Leave the clickable step projection in place and show the audible timing
// below it, including half-only hits that have no main pad on the grid.
function drawTake(b,n,flux,drum){
  let d='',description=''
  if(flux){
    const start=n*24
    const spans=flux.events.filter(e=>e.at<start+24&&e.at+e.gate>start)
    if(!spans.length)return
    const pitches=flux.events.map(e=>e.pitch),low=Math.min(...pitches),range=Math.max(100,Math.max(...pitches)-low)
    d=spans.map(e=>'M'+Math.max(0,e.at-start)+' '+(6-5*(e.pitch-low)/range)+'H'+Math.min(24,e.at+e.gate-start)).join('')
    description='Flux · '+spans.map(e=>e.pitch/100+' at tick '+e.at).join(', ')
  }else if(drum){
    const ticks=[]
    for(let at=0;at<24;at+=12/drum.roll){
      const level=at<12?drum.level:drum.half
      if(!level)continue
      ticks.push(at)
      d+='M'+(at+.6)+' 7v-'+(2+5*level/127)
    }
    if(!ticks.length)return
    description='Hit ticks · '+ticks.join(', ')
  }else return
  const make=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const svg=make('svg'),path=make('path')
  svg.setAttribute('viewBox','0 0 24 8')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('class','takeTicks')
  svg.setAttribute('aria-hidden','true')
  path.setAttribute('d',d)
  path.setAttribute('stroke','currentColor')
  path.setAttribute('stroke-width',flux?'1.6':'1.2')
  svg.append(path)
  b.append(svg)
  b.title+=' · '+description
  b.setAttribute('aria-label',b.getAttribute('aria-label')+' · '+description)
}
function drawLane(i){
  const t=S.tracks[i],l=p.scenes[scene][i],m=p.mix[i]
  const flux=S.fluxTake(p,scene,i),drum=S.drumTake(p,scene,i)
  const padsInOrder=drum&&S.drumPads(drum)
  const {line,label,mute,solo,gain,pads,summary}=lines[i]
  if(m.sample)label.dataset.sound='Sample'
  else if(m.voice)label.dataset.sound={fm:'Bell',fm2:'Electric',nubass:'NuBass',modular:'Modular',drum:'Drum'}[m.voice]
  else delete label.dataset.sound
  label.title='Select '+nameOf(i)+(m.sample?' · Sample':m.voice?' · '+S.sounds[m.voice]:'')
  label.setAttribute('aria-label',label.title)
  line.classList.toggle('selected',i===part)
  line.classList.toggle('silent',!S.audible(p,i))
  pressed(label,part===i);pressed(mute,m.mute);pressed(solo,m.solo)
  gain.title=gain.value=m.level
  pads.forEach((b,n)=>{
    const cell=l.steps[n],lit=S.active(cell,i)
    b.classList.toggle('lit',lit)
    b.classList.toggle('mark',i===part&&n===selected)
    b.classList.toggle('out',n>=l.length)
    b.classList.toggle('extra',!!(cell.slide||cell.tie||cell.offset||cell.half!=null||cell.roll||cell.stutter))
    b.classList.toggle('locked',!!l.locks[n])
    b.classList.toggle('conditional',!!cell.condition&&cell.condition!=='always')
    b.style.setProperty('--strength',(50+(cell.velocity??110)*.39)+'%')
    pressed(b,lit)
    b.textContent=''
    if(lit){
      if(t.drum)add(b,'span','strike')
      else b.textContent=cell.note!==null?S.note(cell.note):'½'
    }
    b.title=nameOf(i)+' · '+(n+1)+(n>=l.length?' (outside loop)':'')+' · '+
      (lit?(t.drum?'Velocity '+cell.velocity:S.note(cell.note)+(cell.half!=null?' + '+S.note(cell.half):'')):'Rest')
    if(t.size===8){
      b.setAttribute('aria-label',nameOf(i)+' step '+(n+1))
      if(n<l.length&&(flux||drum))drawTake(b,n,flux,padsInOrder?.[n])
    }
  })
  if(summary){
    const count=l.steps.slice(0,l.length).filter(s=>S.active(s,i)).length
    summary.textContent=''
    add(summary,'b',null,l.length+(l.length===1?' step':' steps'))
    const hits=drum?padsInOrder.slice(0,l.length).reduce((sum,s)=>sum+s.roll*(Number(!!s.level)+Number(!!s.half)),0):count
    add(summary,'span',null,flux?flux.events.length+' Flux':hits+(t.drum?(hits===1?' hit':' hits'):' active'))
    const phase=add(summary,'span','phase')
    for(let j=0;j<l.length;j++)add(phase,'i')
    drawPhase(i)
  }
}
function drawPhase(i){
  const l=p.scenes[scene][i]
  const pos=shown?localPos(i,shown.position):null,n=pos===null?-1:pos%l.length
  lines[i].summary.querySelectorAll('i').forEach((node,j)=>node.classList.toggle('now',j===n))
}
function render(){
  const take=p.keysTake||p.beatsTake
  $('placeSolo').hidden=!!take
  $('takeOriginal').hidden=$('takePatch').hidden=$('compareTake').hidden=!take
  if(take){
    const keys=p.soloPair?globalThis.StudioSolo?.selected!=='beats':!!p.keysTake
    $('takeOriginal').textContent=(keys?'Keys':'BEATS')+' take ↓'
    $('takePatch').textContent=keys?'Keys patch ↓':'BEATS kit ↓'
    $('compareTake').textContent=p.soloPair?'Keys + BEATS · Compare':(SoloParts.enabled(p)?'Solo sound · ':'Compare take · ')+SoloPlayback.mode(p)
  }
  const clips=S.sampleCount(p)
  $('kitCount').hidden=!clips
  $('kitCount').textContent=String(clips)
  $('title').value=p.name;$('order').value=p.chain;$('bpm').value=externalTempo||p.bpm
  showTiming(playing?shown:null)
  $('master').value=p.master
  $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
  machines.forEach((b,g)=>pressed(b,p.mix.every((m,i)=>S.tracks[i].group!==g||m.mute)))
  lines.forEach((_,i)=>drawLane(i))
  sceneState();editor();applyMix();showRack()
  pressed($('linked'),p.linked)
  for(const prop of ['delay','feedback','drive'])$(prop).value=p.fx[prop]
}
// Part editor and live pads. The editor never sends MIDI.
function option(select,value,text){const o=add($(select),'option',null,text);o.value=value}
option('half','','Off')
for(let n=0;n<=127;n++){option('pitch',n,S.note(n));option('half',n,S.note(n))}
for(const name of Object.keys(S.chords))option('chord',name,name)
function showControl(id,on){$(id).parentElement.hidden=!on}
function editor(){
  const t=S.tracks[part],s=step(),m={...p.mix[part],...lane().locks[selected]}
  const bass=t.type==='bass',keysPart=t.type==='keys',synth=t.type==='synth'
  document.querySelector('.editor').style.setProperty('--tone',colors[t.group])
  $('instrument').textContent=S.groups[t.group]
  $('part').textContent=t.label
  const choices=S.voices(part)
  const group=m.sample?'sample':choices[0]
  if($('voice').dataset.group!==group){
    $('voice').dataset.group=group
    $('voice').replaceChildren(new Option('Original',''))
    for(const id of choices)option('voice',id,S.sounds[id])
    if(m.sample)option('voice','sample','Sample kit')
  }
  $('voice').value=m.sample?'sample':m.voice??''
  $('editSynth').hidden=!['fm','fm2','modular'].includes(m.voice)
  $('rhythm').hidden=!t.drum
  $('length').textContent=''
  for(let n=1;n<=t.size;n++)option('length',n,n)
  $('length').value=lane().length
  for(const k of ['cutoff','decay','color','pan','send']){$(k).value=m[k];$(k).title=m[k]}
  pressed($('capture'),!!lane().locks[selected])
  $('capture').textContent=lane().locks[selected]?'Unlock tone':'Lock tone'
  showControl('condition',part>=12);showControl('roll',part===22)
  $('accent').hidden=part!==22;pressed($('accent'),s.accent)
  showControl('stutter',part>=12&&part<22)
  showControl('depth',part>=12&&part<22&&!!s.stutter)
  $('condition').value=s.condition??'always';$('roll').value=s.roll??''
  $('stutter').value=s.stutter??0;$('depth').value=s.depth??92
  $('stepLabel').textContent='Step '+fmt(selected+1)
  $('on').textContent=t.drum?'Hit':'Note'
  pressed($('on'),S.active(s,part))
  showControl('pitch',!t.drum);showControl('chord',keysPart);showControl('gate',!t.drum)
  showControl('velocity',!synth);showControl('offset',keysPart);showControl('lock',keysPart)
  showControl('half',synth)
  $('pitch').value=s.note??t.pitch
  $('chord').value=s.chord??'Single'
  $('half').value=s.half??''
  $('gate').max=bass?6:keysPart?96:24
  $('gate').title=bass?'MIDI clocks per note':'24 ticks per step'
  $('gate').value=s.gate??1
  $('velocity').min=t.drum?0:1
  $('velocity').value=s.velocity??0
  $('offset').value=s.offset??0
  $('lock').value=s.cutoff??''
  $('link').hidden=!bass&&!synth
  $('link').textContent=bass?'Slide':'Tie'
  pressed($('link'),!!(s.slide||s.tie))
  pressed($('write'),write)
  drawPads()
}
$('length').onchange=e=>change(()=>lane().length=+e.target.value)
$('clear').onclick=()=>change(()=>{const next=S.empty(part);lane().steps=next.steps;lane().locks=next.locks})
// Pin the destination while a running chain moves through other scenes.
$('rhythm').onclick=()=>{
  const i=part,s=scene,t=S.tracks[i],row=lane(),dialog=$('pattern')
  if(!t.drum)return
  const pulses=$('pulses'),rotation=$('rotation'),strength=$('strength'),layer=$('layer')
  const strip=$('pulseStrip'),listen=$('listenPattern'),apply=$('usePattern')
  dialog.style.setProperty('--tone',colors[t.group])
  $('patternPart').textContent='Scene '+S.letters[s]+' · '+nameOf(i)+' · '+row.length+' steps'
  pulses.max=row.length;pulses.value=Math.ceil(row.length*3/8)
  rotation.max=row.length-1;rotation.value=0
  pulses.disabled=rotation.disabled=row.length===1
  strength.value=105;layer.checked=false
  const velocities=()=>S.rhythm(row,+pulses.value,+rotation.value,+strength.value,layer.checked)
  let audition=null
  function silence(){
    audition?.voices?.stop()
    audition=null
    listen.textContent='Preview'
    for(const cell of strip.children)cell.classList.remove('now')
  }
  function refresh(){
    silence()
    for(const field of [pulses,rotation,strength])field.nextElementSibling.value=field.value
    const next=velocities(),hits=[]
    strip.replaceChildren()
    next.forEach((v,n)=>{
      add(strip,'i',v?'hit':'')
      if(v)hits.push(n+1)
    })
    $('pulseSummary').textContent='Hit steps · '+hits.join(' ')
    apply.disabled=next.every((v,n)=>row.steps[n].velocity===v)
    $('patternNote').textContent=apply.disabled?'This rhythm matches the current loop.':
      (layer.checked?'Adds hits to empty steps. ':'Removes hits outside the pattern. ')+
      'Kept hits retain their velocity. Tone locks and hidden steps stay in place.'
  }
  for(const field of [pulses,rotation,strength,layer])field.oninput=refresh
  listen.onclick=async()=>{
    if(audition){silence();return}
    const run=audition={}
    listen.textContent='Stop preview'
    try{
      await audio()
      if(audition!==run||!dialog.open)return
      // A dry, single pass bypasses the project mixer, recording bus and MIDI.
      const owner=ctx,test=S.clone(row),out=ctx.createGain()
      out.gain.value=p.master/160
      out.connect(ctx.destination)
      run.voices=new Voices(ctx,null,voices.noise)
      const first=ctx.currentTime+.03,delta=S.duration(tempoScore())
      velocities().forEach((v,n)=>{
        test.steps[n].velocity=v
        for(const hit of S.events(test,i,n,row.length,{recording:true})){
          run.voices.hit(out,first+(n+hit.offset/24)*delta,hit.gate*delta/24,
            hit.note,hit.velocity,t.type,S.params(p,s,i,n))
        }
      })
      function tick(){
        if(audition!==run)return
        if(ctx!==owner){silence();return}
        const step=Math.floor((ctx.currentTime-first)/delta)
        if(step>=row.length){silence();return}
        for(const [n,cell] of [...strip.children].entries())cell.classList.toggle('now',n===step)
        requestAnimationFrame(tick)
      }
      tick()
    }catch(err){silence();$('patternNote').textContent='Preview unavailable. '+err.message}
  }
  apply.onclick=()=>{
    const next=velocities()
    dialog.close()
    if(row!==p.scenes[s][i]){message('The project changed. Reopen Rhythm to try again.');return}
    change(()=>next.forEach((v,n)=>row.steps[n].velocity=v))
    message('Rhythm applied to '+nameOf(i)+' in scene '+S.letters[s]+'. Undo restores the previous hits.')
  }
  dialog.onclose=silence
  refresh()
  dialog.showModal()
}
// Replace one local Keys, Beats or Kick step as a group. StudioMix also
// checks that it was local when read and still belongs to this score.
function changePhrase(fn,action){
  changeCell(stamp=>{
    fn()
    if(playing){
      if(S.active(step(),part))queueEdit(true,action(),stamp)
      else reportEdit('off',action(),null,stamp)
    }
  })
}
$('accent').onclick=()=>changePhrase(()=>step().accent=!step().accent,()=>step().accent?'Accent on':'Accent off')
$('condition').onchange=e=>changePhrase(()=>step().condition=e.target.value,()=>'Pass · '+e.target.selectedOptions[0].text)
$('stutter').onchange=e=>changePhrase(()=>step().stutter=+e.target.value,()=>'Stutter · '+e.target.selectedOptions[0].text)
$('roll').onchange=e=>changePhrase(()=>step().roll=e.target.value||null,()=>'Roll · '+(step().roll||'Off'))
$('capture').onclick=()=>change(()=>{
  const {color,decay,cutoff}=p.mix[part]
  lane().locks[selected]=lane().locks[selected]?null:{color,decay,cutoff:step().cutoff??cutoff}
})
$('on').onclick=()=>toggle(part,selected)
$('link').onclick=()=>change(()=>{
  const k=part<3?'slide':'tie'
  step()[k]=!step()[k]
})
function pitchTo(s,n){
  const highest=s.chord?127-S.chords[s.chord].at(-1):127
  s.note=Math.min(n,highest)
}
$('pitch').onchange=e=>{
  changePhrase(()=>pitchTo(step(),+e.target.value),()=>'Pitch · '+S.note(step().note))
  if(!playing)preview(part,selected)
}
$('chord').onchange=e=>changePhrase(()=>{
  const s=step()
  s.chord=e.target.value
  if(s.note!==null)pitchTo(s,s.note)
},()=>'Chord · '+step().chord)
$('half').onchange=e=>change(()=>step().half=e.target.value===''?null:+e.target.value)
for(const id of ['gate','velocity','offset','lock','depth']){
  $(id).onchange=()=>{
    const field=$(id)
    if(id==='lock'&&field.value===''){change(()=>step().cutoff=null);return}
    if(!field.value||!field.validity.valid){editor();return}
    if(id==='depth')changePhrase(()=>step().depth=+field.value,()=>'Depth · '+step().depth)
    else change(()=>step()[id==='lock'?'cutoff':id]=+field.value)
  }
}
$('write').onclick=()=>{
  write=!write;pressed($('write'),write)
  message(write?'Overdub on. Tap live pads to write notes. While stopped the cursor advances.':'Overdub off. Play freely without editing the pattern.')
}
$('octDown').onclick=()=>{octave=Math.max(0,octave-1);drawPads()}
$('octUp').onclick=()=>{octave=Math.min(9,octave+1);drawPads()}
const pads=Array.from(keys,(key,k)=>{
  const b=button($('pads'),'',key,key,e=>{if(!e.detail)tap(k)})
  b.onpointerdown=e=>{if(e.button===0){e.preventDefault();tap(k)}}
  return b
})
function drawPads(){
  const t=S.tracks[part]
  $('octDown').disabled=t.drum||octave===0
  $('octUp').disabled=t.drum||octave===9
  $('octave').textContent=t.drum?'Vel':S.note(octave*12)
  pads.forEach((pad,k)=>{
    const label=t.drum?String(17+10*k):S.note(octave*12+k)
    pad.textContent=label
    pad.title=label+' · '+keys[k]
    pad.setAttribute('aria-label',t.label+' '+label+' on '+keys[k])
    pad.classList.toggle('sharp',!t.drum&&[1,3,6,8,10].includes(k))
    add(pad,'span',null,keys[k])
  })
}
function tap(k){
  const i=part,t=S.tracks[i],note=octave*12+k
  const pos=playing&&shown&&shown.scene===scene?localPos(i,shown.position):null
  const n=pos===null?selected:pos%lane().length
  const s=lane().steps[n]
  const chord=step().chord
  const pitches=t.drum?[t.pitch]:i===3?S.pitches({note,chord}):[note]
  const level=t.drum?17+10*k:(s.velocity??96)
  pads[k].classList.add('down')
  clearTimeout(pads[k].timer)
  pads[k].timer=setTimeout(()=>pads[k].classList.remove('down'),160)
  if(write&&(!playing||pos!==null)){
    change(()=>{
      if(t.drum)s.velocity=level
      else{
        if(i===3)s.chord=chord
        pitchTo(s,note)
      }
      selected=playing?n:(n+1)%lane().length
    })
    if(!playing&&t.size===16&&$('grid').dataset.view!=='mix'){
      const view=selected>=8?'late':'early'
      document.querySelector('.pages [data-view="'+view+'"]').click()
    }
  }
  audio().then(()=>{
    const ticks=i<3?s.gate*4:s.gate??12
    for(const pitch of pitches)trigger(i,{note:pitch,gate:ticks,velocity:level,offset:0,cutoff:p.scenes[scene][i].locks[n]?.cutoff??s.cutoff},ctx.currentTime,S.params(p,scene,i,n))
  }).catch(err=>message(err.message))
}
document.addEventListener('keydown',e=>{
  if(dialogOpen()||e.repeat||e.altKey)return
  const key=e.key.toUpperCase()
  if((e.ctrlKey||e.metaKey)&&key==='S'&&!e.shiftKey){
    e.preventDefault()
    if(e.target.matches('input,textarea'))e.target.blur()
    $('save').click()
    return
  }
  if(e.target.matches('input,select,textarea'))return
  if(e.ctrlKey||e.metaKey){
    if(key==='Z'||key==='Y'){
      e.preventDefault()
      $(key==='Y'||e.shiftKey?'redo':'undo').click()
    }
  }else if(e.code==='Space'){
    if(e.target.closest('button,a,audio,summary'))return
    e.preventDefault();$('play').click()
  }else if(keys.includes(key)&&key.length===1){e.preventDefault();tap(keys.indexOf(key))}
})

// Twelve buses, one stereo master. Audio is created only after a user gesture.
const timing=new StudioTiming()
function setTimingMode(mode){
  if(playing||recordPending||recorder?.active||$('play').disabled){
    message('Stop playback and recording before changing timing.')
    return false
  }
  timing.select(mode)
  return true
}
function applyMix(){
  if(!ctx)return
  graph.update(tempoScore())
}
let health,paintFrame,playWarm=null
async function audio(rebuild=false,coldPlay=false,coldRecord=false,warm=null){
  if(typeof AudioContext==='undefined')throw Error('Playback needs a browser with Web Audio.')
  if(!$('audioRecovery').hidden&&!rebuild)throw Error('Choose Restore audio before playing or connecting MIDI.')
  if(health?.timer&&!health.check())throw Error('Choose Restore audio before continuing.')
  // The first real audio user takes ownership. From this point the warm-up
  // button must never close the shared context, even during an async preview.
  if(playWarm&&!warm)endPlayWarm('Audio is in use. No further warm-up needed.')
  if(!ctx){
    const owner=ctx=new AudioContext({latencyHint:StudioOutput.current})
    if(warm){warm.owner=owner;warm.created=performance.now()}
    health=new StudioAudioHealth(owner,reason=>{if(ctx===owner)suspendStudio(reason)})
    try{
      meter=ctx.createAnalyser();meter.fftSize=1024
      // Keep the scrolling meter off the speaker and recorder paths. One
      // unity bus carries the limited signal. The analyser only observes it.
      monitorBus=ctx.createGain()
      recorder=new TakeRecorder(ctx,monitorBus,saveTake)
      // Load only on a Record request. The writer stays disconnected until
      // the transport has checked its generation and audio is ready.
      if(coldRecord&&owner.audioWorklet)recorder.prepare()
      graph=new StudioMix(ctx,p)
      levels=new Float32Array(meter.fftSize)
      graph.output.connect(monitorBus)
      monitorBus.connect(ctx.destination)
      monitorBus.connect(meter)
      voices=graph.voices
      if(!coldPlay&&timing.prepareChord(owner,p,clock??S.cursor(p),ports,write))voices.prepareOpening()
      // StudioMix already applied p synchronously. Only a different tempo
      // source needs a second visit to the mixer before the first voice.
      if(tempoScore()!==p)applyMix()
      if(warm)warm.connected=performance.now()
      paintFrame=requestAnimationFrame(update)
    }catch(err){suspendStudio('Cannot prepare audio.');throw err}
  }
  const monitor=health
  try{
    const resumed=ctx.state==='running'?null:monitor.wait(ctx.resume())
    if(SoloParts.enabled(p))await Promise.all([resumed,SoloTransport.prepare(ctx)])
    else if(resumed)await resumed
    if(monitor!==health)throw Error('Audio was interrupted.')
    monitor.watch()
  }catch(err){
    if(health===monitor)suspendStudio('Audio could not start.')
    throw err
  }
}
function endPlayWarm(note,release=false){
  const job=playWarm
  if(!job)return
  playWarm=null
  $('warmStatus').textContent=note
  $('warmPlay').disabled=false
  $('releasePlay').hidden=true
  if(!release||!ctx||ctx!==job.owner)return
  health?.dispose()
  cancelAnimationFrame(paintFrame)
  const owner=ctx
  ctx=voices=graph=meter=monitorBus=levels=recorder=health=null
  lastMeter=0
  paintMeter(0)
  if(owner.state!=='closed')owner.close().catch(()=>{})
}
$('releasePlay').onclick=()=>{
  endPlayWarm('Audio released. The next Play will start from cold.',true)
  $('warmPlay').focus()
}
$('warmPlay').onclick=async()=>{
  if(playWarm)return
  const label=$('warmStatus')
  if(playing||recordPending||recorder?.active||preparingTake||$('play').disabled||
    ports.opening||!timing.local(ports,write)||ports.notes||testController||
    $('runTiming').disabled||!$('cancelScan').hidden){
    label.textContent='Stop playback and recording, finish timing checks, turn off Overdub and disconnect MIDI first.'
    return
  }
  if(ctx){label.textContent='Audio is already open. Play will check its clock.';return}
  $('warmPlay').disabled=true
  $('releasePlay').hidden=false
  $('releasePlay').textContent='Cancel'
  label.textContent='Opening audio and waiting for the clock…'
  const job=playWarm={at:performance.now()}
  try{
    await audio(false,false,false,job)
    if(playWarm!==job)return
    const owner=job.owner,first=owner.currentTime
    let positive=first>0?performance.now():null
    // Observe a fresh advance even when setup crossed the age threshold.
    // The normal Play gate still runs on every click.
    while(playWarm===job){
      const now=performance.now(),age=owner.currentTime
      if(owner.state!=='running'||now-job.at>4000)throw Error('Clock unavailable. Check your audio output and retry.')
      timing.sampleWarm(job,owner,now)
      if(age>0)positive??=now
      if(age>first&&age>=timing.settings.warmup){
        job.ready=true
        const ms=Math.round
        $('releasePlay').textContent='Release audio'
        label.textContent='Ready in '+ms(now-job.at)+' ms. Context '+ms(job.created-job.at)+
          ' ms, mixer '+ms(job.connected-job.created)+' ms. First positive clock reading by '+
          ms(positive-job.at)+' ms. Close Timing and press Play when ready.'
        return
      }
      await new Promise(resolve=>setTimeout(resolve,12))
    }
  }catch(error){
    if(playWarm===job)endPlayWarm(error.message,true)
  }
}
$('restoreAudio').onclick=async()=>{
  const button=$('restoreAudio')
  button.disabled=true
  const generation=transportGeneration
  try{
    await audio(true)
    const owner=health,before=ctx.currentTime
    await owner.wait(new Promise(resolve=>{
      const probe=()=>{
        if(owner!==health||ctx.currentTime>before)return resolve()
        setTimeout(probe,20)
      }
      probe()
    }),3000)
    if(owner===health&&generation===transportGeneration){
      $('audioRecovery').hidden=true
      checkRoute()
      message('Audio restored. Press Play when ready. Reapply any MIDI routes separately.')
    }
  }catch(err){
    if(ctx&&generation===transportGeneration)suspendStudio('Audio is still unavailable.')
    message('Check your audio device, then choose Restore audio again.')
  }finally{button.disabled=false}
}
function trigger(i,event,start,mix=p.mix[i],transmit=true,elapsed,stamp,origin,opening){
  const current=tempoScore()
  if(!elapsed||!SoloParts.enabled(p)||!SoloTransport.owns(p,i))graph.hit(current,i,event,start,mix,elapsed,origin,opening)
  if(transmit&&S.audible(p,i)&&ports.notes)
    ports.hit(i,event,mix,stamp??performance.now()+Math.max(0,start-ctx.currentTime)*1000,
      elapsed?t=>elapsed(t)*1000:S.duration(current)*1000/24)
}
async function preview(i,n){
  const events=S.playEvents(p,scene,i,n,n+1,{recording:true,chase:true})
  try{await audio();events.forEach(e=>trigger(i,e,ctx.currentTime,S.params(p,scene,i,n),false))}catch(err){message(err.message)}
}
$('voice').onchange=()=>{
  const id=$('voice').value
  if(id&&!S.voices(part).includes(id))return
  if(p.mix[part].sample&&!confirm('Replace this sample on every scene? Undo restores it.')){
    $('voice').value='sample';return
  }
  change(()=>{
    delete p.mix[part].sample
    delete p.mix[part].patch
    if(id)p.mix[part].voice=id
    else delete p.mix[part].voice
  })
  message((S.sounds[id]??'Original')+' · '+nameOf(part)+' in all scenes. MIDI routing unchanged.')
}
$('hearVoice').onclick=async()=>{
  if(recordPending||recorder?.active||playing||$('play').disabled){
    message('Stop playback and recording before auditioning a sound.');return
  }
  const i=part,n=selected,score=p,bar=scene
  if(!S.audible(p,i)||!p.mix[i].level||!p.master){
    message('Check the mute, solo, part and master levels before auditioning.');return
  }
  try{
    await audio()
    if(p!==score||scene!==bar||part!==i||playing||recordPending||recorder?.active)return
    const cell=p.scenes[bar][i].steps[n],t=S.tracks[i]
    const events=S.playEvents(p,bar,i,n,n+1,{recording:true,chase:true})
    const mix=S.params(p,bar,i,n),at=ctx.currentTime+.024
    if(!events.length)events.push({note:cell.note??t.pitch,gate:24,velocity:96,offset:0})
    for(const event of events)trigger(i,event,at,mix,false)
    message((mix.sample?'Sample kit':S.sounds[mix.voice]??'Original')+' · local preview only')
  }catch(err){message(err.message)}
}
let chaseFlux=false
function schedule(firstStamp){
  if(!playing||!health.check())return
  let now=ctx.currentTime
  timing.wake(performance.now(),when,now,ports,write)
  // Account for voice setup time. Yield to Stop and input even under sustained load.
  for(let queued=0;queued<4&&playing&&timing.canRead(when,now,p,clock,ports,write,
      chaseFlux||globalThis.StudioRehearsal?.clickEnabled||sceneLaunch&&sceneLaunch.state!=='Reached');queued++){
    if(timing.observeStep(when,now)){
      if(graph.solo){graph.solo.close();graph.solo=null}
      graph.rack?.stop()
      timing.stopForRestart(voices,now,p,clock,ports,write)
      when=timing.restartAt(when,now,ports,write)
      ports.silence(false);frames=[];chaseFlux=true
      globalThis.StudioRehearsal?.silence()
      message('Playback re-timed after a browser delay. Keep this tab active while recording.')
    }
    when+=scheduleOne(when,firstStamp)
    timing.previewNext(p,clock,ports,write)
    // advance() can clear clock.queued before the requested bar is read.
    if(sceneLaunch&&sceneLaunch.state!=='Reached')timing.cancelRollPair()
    firstStamp=undefined
    now=ctx.currentTime
  }
}
function scheduleOne(when,stamp=timing.stamp(when,ctx.currentTime)){
    const c=clock
    const committed=canLaunchHere(c)&&c.resumeBars?.[0]
    if(committed){
      // A manual launch turns off Chain, whose timing map may have a
      // different meter and even tempo changes inside this committed bar.
      c.index=committed.index
      c.position=committed.position
      c.scene=committed.scene
      c.resumeBars=c.resumeBars.slice(1)
    }else if(canLaunchHere(c)&&c.queued!==null){
      if(c.scene!==c.queued){c.scene=c.queued;c.position=0}
      c.queued=null
    }
    if(c.scene!==lastScene){voices.stop(when);lastScene=c.scene}
    const parts=p.scenes[c.scene]
    // A queued scene or a change to Chain takes effect on the next downbeat.
    // Finish the current measure at its original length even after a live edit.
    if(committed){
      activeBar=committed.activeBar
      measureMap=committed.measureMap
    }else if(!c.step||!activeBar||!measureMap||measureMap.bpm!==p.bpm&&measureMap.chaining===p.chaining&&measureMap.chain===p.chain){
      arrangementMap()
      measureMap=activeMap
      activeBar=measureMap.map.bars[c.index]??measureMap.map.bars[0]
    }
    const {map}=measureMap
    const tick=activeBar.tick+c.step*24
    const following=ports.mode==='follow',base=map.loopTime(tick)
    const us=following?60000000/(externalTempo||p.bpm):map.tempoAt(tick)
    const elapsed=following?t=>t*us/96000000:timing.stepTime(t=>map.loopTime(tick+t)-base,ports,write)
    ports.tick(stamp,t=>elapsed(t)*1000)
    globalThis.StudioAutomation?.step(tick,stamp,elapsed,map.ticks,c)
    globalThis.StudioRehearsal?.click(c.step,activeBar.meter,when)
    if(!following){
      graph.delay.delayTime.setValueAtTime(us*3/4000000,when)
      for(const e of map.events){
        if(e.tick>=tick+24)break
        if(e.tick>tick&&e.us)graph.delay.delayTime.setValueAtTime(e.us*3/4000000,when+elapsed(e.tick-tick))
      }
    }
    // A long Keys gate or Monotribe tie can reach past several short measures.
    let remaining=activeBar.steps-c.step
    const nextScene=c.resumeBars?.[0]?.scene??c.queued
    if(nextScene===null&&p.chaining){
      for(let j=1;remaining<64&&j<=p.chain.length;j++){
        const index=(c.index+j)%p.chain.length
        if(S.letters.indexOf(p.chain[index])!==c.scene)break
        remaining+=arrangementMap().bars[index].steps
        if(j===p.chain.length)remaining=Infinity
      }
    }else if(nextScene===null||nextScene===c.scene)remaining=Infinity
    // Remember only local steps. Use their original time map and scene
    // boundary when a newly lit cell catches up with the queue.
    const edit=!ports.notes&&timing.local(ports,write)
      ? StudioMix.editWindow(p,parts,elapsed,remaining):null
    graph.rack?.step(graph,tick,when,elapsed(24))
    if(SoloParts.enabled(p))SoloTransport.step(graph,p,c,when,elapsed,chaseFlux)
    if(liveEdits.pending.size)liveEdits.enterScene(c.scene)
    parts.forEach((l,i)=>{
      const n=S.timeAt(p,i,c.position)
      if(n===null)return
      const options={chase:chaseFlux,recording:write&&i===part}
      const events=S.playEvents(p,c.scene,i,n,n+remaining,options)
      // The wire has integer note numbers. Keep pitch changes in the step
      // where they occur so a stop or seek can still cancel the unsent ones.
      const wire=ports.notes&&(p.monotribeFlux||p.monotribeMotion)&&(i===4||i===8)
      // An empty local step has no envelope to build. A separate MIDI
      // pitch change may still need the part settings on a held note.
      const mix=events.length||wire?S.params(p,c.scene,i,n):null
      if(wire&&S.audible(p,i)){
        const stampMs=t=>elapsed(t)*1000
        for(const hit of S.playEvents(p,c.scene,i,n,n+remaining,{...options,midi:true,notesOnly:!globalThis.StudioAutomation?.sending}))
          ports.hit(i,hit,mix,stamp,stampMs)
      }
      liveEdits.read(c,i,l,n,events.length,ctx.currentTime,when)
      if(edit&&events.length)edit.occupied.add(i)
      const origin=events.length&&!ports.notes?cellId(c.scene,i,n%l.length):undefined
      for(const event of events){
        trigger(i,event,when,mix,!wire,elapsed,stamp,origin,timing.openingTag)
        if(ports.mode!=='follow')timing.observeVoice(when+elapsed(event.offset),ctx.currentTime)
      }
    })
    chaseFlux=false
    frames.push({...c,when,us,meter:activeBar.meter,tick,activeBar,measureMap,edit,sceneCommit:timing.sceneCommit})
    if(c.resumeBars?.length){
      const pending=c.queued
      c.queued=nextScene
      S.advance(c,p,activeBar.steps)
      c.queued=pending
    }else S.advance(c,p,activeBar.steps)
    return elapsed(24)
}
function showTiming(frame){
  const first=p.timing?.length?arrangementMap().bars[0]:null
  const bpm=externalTempo||60000000/(frame?.us??first?.us??60000000/p.bpm)
  $('timeBadge').textContent=(frame?.meter??first?.meter??'4/4')+' · '+Number(bpm.toFixed(2))+' BPM'
  $('timeBadge').hidden=!first
}
function playState(){
  if($('io').open)globalThis.StudioAutomation?.transport()
  const b=$('play')
  b.classList.toggle('running',playing)
  b.lastChild.nodeValue=playing?'Pause':'Play'
  b.setAttribute('aria-label',playing?'Pause':'Play')
}
// The audio clock can begin before the UI thread finishes opening the audio
// device. Wait once for the new context to advance before scheduling beat one.
let transportGeneration=0
async function readyToPlay(generation,record=false,preview=null){
  const coldPlay=!ctx&&!record
  const coldRecord=!ctx&&record
  await audio(false,coldPlay||coldRecord,coldRecord)
  if(generation!==transportGeneration)return false
  if(!playing&&(p.rackClips||graph.rack)){
    const owner=graph,cancel=()=>generation!==transportGeneration||graph!==owner
    owner.rack?.stop();owner.rack=null
    if(p.rackClips){
      message('Preparing Rack parts…')
      const rack=await RackClips.prepare(ctx,p,{cancel})
      if(cancel())return false
      owner.rack=rack
    }
  }
  if(record)recorder.prepare()
  for(const {sample} of p.mix)if(sample)StudioSamples.prepare(ctx,sample)
  if(playing||ports.mode==='follow'){timing.lastStartup=null;return true}
  const gate=timing.startupGate(ctx,p,clock??S.cursor(p),ports,write,preview)
  let startup=gate()
  if(!startup){
    let stock=(coldPlay||coldRecord)&&timing.prepareChord(ctx,p,clock??S.cursor(p),ports,write)?voices:null
    const target=coldPlay?timing.playTarget(ctx,ports,write,!!stock):
      coldRecord&&stock&&timing.mode==='live'&&!ports.notes?timing.warmup(ctx,p,clock??S.cursor(p),ports,write):null
    const cue=target?recorder.openingCue(target):null
    let quick=target?3:0
    if(!stock&&(coldPlay||coldRecord))stock=timing.bassStock(voices,ctx,p,clock??S.cursor(p),ports,write)
    const deadline=performance.now()+3000
    const notice='Preparing audio…',previous=$('status').textContent
    message(notice)
    try{
      while(!startup&&generation===transportGeneration){
        if(performance.now()>deadline)throw Error('Audio has not started. Return to this tab and try again.')
        const delay=quick?timing.recordPoll(ctx,quick,target):timing.settings.poll
        if(delay<timing.settings.poll)quick--
        await timing.startupPoll(stock,cue,delay)
        stock=null
        startup=gate(performance.now(),write,!!(coldPlay&&target===.040&&voices?.reserve))
      }
    }finally{
      if(cue){cue.onended=null;cue.disconnect()}
      if($('status').textContent===notice)message(previous)
    }
  }
  if(generation!==transportGeneration)return false
  timing.lastStartup=startup
  return true
}
function start(preview=null,warm=null){
  if(playing||!health?.check())return
  const resume=!!clock
  if(!clock){clock=S.cursor(p);lastScene=clock.scene}
  if(!p.chaining&&clock.resumeLaunch){
    sceneLaunch=clock.resumeLaunch
    delete clock.resumeLaunch
  }else if(!p.chaining&&clock.queued!==null)
    sceneLaunch={scene:clock.queued,bar:nextSceneBar(),detail:''}
  const stable=!!voices?.reserve&&timing.warmReady(warm,ctx,performance.now())
  const lead=timing.begin(ports.mode==='follow'?null:ctx,p,clock,ports,write,preview,warm?.owner,stable)
  const now=ctx.currentTime
  chaseFlux=true
  playing=true;when=now+lead
  if(ports.mode==='follow'){
    message('Waiting for MIDI clock.')
    armTimeout()
  }else{
    const stamp=timing.stamp(when,now)
    ports.start(resume,stamp)
    schedule(stamp)
    if(playing)timer=setInterval(schedule,timing.settings.poll)
  }
  playState()
}
function halt(reset,interrupted=false){
  if(playWarm&&!interrupted)endPlayWarm('Warm-up canceled. No playback started.',true)
  preparingTake?.abort()
  $('editFeedback').textContent=''
  liveEdits.end(interrupted?'Interrupted before read':reset?'Stopped before read':'Paused before read')
  if(liveEdits.dirty)paintEditVisits()
  globalThis.StudioPad?.release?.()
  globalThis.StudioAutomation?.stop()
  globalThis.StudioRehearsal?.stop()
  transportGeneration++
  clearInterval(timer);clearTimeout(watchdog)
  const pausedAt=!reset&&playing?ctx?.currentTime:null
  ports.silence(true,interrupted)
  stopInput()
  // Pause can arrive between paints. Never replay a step that has already
  // reached the audio clock just because its highlight was still pending.
  let reached
  if(pausedAt!=null)while(frames.length&&frames[0].when<=pausedAt)reached=frames.shift()
  // Rewinding to the first unread audio frame must not lose B when
  // advance() already consumed B, nor move a later request for C into B.
  if(!reset&&playing&&!p.chaining&&sceneLaunch&&sceneLaunch.state!=='Reached'&&
      (!reached||reached.bar<sceneLaunch.bar)){
    const pending=sceneLaunch.bar===nextSceneBar()
    const bars=frames.filter(canLaunchHere).map(({bar,scene,index,position,activeBar,measureMap})=>
      ({bar,scene,index,position,activeBar,measureMap}))
    clock.resumeBars=bars.concat(clock.resumeBars??[])
    clock.resumeLaunch={...sceneLaunch,state:null}
    if(pending)clock.queued=sceneLaunch.scene
  }
  if(!reset&&frames.length){
    clock={...frames[0],queued:clock.queued,resumeBars:clock.resumeBars,resumeLaunch:clock.resumeLaunch}
    activeBar=clock.activeBar
    measureMap=clock.measureMap
  }
  frames=[];playing=false
  if(ctx){
    if(graph?.solo){graph.solo.close();graph.solo=null}
    graph?.rack?.stop()
    voices?.stop(ctx.currentTime)
    graph?.delay.delayTime.cancelScheduledValues(ctx.currentTime)
  }
  if(reached)paintStep(reached)
  if(reset){
    clock=shown=activeBar=measureMap=null;lastScene=null;clockPulse=0
    showTiming(null)
    $('position').textContent='01.01'
    document.querySelectorAll('.beat,.current,.now').forEach(n=>n.classList.remove('beat','current','now'))
    if(recorder?.active)recorder.stop()
  }
  sceneState()
  playState()
}
$('play').onclick=async()=>{
  if(playing){halt(false);return}
  $('play').disabled=true
  const preview=timing.preopened(ctx)
  const prepared=playWarm?.ready?playWarm:null
  try{if(await readyToPlay(transportGeneration,false,preview)&&!playing)start(preview,prepared)}catch(err){message(err.message)}
  finally{$('play').disabled=false}
}
$('stop').onclick=()=>halt(true)
// A performer can pay the cold clock cost before the downbeat. Only load
// the module. No recording node, timing.begin, playback or MIDI request.
$('cancelPrepare').onclick=()=>preparingTake?.abort()
$('prepareTake').onclick=async()=>{
  const status=$('prepareStatus'),generation=transportGeneration
  const idle=()=>!playing&&!recordPending&&!recorder?.active&&!$('play').disabled&&
    timing.local(ports,write)&&!ports.notes
  if(preparingTake)return
  if($('runTiming').disabled||testController||!$('cancelScan').hidden){
    status.textContent='Finish or cancel the active timing check before preparing a take.'
    return
  }
  if(!idle()){
    status.textContent='Stop playback and recording, disconnect MIDI and turn off Overdub first.'
    return
  }
  const job=preparingTake=new AbortController()
  $('prepareTake').disabled=true
  $('cancelPrepare').hidden=false
  status.textContent='Preparing the audio clock and writer…'
  const at=performance.now()
  let timer
  const cancelled=()=>job.signal.aborted||generation!==transportGeneration||!idle()
  try{
    const stop=new Promise((_,reject)=>{
      job.signal.addEventListener('abort',()=>reject(Error('Preparation canceled.')),{once:true})
      timer=setTimeout(()=>reject(Error('Preparation timed out. Check your audio output and retry.')),4000)
    })
    await Promise.race([audio(false,true,true),stop])
    if(cancelled())throw Error('Preparation canceled.')
    const owner=ctx,writer=recorder
    await Promise.race([writer.prepare(),stop])
    if(timing.prepareChord(owner,p,clock??S.cursor(p),ports,write)&&!cancelled()&&owner===ctx)
      voices.prepareOpening()
    const observed=owner.currentTime
    while(!cancelled()&&ctx===owner&&owner.state==='running'&&
      (owner.currentTime<timing.settings.warmup||owner.currentTime<=observed))
      await Promise.race([new Promise(resolve=>setTimeout(resolve,16)),stop])
    if(cancelled()||ctx!==owner||recorder!==writer||owner.state!=='running')
      throw Error('Preparation interrupted. Check audio and try again.')
    status.textContent='Prepared in '+Math.round(performance.now()-at)+' ms. Close Timing and press Record set when ready.'
  }catch(error){
    if(generation===transportGeneration)
      status.textContent=cancelled()?'Preparation canceled. No take started.':error.message
  }finally{
    clearTimeout(timer)
    preparingTake=null
    $('prepareTake').disabled=false
    $('cancelPrepare').hidden=true
  }
}
function saveTake(blob,partial=false){
  recorder.active=false
  $('rec').disabled=false
  $('rec').lastElementChild.textContent='Record set'
  pressed($('rec'),false)
  if(blob.size<=44){message('Empty take. Start playback and record again.');return}
  if(takeURL)URL.revokeObjectURL(takeURL)
  takeURL=URL.createObjectURL(blob)
  unsavedTake=true
  $('listen').src=takeURL
  $('wav').href=takeURL
  $('takeKind').textContent=partial?'Interrupted take · partial':'Recorded set'
  $('wav').download=safeName()+'-'+stamp()+(partial?'-partial':'')+'.wav'
  const onset=TakeRecorder.openingEvidence(recorder.firstSignal,ctx.sampleRate)
  const label={quiet:'No signal detected',unobserved:'Audio present · onset unconfirmed',
    unavailable:'Audio present · clock unavailable',observed:'First audio ≈ '+Math.round(onset.ms)+' ms'}
  // Mid-playback and MIDI Follow recordings don't arm the onset detector.
  const hideOnset=partial||!recorder.anchor
  $('takeLatency').hidden=hideOnset
  $('takeLatency').textContent=hideOnset?'':' · '+label[onset.state]
  $('takeLatency').title=onset.state==='unobserved'?
    'Fewer than 128 quiet frames before the first signal. The recording cannot confirm the attack time.':
    'From starting Record set to the first master signal, including any rests. Excludes device latency.'
  $('take').hidden=false
  message('Recording complete. Save the WAV before starting another take or closing the tab.')
}
$('wav').addEventListener('click',()=>{unsavedTake=false})
$('rec').onclick=async()=>{
  $('rec').disabled=true
  if(recorder?.active){recorder.stop();return}
  recordPending=true
  try{
    if(takeURL&&!confirm('Replace the previous recording? Save its WAV first to keep it.'))return
    const actionAt=!playing&&ports.mode!=='follow'?performance.now():null
    $('listen').pause()
    const generation=transportGeneration
    if(!await readyToPlay(generation,true))return
    const take=recorder,owner=health
    const cancelled=()=>generation!==transportGeneration||owner!==health
    try{await owner.wait(take.start({actionAt,cancelled}))}
    catch(err){
      if(cancelled())return
      suspendStudio('Recording could not start.')
      throw err
    }
    if(cancelled()){take.stop();return}
    const trace=actionAt!==null&&timing.lastStartup&&timing.gateTrace
    const gateTarget=timing.lastStartup?.targetMs,samples=timing.gateSamples
    pressed($('rec'),true)
    if(!playing)start()
    if(!playing)return
    const wait=$('takeWait')
    wait.hidden=!trace
    if(trace)wait.textContent='Last Record clock check · '+gateTarget+' ms target. '+
      (trace.firstMs===null?'No clock advance observed. ':
        'First positive reading '+trace.firstMs+' ms after the check began. Another '+trace.afterFirstMs+' ms to reach the target. ')+
      'Longest gap between checks '+trace.maxPollMs+' ms. '+
      'Longest repeated positive reading with checks at most 16 ms apart '+samples.sampledFlatMs+' ms. '+
      (samples.longIntervals?samples.longIntervals+' longer '+(samples.longIntervals===1?'interval':'intervals')+
        ' totaling '+samples.longMs+' ms. Clock movement between those checks is unknown. ':'')+
      'These intervals are part of the wait and exclude setup and hardware latency.'+
      (trace.afterFirstMs+trace.firstMs>=120?' Try Prepare recording before the next take.':'')
    message('Recording the master output. Press Record again to finish. Limit 10 minutes.')
  }catch(err){message('Recording unavailable. '+err.message)}
  finally{recordPending=false;$('rec').disabled=false}
}
function paintStep(frame){
  shown=frame
  if($('io').open)globalThis.StudioAutomation?.playhead(shown.tick)
  showTiming(shown)
  if(scene!==shown.scene){scene=shown.scene;render()}
  $('position').textContent=fmt(shown.bar+1)+'.'+fmt(shown.step+1)
  lines.forEach((line,i)=>{
    const n=localPos(i,shown.position)
    // Touch only the outgoing and incoming highlights, even on a dense grid.
    line.beat?.classList.remove('beat')
    line.beat=n===null?null:line.pads[n%p.scenes[scene][i].length]
    line.beat?.classList.add('beat')
    if(i>=4&&i<12)drawPhase(i)
  })
  ruler.forEach((b,n)=>b.classList.toggle('current',n===shown.step%16))
  sceneState()
}
let lastMeter=0
function update(){
  if(!ctx)return
  if(playWarm?.ready)timing.sampleWarm(playWarm,ctx,performance.now())
  if(liveEdits.dirty)paintEditVisits()
  const now=ctx.currentTime
  globalThis.StudioRehearsal?.updateLamp(now)
  while(frames.length&&frames[0].when<=now)paintStep(frames.shift())
  // A lookahead can read a new downbeat without advancing the playhead.
  if(playing)paintLaunch()
  if(now-lastMeter>.04){
    lastMeter=now
    if(recorder.active){
      const elapsed=now-recorder.began
      $('rec').lastElementChild.textContent=fmt(Math.floor(elapsed/60))+':'+fmt(Math.floor(elapsed%60))
    }
    meter.getFloatTimeDomainData(levels)
    let peak=0
    for(let i=0;i<levels.length;i++)peak=Math.max(peak,Math.abs(levels[i]))
    paintMeter(peak)
  }
  paintFrame=requestAnimationFrame(update)
}
function paintMeter(peak){
  const c=$('meter').getContext('2d')
  const value=1+Math.log10(peak||.001)/2
  for(let j=0;j<20;j++){
    c.fillStyle=j/20<value?(j>17?'#fa7668':j>14?'#eec974':'#79dec3'):'#414750'
    c.fillRect(j*10,2,7,24)
  }
}
for(const b of document.querySelectorAll('.pages button'))b.onclick=()=>{
  $('grid').dataset.view=b.dataset.view
  document.querySelectorAll('.pages button').forEach(item=>pressed(item,item===b))
}
// panel.js initializes the view after installing the opt-in MIDI handlers.
