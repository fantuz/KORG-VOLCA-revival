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
  $('outTrack').replaceChildren()
  if(d?.tracks){
    for(const i of d.tracks)option('outTrack',i,nameOf(i).replace('Volca ',''))
    $('outTrack').value=String(d.defaultTrack??3)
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
  StudioRig.invalidate()
  $('pendingRoute').hidden=!ports.access
  updatePreview()
}
function readKnobState(target){
  if(!recordTone||!write||dialogOpen())return null
  const lane=p.scenes[scene][part]
  const pos=playing&&shown&&shown.scene===scene?localPos(part,shown.position):null
  if(playing&&pos===null)return null
  const step=pos===null?Math.min(selected,lane.length-1):pos%lane.length
  const value=lane.locks[step]?.[target]??(target==='cutoff'?lane.steps[step].cutoff:null)??p.mix[part][target]
  return {lane,step,value}
}
function showAssignment(){
  StudioMaps.route()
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
function resetRouteDisplay(){
  routeChange++
  $('routeState').textContent='MIDI off'
  $('pendingRoute').hidden=true
  recordTone=selectProgram=mapped=false
  showAssignment()
}
function describeRoute(){
  const input=ports.input?'IN · '+(ports.input.name||'Controller')+' → '+
    ($('map').value==='bridge'?nameOf(+$('bridgeVoice').value):$('map').selectedOptions[0].textContent):''
  const outputs=ports.buses.map(bus=>{
    const parts=bus.rows.map(({config:d})=>{
      const label=MidiDevices.profiles.find(profile=>profile.id===d?.id)?.label
      return (d?.track!=null?nameOf(d.track)+' → ':'')+(label||'Studio channels')+(d?.channel?' ch '+d.channel:'')
    })
    if(bus.clock)parts.push('clock')
    return 'OUT · '+(bus.port.name||'MIDI')+' · '+parts.join(' + ')
  })
  return [input,...outputs,ports.mode==='follow'?'Following clock':''].filter(Boolean).join('  ·  ')||'MIDI off'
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
    const extra=StudioRig.extra()
    if($('midiOut').value&&!transmit&&!$('midiIn').value&&!extra.length)
      throw Error('Enable Send sequencer and live pad notes or send clock, or turn off the output.')
    const plan=ports.plan($('midiIn').value,transmit?$('midiOut').value:'',$('sync').value,
      $('sendNotes').checked,$('sendCC').checked,remap,{
        player:{mode:$('map').value,channel:+$('inputChannel').value,voice:+$('bridgeVoice').value,
          velocity:$('touch').value,transpose:$('inputShift').valueAsNumber,bend:+$('bendRange').value},
        device:$('sendNotes').checked?deviceChoice():null,extra})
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
    globalThis.StudioAutomation?.refresh()
    activity()
  }
}
$('connect').onclick=applyRouting
deviceFields()
inputFields()
function suspendStudio(reason){
  const owner=ctx,wasActive=owner||ports.input||ports.output||ports.opening||playing||recordPending||write
  routeChange++
  testController?.abort()
  for(const id of ['cancelTiming','cancelScan','tcLongCancel']){
    const button=$(id)
    if(button&&!button.hidden)button.click()
  }
  $('listen').pause()
  if(!wasActive)return
  const interrupted=recorder?.active
  const recovered=recorder?.interrupt()
  health?.dispose()
  halt(true,true)
  globalThis.StudioRehearsal?.disposeAudio()
  portsOff()
  write=false
  pressed($('write'),false)
  if(recovered)saveTake(recovered,true)
  cancelAnimationFrame(paintFrame)
  ctx=voices=graph=meter=levels=recorder=health=null
  lastMeter=0
  paintMeter(0)
  if(owner&&owner.state!=='closed')owner.close().catch(()=>{})
  const cause=typeof reason==='string'?reason:'Studio was suspended.'
  const outcome=recovered?' Partial WAV available. Save it now.':
    interrupted?' No complete recording blocks were received.':''
  $('interruption').textContent=cause+' Playback and MIDI stopped.'+outcome
  $('audioRecovery').hidden=false
  $('rec').lastElementChild.textContent='Record set'
  $('rec').disabled=false
  pressed($('rec'),false)
  message('Check your audio device before restoring audio.')
}
window.addEventListener('pagehide',suspendStudio)
document.addEventListener('freeze',suspendStudio)
