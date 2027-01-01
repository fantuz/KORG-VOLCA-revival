'use strict'
;(()=>{
  const V=BeatsVoice,$=id=>document.getElementById(id),say=s=>$('status').textContent=s
  const letters='ASDFGHJKL;',muted=Array(10).fill(false),lights=[],labels={
    kick:'Pitch',snare:'Pitch',snareDecay:'Decay',tom:'Decay',low:'Low',high:'High'}
  let kit={...V.defaults},context,node,ready,epoch=0,live=false,frame,attempt=0
  const canvas=$('scope'),scope=canvas.getContext('2d'),data=new Float32Array(512)
  if(location.protocol==='file:')$('studioLink').href=/\/docs\/beats\.html$/.test(location.pathname)?'index.html':'studio.html'
  function draw(meter){
    scope.clearRect(0,0,420,84)
    if(!meter)return
    meter.getFloatTimeDomainData(data)
    scope.strokeStyle='#87ecc3';scope.lineWidth=2;scope.beginPath()
    for(let i=0;i<420;i++)scope.lineTo(i,42-data[i]*52)
    scope.stroke();frame=requestAnimationFrame(()=>draw(meter))
  }
  let capture
  function panic(){
    capture?.stop()
    epoch++
    node?.port.postMessage({panic:true})
    for(const pad of document.querySelectorAll('.hit'))pad.classList.remove('lit')
    $('readout').textContent='All tails cleared'
  }
  $('panic').onclick=panic
  function suspend(){
    if(!live)return
    panic();live=false;$('power').textContent='PAUSED';$('resumeAudio').hidden=false
    say('Resume audio before playing. Paused hits are discarded.')
  }
  function shutdown(){
    panic();live=false;ready=null
    node?.port.close();node=null;context?.close().catch(()=>{});context=null
    cancelAnimationFrame(frame);draw()
    $('power').textContent='STANDBY';$('resumeAudio').hidden=true
  }
  function start(){
    if(live&&context?.state==='running')return Promise.resolve(true)
    if(ready)return ready
    const ctx=context??=new AudioContext({latencyHint:'interactive'})
    $('power').textContent='STARTING'
    ready=(async()=>{
      await ctx.resume()
      if(ctx!==context)return false
      if(!node){
        await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(V.worklet()))
        if(ctx!==context)return false
        node=new AudioWorkletNode(ctx,'beats-solo',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:kit})
        node.onprocessorerror=()=>{if(ctx===context){shutdown();say('Audio stopped. Press a pad to restart.')}}
        node.port.postMessage({muted})
        const meter=ctx.createAnalyser()
        meter.fftSize=512;node.connect(meter).connect(ctx.destination);draw(meter)
        ctx.onstatechange=()=>{if(ctx===context&&ctx.state!=='running')suspend()}
      }
      const first=ctx.currentTime,until=performance.now()+4000
      while(ctx.currentTime<=first){
        if(ctx!==context)return false
        if(performance.now()>until)throw Error('Audio output unavailable.')
        await new Promise(r=>setTimeout(r,5))
      }
      if(ctx!==context)return false
      if(ctx.state!=='running')throw Error('Choose an active audio output.')
      live=true;$('power').textContent='AUDIO ON';$('resumeAudio').hidden=true
      return true
    })().catch(e=>{if(ctx===context){shutdown();say('Cannot start audio. '+e.message)}return false})
      .finally(()=>{if(ctx===context)ready=null})
    return ready
  }
  $('resumeAudio').onclick=async()=>{if(await start())say('Audio resumed. Play a fresh hit.')}
  function fire(pad,velocity){
    capture.hit(pad,velocity)
    if(muted[pad])return
    node.port.postMessage({pad,velocity})
    const key=$('hit'+pad)
    key.classList.add('lit')
    clearTimeout(lights[pad]);lights[pad]=setTimeout(()=>key.classList.remove('lit'),125)
    $('readout').textContent=V.names[pad]+' · Note '+V.notes[pad]+' · Velocity '+velocity
  }
  async function hit(i,v=106){
    const ticket=epoch
    if(live&&context.state==='running')return fire(i,v)
    if(await start()&&ticket===epoch)fire(i,v)
  }
  for(const [i,name] of V.names.entries()){
    const group=document.createElement('div')
    group.className='part'
    group.innerHTML='<label for="level'+i+'">'+name+'</label><input class="level" type="range" min="0" max="100" id="level'+i+'">'+
      '<button class="mute" id="mute'+i+'" aria-pressed="false" aria-label="Mute '+name+'">M</button>'+
      '<button class="hit" id="hit'+i+'" aria-label="Play '+name+'"><span>'+V.notes[i]+'</span><kbd>'+letters[i]+'</kbd></button>'
    $('drums').append(group)
    const pad=$('hit'+i)
    pad.onpointerdown=e=>{if(!e.button){e.preventDefault();hit(i)}}
    pad.onclick=e=>{if(!e.detail)hit(i)}
    $('mute'+i).onclick=()=>{muted[i]=!muted[i];mutes()}
  }
  function mutes(){
    capture.mutes()
    node?.port.postMessage({muted})
    muted.forEach((m,i)=>$('mute'+i).setAttribute('aria-pressed',String(m)))
  }
  $('unmute').onclick=()=>{muted.fill(false);mutes()}
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
    if(e.code==='Escape')return panic()
    if(e.target.closest?.('.take-tools label,.controlDesk'))return
    const i=e.code==='Semicolon'?9:letters.indexOf(e.code.startsWith('Key')?e.code.slice(3):'!')
    if(i>=0){e.preventDefault();hit(i,e.shiftKey?127:106)}
  })
  for(const group of document.querySelectorAll('[data-dials]')){
    for(const id of group.dataset.dials.split(',')){
      const label=document.createElement('label')
      label.innerHTML=(labels[id]||id)+'<span class="dial"><input id="'+id+'" type="range" min="0" max="100"></span><output for="'+id+'"></output>'
      group.append(label)
      const knob=$(id)
      let drag
      knob.onpointerdown=e=>{
        e.preventDefault();knob.setPointerCapture(e.pointerId);knob.focus({preventScroll:true})
        drag={x:e.clientX,y:e.clientY,id:e.pointerId,value:kit[id]}
      }
      knob.onpointermove=e=>{
        if(drag?.id!==e.pointerId)return
        knob.value=drag.value+Math.round((drag.y-e.clientY+e.clientX-drag.x)*(e.shiftKey?.16:.75))
        knob.oninput()
      }
      knob.onlostpointercapture=()=>{drag=null}
      knob.ondblclick=()=>update(id,V.defaults[id])
    }
  }
  const preset=$('preset')
  for(const k in V.kits)preset.add(new Option(k,k))
  const custom=new Option('Custom','');custom.disabled=true;preset.add(custom)
  function paint(id){
    const f=$(id),v=kit[id];f.value=v
    const text=id==='time'?Math.round(38+3*v)+' ms':id==='depth'?Math.ceil(v/20)+'×':v+'%'
    f.title=text;f.setAttribute('aria-valuetext',text)
    if(f.parentElement.classList.contains('dial'))f.parentElement.style.setProperty('--sweep',v*2.8+'deg')
    const output=document.querySelector('output[for="'+id+'"]')
    if(output)output.textContent=text
  }
  function update(id,v){
    if(kit[id]===v)return
    capture.control(id,v)
    kit[id]=v;node?.port.postMessage({kit});paint(id);preset.value=''
  }
  for(const id in kit){paint(id);$(id).oninput=()=>update(id,+$(id).value)}
  function load(next,name){
    desk.rearm();panic();kit=next;node?.port.postMessage({kit});preset.value=name
    for(const id in kit)paint(id)
  }
  preset.onchange=()=>load({...V.defaults,...V.kits[preset.value]},preset.value)
  $('savePatch').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'volca-beats-kit/1',kit})],{type:'application/json'}))
    a.download='Volca-Beats.kit.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  $('openPatch').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    try{
      if(f.size>16384)throw Error()
      load(V.read(JSON.parse(await f.text())),'');say('Kit opened.')
    }catch{say('Invalid kit. Current kit unchanged.')}
  }
  const channel=$('channel'),enable=$('enable'),input=$('input')
  for(let i=1;i<=16;i++)channel.add(new Option(String(i),i))
  const watch=MidiWatch($('midiWatch'),{...Object.fromEntries(V.controls.map((id,i)=>[40+i,
    i<10?V.names[i]+' level':id==='depth'?'Stutter depth':id==='time'?'Stutter time':id])),120:'panic',123:'panic'},channel)
  const desk=MidiDesk.mount($('midiWatch'),{model:'beats',V,port:input,channel,
    read:id=>kit[id],write:update,locked:()=>!!capture?.armed,
    change:ch=>{channel.value=ch;channel.onchange()}})
  channel.value='10';channel.onchange=()=>{desk.reset();watch.reset();panic()}
  const link=TribeClock.device('input',{
    ports:list=>{
      input.replaceChildren(new Option('Choose an input',''),...list.map(p=>new Option(p.name,p.id)))
      input.value=link.pending?.id||''
    },
    detach:lost=>{desk.reset();watch.reset();panic();if(lost)say('MIDI disconnected. Select the returning input manually.')},
    receive:e=>{
      const ready=live&&context.state==='running'
      const action=desk.process(e.data,ready)
      watch.receive(e.data,ready,action?.label)
      if(action)return
      if(!live||context.state!=='running')return
      const event=V.midi(e.data,+channel.value)
      if(event?.panic)panic()
      else if(event?.id)update(event.id,event.value)
      else if(event)fire(event.pad,event.velocity)
    }
  })
  function close(){
    ++attempt;link.close();panic();input.disabled=true;enable.textContent='Enable MIDI'
  }
  enable.onclick=async()=>{
    if(link.enabled||enable.textContent==='Cancel'){close();say('MIDI disabled.');return}
    const ticket=++attempt
    enable.textContent='Cancel'
    try{
      const audio=start()
      if(!await link.enable()||ticket!==attempt)return
      if(!await audio)throw Error('Check the audio output.')
      if(ticket!==attempt)return
      input.disabled=false;enable.textContent='Disable MIDI';say('Choose an input and channel.')
    }catch(e){if(ticket===attempt){close();say(e.message)}}
  }
  input.onchange=async()=>{
    try{if(await link.select(input.value))say(link.selected?'MIDI ready. Play a drum note.':'No input selected.')}
    catch(e){say(e.message)}
    input.value=link.selected
  }
  capture=SoloRecord({name:'Beats',
    create:finish=>BeatsCapture.recorder(()=>kit,muted,finish),
    ready:async()=>await start()?context:null,reset:panic,
    describe:t=>t.events.filter(e=>e.pad!==undefined).length+' hits · '+(t.events.filter(e=>e.mask!==undefined).length-1)+' mute changes.'
  })
  window.addEventListener('blur',panic)
  for(const event of ['pagehide','freeze']) (event==='freeze'?document:window).addEventListener(event,()=>{close();shutdown()})
})()
