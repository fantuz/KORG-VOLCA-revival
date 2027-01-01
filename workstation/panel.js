'use strict'
// Project, rack and interchange controls. Port selections never travel with a project.
const racks={melody:[0,1],drums:[4,5],tribes:[2,3],all:[0,1,2,3,4,5]}
function showRack(){
  for(const section of document.querySelectorAll('#grid section'))section.hidden=!racks[rack].includes(+section.dataset.group)
  for(const b of document.querySelectorAll('[data-rack]'))pressed(b,b.dataset.rack===rack)
  $('openMotion').hidden=!racks[rack].includes(2)
  $('openOriginal').hidden=!racks[rack].includes(2)||!p.monotribeOriginal
  const status=$('tribeNow')
  const state=tribeState(scene)
  status.hidden=!racks[rack].includes(2)||!state.total
  if(!status.hidden){
    status.textContent=''
    add(status,'strong',null,'MONOTRIBE Live · '+state.text)
    status.append('  ·  Traces show original timing. Editing a row switches it to the grid. Undo restores the take.')
  }
}
function tribeState(current){
  let flux=0,drums=0,total=0
  for(const t of p.monotribeFlux??[]){
    if(current!=null&&current!==t.scene)continue
    total++
    if(S.fluxTake(p,t.scene,t.unit==='a'?4:8))flux++
  }
  for(const t of p.monotribeDrums??[]){
    if(current!=null&&current!==t.scene)continue
    total++
    if(S.drumMatches(p.scenes[t.scene][(t.unit==='a'?5:9)+['kick','snare','hat'].indexOf(t.part)],t))drums++
  }
  let grid=total-flux-drums
  let motion=0
  for(const take of p.monotribeMotion??[]){
    if(current!=null&&current!==take.scene)continue
    if(S.motionTake(p,take.scene,take.unit==='a'?4:8))motion++
    else if(!p.monotribeFlux?.some(t=>t.scene===take.scene&&t.unit===take.unit))grid++
    total++
  }
  const text=[flux&&flux+' native Flux '+(flux===1?'take':'takes'),drums&&drums+' native drum '+(drums===1?'row':'rows'),
    motion&&motion+' motion',grid&&grid+' on grid'].filter(Boolean).join(' · ')
  return {text,total}
}
for(const b of document.querySelectorAll('[data-rack]'))b.onclick=()=>{
  rack=b.dataset.rack
  if(!racks[rack].includes(S.tracks[part].group))focusPart(S.tracks.findIndex(t=>t.group===racks[rack][0]))
  else showRack()
}
$('linked').onclick=()=>change(()=>p.linked=!p.linked)
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
$('details').onclick=()=>{
  $('artist').value=p.meta.artist;$('notes').value=p.meta.notes
  const takes=p.monotribeFlux||[]
  const state=tribeState()
  $('fluxInfo').hidden=!state.total
  if(state.total){
    const count=takes.reduce((n,t)=>n+t.events.length,0)
    $('fluxInfo').textContent='Monotribe Live · '+takes.length+' stored Flux takes · '+count+
      ' events. '+state.text+'. Edited or disabled rows play the grid. Studio audio follows the original pitch. MIDI notes round to semitones.'
  }
  $('info').showModal()
}
$('info').onclose=()=>{
  const artist=$('artist').value.replace(/[\x00-\x1f\x7f]/g,'')
  const notes=$('notes').value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'')
  if(artist!==p.meta.artist||notes!==p.meta.notes)change(()=>p.meta={artist,notes})
}
const renders=[]
for(const [i,title] of S.groups.entries())option('source',i,title)
$('bounce').onclick=()=>{
  const bars=StudioMix.bars(p)
  const map=S.timeline(p)
  const over=map.bars.findIndex(b=>map.secondsAt(b.tick+b.steps*24)>120+1e-9)
  $('firstBar').value=1;$('lastBar').value=over<0?bars:Math.max(1,over)
  $('firstBar').max=$('lastBar').max=bars
  $('scope').textContent=p.chaining?'Chain · '+bars+' bars':'Scene '+S.letters[p.scene]+' · one bar. Enable Chain for a longer render.'
  updateStemInfo()
  $('outputs').showModal()
}
$('renderAudio').onclick=async()=>{
  if(recorder?.active||recordPending){$('progress').textContent='Finish the live recording first.';return}
  if(stemMode())return renderStems()
  const source=+$('source').value,from=+$('firstBar').value,to=+$('lastBar').value
  const groups=source===-2?S.groups.map((_,i)=>i):[source]
  const snapshot=S.clone(p),base=safeName(),leadIn=renderLead()
  $('renderAudio').disabled=true
  try{
    while(renders.length)URL.revokeObjectURL(renders.pop())
    $('files').replaceChildren()
    for(const group of groups){
      const label=S.groups[group]||'Mix'
      $('progress').textContent='Rendering '+label+'…'
      await new Promise(resolve=>setTimeout(resolve,25))
      const wav=await StudioMix.render(snapshot,group,from,to,{leadIn})
      const link=add($('files'),'a',null,label+' ↓')
      link.download=base+'-'+label.replaceAll(' ','-')+'-'+from+'-'+to+'.wav'
      link.href=URL.createObjectURL(wav);renders.push(link.href)
    }
    $('progress').textContent='Ready. Save each WAV below before the next render.'
  }catch(err){$('progress').textContent=err.message}
  finally{$('renderAudio').disabled=false;updateStemInfo()}
}
function saveMidi(embed,include){
  if(embed&&include===undefined)return chooseAudio('Project MIDI',[p],choice=>saveMidi(true,choice))
  try{
    const format=+$('smf').value,ppq=+$('ppq').value
    const from=+$('midiFirst').value,to=+$('midiLast').value
    const song=embed&&!include?S.withoutSamples(p):p
    const bytes=MidiFile.encode(song,embed?{embed}:{embed,format,ppq,from,to})
    download(safeName()+(embed?(include?'-project.mid':'-no-audio-project.mid'):'-sequence.mid'),new Blob([bytes],{type:'audio/midi'}))
    const bars=StudioMix.bars(p)
    const info=embed?'Project and sequence · '+bars+(bars===1?' bar':' bars'):'Type '+format+' · '+ppq+' PPQ · bars '+from+'–'+to
    $('midiResult').textContent=info+' · '+bytes.length+' bytes'
  }catch(err){$('midiResult').textContent=err.message}
}
$('midi').onclick=()=>{
  globalThis.StudioAutomation?.refresh()
  updatePreview()
  $('midiFirst').value=1
  $('midiLast').value=$('midiFirst').max=$('midiLast').max=StudioMix.bars(p)
  activity();clearInterval(activityTimer);activityTimer=setInterval(activity,250)
  $('io').showModal()
  $('io').scrollTop=0
}
$('saveMidi').onclick=()=>saveMidi(true)
$('plainMidi').onclick=$('saveDaw').onclick=()=>saveMidi(false)
$('loadMidi').onclick=()=>{$('io').close();$('file').click()}

