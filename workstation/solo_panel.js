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
      const plan=SoloPlayback.plan(p,owner.sampleRate,grid,grid&&p.soloStatic)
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
  function route(){
    $('soloSound').value=p.soloNative?'native':'studio'
    $('soloMotion').checked=!p.soloStatic
    $('soloRouteNote').textContent=p.soloNative?
      'Solo engine active in Play, WAV and stems. Mixer levels, pan and sends still apply.':
      'Studio voices active. Select Solo sound to play the saved patch or kit in the song.'
  }
  function trace(){
    const t=take(),id=$('soloParameter').value
    const rows=SoloPlayback.controls(t).filter(e=>e.id===id)
    const initial=(t.patch||t.kit)[id],choices=p.keysTake&&KeysVoice.menus[id]
    const norm=v=>choices?choices.indexOf(v)/(choices.length-1):v/100
    const canvas=$('soloTrace'),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
    const limit=Math.round((t.bars||1)*240000000/t.bpm)
    g.clearRect(0,0,w,h)
    g.fillStyle='#394351'
    for(let i=1;i<t.bars;i++)g.fillRect(i*w/t.bars,0,2,h)
    const y=v=>h-10-(h-20)*norm(v)
    let value=initial
    g.beginPath();g.moveTo(0,y(value))
    for(const row of rows){
      const x=row.at*w/limit
      g.lineTo(x,y(value));value=row.value;g.lineTo(x,y(value))
    }
    g.lineTo(w,y(value));g.lineWidth=4;g.strokeStyle=p.soloStatic?'#ffb680':'#78d6c2';g.stroke()
    const info=rows.length+(rows.length===1?' change':' changes')+' · Start '+initial+' · End '+value+
      (p.soloStatic?' · Frozen at opening value':' · Recorded movement')
    canvas.setAttribute('aria-label',id+' · '+info)
    $('soloTraceInfo').textContent=info
  }
  function automation(t){
    const rows=SoloPlayback.controls(t),list=$('soloParameter')
    $('soloAutomation').hidden=!rows.length
    list.replaceChildren()
    if(!rows.length)return
    for(const id of new Set(rows.map(e=>e.id))){
      const label=p.keysTake?KeysVoice.labels[id]:id.startsWith('level')?BeatsVoice.names[+id.slice(5)]+' level':null
      list.add(new Option(label||id[0].toUpperCase()+id.slice(1),id))
    }
    trace()
  }
  $('soloParameter').onchange=trace
  function setting(key,enabled){
    cancel()
    if(!busy())change(()=>{if(enabled)p[key]=true;else delete p[key]})
    route()
    if(!$('soloAutomation').hidden)trace()
    status.textContent='Saved in the project. Undo restores the previous setting.'
  }
  $('soloSound').onchange=()=>setting('soloNative',$('soloSound').value==='native')
  $('soloMotion').onchange=()=>setting('soloStatic',!$('soloMotion').checked)
  $('compareTake').onclick=()=>{
    if(busy()){message('Stop playback and recording before comparing.');return}
    const t=take(),bars=t.bars||1,keys=!!p.keysTake
    route();automation(t)
    $('soloHeading').textContent=(keys?'Keys':'BEATS')+' · '+bars+(bars===1?' bar':' bars')+' · '+t.bpm+' BPM'
    $('soloSummary').textContent='Attacks per bar · Original above, editable grid below. Preview at capture tempo without mixer effects.'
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
    $('soloLimits').textContent=(keys?'Grid can shorten chords, merge repeats and restart sustained notes. Solo sound keeps unedited holds across consecutive captured scenes.':
      'Grid keeps the first audible strike per cell and drops mute cuts. Original counts muted strikes and keeps the full kit performance.')+
      ' Edits switch that row to grid timing. Original always includes recorded movements. Continuous pitch gestures are omitted.'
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
