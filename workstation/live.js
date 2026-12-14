// MIDI dialog and routing. Choices live here, outside the project and all exports.
'use strict'
let routeChange=0
for(const [id,target] of [['toLive','liveHead'],['toFiles','midiFiles'],['toTest','timingHead']])
  $(id).onclick=()=>{$(target).focus({preventScroll:true});$(target).scrollIntoView({block:'start'})}
for(let i=1;i<=16;i++)for(const name of ['inputChannel','outChannel'])option(name,i,i)
for(const [i,t] of S.tracks.entries())if(['bass','keys','synth'].includes(t.type))
  option('bridgeVoice',i,nameOf(i).replace('Volca ',''))
$('bridgeVoice').value='3'
for(const profile of MidiDevices.profiles)option('device',profile.id,profile.label)
function wireMessage(bytes){
  if(!bytes)return 'Waiting for channel data'
  const [cmd,n,v]=bytes
  const text=['Note off','Note on','Pressure','CC','Program','Pressure','Bend'][(cmd>>4)-8]
  return 'Ch '+((cmd&15)+1)+' · '+(cmd>>4===9&&!v?'Note off':text)+' '+n+(v===undefined?'':' · '+v)
}
function deviceChoice(){
  if(!$('device').value)return null
  return MidiDevices.prepare({id:$('device').value,track:+$('outTrack').value,
    channel:+$('outChannel').value,transpose:$('outShift').valueAsNumber,velocity:$('outVelocity').valueAsNumber})
}
function updatePreview(){
  const output=$('preflight')
  output.hidden=!$('device').value
  if(output.hidden)return
  try{output.textContent='Preview · '+MidiDevices.preview(deviceChoice(),p,scene)}
  catch(e){output.textContent=e.message}
}
function deviceFields(){
  const d=MidiDevices.profiles.find(item=>item.id===$('device').value)
  const before=$('outTrack').value
  $('outTrack').replaceChildren()
  if(d?.tracks){
    for(const i of d.tracks)option('outTrack',i,nameOf(i).replace('Volca ',''))
    $('outTrack').value=before!==''&&d.tracks.includes(+before)?before:'3'
  }
  for(const [field,on] of [['outTrack',d?.tracks],['outChannel',d?.channel],['outShift',d?.transpose],['outVelocity',d?.velocity],['sendCC',!d]]){
    $(field).parentElement.hidden=$(field).disabled=!on
  }
  if(d)$('sendCC').checked=false
  $('deviceHint').textContent=d?d.hint+(d.velocity?' Velocity 0 follows the part.':''):
    'Send all audible parts on the Studio channel map. Keep the output out of the input path.'
  updatePreview()
}
let keyboardChannel='0'
function inputFields(){
  const bridge=$('map').value==='bridge'
  if(bridge&&!$('inputChannel').disabled)keyboardChannel=$('inputChannel').value
  if(!bridge&&$('inputChannel').disabled)$('inputChannel').value=keyboardChannel
  if(bridge)$('inputChannel').value='2'
  $('inputChannel').disabled=bridge
  $('bridgeSettings').hidden=!bridge
  $('keySettings').hidden=$('learnPanel').hidden=bridge
  for(const id of ['programs','receiveCC']){
    $(id).parentElement.hidden=$(id).disabled=bridge
    if(bridge)$(id).checked=false
  }
}
function settingsChanged(){
  routeChange++
  $('pendingRoute').hidden=!ports.access
  updatePreview()
}
function showAssignment(){
  const k=ports.player?.knob
  $('assignment').textContent=k?'Channel '+(k.wire+1)+' · CC'+k.n+' → selected part '+k.target:'No assignment'
}
$('device').onchange=deviceFields
$('map').onchange=inputFields
$('routes').addEventListener('input',e=>{
  if(!e.target.closest('#learnPanel'))settingsChanged()
})
$('routes').addEventListener('change',e=>{
  if(!e.target.closest('#learnPanel'))settingsChanged()
})
$('latencyMode').onchange=()=>{
  if(!setTimingMode($('latencyMode').value))$('latencyMode').value=timing.mode
  activity()
}
$('learn').onclick=()=>{
  if(!ports.player||!recordTone){
    $('assignment').textContent='Apply a MIDI input with Record tone CCs enabled first.'
    return
  }
  ports.player.learn($('learnTarget').value)
  $('assignment').textContent='Move one knob now. CC64 and channel mode messages are reserved.'
}
$('forget').onclick=()=>{
  if(ports.player){ports.player.learning=null;ports.player.knob=null}
  showAssignment()
}
function resetRouteDisplay(){
  routeChange++
  $('routeState').textContent='MIDI off'
  $('pendingRoute').hidden=true
  recordTone=selectProgram=mapped=false
  showAssignment()
}
function describeRoute(){
  const d=ports.device
  const label=MidiDevices.profiles.find(profile=>profile.id===d?.id)?.label
  const input=ports.input?'IN · '+(ports.input.name||'Controller')+' → '+
    ($('map').value==='bridge'?nameOf(+$('bridgeVoice').value):$('map').selectedOptions[0].textContent):''
  const output=ports.notes?'OUT · '+(d?.track!=null?nameOf(d.track)+' → ':'')+(label||'Studio channels')+
    (d?.channel?' ch '+d.channel:'')+' / '+(ports.output.name||'MIDI'):''
  return [input,output,ports.mode==='send'?'Clock → '+(ports.output.name||'MIDI'):ports.mode==='follow'?'Following clock':''].filter(Boolean).join('  ·  ')||'MIDI off'
}
async function applyRouting(){
  const free=()=>!playing&&!recorder?.active&&!recordPending&&!$('play').disabled
  if(!free()){$('portInfo').textContent='Stop playback and the recording before changing routing.';return}
  const token=++routeChange
  const ready=()=>token===routeChange&&$('io').open&&free()
  $('connect').disabled=$('probe').disabled=true
  try{
    const remap=LiveMidi.validateChannels(channels.map(el=>+el.value))
    const receive=$('receiveCC').checked,programs=$('programs').checked
    if((receive||programs)&&!$('midiIn').value)throw Error('Select an input for controller or program messages.')
    const transmit=$('sendNotes').checked||$('sync').value==='send'
    if($('midiOut').value&&!transmit&&!$('midiIn').value)
      throw Error('Enable Send sequencer and live pad notes or send clock, or turn off the output.')
    const plan=ports.plan($('midiIn').value,transmit?$('midiOut').value:'',$('sync').value,
      $('sendNotes').checked,$('sendCC').checked,remap,{
        player:{mode:$('map').value,channel:+$('inputChannel').value,voice:+$('bridgeVoice').value,
          velocity:$('touch').value,transpose:$('inputShift').valueAsNumber,bend:+$('bendRange').value},
        device:$('sendNotes').checked?deviceChoice():null})
    if(!plan.input&&!plan.output){portsOff();return}
    $('portInfo').textContent='Opening selected ports…'
    await audio()
    if(!ready())return
    await ports.arm(plan,ready)
    stopInput();clockPulse=externalTempo=0;lastPulses=[];lastTone=null
    $('bpm').value=p.bpm
    recordTone=receive;selectProgram=programs
    mapped=$('map').value==='channels'
    $('bpm').disabled=ports.mode==='follow'
    $('routeState').textContent=$('connections').textContent=describeRoute()
    $('midi').classList.add('connected')
    $('portInfo').textContent='Route active. Input is never echoed. Disconnect before changing cables.'
    $('pendingRoute').hidden=true
    showAssignment()
  }catch(err){
    if(!ports.input&&!ports.output)portsOff()
    $('portInfo').textContent=err.message
  }finally{
    $('connect').disabled=$('probe').disabled=false
    activity()
  }
}
$('connect').onclick=applyRouting
deviceFields()
inputFields()
function suspendStudio(){
  halt(true)
  portsOff()
}
window.addEventListener('pagehide',suspendStudio)
document.addEventListener('freeze',suspendStudio)
