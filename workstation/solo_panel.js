'use strict'
;(()=>{
  const dialog=$('soloReview'),status=$('soloStatus'),stop=$('soloStop')
  let node,bus,watched,epoch=0,registered=new WeakMap()
  const take=()=>p.keysTake||p.beatsTake
  $('takeOriginal').onclick=()=>download((p.keysTake?'Keys':'Beats')+'-Solo.take.json',take())
  $('takePatch').onclick=()=>p.keysTake?download('Keys-Solo.voice.json',KeysVoice.patchFile(p.keysTake.patch)):
    download('Volca-Beats.kit.json',{format:'volca-beats-kit/1',kit:p.beatsTake.kit})
  function interrupted(){if(watched&&watched.state!=='running')cancel()}
  function cancel(){
    epoch++
    watched?.removeEventListener('statechange',interrupted);watched=null
    if(node){node.port.postMessage('stop');node.port.close();node.disconnect();node=null}
    bus?.disconnect();bus=null;stop.disabled=true
    for(const id of ['soloSource','soloGrid'])$(id).setAttribute('aria-pressed','false')
    status.textContent='Stopped. No MIDI sent.'
  }
  const busy=()=>playing||recorder?.active||recordPending
  async function audition(grid){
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
      const plan=SoloPlayback.plan(p,owner.sampleRate,grid)
      node=new AudioWorkletNode(owner,'solo-audition',{numberOfInputs:0,numberOfOutputs:1,
        outputChannelCount:[1],processorOptions:plan})
      node.port.onmessage=()=>{if(epoch===ticket){cancel();status.textContent='Finished. No MIDI sent.'}}
      node.onprocessorerror=()=>{if(epoch===ticket){cancel();status.textContent='Playback interrupted.'}}
      bus=owner.createGain();bus.gain.value=p.master/100
      node.connect(bus).connect(monitorBus)
      $(grid?'soloGrid':'soloSource').setAttribute('aria-pressed','true')
      status.textContent=(grid?'Grid':'Original')+' · Playing the Solo '+(p.keysTake?'patch':'kit')+' locally.'
    }catch(e){if(epoch===ticket){cancel();status.textContent=e.message}}
  }
  $('compareTake').onclick=()=>{
    if(busy()){message('Stop playback and recording before comparing.');return}
    const t=take(),bars=t.bars||1,keys=!!p.keysTake
    $('soloHeading').textContent=(keys?'Keys':'BEATS')+' · '+bars+(bars===1?' bar':' bars')+' · '+t.bpm+' BPM'
    $('soloSummary').textContent='Attacks per bar · Original above, editable grid below. Compare both with the opening sound at capture tempo.'
    const counts=$('soloCounts'),plans=[false,true].map(grid=>SoloPlayback.plan(p,48000,grid))
    counts.replaceChildren()
    for(let bar=0;bar<bars;bar++){
      const item=add(counts,'div')
      add(item,'b',null,S.letters[bar])
      for(const plan of plans){
        const n=plan.events.filter(e=>e.velocity&&Math.min(bars-1,Math.floor(e.frame*bars/plan.frames))===bar).length
        add(item,'span',null,n)
      }
    }
    $('soloLimits').textContent=(keys?'Original keeps attack pitches and pedal lengths. Grid can simplify chords, short notes and overlaps. Holds across scenes restart in Studio.':
      'Original includes mute changes and muted strikes. Grid keeps the first audible strike per cell. Studio uses its own drums without Solo mute tails or stutter.')+
      ' Normal playback and exports use Studio sounds. Solo previews omit mixer effects, live knob movements and pitch gestures.'
    $('soloApply').textContent=p.soloGrid?'Restore detailed playback':'Use grid in Studio'
    status.textContent='Studio timing · '+SoloPlayback.mode(p)+'. Previewing leaves your project unchanged.'
    dialog.showModal()
  }
  $('soloSource').onclick=()=>audition(false)
  $('soloGrid').onclick=()=>audition(true)
  $('soloApply').onclick=()=>{
    cancel()
    if(busy())return
    change(()=>{if(p.soloGrid)delete p.soloGrid;else p.soloGrid=true})
    dialog.close()
    message('Playback · '+SoloPlayback.mode(p)+'. Edited rows use the grid. Original take retained. Undo to revert.')
  }
  stop.onclick=cancel
  $('soloClose').onclick=()=>dialog.close()
  dialog.addEventListener('close',cancel)
  window.addEventListener('pagehide',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)cancel()})
  document.addEventListener('freeze',cancel)
})()