// Use the actual file writer's pitch and controller assignments. No MIDI
// permission, devices or user-specific live channels enter this table.
for(const [i,part] of S.tracks.entries()){
  const [ch,pitch]=MidiFile.route(i,0)
  const ids=MidiFile.controls(i,p.mix[i]).slice(-3).map(([cc])=>cc)
  const row=add($('fileRoutes'),'tr')
  for(const label of [ch+1,nameOf(i),part.drum?pitch:'Varies',ids.join(' ')])
    add(row,'td',null,label)
}

// Show the requested source range, even when only its first eight unique
// scenes will fit. Keep source positions separate from rebased Studio ticks.
function showSourceMap(info,r){
  const start=r.sourceStartTick
  const tempo=info.tempos.findLast(e=>e.tick<=start)
  const meter=info.meters.findLast(e=>e.tick<=start)
  const events=[...info.tempos,...info.meters]
    .filter(e=>e.tick>start&&e.bar<=r.requestedEndBar).sort((a,b)=>a.tick-b.tick)
  const size=8
  let page=0
  $('sourceStart').textContent='Source · '+tempo.bpm+' BPM · '+meter.meter+' · '+info.ppq+' PPQ'
  $('sourceRange').textContent='Bars '+r.startBar+'–'+r.requestedEndBar+' · absolute file ticks from '+start+
    (events.length?'':' · no later changes')
  $('sourceMap').hidden=false
  $('sourcePages').hidden=events.length<=size
  function draw(){
    const list=$('sourceEvents')
    list.replaceChildren()
    for(const row of events.slice(page,page+size)){
      const label='Bar '+row.bar+' · tick '+row.tick+' · '+(row.meter||row.bpm+' BPM')
      add(list,'li',null,label+(row.bar>r.endBar?' · outside fit':''))
    }
    $('mapBack').disabled=page===0
    $('mapMore').disabled=page+size>=events.length
    $('mapPage').textContent=(page+1)+'–'+Math.min(page+size,events.length)+' of '+events.length
  }
  $('mapBack').onclick=()=>{page-=size;draw()}
  $('mapMore').onclick=()=>{page+=size;draw()}
  draw()
}

