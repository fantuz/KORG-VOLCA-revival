// MIDI dialog and routing. Choices live here, outside the project and all exports.
'use strict'
let routeChange=0
function cancelApplying(){
  routeChange++
  ports.cancelAccess()
  if(!ports.opening)return
  ports.cancelOpen()
  if(previousRoute?.review)retainRoute()
  $('portInfo').textContent='Opening cancelled. Check the ports before applying again.'
}
// Keep a successful route only in this window. Port names alone are ambiguous.
let previousRoute=null
const portFields=()=>[$('midiIn'),$('midiOut'),...$('extraOutputs').querySelectorAll('select.port')]
function rememberRoute(transmit,extra){
  const keys=portFields().map((field,i)=>{
    if(i===1&&!transmit||!field.value)return null
    const port=(i?ports.access.outputs:ports.access.inputs).get(field.value)
    return LiveMidi.identity(port)
  })
  const send=[$('sync').value==='send',...extra.map(row=>row.clock)]
    .flatMap((enabled,i)=>enabled?['Output '+(i+1)]:[])
  const clock=ports.mode==='follow'?'Follow input clock':
    send.length?'Send clock to '+send.join(', '):'Internal clock only'
  previousRoute={keys,clock,lost:false,review:null}
  $('reconnect').hidden=true
}
function forgetRoute(){
  previousRoute=null
  $('reconnect').hidden=true
  $('grant').hidden=!!ports.access
}
function checkRoute(review=false){
  const route=previousRoute
  if(!route?.lost)return
  const fields=portFields()
  if(fields.length!==route.keys.length){forgetRoute();return}
  const matches=route.keys.map((key,i)=>{
    if(!key)return null
    const port=(i?ports.access?.outputs:ports.access?.inputs)?.get(key.id)
    return LiveMidi.matches(port,key)&&(!port.type||port.type===(i?'output':'input'))?port:null
  })
  const labels=route.keys.map((k,i)=>k&&((i?'Output '+i:'Input')+' · '+(k.name||'Unnamed port')))
  const missing=labels.filter((name,i)=>name&&!matches[i])
  const button=$('reviewPorts'),refresh=$('refreshPorts')
  const restoring=!$('audioRecovery').hidden
  $('reconnect').hidden=false
  button.disabled=restoring||!!route.needsRefresh||!!route.refreshing||!!missing.length
  if(button.disabled||route.review?.some((p,i)=>p!==matches[i]))route.review=null
  if(review&&!button.disabled)route.review=matches
  fields.forEach((field,i)=>{field.value=route.review?.[i]?.id||''})
  refresh.disabled=restoring
  refresh.textContent=route.refreshing?'Cancel refresh':'Refresh ports'
  button.hidden=refresh.hidden=!!route.review
  const hint=restoring?'Close MIDI and choose Restore audio before refreshing the ports.':
    route.refreshing?'Checking the current MIDI list. No ports have been opened.':
    route.needsRefresh?'Choose Refresh ports to check the interface again before reviewing.':
    missing.length?'Missing or changed · '+missing.join(', ')+'. Check the cables and refresh if needed.':
    route.review?'Review the selected ports and press Apply routing. Nothing is connected.':
    'Previous ports available · '+labels.filter(Boolean).join(', ')+'. Review before reconnecting.'
  const info=$('reconnectInfo')
  if(restoring||route.refreshing)info.textContent=hint
  else info.replaceChildren(hint,document.createElement('br'),'Last route · '+route.clock+'.')
  if(review&&route.review){
    routeChange++
    StudioRig.invalidate()
    $('pendingRoute').hidden=false
  }
}
$('refreshPorts').onclick=async()=>{
  const route=previousRoute
  if(!route?.lost||route.review||ports.opening||!$('audioRecovery').hidden)return
  if(route.refreshing){ports.cancelAccess();return}
  const token=++routeChange
  const current=()=>token===routeChange&&previousRoute===route&&$('io').open&&$('audioRecovery').hidden
  route.refreshing=route.needsRefresh=true
  checkRoute()
  try{
    const accepted=await ports.enable(current)
    if(!current())return
    route.needsRefresh=!accepted
    $('portInfo').textContent=accepted?'MIDI list refreshed. No ports opened.':'Refresh cancelled. MIDI is off.'
  }catch(e){
    if(current())$('portInfo').textContent='Unable to refresh MIDI. '+e.message
  }finally{
    route.refreshing=false
    if(previousRoute===route)checkRoute()
  }
}
function retainRoute(){
  if(!previousRoute)return
  previousRoute.lost=true
  previousRoute.review=null
  checkRoute()
}
$('reviewPorts').onclick=()=>checkRoute(true)
$('forgetPorts').onclick=()=>{
  portFields().forEach(f=>{f.value=''})
  settingsChanged()
  $('portInfo').textContent=ports.access?'Previous ports cleared. Choose a new route.':
    'Previous ports cleared. Enable Web MIDI to get a fresh list.'
}
function lostRoute(text,following){
  if(following&&playing)halt(false)
  write=false
  pressed($('write'),false)
  portsOff(true)
  message(text)
  $('portInfo').textContent=text
}
// A device list change can be an unrelated camera or microphone. Keep a
// moving clock and every take running until the musician chooses to reset.
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{
  if(playWarm)endPlayWarm('Device list changed. Check your output and warm up again.',true)
  if(ctx&&$('audioRecovery').hidden){
    preparingTake?.abort()
    $('prepareStatus').textContent='Device list changed. Check your output and prepare again.'
    $('deviceHintAudio').textContent='Devices changed. If audio still works, keep playing.'
    $('deviceNotice').hidden=false
  }
})
$('resetDevice').onclick=()=>{
  if(!ctx){$('deviceNotice').hidden=true;return}
  if(playing||recordPending||recorder?.active||ports.opening){
    $('deviceHintAudio').textContent='Stop playback and finish recording before resetting audio.'
    return
  }
  $('deviceNotice').hidden=true
  suspendStudio('Audio device reset.')
}
$('keepDevice').onclick=()=>{$('deviceNotice').hidden=true}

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
  forgetRoute()
  cancelApplying()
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
  if(ports.opening){cancelApplying();return}
  const free=()=>!playing&&!recorder?.active&&!recordPending&&!$('play').disabled
  if(!free()){$('portInfo').textContent='Stop playback and the recording before changing routing.';return}
  if(previousRoute?.lost){
    checkRoute()
    if(!previousRoute?.review){$('portInfo').textContent='Review previous ports or select new ports first.';return}
  }
  const token=++routeChange,review=previousRoute?.review
  const ready=()=>token===routeChange&&$('io').open&&free()&&(!review||review===previousRoute?.review)&&health?.check()!==false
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
    await audio()
    if(!ready())throw Error('Check the ports and apply again.')
    $('portInfo').textContent='Opening selected ports…'
    $('connect').textContent='Cancel opening'
    $('connect').disabled=false
    await ports.arm(plan,ready)
    if(!ready()||ports.buses!==plan.buses){
      if(ports.buses===plan.buses)portsOff(true)
      return
    }
    rememberRoute(transmit,extra)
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
    if(token!==routeChange)return
    if(!ports.input&&!ports.output)portsOff(true)
    $('portInfo').textContent=err.message
  }finally{
    $('connect').textContent='Apply routing'
    $('connect').disabled=$('probe').disabled=false
    globalThis.StudioAutomation?.refresh()
    activity()
  }
}
$('connect').onclick=applyRouting
deviceFields()
inputFields()
function suspendStudio(reason){
  window.dispatchEvent(new Event('studio-suspend'))
  globalThis.StudioSetlist?.interrupt?.()
  endPlayWarm('Warm up again after restoring audio.')
  preparingTake?.abort()
  $('prepareStatus').textContent='Prepare again after restoring audio.'
  const owner=ctx,wasActive=owner||ports.input||ports.output||ports.opening||playing||recordPending||write
  routeChange++
  ports.cancelAccess()
  if(previousRoute)previousRoute.needsRefresh=true
  testController?.abort()
  for(const id of ['cancelTiming','cancelScan','tcLongCancel']){
    const button=$(id)
    if(button&&!button.hidden)button.click()
  }
  $('listen').pause()
  // Resume may be delivered on its own or several times, including while
  // the dialog has an inventory but no audio context or remembered route.
  if(!wasActive){
    if(previousRoute||ports.access)portsOff(true,true)
    else ports.suspend()
    return
  }
  const interrupted=recorder?.active
  const recovered=recorder?.interrupt()
  health?.dispose()
  halt(true,true)
  globalThis.StudioRehearsal?.disposeAudio()
  portsOff(true,true)
  $('deviceNotice').hidden=true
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
  checkRoute()
  $('rec').lastElementChild.textContent='Record set'
  $('rec').disabled=false
  pressed($('rec'),false)
  message('Check your audio device before restoring audio.')
}
window.addEventListener('pagehide',suspendStudio)
document.addEventListener('freeze',suspendStudio)
document.addEventListener('resume',()=>suspendStudio('Studio resumed after a freeze.'))
window.addEventListener('pageshow',event=>{
  if(event.persisted)suspendStudio('Studio returned from the page cache.')
})
