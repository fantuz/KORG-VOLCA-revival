// The recorder listens to accepted instrument actions, never to raw ports.
'use strict'
globalThis.RackRecorder=(dlg,slots,solo,wake,context,panic)=>{
  const page=document.body.dataset.player,T=RackTape
  const panel=document.createElement('details')
  panel.className='rackRecorder'
  panel.innerHTML=`<summary>Record &amp; replay <span id="tapeSummary">• up to 2 minutes</span></summary>
    <div id="tapeArms"></div>
    <div class="rackTools"><label>BPM <input type="number" min="40" max="240" value="120" id="tapeBpm"></label>
      <select id="tapeBacking" aria-label="Arrangement backing"><option value="">Backing off</option></select>
      <button id="rackRecord">● Record</button><button id="tapeOpen">Open take</button>
      <input type="file" accept=".json" id="tapeFile" hidden>
      <button id="tapeRecall">Recall from project</button></div>
    <div id="tapeResult" hidden>
      <div class="rackTools"><select id="tapeTrack" aria-label="Mix or single track"></select>
        <button id="tapePlay">Play</button><button id="tapeSave">Save take</button>
        <button id="tapeMidi">MIDI</button><button id="tapeWav">WAV</button><button id="tapeStore">Store in project</button></div>
      <div id="tapeKick">
        <div class="rackTools"><strong>Kick motion</strong>
          <select id="kickPoint" aria-label="Automation point"></select>
          <select id="kickTarget" aria-label="Kick control"></select>
          <label>ms <input id="kickTime" type="number" min="0" step="0.001" value="0"></label>
          <label>Value <input id="kickAmount" type="number" min="0" max="100" value="50"></label>
          <button id="kickApply">Add</button><button id="kickRamp">Ramp to next</button><button id="kickDelete">Delete</button><button id="kickUndo">Undo edit</button></div>
        <div class="rackTools"><button id="kickReference">Compare dry hit</button><input id="kickAudio" hidden type="file" accept="audio/wav,.wav">
          <small id="kickSweep">Choose one dry WAV strike · first Kick hit, no playback</small></div>
        <div class="rackTools" id="kickPlace"><select id="kickDestination" aria-label="Kick destination"></select>
          <button id="kickWrite">Replace Kick row</button>
          <small>First bar only · stores entire take · Undo in Studio</small></div>
      </div>
    </div>
    <div id="rackArrange">
      <div class="rackTools"><strong>Song layers</strong>
        <select id="rackBar" aria-label="Start placement at bar"></select>
        <button id="rackPlace">Place selected parts</button>
        <small id="rackLength"></small></div>
      <div id="rackLanes"></div>
      <small>Layers play with the grid. Each uses the mixer strip shown. Extend Chain to hear past the last bar.</small>
      <div id="rackPlaced"></div>
    </div>
    <button id="kickDetach">Return Kick to grid sound</button>
    <p id="tapeNote" role="status"></p>`
  dlg.querySelector('.rackHead').after(panel)
  let take,previous,clock,clip,guide,source,epoch=0,busy=false
  const note=text=>$('tapeNote').textContent=text
  const active=()=>solo()? [solo()]:slots()
  const lane=()=>$('tapeTrack').value===''?-1:+$('tapeTrack').value
  const kick=()=>take?.tracks.find(r=>r.slot===3&&r.events.length)
  const rec=T.recorder(result=>{
    clearInterval(clock);stopGuide()
    if(result){take=T.extract(result,-1);previous=null}
    refresh()
    note(!result?'No events. Previous take kept.':result.reason==='stop'?'Take ready. Save before closing this page or recording again.':
      'Stopped ('+result.reason+'). Partial take kept. Save before recording again.')
  })
  const pretty=us=>(us/1e6).toFixed(2)+' s'
  function stopPreview(){
    epoch++;stopGuide()
    if(source){source.onended=null;source.stop();source.disconnect();source=null}
    busy=false;$('tapePlay').textContent='Play'
  }
  function stop(reason){stopPreview();rec.stop(reason)}
  function locks(){
    const on=rec.armed
    for(const el of dlg.querySelectorAll('.rackPreset,.kickLoad,#splitDrum,.fmEditor input,.fmRouting,.rackChannel,#rackMatch,#rackLoad,#rackExpand,#tapeArms input,#tapeBacking,#tapeBpm,#tapeOpen'))el.disabled=on
    for(const s of active())s.port.disabled=on||$('rackMidi').textContent!=='Disable MIDI'
    $('tapeResult').hidden=on||!take
    $('rackArrange').hidden=page||on||!take&&!p.rackClips
    $('tapeRecall').hidden=page||on||!p.rackRecording
    $('kickDetach').hidden=page||on||!p.kickSolo
    $('rackRecord').textContent=on?'■ Stop':'● Record'
    $('rackRecord').setAttribute('aria-pressed',String(on))
  }
  function point(){
    const i=+$('kickPoint').value,e=kick()?.events[i]
    $('kickTime').value=(e?.at??0)/1000
    $('kickAmount').value=e?.value??50
    $('kickTarget').value=e?.id??'pitch'
    $('kickApply').textContent=e?'Update':'Add'
    $('kickDelete').disabled=!e
    $('kickRamp').disabled=!e||!kick().events.some((b,j)=>j>i&&b.id===e.id)
  }
  $('kickPoint').onchange=point
  function arrangement(){
    if(page)return
    const count=p.chaining?p.chain.length:1,dest=$('rackBar'),old=+dest.value
    dest.replaceChildren(...Array.from({length:count},(_,i)=>new Option('Bar '+(i+1)+' · '+(p.chaining?p.chain[i]:Score.letters[p.scene]),i+1)))
    dest.value=old<=count&&old?old:1
    const selected=new Set(Array.from($('rackLanes').querySelectorAll(':checked'),e=>+e.value))
    $('rackLanes').replaceChildren()
    for(const row of take?.tracks||[]){
      const label=document.createElement('label'),box=document.createElement('input')
      box.type='checkbox';box.value=row.slot;box.checked=!selected.size||selected.has(row.slot)
      label.append(box,T.names[row.slot]+' → '+RackClips.busNames[row.slot])
      $('rackLanes').append(label)
    }
    $('rackPlaced').replaceChildren()
    ;(p.rackClips||[]).forEach((clip,i)=>{
      const row=document.createElement('div')
      row.className='rackTools'
      const tracks=clip.take.tracks.map(r=>T.names[r.slot])
      const button=(label,fn)=>{
        const b=document.createElement('button')
        b.textContent=label;b.onclick=fn
        b.setAttribute('aria-label',label+' clip '+(i+1));return b
      }
      row.append('Clip '+(i+1)+' · Bar '+clip.bar+' · '+tracks.join(' + ')+(clip.bar>count?' · outside chain':''),
        button('Recall',()=>replace(clip.take)),button('Move here',()=>{
          stopPreview()
          change(()=>{p.rackClips[i].bar=+dest.value});arrangement()
          note('Moved clip '+(i+1)+' to bar '+dest.value+'. Musical offsets kept.')
        }),button('Remove',()=>{
          stopPreview()
          change(()=>RackClips.remove(p,i));arrangement()
          note('Layer removed. Undo in Studio restores it.')
        }))
      $('rackPlaced').append(row)
    })
    $('rackPlace').disabled=!take
    dest.onchange()
  }
  $('rackBar').onchange=()=>{
    const map=Score.timeline(p,+$('rackBar').value)
    $('rackLength').textContent=map.bars[0].meter+' · '+map.seconds.toFixed(3)+' s left'+
      (take&&take.duration>map.seconds*1e6?' · ends at song boundary':'')
  }
  $('rackPlace').onclick=()=>{
    try{
      const slots=Array.from($('rackLanes').querySelectorAll(':checked'),e=>+e.value)
      const q=Score.snapshot(p),bar=+$('rackBar').value
      const truncated=RackClips.place(q,take,slots,bar)
      Score.validate(q)
      stopPreview();change(()=>{p=q});arrangement();locks()
      note('Placed '+slots.length+' parts at bar '+bar+'. Full take saved in project.'+(truncated?' Playback stops at the song boundary.':''))
    }catch(e){note(e.message)}
  }
  function refresh(keep=false){
    locks()
    $('tapeSummary').textContent=take?take.tracks.length+' tracks · '+pretty(take.duration)+' · '+take.bpm+' BPM':'• up to 2 minutes'
    if(!keep)$('rackLanes').replaceChildren()
    arrangement()
    if(!take)return
    const value=lane()
    $('tapeTrack').replaceChildren(new Option('Full mix',-1),...take.tracks.map(r=>new Option(T.names[r.slot]+' · Ch '+r.channel,r.slot)))
    if(keep)$('tapeTrack').value=value
    $('tapeKick').hidden=!kick()
    if(kick()){
      $('kickSweep').textContent='Choose one dry WAV strike · first Kick hit, no playback'
      $('kickTarget').replaceChildren(...Object.entries(KickVoice.labels).map(([k,v])=>new Option(v,k)))
      $('kickTime').max=take.duration/1000
      $('kickPoint').replaceChildren(new Option('+ New point',-1))
      kick().events.forEach((e,i)=>{
        if(e.type==='set')$('kickPoint').add(new Option((e.at/1000)+' ms · '+KickVoice.labels[e.id]+' '+e.value,i))
      })
      $('kickUndo').disabled=!previous
      point()
    }
  }
  function open(){
    $('tapeArms').replaceChildren()
    for(const s of active()){
      const label=document.createElement('label'),box=document.createElement('input')
      box.type='checkbox';box.value=s.index;box.checked=true
      label.append(box,T.names[s.index]);$('tapeArms').append(label)
    }
    $('tapeArms').hidden=!!solo()
    $('tapeBacking').hidden=$('tapeStore').hidden=$('kickPlace').hidden=!!page
    if(!page){
      const count=p.chaining?p.chain.length:1
      const b=$('tapeBacking')
      b.replaceChildren(new Option('Backing off',''),new Option('Song · '+count+' bars','1-'+count))
      for(let i=1;i<=count;i++)b.add(new Option('Bar '+i+' · '+(p.chaining?p.chain[i-1]:Score.letters[p.scene]),i+'-'+i))
      $('tapeBpm').value=p.bpm
      $('kickDestination').replaceChildren(...Array.from(Score.letters,(c,i)=>new Option('Scene '+c,i)))
      $('kickDestination').value=p.scene
    }
    note('Clock starts with the first note or control. Only checked, unmuted instruments are recorded.')
    refresh()
  }
  function describe(){
    const [from,to]=$('tapeBacking').value.split('-').map(Number)
    if(!from||page)return null
    const time=Score.timeline(p,from,to)
    if(time.seconds>120)throw Error('Select a shorter backing (up to 120 seconds).')
    return {from,to,time}
  }
  async function backing(ticket){
    const range=describe()
    if(!range)return
    const ctx=context(),{from,to,time}=range
    note('Preparing arrangement…')
    const wav=await StudioMix.render(p,-1,from,to)
    if(ticket!==epoch)return
    return {buffer:await ctx.decodeAudioData(await wav.arrayBuffer()),seconds:time.seconds}
  }
  function startGuide(){
    if(clip&&!guide)guide=SceneCue.source(context(),context().destination,clip,true)
  }
  function stopGuide(){
    clip=null
    if(guide){guide.stop();guide.disconnect();guide=null}
  }
  $('tapeBacking').onchange=()=>{
    stopPreview()
    try{
      const r=describe()
      note(r?'Backing · '+r.time.bars[0].meter+' · '+r.time.seconds.toFixed(3)+' s · follows the project map. Only your inputs are recorded.':
        'Backing off. Record from the first note or control.')
    }catch(e){note(e.message)}
  }
  $('rackRecord').onclick=async()=>{
    if(rec.armed){rec.stop();return}
    stopPreview()
    const ticket=epoch
    try{
      if(!await wake()||ticket!==epoch)return
      const prepared=await backing(ticket)
      if(ticket!==epoch)return
      const rows=[]
      for(const box of $('tapeArms').querySelectorAll(':checked')){
        const s=active().find(s=>s.index===+box.value)
        if(!s.muted)rows.push({slot:s.index,patch:s.patch,velocity:s.velocity,channel:+s.ch.value})
      }
      panic()
      rec.arm(rows,+$('tapeBpm').value);clip=prepared;locks()
      note('Armed · play to start. Stop keeps the new take in this window.')
      const tick=()=>{
        const info=rec.poll()
        if(info)$('tapeSummary').textContent='● '+info.tracks+' armed · '+pretty(info.at)+' · '+info.total+' events'
      }
      tick();clock=setInterval(tick,100)
    }catch(e){note(e.message)}
  }
  function save(bytes,name,type){
    const a=document.createElement('a')
    a.download='Rack-'+(lane()<0?'mix':T.names[lane()])+name
    a.href=URL.createObjectURL(new Blob([bytes],{type}));a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  const selection=()=>T.extract(take,lane())
  $('tapeMidi').onclick=()=>save(T.midi(selection()),'.mid','audio/midi')
  $('tapeSave').onclick=()=>MidiDesk.save('Rack.take.json',selection())
  $('tapeTrack').onchange=stopPreview
  async function audio(file){
    if(busy||source){stopPreview();note('Stopped.');return}
    const ticket=++epoch
    busy=true;$('tapePlay').textContent='Stop'
    note('Rendering…')
    try{
      if(!file&&(!await wake()||ticket!==epoch))return
      if(!file){
        const prepared=await backing(ticket)
        if(ticket!==epoch)return
        clip=prepared
      }
      const data=await T.render(selection(),44100,()=>ticket!==epoch)
      if(!data||ticket!==epoch)return
      busy=false
      if(file){save(T.wav(data),'.wav','audio/wav');stopPreview();note('WAV ready.');return}
      const ctx=context(),buf=ctx.createBuffer(1,data.length,44100)
      buf.copyToChannel(data,0)
      source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination)
      source.onended=()=>{if(ticket===epoch){stopPreview();note('End of take.')}}
      source.start();startGuide();note('Playing recorded sound · live MIDI output stays off.')
    }catch(e){if(ticket===epoch){stopPreview();note(e.message)}}
  }
  $('tapePlay').onclick=()=>audio(false)
  $('tapeWav').onclick=()=>audio(true)
  function replace(data){
    const copy=T.extract(data,-1)
    if(page&&copy.tracks.some(r=>r.slot!==solo().index))throw Error('Open this take in Studio MIDI Rack.')
    stopPreview();take=copy;previous=null;refresh();note('Take opened. Live routes and patches unchanged.')
  }
  $('tapeOpen').onclick=()=>$('tapeFile').click()
  $('tapeFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    stopPreview()
    const ticket=epoch
    try{
      if(file.size>4194304)throw Error()
      const data=JSON.parse(await file.text())
      if(ticket===epoch&&!rec.armed)replace(data)
    }catch{note('Invalid or incompatible take. Open multitrack files in Studio MIDI Rack.')}
  }
  function edit(remove){
    try{
      const i=+$('kickPoint').value
      const q=T.edit(take,3,i,remove?null:{id:$('kickTarget').value,at:Math.round($('kickTime').valueAsNumber*1000),value:$('kickAmount').valueAsNumber})
      stopPreview();previous=take;take=q;refresh(true)
      note('Take updated. Place again to change the project row.')
    }catch{note('Check time, value and remaining events. Take unchanged.')}
  }
  $('kickApply').onclick=()=>edit(false)
  $('kickDelete').onclick=()=>edit(true)
  $('kickRamp').onclick=()=>{
    try{
      const next=T.ramp(take,+$('kickPoint').value)
      stopPreview();previous=take;take=next;refresh(true)
      note('Linear ramp added. Existing song layers are unchanged.')
    }catch(e){note(e.message)}
  }
  $('kickUndo').onclick=()=>{stopPreview();take=previous;previous=null;refresh(true);note('Edit undone.')}
  $('tapeRecall').onclick=()=>replace(p.rackRecording)
  function commit(mode){
    try{
      const q=Score.snapshot(p)
      if(mode==='detach')delete q.kickSolo
      else{
        q.rackRecording=structuredClone(take)
        if(mode==='place')KickCapture.place(q,take,+$('kickDestination').value)
      }
      Score.validate(q)
      change(()=>{p=q});locks()
      note(mode==='place'?'Kick placed. All Kick scenes now use this sound. Save the project to keep the full take.':
        mode==='detach'?'Grid sound restored. Project take retained.':'All tracks stored. Save the project or Project MIDI to keep them.')
    }catch(e){note(e.message)}
  }
  $('tapeStore').onclick=()=>commit('store')
  $('kickDetach').onclick=()=>commit('detach')
  $('kickWrite').onclick=()=>commit('place')
  $('kickReference').onclick=()=>$('kickAudio').click()
  $('kickAudio').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    const result=$('kickSweep'),old=take
    try{
      const row=kick(),first=row.events.find(e=>e.type==='on')
      if(!first||file.size>4194304)throw Error()
      const ctx=new OfflineAudioContext(1,44100,44100)
      const buffer=await ctx.decodeAudioData(await file.arrayBuffer())
      if(buffer.duration>10||take!==old)throw Error()
      const local=new Float32Array(22050),patch={...row.patch}
      for(const e of row.events){if(e===first)break;if(e.type==='set')patch[e.id]=e.value}
      const synth=new KickVoice.Engine(44100,patch)
      synth.command(first);synth.render(local)
      const hz=a=>T.sweep(a,44100).map(n=>n??'–').join(' / ')
      const base=T.sweep(local,44100),measured=T.sweep(buffer.getChannelData(0),buffer.sampleRate)
      const delta=base.map((v,i)=>v&&measured[i]?Math.round(1200*Math.log2(measured[i]/v)):'–')
      result.textContent='Approx. Hz · 12–68 / 68–155 / 155–300 ms · Solo '+hz(local)+' · WAV left '+measured.map(n=>n??'–').join(' / ')+' · Δ cents '+delta.join(' / ')
    }catch{result.textContent='Choose one clean, dry WAV attack ≤ 4 MiB, ≤ 10 s and a take with a Kick hit.'}
  }
  function event(slot,e){
    rec.event(slot,e)
    if(clip&&rec.has(slot)&&!guide&&rec.poll()?.total)startGuide()
  }
  return {open,stop,event,has:rec.has,get armed(){return rec.armed}}
}