// Keep the source available only while the preview is open. Do not change
// the running project until the user accepts the selected range.
function openMidi(bytes,readNotes){
  $('importNotes').checked=false
  const info=MidiFile.inspect(bytes)
  if(info.embedded&&!readNotes){
    const result=MidiFile.decode(bytes)
    project(result.project,result.warnings)
    return
  }
  const quantity=(n,label)=>n+' '+label+(n===1?'':'s')
  $('sourceInfo').textContent=[info.name.slice(0,64)||'MIDI sequence',quantity(info.bars,'bar'),
    quantity(info.tracks,'track'),quantity(info.notes,'note'),quantity(info.controls,'CC')].join(' · ')
  const from=$('fromBar'),count=$('barCount'),accept=$('useMidi'),more=$('nextRange')
  $('sourceMap').open=false
  from.max=info.bars;from.value=1;count.value=Math.min(256,info.bars)
  let preview
  function clear(){
    preview=null;accept.disabled=true;more.hidden=true
    $('sourceMap').hidden=true
    $('mapBack').onclick=$('mapMore').onclick=null
    $('fit').textContent='Preview the new range before importing.'
    $('mapInfo').textContent='';$('losses').replaceChildren()
  }
  function review(){
    clear()
    if(!from.reportValidity()||!count.reportValidity())return
    try{
      const startBar=+from.value,barCount=+count.value
      preview=MidiFile.decode(bytes,{startBar,barCount,preferEmbedded:false})
      const r=preview.report
      showSourceMap(info,r)
      const map=S.timeline(preview.project),first=map.events[0]
      const changes=map.events.slice(1)
      const summary=changes.slice(0,4).map(m=>{
        const b=map.bars.findLast(b=>b.tick<=m.tick)
        return ['Bar '+(startBar+b.bar-1)+' tick '+(m.tick-b.tick),m.meter,
          m.us?Number((60000000/m.us).toFixed(3))+' BPM':''].filter(Boolean).join(' · ')
      })
      if(changes.length>4)summary.push('+'+(changes.length-4)+' more')
      $('mapInfo').textContent='Studio · '+[Number((60000000/first.us).toFixed(3))+' BPM · '+first.meter+' · 96 PPQ',...summary].join(' / ')
      $('fit').textContent='Bars '+r.startBar+'–'+r.endBar+' · '+quantity(r.scenes,'scene')+' · '+
        quantity(r.reused,'repeat')+' · '+r.importedNotes+' of '+quantity(r.sourceNotes,'note')+' retained'
      for(const note of preview.warnings)add($('losses'),'li',null,note)
      more.hidden=r.endBar>=info.bars
      accept.disabled=false
    }catch(e){$('fit').textContent=e.message}
  }
  from.oninput=count.oninput=clear
  $('previewMidi').onclick=review
  more.onclick=()=>{
    from.value=preview.report.endBar+1
    count.value=Math.min(256,info.bars-from.value+1)
    review()
  }
  accept.onclick=()=>{
    if(!preview)return
    $('range').close()
    project(preview.project)
  }
  $('range').onclose=()=>{
    clear()
    from.oninput=count.oninput=more.onclick=accept.onclick=$('previewMidi').onclick=null
  }
  $('range').showModal()
  review()
}

