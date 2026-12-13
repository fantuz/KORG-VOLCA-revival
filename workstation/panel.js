'use strict'
// Project, rack and interchange controls. Port selections never travel with a project.
const racks={melody:[0,1],drums:[4,5],tribes:[2,3],all:[0,1,2,3,4,5]}
function showRack(){
  for(const section of document.querySelectorAll('#grid section'))section.hidden=!racks[rack].includes(+section.dataset.group)
  for(const b of document.querySelectorAll('[data-rack]'))pressed(b,b.dataset.rack===rack)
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
  $('info').showModal()
}
$('info').onclose=()=>{
  const artist=$('artist').value.replace(/[\x00-\x1f\x7f]/g,'')
  const notes=$('notes').value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'')
  if(artist!==p.meta.artist||notes!==p.meta.notes)change(()=>p.meta={artist,notes})
}
function arrangement(){
  const value=$('songText').value.toUpperCase().replace(/\s/g,'')
  const valid=/^[A-H]{1,256}$/.test(value)
  $('bars').textContent=valid?value.length+' bars · '+(value.length*240/p.bpm).toFixed(1)+' seconds':'Enter up to 256 letters A–H.'
  $('setChain').disabled=!valid
  return valid?value:null
}
$('arrange').onclick=()=>{
  $('songText').value=p.chain
  arrangement();$('song').showModal()
}
$('songText').oninput=arrangement
for(const letter of S.letters)button($('songButtons'),'',letter,'Append '+letter,()=>{
  $('songText').value+=letter
  arrangement()
})
$('setChain').onclick=()=>{
  const chain=arrangement()
  if(!chain)return
  change(()=>{p.chain=chain;p.chaining=true})
  if(clock){clock.index=-1;clock.queued=null}
  $('song').close()
}

const renders=[]
for(const [i,title] of S.groups.entries())option('source',i,title)
$('bounce').onclick=()=>{
  const bars=StudioMix.bars(p)
  $('firstBar').value=1;$('lastBar').value=Math.min(bars,Math.floor(p.bpm/2))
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
  const snapshot=S.clone(p),base=safeName()
  $('renderAudio').disabled=true
  try{
    while(renders.length)URL.revokeObjectURL(renders.pop())
    $('files').replaceChildren()
    for(const group of groups){
      const label=S.groups[group]||'Mix'
      $('progress').textContent='Rendering '+label+'…'
      await new Promise(resolve=>setTimeout(resolve,25))
      const wav=await StudioMix.render(snapshot,group,from,to)
      const link=add($('files'),'a',null,label+' ↓')
      link.download=base+'-'+label.replaceAll(' ','-')+'-'+from+'-'+to+'.wav'
      link.href=URL.createObjectURL(wav);renders.push(link.href)
    }
    $('progress').textContent='Ready. Save each WAV below before the next render.'
  }catch(err){$('progress').textContent=err.message}
  finally{$('renderAudio').disabled=false;updateStemInfo()}
}
function saveMidi(embed){
  try{
    const format=+$('smf').value,ppq=+$('ppq').value
    const from=+$('midiFirst').value,to=+$('midiLast').value
    const bytes=MidiFile.encode(p,embed?{embed}:{embed,format,ppq,from,to})
    download(safeName()+(embed?'-project.mid':'-sequence.mid'),new Blob([bytes],{type:'audio/midi'}))
    $('midiResult').textContent=(embed?'Project and sequence':'Type '+format+' · '+ppq+' PPQ · bars '+from+'–'+to)+' · '+bytes.length+' bytes'
  }catch(err){$('midiResult').textContent=err.message}
}
$('midi').onclick=()=>{
  $('midiFirst').value=1
  $('midiLast').value=$('midiFirst').max=$('midiLast').max=StudioMix.bars(p)
  activity();clearInterval(activityTimer);activityTimer=setInterval(activity,500)
  $('io').showModal()
}
$('saveMidi').onclick=()=>saveMidi(true)
$('plainMidi').onclick=$('saveDaw').onclick=()=>saveMidi(false)
$('loadMidi').onclick=()=>{$('io').close();$('file').click()}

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
  from.max=info.bars;from.value=1;count.value=Math.min(256,info.bars)
  let preview
  function clear(){
    preview=null;accept.disabled=true;more.hidden=true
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
      const meter=info.meters.findLast(m=>m.bar<=startBar)?.meter||'4/4'
      const changes=[...info.meters,...info.tempos].filter(m=>m.bar>startBar&&m.bar<=r.requestedEndBar)
        .sort((a,b)=>a.tick-b.tick)
      const summary=changes.slice(0,4).map(m=>'Bar '+m.bar+' · '+(m.meter||m.bpm+' BPM'))
      if(changes.length>4)summary.push('+'+(changes.length-4)+' more')
      $('mapInfo').textContent=[preview.project.bpm+' BPM at import · source meter '+meter,...summary].join(' / ')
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
    from.oninput=count.oninput=more.onclick=accept.onclick=$('previewMidi').onclick=null
  }
  $('range').showModal()
  review()
}

