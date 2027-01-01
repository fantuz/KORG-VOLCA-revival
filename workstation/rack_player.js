// Input-only performance rack. A port has one listener, regardless of how many
// instruments share it. Routes are explicit, distinct (port, channel) pairs.
'use strict'
;(()=>{
  const models=[
    ['keys','VOLCA Keys',KeysVoice,'keys-voice',1],
    ['bass','VOLCA Bass',BassVoice,'bass-voice',2],
    ['beats','VOLCA Beats',BeatsVoice,'beats-solo',10],
    ['kick','VOLCA Kick',KickVoice,'kick-voice',3],
    ['fm','VOLCA FM',FMSolo,'',4],
    ['monotribe','MONOTRIBE A',TribeVoice,'tribe-voice',5],
    ['monotribe','MONOTRIBE B',TribeVoice,'tribe-voice',6]
  ]
  const dlg=document.createElement('dialog')
  dlg.id='rackPlayer';dlg.setAttribute('aria-labelledby','rackName')
  dlg.innerHTML=`
    <section class="rackHead">
      <div><small>VOLCA STUDIO &nbsp; / &nbsp; PERFORMANCE</small><h2 id="rackName">MIDI Rack</h2></div>
      <button id="rackExpand">Show rack</button><button id="rackMidi">Enable MIDI</button>
      <button id="rackPanic">Panic</button><button id="rackClose" aria-label="Close player">Close</button>
    </section>
    <div class="rackMain">
      <div class="rackSide">
        <small id="rackRoutes">INPUT ROUTES</small>
        <div id="rackSlots"></div>
        <div class="rackTools" id="rackFiles"><button id="rackSave">Save rack</button><button id="rackLoad">Open rack</button>
          <input hidden type="file" accept=".json" id="rackFile"><button id="rackMatch">Match ports</button></div>
      </div>
      <div id="rackPanels"></div>
    </div>
    <div id="rackStatus" role="status"></div>
    <p class="rackFoot">Input only · One instrument per port and channel. Split a keyboard by channel or choose different inputs. Press A W S E D F T G Y H U J or touch a pad.</p>`
  document.body.append(dlg)
  const say=msg=>$('rackStatus').textContent=msg
  const button=(text,click)=>{
    const b=document.createElement('button');b.textContent=text;b.onclick=click;return b
  }
  const pitch=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1)
  const letters='awsedftgyhuj'
  let focus,solo=false,slots=[],access,pending=false,epoch=0,owner,ready,scope,animation,load=0,noise
  const bound=new Map(),held=new Map()
  function select(slot){
    focus=slot
    for(const s of slots){
      s.panel.hidden=slot!==s;s.row.hidden=solo&&s!==slot
      s.tab.setAttribute('aria-pressed',String(s===slot))
      if(s!==slot&&s.desk.armed)s.desk.reset()
    }
    $('rackName').textContent=solo?'Kick Solo':'MIDI Rack'
    dlg.classList.toggle('single',solo)
    $('rackExpand').hidden=!solo;$('rackFiles').hidden=solo;$('rackRoutes').hidden=solo
    slot.paint()
  }
  function strip([model,label,V,processor,channel],index){
    const fm=model==='fm',beats=model==='beats',kick=model==='kick'
    const names=fm?V.names:Object.keys(V.patches||V.kits)
    const preset=i=>fm?V.preset(i):{...V.defaults,...(V.patches||V.kits)[names[i]]}
    const row=document.createElement('div'),panel=document.createElement('section')
    row.className='rackRow';row.dataset.slot=index
    row.innerHTML=`<button class="rackTab"></button><button class="rackMute" aria-pressed="false">Mute</button>
      <select class="rackPort" disabled><option value="">No input</option></select><select class="rackChannel"></select>`
    panel.className='rackPanel';panel.dataset.model=model
    panel.innerHTML=`<div class="rackTools"><b></b><select class="rackPreset" aria-label="Sound"></select>
      <button class="kickSave">Save patch</button><button class="kickLoad">Open patch</button>
      <input type="file" hidden accept=".json" class="kickFile"></div>
      <div class="rackScreen"><canvas width="800" height="100" aria-label="Mixed audio waveform"></canvas>
      <output>READY</output></div>
      <div class="rackDials"></div><div class="rackPads"></div>
      <div class="rackWatch" hidden></div>`
    $('rackSlots').append(row);$('rackPanels').append(panel)
    const field=css=>panel.querySelector('.'+css)
    const tab=row.children[0],mute=row.children[1],port=row.children[2],ch=row.children[3]
    tab.textContent=label;port.setAttribute('aria-label',label+' input');ch.setAttribute('aria-label',label+' channel')
    mute.setAttribute('aria-label','Mute '+label)
    for(let i=1;i<=16;i++)if(model!=='monotribe'||i!==10)ch.add(new Option('Ch '+i,i))
    ch.value=channel
    const choice=field('rackPreset'),custom=new Option('Custom','');custom.disabled=true
    names.forEach((name,i)=>choice.add(new Option(name,i)));choice.add(custom)
    panel.querySelector('b').textContent=label
    const display=panel.querySelector('output'),canvas=panel.querySelector('canvas')
    const s={row,tab,panel,canvas,model,V,processor,label,ch,port,patch:preset(0),velocity:100,muted:false,
      hint:'',pedal:false,voices:new Map(),pads:new Map(),node:null,gain:null,input:null}
    const post=data=>s.node?.port.postMessage(data)
    s.keys=V.keys?.(post,()=>{},()=>{},()=>s.patch)
    s.panic=()=>{
      s.keys?.clear();post({panic:true})
      for(const voice of s.voices.values())voice.synth.stop()
      s.voices.clear();s.pedal=false
      for(const pad of s.pads.values())pad.classList.remove('lit')
      for(const [key,item] of held)if(item.slot===s)held.delete(key)
      display.textContent='READY'
    }
    function drop(id){
      s.voices.get(id)?.synth.stop()
      s.voices.delete(id)
    }
    s.strike=(id,note,velocity,midi=false)=>{
      if(s.muted||!s.gain||owner?.state!=='running')return
      if(fm){
        drop(id)
        if(s.voices.size>=3)drop(s.voices.keys().next().value)
        const synth=new Voices(owner,null,noise)
        synth.hit(s.gain,owner.currentTime,180,note,s.velocity,'keys',{voice:'fm',patch:s.patch,cutoff:106,decay:63,color:64})
        s.voices.set(id,{synth,midi})
      }else if(kick)post({note,velocity})
      else if(beats){
        const pad=V.notes.indexOf(note)
        if(pad<0)return
        post({pad,velocity})
      }else s.keys.down(id,note,velocity,midi)
      display.textContent=pitch(note)+'  /  '+velocity
      const pad=s.pads.get(note)
      if(pad){
        pad.classList.add('lit')
        if(beats||kick){clearTimeout(pad.timer);pad.timer=setTimeout(()=>pad.classList.remove('lit'),135)}
      }
    }
    s.lift=(id,note)=>{
      if(fm){
        if(s.pedal&&s.voices.get(id)?.midi)s.voices.get(id).released=true
        else drop(id)
      }else s.keys?.up(id)
      if(!kick&&!beats)s.pads.get(note)?.classList.remove('lit')
    }
    const read=id=>fm?id==='velocity'?s.velocity:s.patch.operators[+id.slice(2)-1].level:s.patch[id]
    const controls=new Map()
    function write(id,value){
      if(id==='velocity')s.velocity=value
      else{
        if(fm)s.patch.operators[+id.slice(2)-1].level=value
        else postPatch(id,value)
        choice.value=''
      }
      controls.get(id)?.()
    }
    function postPatch(id,value){
      s.patch[id]=value
      post(beats?{kit:s.patch}:{patch:s.patch})
      if(id==='octave')s.keys?.retune()
    }
    s.paint=()=>controls.forEach(draw=>draw())
    s.replace=(patch,presetId='')=>{
      s.panic();s.desk.rearm();s.patch=patch;choice.value=presetId;s.paint()
      if(!fm)post(beats?{kit:patch}:{patch})
    }
    choice.onchange=()=>s.replace(preset(+choice.value),choice.value)
    for(const b of panel.querySelectorAll('.kickSave,.kickLoad'))b.hidden=!kick
    field('kickSave').onclick=()=>MidiDesk.save('Kick-Solo.voice.json',{format:'volca-kick-voice/1',patch:s.patch})
    field('kickLoad').onclick=()=>field('kickFile').click()
    field('kickFile').onchange=async e=>{
      const file=e.target.files[0],id=++load;e.target.value=''
      if(!file)return
      try{
        if(file.size>8192)throw Error()
        const p=V.read(JSON.parse(await file.text()))
        if(id===load&&dlg.open){s.replace(p);say('Kick patch opened.')}
      }catch{if(id===load)say('Invalid Kick patch. Current sound unchanged.')}
    }
    const watch=field('rackWatch')
    s.monitor=MidiWatch(watch,{64:'sustain',120:'panic',121:'reset',123:'panic'},ch)
    s.desk=MidiDesk.mount(watch,{model,V,port,channel:ch,read,write,change:n=>{
      if(!n)throw Error('Select a numbered FM channel before exporting a Rack profile.')
      if(conflict(s,s.input,n))throw Error('Channel already in use on this port.')
      ch.value=n;ch.onchange()
    }})
    const spec=s.desk.spec
    for(const id of spec.targets){
      const tag=document.createElement('label'),name=document.createElement('span')
      name.textContent=spec.name(id)
      const options=V.menus?.[id],ctrl=document.createElement(options?'select':'input'),num=document.createElement('span')
      if(options)options.forEach((v,i)=>ctrl.add(new Option(v,i)))
      else{
        ctrl.type='range'
        const [lo,hi]=V.bounds?.[id]||[id==='velocity'?1:0,id==='velocity'?127:100]
        ctrl.min=lo;ctrl.max=hi
      }
      ctrl.dataset.control=id;ctrl.setAttribute('aria-label',spec.name(id))
      ctrl.oninput=()=>write(id,options?options[+ctrl.value]:+ctrl.value)
      controls.set(id,()=>{
        const value=read(id)
        ctrl.value=options?options.indexOf(value):value
        num.textContent=options?'':value
        if(kick)tag.style.setProperty('--angle',2.8*value+'deg')
      })
      tag.append(name,num,ctrl)
      if(kick){
        const dial=document.createElement('i')
        tag.insertBefore(dial,ctrl)
        let drag
        dial.onpointerdown=e=>{drag={id:e.pointerId,y:e.clientY,v:read(id)};dial.setPointerCapture(e.pointerId)}
        dial.onpointermove=e=>{
          if(drag?.id===e.pointerId)write(id,Math.max(0,Math.min(100,Math.round(drag.v+drag.y-e.clientY))))
        }
        dial.onlostpointercapture=()=>{drag=null}
        dial.ondblclick=()=>write(id,V.defaults[id])
      }
      field('rackDials').append(tag)
    }
    s.notes=beats?V.notes:Array.from({length:12},(_,i)=>(kick?36:48)+i)
    s.notes.forEach((n,i)=>{
      const b=button(beats?V.names[i]:pitch(n),e=>{if(e.detail===0)tap(s,n)})
      const cap=document.createElement('small');cap.textContent=letters[i].toUpperCase();b.append(cap)
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(s,'p'+e.pointerId,n)}
      b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>release('p'+e.pointerId)
      field('rackPads').append(b);s.pads.set(n,b)
    })
    s.receive=data=>{
      const ready=owner?.state==='running'&&!!s.gain&&!s.muted
      const action=s.desk.process(data,ready)
      const [status,n,v]=data,chNo=(status&15)+1,op=status>>4
      if(status<240&&chNo!==+ch.value)return
      s.monitor.receive(data,ready,action?.label)
      if(!ready||action)return
      if(status===255||op===11&&(n===120||n>=123))return s.panic()
      if(data.length!==3)return
      const id='m'+n
      if(op===9&&v)s.strike(id,n,v,true)
      else if(op===8||op===9)s.lift(id,n)
      else if(fm&&op===11&&(n===64||n===121)){
        s.pedal=n===64&&v>=64
        if(!s.pedal)for(const [k,item] of s.voices)if(item.released)drop(k)
      }else if(op===14||op===11&&(n===64||n===121))s.keys?.midi(data,chNo)
    }
    s.mute=on=>{
      s.muted=on;mute.setAttribute('aria-pressed',String(on));mute.textContent=on?'Unmute':'Mute'
      if(on)s.panic()
    }
    mute.onclick=()=>s.mute(!s.muted)
    tab.onclick=()=>select(s)
    port.onchange=()=>assign(s,access?.inputs.get(port.value))
    ch.onchange=()=>{
      s.panic();s.desk.reset();s.monitor.reset()
      if(conflict(s,s.input,+ch.value)){
        unroute(s);say('Channel already in use. Select a free channel and input.')
      }
    }
    s.paint()
    return s
  }
  function panic(){
    held.clear()
    slots.forEach(s=>s.panic())
  }
  async function wake(){
    if(!owner){
      const ctx=owner=new AudioContext({latencyHint:'interactive'})
      scope=ctx.createAnalyser();scope.fftSize=1024
      const bus=ctx.createDynamicsCompressor()
      bus.threshold.value=-10;bus.ratio.value=6
      bus.connect(scope);scope.connect(ctx.destination)
      noise=ctx.createBuffer(1,1,ctx.sampleRate)
      ctx.onstatechange=()=>{
        if(ctx===owner&&ctx.state!=='running'){panic();say('Audio paused. Play a pad to resume.')}
      }
      const modules=new Map()
      ready=Promise.all(slots.map(async s=>{
        if(solo&&s.model!=='kick')return
        if(s.processor){
          if(!modules.has(s.processor))modules.set(s.processor,ctx.audioWorklet.addModule(
            'data:text/javascript;charset=utf-8,'+encodeURIComponent(s.V.worklet())))
          await modules.get(s.processor)
          if(ctx!==owner)return
          s.node=new AudioWorkletNode(ctx,s.processor,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:s.patch})
        }
        s.gain=ctx.createGain();s.gain.gain.value=solo?.85:.57
        s.node?.connect(s.gain);s.gain.connect(bus)
      }))
    }
    const ctx=owner
    await Promise.all([ready,ctx.resume()])
    return owner===ctx&&ctx.state==='running'&&dlg.open
  }
  async function press(slot,id,n){
    release(id)
    const item={slot,n}
    held.set(id,item)
    try{
      const running=await wake()
      if(held.get(id)!==item)return
      if(!running){held.delete(id);return}
      item.live=true
      slot.strike(id,n,110)
      // A short tap can end before the first worklet is ready. Let the
      // attack sound briefly unless a panic, new tap or disconnect won.
      if(item.released)setTimeout(()=>{if(held.get(id)===item)release(id)},60)
    }catch{if(held.get(id)===item){shutAudio();say('Cannot start the audio engine. Check the output device and try again.')}}
  }
  function release(id){
    const item=held.get(id)
    if(!item)return
    if(!item.live){item.released=true;return}
    held.delete(id);item.slot.lift(id,item.n)
  }
  async function tap(s,n){
    const id='tap'+n
    await press(s,id,n)
    const item=held.get(id)
    setTimeout(()=>{if(item&&item===held.get(id))release(id)},240)
  }
  function waveform(){
    const buf=new Float32Array(1024)
    let last=0
    function draw(now){
      animation=requestAnimationFrame(draw)
      if(now-last<33)return
      last=now
      const canvas=focus.canvas,g=canvas.getContext('2d')
      g.clearRect(0,0,800,100)
      if(scope)scope.getFloatTimeDomainData(buf)
      else buf.fill(0)
      g.beginPath();g.strokeStyle='#83ebcd';g.lineWidth=2
      for(let i=0;i<800;i++)g.lineTo(i,50-105*buf[i])
      g.stroke()
    }
    animation=requestAnimationFrame(draw)
  }
  function conflict(s,input,n){
    return !!input&&slots.some(t=>t!==s&&t.input===input&&+t.ch.value===n)
  }
  function unroute(s){
    const old=s.input
    s.input=null;s.port.value=''
    s.desk.reset();s.monitor.reset();s.panic()
    if(old&&!slots.some(t=>t.input===old)){
      old.removeEventListener('midimessage',receive);bound.delete(old)
      old.close().catch(()=>{})
    }
  }
  function receive(e){
    const port=e.currentTarget
    if(!dlg.open||!bound.has(port)||access?.inputs.get(port.id)!==port||port.state!=='connected')return
    for(const s of slots)if(s.input===port)s.receive(e.data)
  }
  function assign(s,input){
    unroute(s)
    if(!input){s.hint='';s.desk.forgetPort();return false}
    if(conflict(s,input,+s.ch.value)){say('This port and channel already play another instrument. Choose a different channel.');return false}
    if(input.state!=='connected'||access?.inputs.get(input.id)!==input)return false
    s.input=input;s.port.value=input.id;s.hint=input.name||'MIDI input'
    if(!bound.has(input)){
      const token={}
      bound.set(input,token)
      input.addEventListener('midimessage',receive)
      input.open().catch(()=>{
        if(bound.get(input)!==token)return
        slots.filter(t=>t.input===input).forEach(unroute)
        say('Input unavailable. Check other MIDI applications.')
      })
    }
    say(s.label+' · '+s.hint+' · channel '+s.ch.value)
    return true
  }
  function scan(){
    const list=[...access.inputs.values()].filter(p=>p.state==='connected')
    for(const s of slots){
      if(s.input&&!list.includes(s.input)){unroute(s);say('Input disconnected. Reselect the returning port.')}
      s.port.replaceChildren(new Option('No input',''),...list.map(p=>new Option(p.name||'MIDI input',p.id)))
      s.port.disabled=solo&&s!==focus;s.port.value=s.input?.id||''
    }
  }
  function disconnect(){
    epoch++;pending=false
    access?.removeEventListener('statechange',scan);access=null
    for(const s of slots){
      unroute(s);s.port.disabled=true;s.port.replaceChildren(new Option('No input',''))
    }
    $('rackMidi').textContent='Enable MIDI'
  }
  $('rackMidi').onclick=async()=>{
    if(pending||access){disconnect();say('MIDI off.');return}
    if(ports.input||ports.output||ports.buses?.length){say('Disconnect Studio routes before enabling Rack MIDI.');return}
    const ticket=++epoch
    try{
      pending=true;$('rackMidi').textContent='Cancel'
      const [audio,result]=await Promise.all([wake(),navigator.requestMIDIAccess({sysex:false})])
      if(!dlg.open||ticket!==epoch)return
      if(!audio)throw Error()
      pending=false;access=result;access.addEventListener('statechange',scan);scan()
      $('rackMidi').textContent='Disable MIDI'
      say('Choose an input and channel. No MIDI output is opened.')
    }catch{
      if(ticket===epoch){disconnect();shutAudio();say('Audio or MIDI unavailable. Check permissions and try Chrome or Edge.')}
    }
  }
  $('rackMatch').onclick=()=>{
    if(!access){say('Enable MIDI before matching saved port names.');return}
    const list=[...access.inputs.values()].filter(p=>p.state==='connected')
    let matches=0,skips=0
    for(const s of slots){
      if(!s.hint||s.input)continue
      const candidates=list.filter(p=>p.name===s.hint)
      if(candidates.length===1&&assign(s,candidates[0]))matches++
      else skips++
    }
    say(matches+' matched · '+skips+' unavailable, ambiguous or conflicting. Choose remaining inputs manually.')
  }
  $('rackSave').onclick=()=>MidiDesk.save('Studio-MIDI-Rack.json',{format:'studio-midi-rack/1',slots:slots.map(s=>({
    profile:{...s.desk.profile(),port:(s.input?.name||s.hint||s.desk.profile().port).slice(0,120)},
    patch:s.patch,muted:s.muted,velocity:s.velocity
  }))})
  $('rackLoad').onclick=()=>$('rackFile').click()
  $('rackFile').onchange=async e=>{
    const f=e.target.files[0],id=++load;e.target.value=''
    if(!f)return
    try{
      if(f.size>262144)throw Error()
      const data=JSON.parse(await f.text())
      if(!MidiDesk.shape(data,['format','slots'])||data.format!=='studio-midi-rack/1'||
        !Array.isArray(data.slots)||data.slots.length!==slots.length)throw Error()
      // Validate every slot before disturbing a live route or sounding note.
      const rows=data.slots.map((r,i)=>{
        const s=slots[i]
        if(!MidiDesk.shape(r,['profile','patch','velocity','muted'])||!Number.isInteger(r.velocity)||
          r.velocity<1||r.velocity>127||typeof r.muted!=='boolean')throw Error()
        const patch=s.model==='fm'?s.V.read({format:'studio-fm-solo/1',patch:r.patch}):
          s.model==='beats'?s.V.read({format:'volca-beats-kit/1',kit:r.patch}):s.V.validate(r.patch)
        const profile=s.desk.spec.validate(r.profile)
        if(!profile.channel)throw Error()
        return {...r,profile,patch}
      })
      if(id!==load||!dlg.open||solo)return
      for(const [i,r] of rows.entries()){
        const s=slots[i];unroute(s);s.hint=r.profile.port;s.ch.value=r.profile.channel
        s.desk.apply(r.profile,true);s.velocity=r.velocity;s.replace(r.patch);s.mute(r.muted)
      }
      say('Seven sounds restored. Review channel assignments, then match ports or select inputs manually.')
    }catch{if(id===load)say('Invalid rack. Current sounds and routes unchanged.')}
  }
  function shutAudio(){
    panic()
    const ctx=owner
    owner=scope=noise=ready=null
    for(const s of slots){s.node?.disconnect();s.node=s.gain=null}
    ctx?.close().catch(()=>{})
  }
  function shutdown(){load++;disconnect();shutAudio();cancelAnimationFrame(animation)}
  function open(single){
    if(playing||recorder?.active||recordPending||ports.input){message('Stop playback and recording, then disconnect the Studio input.');return}
    if(dialogOpen())return
    if(!slots.length)slots=models.map(strip)
    solo=single;select(single?slots[3]:slots[0])
    say(single?'Play a pad. Drag the knobs vertically or use the sliders. Double-click a knob to reset it.':
      'Choose a sound, then play a pad or enable MIDI. Profiles and rack files stay on your device.')
    dlg.showModal();waveform()
  }
  $('rackPanic').onclick=()=>{panic();say('All voices released.')}
  $('rackExpand').onclick=()=>{
    // A Kick-only context has no other processors. Replace it before opening
    // the other strips, leaving their previously saved patches intact.
    disconnect();shutAudio();solo=false;select(focus);say('Rack open. Enable MIDI to select inputs.')
  }
  $('rackClose').onclick=()=>dlg.close()
  dlg.addEventListener('close',shutdown)
  window.addEventListener('studio-suspend',()=>{
    if(dlg.open){disconnect();shutAudio();say('Audio and MIDI paused. Play a pad or enable MIDI again.')}
  })
  window.addEventListener('blur',panic)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dlg.open){disconnect();shutAudio();say('Paused. Play a pad or enable MIDI again.')}
  })
  window.addEventListener('keydown',e=>{
    if(!dlg.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return
    const i=letters.indexOf(e.key.toLowerCase())
    if(i>=0&&i<focus.notes.length&&e.key.length===1){e.preventDefault();press(focus,'k'+e.code,focus.notes[i])}
  })
  window.addEventListener('keyup',e=>{if(dlg.open)release('k'+e.code)})
  $('playKick').onclick=()=>open(true)
  $('openRack').onclick=()=>open(false)
  const params=new URLSearchParams(location.search)
  if(params.has('kick-solo')||params.has('midi-rack'))
    window.addEventListener('DOMContentLoaded',()=>open(params.has('kick-solo')),{once:true})
})()