// MIDI input stays on a separate path from outgoing step and pad messages.
const inputVoices=new Map()
let watchdog,clockPulse=0,lastPulses=[],mapped=false
let bridgeSound=null,bridgeLimit
function bridgeInput(point){
  if(!point){
    clearTimeout(bridgeLimit)
    bridgeSound?.stop()
    bridgeSound=null
    return
  }
  if(!ctx)return
  if(bridgeSound)return bridgeSound.move(point)
  const i=point.voice
  bridgeSound=StudioPad.start(ctx,voices.noise,graph.parts[i].input,S.tracks[i].type,
    S.params(p,scene,i,0),point,1)
  // Each Pad voice has a finite envelope. Release it even if a virtual cable goes silent.
  bridgeLimit=setTimeout(()=>{bridgeInput(null);ports.player?.clear()},60000)
}
function stopChannel(channel){
  for(const [key,held] of inputVoices)if(key>>7===channel){
    held.voice.stop();inputVoices.delete(key)
  }
}
function bendChannel(channel,cents){
  for(const [key,held] of inputVoices)if(key>>7===channel&&!S.tracks[held.i].drum)
    for(const note of held.voice.live)for(const osc of note.sources)
      osc.detune?.setTargetAtTime(cents,ctx.currentTime,.005)
}
function releaseInput(channel,note,time){
  const key=128*channel+note,held=inputVoices.get(key)
  if(!held)return
  held.voice.stop()
  inputVoices.delete(key)
  if(held.written && held.written.note===note && write){
    const max=held.i<3?6:held.i===3?96:24
    const seconds=(time-held.start)/1000
    const ticks=held.map?held.map.tickAt(held.phase+seconds)-held.map.tickAt(held.phase):
      seconds*24/S.duration(tempoScore())
    const duration=ticks/(held.i<3?4:1)
    held.written.gate=Math.max(1,Math.min(max,Math.round(duration)))
    persist();editor()
  }
}
function stopInput(){
  bridgeInput(null)
  ports.player?.clear()
  for(const held of inputVoices.values())held.voice.stop()
  inputVoices.clear()
}
function inputNote(channel,note,velocity,time){
  timing.observeInput(time)
  const i=mapped?MidiFile.inverse(channel,note):part
  if(i===null||!ctx)return
  releaseInput(channel,note,time)
  const pos=playing&&shown&&shown.scene===scene?localPos(i,shown.position):null
  const target=p.scenes[scene][i]
  const n=pos===null?Math.min(selected,target.length-1):pos%target.length
  const t=S.tracks[i],s=target.steps[n],voice=new Voices(ctx,null,voices.noise)
  if(inputVoices.size>=32){
    const first=inputVoices.keys().next().value
    inputVoices.get(first).voice.stop()
    inputVoices.delete(first)
  }
  voice.hit(graph.parts[i].input,ctx.currentTime,t.drum ? .12 : 30,
    t.drum?t.pitch:note,velocity,t.type,S.params(p,scene,i,n))
  const held={voice,start:time,i}
  if(playing&&shown&&ports.mode!=='follow'&&p.timing?.length){
    held.map=shown.measureMap.map
    held.phase=held.map.secondsAt(shown.tick)+ctx.currentTime-shown.when
  }
  inputVoices.set(128*channel+note,held)
  const bend=ports.player?.bends.get(channel)
  if(bend)bendChannel(channel,bend)
  if(write&&(!playing||pos!==null)){
    change(()=>{
      if(!t.drum){
        if(i===3)s.chord='Single'
        s.note=note
        held.written=s
      }
      if(Object.hasOwn(s,'velocity'))s.velocity=velocity
      if(!playing&&i===part)selected=(n+1)%target.length
    })
  }
}
function armTimeout(){
  clearTimeout(watchdog)
  watchdog=setTimeout(()=>{
    if(playing&&ports.mode==='follow'){halt(false);message('MIDI clock stopped. Send Start or Continue to resume.')}
  },1000)
}
function realtime(cmd,time,position){
  if(cmd===0xfc){halt(false);return}
  if(cmd===0xf2){
    if(playing)return
    clock=S.cursor(p)
    const map=arrangementMap()
    for(let n=0;n<position;n++)S.advance(clock,p,map.bars[clock.index].steps)
    activeBar=map.bars[clock.index];measureMap=activeMap
    clockPulse=0
    return
  }
  if(cmd===0xfa||cmd===0xfb){
    if(playing)halt(false)
    if(cmd===0xfa){clock=activeBar=null;clockPulse=0}
    lastPulses=[];start();return
  }
  if(cmd!==0xf8||!playing)return
  armTimeout()
  lastPulses.push(time)
  if(lastPulses.length>25)lastPulses.shift()
  if(lastPulses.length>=7){
    const bpm=Math.round(60000*(lastPulses.length-1)/(24*(time-lastPulses[0])))
    if(bpm>=40&&bpm<=240&&bpm!==externalTempo){
      externalTempo=bpm
      $('bpm').value=bpm
      graph.update(tempoScore())
    }
  }
  if(clockPulse===0)scheduleOne(ctx.currentTime+.004)
  clockPulse=(clockPulse+1)%6
}
function portsOff(retain=false,suspended=false){
  if(retain===true)retainRoute()
  else forgetRoute()
  flushKnobs()
  if(ports.mode==='follow'&&playing)halt(false)
  stopInput()
  if(suspended)ports.suspend()
  else ports.disconnect()
  globalThis.StudioAutomation?.transport()
  resetRouteDisplay()
  clockPulse=externalTempo=0;lastPulses=[]
  $('bpm').disabled=false;$('bpm').value=p.bpm
  $('connections').textContent='Local software instruments · MIDI off'
  $('midi').classList.remove('connected')
  $('portInfo').textContent='MIDI disconnected.'
}
function refreshPorts(){
  const access=ports.access
  for(const [name,list] of [['midiIn',access?.inputs],['midiOut',access?.outputs]]){
    const select=$(name),value=select.value
    select.replaceChildren()
    option(name,'','Off')
    if(!testController)select.disabled=!access
    if(!list)continue
    for(const port of list.values())if(port.state!=='disconnected')option(name,port.id,port.name||port.id)
    if(list.has(value)&&list.get(value).state!=='disconnected')select.value=value
  }
  $('grant').hidden=!!access||!!previousRoute?.lost
  for(const key of ['connect','off','panic','virtualChoice'])$(key).hidden=!access
  if(!access){$('testPath').value='local';resetCable()}
  $('portCount').textContent=access?($('midiIn').length-1)+' in · '+($('midiOut').length-1)+' out':'Port list expired'
  StudioRig.refresh()
  checkRoute()
}
let recordTone=false,selectProgram=false,lastTone=null
// A fast controller can send many CCs per frame. Update the score immediately
// but serialize the draft and repaint each affected row at most once per batch.
const knobRows=new Set()
let knobTimer=null
function flushKnobs(){
  if(knobTimer===null)return
  clearTimeout(knobTimer);knobTimer=null
  persist()
  for(const i of knobRows)drawLane(i)
  if(knobRows.has(part))editor()
  knobRows.clear()
}
window.addEventListener('beforeunload',flushKnobs,{capture:true})
function inputControl(channel,number,value,time,i,key){
  if(!recordTone||!write||dialogOpen())return
  const l=p.scenes[scene][i]
  const pos=playing&&shown&&shown.scene===scene?localPos(i,shown.position):null
  if(playing&&pos===null)return
  const n=pos===null?Math.min(selected,l.length-1):pos%l.length
  const before=l.locks[n],{cutoff,color,decay}=p.mix[i]
  if(before?.[key]===value)return
  // Group a continuous knob sweep into one undo entry.
  if(lastTone?.lane!==l||lastTone.n!==n||lastTone.key!==key||
      lastTone.lock!==before||lastTone.undo!==undo.at(-1)||redo.length||time-lastTone.time>400)remember()
  l.locks[n]??={cutoff:l.steps[n].cutoff??cutoff,color,decay}
  l.locks[n][key]=value
  lastTone={lane:l,n,key,time,lock:l.locks[n],undo:undo.at(-1)}
  knobRows.add(i)
  if(knobTimer===null)knobTimer=setTimeout(flushKnobs,16)
  $('undo').disabled=false;$('redo').disabled=true
}
const ports=new LiveMidi({beforeInput:()=>health?.check(),note:inputNote,release:releaseInput,transport:realtime,ports:refreshPorts,
  automation:(...args)=>globalThis.StudioAutomation?.receive(...args),
  automated:(wire,cc)=>globalThis.StudioAutomation?.owns(wire,cc),
  disarm:()=>globalThis.StudioAutomation?.stop(),
  control:inputControl,
  bridge:bridgeInput,bend:bendChannel,stopChannel,
  knob:(ch,n,v,time,target)=>inputControl(ch,n,v,time,part,target),
  learned:()=>showAssignment(),
  mapConflict:text=>{$('assignment').textContent=text},
  knobState:target=>readKnobState(target),
  program(channel,n){if(selectProgram&&n<8&&!dialogOpen())selectScene(n)},
  lost(text,following){lostRoute(text,following)}})