// MIDI input stays on a separate path from outgoing step and pad messages.
const inputVoices=new Map()
let watchdog,clockPulse=0,lastPulses=[],mapped=false
function releaseInput(channel,note,time){
  const key=128*channel+note,held=inputVoices.get(key)
  if(!held)return
  held.voice.stop()
  inputVoices.delete(key)
  if(held.written && held.written.note===note && write){
    const max=held.i<3?6:held.i===3?96:24
    const duration=(time-held.start)/(S.duration(tempoScore())*1000)*(held.i<3?6:24)
    held.written.gate=Math.max(1,Math.min(max,Math.round(duration)))
    persist();editor()
  }
}
function stopInput(){
  for(const held of inputVoices.values())held.voice.stop()
  inputVoices.clear()
}
function inputNote(channel,note,velocity,time){
  const i=mapped?MidiFile.inverse(channel,note):part
  if(i===null||!ctx)return
  releaseInput(channel,note,time)
  const pos=playing&&shown&&shown.scene===scene?localPos(i,shown.position):null
  const target=p.scenes[scene][i]
  const n=pos===null?Math.min(selected,target.length-1):pos%target.length
  const t=S.tracks[i],s=target.steps[n],voice=new Voices(ctx,null,voices.noise)
  if(inputVoices.size>=32)stopInput()
  voice.hit(graph.parts[i].input,ctx.currentTime,t.drum ? .12 : 30,
    t.drum?t.pitch:note,velocity,t.type,S.params(p,scene,i,n))
  const held={voice,start:time,i}
  inputVoices.set(128*channel+note,held)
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
    for(let n=0;n<position;n++)S.advance(clock,p)
    clockPulse=0
    return
  }
  if(cmd===0xfa||cmd===0xfb){
    if(playing)halt(false)
    if(cmd===0xfa){clock=null;clockPulse=0}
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
function portsOff(){
  if(ports.mode==='follow'&&playing)halt(false)
  stopInput()
  ports.disconnect()
  clockPulse=externalTempo=0;lastPulses=[]
  $('bpm').disabled=false;$('bpm').value=p.bpm
  $('connections').textContent='Local software instruments · MIDI off'
  $('midi').classList.remove('connected')
  $('portInfo').textContent='MIDI disconnected.'
}
function refreshPorts(){
  for(const [name,list] of [['midiIn',ports.access.inputs],['midiOut',ports.access.outputs]]){
    const select=$(name),value=select.value
    select.replaceChildren()
    option(name,'','Off')
    for(const port of list.values())if(port.state!=='disconnected')option(name,port.id,port.name||port.id)
    if(list.has(value))select.value=value
  }
}
let recordTone=false,selectProgram=false,lastTone=null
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
  persist();drawLane(i)
  if(i===part&&n===selected)editor()
  $('undo').disabled=false;$('redo').disabled=true
}
const ports=new LiveMidi({note:inputNote,release:releaseInput,transport:realtime,ports:refreshPorts,
  control:inputControl,
  program(channel,n){if(selectProgram&&n<8&&!dialogOpen())selectScene(n)},
  lost(text,following){if(following&&playing)halt(false);portsOff();message(text);$('portInfo').textContent=text}})
const channels=LiveMidi.defaultChannels().map(ch=>{
  const i=MidiFile.inverse(ch-1,36)
  const title=ch===10?'Beats · 10 drums':nameOf(i).replace('Volca ','')
  const select=add(add($('channelMap'),'label',null,title),'select')
  select.id='route'+ch
  for(let n=1;n<=16;n++)option(select.id,n,n)
  select.value=ch
  return select
})
$('defaults').onclick=()=>channels.forEach((select,i)=>select.value=i+1)
function activity(){
  const s=ports.stats
  $('activity').textContent=[s.rx+' received',s.tx+' sent',s.noteOns+' notes',s.controlChanges+' tone CCs',
    s.programChanges+' programs',s.clocks+' clocks',s.jitterMs===null?'Waiting for clock':
    s.jitterMs.toFixed(2)+' ms clock variation',s.ignored+' ignored',s.errors+' errors',
    s.disconnects+' lost ports',s.panics+' panics'].join(' · ')
}
let activityTimer
$('io').onclose=()=>clearInterval(activityTimer)
$('resetStats').onclick=()=>{ports.resetStats();activity()}
$('panic').onclick=()=>{
  halt(true);ports.panic();stopInput();activity()
  $('portInfo').textContent='Transport stopped. Check the receiver for any held notes.'
}
$('grant').onclick=async()=>{
  try{
    await ports.enable()
    $('grant').hidden=true;$('routes').hidden=false;$('virtualChoice').hidden=false
    $('portInfo').textContent='Choose ports and apply. No ports selected by default.'
  }catch(e){$('portInfo').textContent='MIDI unavailable. '+e.message}
}
$('connect').onclick=async()=>{
  if(playing||recorder?.active){$('portInfo').textContent='Stop playback and the recording before changing routing.';return}
  try{
    const remap=LiveMidi.validateChannels(channels.map(el=>+el.value))
    if(($('receiveCC').checked||$('programs').checked)&&!$('midiIn').value)throw Error('Select an input for controller or program messages.')
    await audio()
    ports.connect($('midiIn').value,$('midiOut').value,$('sync').value,$('sendNotes').checked,$('sendCC').checked,remap)
    stopInput();clockPulse=externalTempo=0;lastPulses=[];lastTone=null
    $('bpm').value=p.bpm
    recordTone=$('receiveCC').checked;selectProgram=$('programs').checked
    mapped=$('map').value==='channels'
    $('bpm').disabled=ports.mode==='follow'
    const active=!!ports.input||ports.notes||ports.mode==='send'
    const text=active?'MIDI · '+[ports.input?'input':'',ports.notes?'notes out':'',ports.mode+' clock'].filter(Boolean).join(' · '):'MIDI off'
    $('portInfo').textContent=$('connections').textContent=text
    $('midi').classList.toggle('connected',active)
  }catch(err){$('portInfo').textContent=err.message}
}
$('off').onclick=portsOff
if(location.protocol==='https:'){
  $('desktop').hidden=false
  $('desktop').onclick=()=>window.open('https://github.com/fantuz/KORG-VOLCA-revival/releases','_blank','noopener,noreferrer')
  $('portable').hidden=false
  $('portable').onclick=()=>{
    const a=document.createElement('a')
    a.href=location.href
    a.download='Volca-Revival-Studio-0.9.html'
    a.click()
  }
}
window.addEventListener('pagehide',()=>{halt(true);portsOff()})
render();paintMeter(0)