const channels=LiveMidi.defaultChannels().map(ch=>{
  const i=MidiFile.inverse(ch-1,36)
  const title=ch===10?'Beats · 10 drums':nameOf(i).replace('Volca ','')
  const select=add(add($('channelMap'),'label',null,title),'select')
  select.id='route'+ch
  for(let n=1;n<=16;n++)option(select.id,n,n)
  select.value=ch
  return select
})
$('defaults').onclick=()=>{channels.forEach((select,i)=>select.value=i+1);settingsChanged()}
function activity(){
  const s=ports.stats
  $('activity').textContent=[s.rx+' received',s.tx+' sent',s.noteOns+' notes',s.controlChanges+' CCs',
    s.programChanges+' programs',s.clocks+' clocks',s.jitterMs===null?'Waiting for clock':
    s.jitterMs.toFixed(2)+' ms clock variation',s.ignored+' ignored',s.errors+' errors',
    s.disconnects+' lost ports',s.panics+' panics',
    ...(s.stale?[s.stale+' ignored after wake due to old or missing timestamps']:[])].join(' · ')
  $('timingStatus').textContent=timing.report(ctx)
  $('lastIn').textContent='IN   '+wireMessage(ports.lastIn)
  $('lastOut').textContent='OUT  '+wireMessage(ports.lastOut)
  for(const [id,count] of [['rxLamp',s.rx],['txLamp',s.tx]]){
    const lamp=$(id)
    lamp.classList.toggle('pulse',count>0&&count!==Number(lamp.dataset.count))
    lamp.dataset.count=count
  }
}
let activityTimer
$('io').onclose=()=>{
  clearInterval(activityTimer)
  if(ports.player?.learning){ports.player.learning=null;showAssignment()}
  cancelApplying()
}
$('resetStats').onclick=()=>{ports.resetStats();timing.reset();activity()}
$('panic').onclick=()=>{
  cancelApplying()
  halt(true);ports.panic();stopInput();showAssignment();activity()
  $('portInfo').textContent='Transport stopped. Check the receiver for any held notes.'
}
$('grant').onclick=async()=>{
  if(!$('audioRecovery').hidden){
    $('portInfo').textContent='Close MIDI and choose Restore audio before enabling MIDI.'
    return
  }
  $('grant').disabled=true
  try{
    if(!await ports.enable(()=>$('io').open))return
    $('portInfo').textContent='Choose ports and apply. No ports selected by default.'
  }catch(e){$('portInfo').textContent='MIDI unavailable. '+e.message}
  finally{$('grant').disabled=false}
}
$('off').onclick=portsOff
if(['https:','http:','file:'].includes(location.protocol)){
  $('openBeatsSolo').hidden=false
  $('openBeatsSolo').onclick=()=>window.open('beats.html','_blank','noopener,noreferrer')
  $('openKeysSolo').hidden=false
  $('openKeysSolo').onclick=()=>window.open('keys-solo.html','_blank','noopener,noreferrer')
  $('openBass').hidden=false
  $('openBass').onclick=()=>window.open('bass.html','_blank','noopener,noreferrer')
  $('openSolo').hidden=false
  $('openSolo').onclick=()=>window.open('solo.html','_blank','noopener,noreferrer')
  $('openLive').hidden=false
  $('openLive').onclick=()=>window.open('monotribe.html','_blank','noopener,noreferrer')
}
if(location.protocol==='https:'){
  const projectURL='https://github.com/fantuz/KORG-VOLCA-revival'
  $('projectHub').href=projectURL
  $('stableRelease').href=projectURL+'/releases/latest'
  $('followMe').href='https://github.com/fantuz'
  $('projectHighlights').hidden=false
  $('projectLinks').hidden=false
  $('desktop').hidden=false
  $('desktop').onclick=()=>window.open($('stableRelease').href,'_blank','noopener,noreferrer')
  $('portable').hidden=false
  $('portable').onclick=()=>{
    const a=document.createElement('a')
    a.href=location.href
    a.download=document.title.replaceAll(' ','-')+'.html'
    a.click()
  }
}
render();paintMeter(0)
