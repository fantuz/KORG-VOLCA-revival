// Input-only performance rack. A port has one listener, regardless of how many
// instruments share it. Routes are explicit, distinct (port, channel) pairs.
'use strict'
;(()=>{
  const page=document.body.dataset.player
  const models=[
    ['keys','VOLCA Keys',globalThis.KeysVoice,'keys-voice',1],
    ['bass','VOLCA Bass',globalThis.BassVoice,'bass-voice',2],
    ['beats','VOLCA Beats',globalThis.BeatsVoice,'beats-solo',10],
    ['kick','VOLCA Kick',globalThis.KickVoice,'kick-voice',3],
    ['fm','VOLCA FM',globalThis.FMSolo,'',4],
    ['monotribe','MONOTRIBE A',globalThis.TribeVoice,'tribe-voice',5],
    ['monotribe','MONOTRIBE B',globalThis.TribeVoice,'tribe-voice',6],
    ['nubass','VOLCA NuBass',globalThis.NuVoice,'nubass-voice',7],
    ['drum','VOLCA Drum',globalThis.DrumVoice,'drum-voice',8]
  ]
  const dlg=document.createElement('dialog')
  dlg.id='rackPlayer';dlg.setAttribute('aria-labelledby','rackName')
  dlg.innerHTML=`
    <section class="rackHead">
      <div><small>VOLCA STUDIO &nbsp; / &nbsp; PERFORMANCE</small><h2 id="rackName">MIDI Rack</h2></div>
      ${page?'':'<button type="button" id="tribeYellow" aria-pressed="false">V2 Yellow</button>'}<button id="rackStage" aria-pressed="false" title="Enlarge the playing surface. Escape returns to the panel.">Full screen</button><button id="rackExpand">Show rack</button><button id="rackMidi">Enable MIDI</button>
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
  const tape=RackRecorder(dlg,()=>slots,()=>solo?focus:null,wake,()=>owner,panic)
  function select(slot){
    focus=slot
    for(const s of slots){
      s.panel.hidden=slot!==s;s.row.hidden=solo&&s!==slot
      s.tab.setAttribute('aria-pressed',String(s===slot))
      if(s!==slot&&s.desk.armed)s.desk.reset()
    }
    $('rackName').textContent=solo?slot.label.slice(6)+' Solo':'MIDI Rack'
    dlg.classList.toggle('single',solo)
    dlg.dataset.face=slot.model
    $('rackExpand').hidden=!solo||!!page;$('rackFiles').hidden=solo;$('rackRoutes').hidden=solo
    slot.paint()
  }
  function strip([model,label,V,processor,channel],index){
    const fm=model==='fm',beats=model==='beats',kick=model==='kick',drum=model==='drum'
    const pitched=kick||drum||fm||model==='nubass',hit=beats||drum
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
    panel.querySelector('b').textContent=fm?'PATCH':label
    const display=panel.querySelector('output'),canvas=panel.querySelector('canvas')
    const s={index,row,tab,panel,canvas,model,V,processor,label,ch,port,patch:preset(0),velocity:100,muted:false,
      hint:'',pedal:false,voices:new Map(),pads:new Map(),node:null,gain:null,input:null}
    const post=data=>s.node?.port.postMessage(data)
    s.keys=V.keys?.(post,()=>{},()=>{},()=>s.patch)
    const record=e=>tape.event(index,e)
    s.panic=()=>{
      record({type:'clear'})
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
      else if(hit){
        const pad=drum?V.pad(note):V.notes.indexOf(note)
        if(pad<0)return
        post({pad,velocity})
      }else s.keys.down(id,note,velocity,midi)
      record({type:'on',key:id,note,velocity,midi})
      display.textContent=pitch(note)+'  /  '+velocity
      const pad=s.pads.get(drum?V.notes[V.pad(note)]:note)
      if(pad){
        pad.classList.add('lit')
        if(hit||kick){clearTimeout(pad.timer);pad.timer=setTimeout(()=>pad.classList.remove('lit'),135)}
      }
    }
    s.lift=(id,note)=>{
      record({type:'off',key:id})
      if(fm){
        if(s.pedal&&s.voices.get(id)?.midi)s.voices.get(id).released=true
        else drop(id)
      }else s.keys?.up(id)
      if(!kick&&!hit)s.pads.get(note)?.classList.remove('lit')
    }
    const read=id=>fm?id==='velocity'?s.velocity:s.patch.operators[+id.slice(2)-1].level:s.patch[id]
    const controls=new Map()
    function write(id,value){
      if(read(id)!==value)record({type:'set',id,value})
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
    s.paint=()=>{controls.forEach(draw=>draw());s.paintFM?.()}
    s.replace=(patch,presetId='')=>{
      s.panic();s.desk.rearm();s.patch=patch;choice.value=presetId;s.paint()
      if(!fm)post(beats?{kit:patch}:{patch})
    }
    choice.onchange=()=>s.replace(preset(+choice.value),choice.value)
    for(const b of panel.querySelectorAll('.kickSave,.kickLoad'))b.hidden=!pitched
    field('kickSave').onclick=()=>MidiDesk.save(model+'-Solo.voice.json',{format:fm?'studio-fm-solo/1':'volca-'+model+'-voice/1',patch:s.patch})
    field('kickLoad').onclick=()=>field('kickFile').click()
    field('kickFile').onchange=async e=>{
      const file=e.target.files[0],id=++load;e.target.value=''
      if(!file)return
      try{
        if(file.size>8192)throw Error()
        const p=V.read(JSON.parse(await file.text()))
        if(id===load&&dlg.open&&!tape.armed){s.replace(p);say(label+' patch opened.')}
      }catch{if(id===load)say('Invalid patch. Current sound unchanged.')}
    }
    const watch=field('rackWatch')
    s.monitor=MidiWatch(watch,{64:'sustain',120:'panic',121:'reset',123:'panic'},ch)
    s.desk=MidiDesk.mount(watch,{model,V,port,channel:ch,read,write,locked:()=>tape.armed,change:n=>{
      if(!n)throw Error('Select a numbered FM channel before exporting a Rack profile.')
      if(conflict(s,s.input,n))throw Error('Channel already in use on this port.')
      ch.value=n;ch.onchange()
    }})
    const spec=s.desk.spec
    s.initial={profile:s.desk.profile(),patch:preset(0),muted:false,velocity:100}
    if(drum){
      const label=document.createElement('label'),split=document.createElement('input')
      split.type='checkbox';split.id='splitDrum'
      label.append(split,' Split input · Ch 1–6')
      label.title='Each channel selects a part. Save the Rack to keep this mode.'
      field('rackPreset').after(label)
      s.split=split
      split.onchange=()=>{
        if(conflict(s,s.input,+ch.value)){
          split.checked=!split.checked
          say('Split requires channels 1–6 on one free input. Choose another port.');return
        }
        s.panic();s.desk.reset();s.monitor.reset()
        say(split.checked?'Drum · channels 1–6 select parts. Channel menu sets the export channel.':'Drum · single channel')
      }
      const tabs=document.createElement('div')
      tabs.className='partTabs';field('rackDials').before(tabs)
      V.names.forEach((name,i)=>tabs.append(button((i+1)+' · '+name,()=>{
        for(const item of field('rackDials').children)item.hidden=!!item.dataset.part&&+item.dataset.part!==i+1
        for(const [j,b] of [...tabs.children].entries())b.setAttribute('aria-pressed',String(i===j))
      })))
    }
    for(const id of spec.targets){
      const tag=document.createElement('label'),name=document.createElement('span')
      name.textContent=spec.name(id)
      if(drum)tag.dataset.part=id.match(/[1-6]$/)?.[0]||''
      tag.dataset.parameter=id
      if(fm&&id!=='velocity')name.textContent='OP '+id.slice(2)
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
        if(!options)tag.style.setProperty('--angle',280*(value-Number(ctrl.min))/(ctrl.max-ctrl.min)+'deg')
      })
      tag.append(name,num,ctrl)
      if(!options){
        const dial=document.createElement('i')
        tag.insertBefore(dial,ctrl)
        let drag
        dial.onpointerdown=e=>{drag={id:e.pointerId,y:e.clientY,v:read(id)};dial.setPointerCapture(e.pointerId)}
        dial.onpointermove=e=>{
          if(drag?.id===e.pointerId)write(id,Math.max(+ctrl.min,Math.min(+ctrl.max,Math.round(drag.v+(drag.y-e.clientY)*(ctrl.max-ctrl.min)/100))))
        }
        dial.onlostpointercapture=()=>{drag=null}
        dial.ondblclick=()=>write(id,fm?(id==='velocity'?100:preset(0).operators[+id.slice(2)-1].level):V.defaults[id])
      }
      field('rackDials').append(tag)
    }
    if(fm){
      const route=document.createElement('select'),board=document.createElement('div')
      board.className='fmPlate'
      board.innerHTML='<strong>volca <em>fm</em></strong><span>6 operators · 3 voices</span><span class="fmDiagram" aria-label="Operator routing"></span>'
      route.className='fmRouting';route.setAttribute('aria-label','Algorithm')
      for(const [id,label] of Object.entries(StudioSynth.sixNames))route.add(new Option(label,id))
      board.append(route)
      field('rackScreen').before(board)
      const fine=document.createElement('details')
      fine.className='fmEditor'
      fine.innerHTML='<summary>Operator tuning &amp; envelopes</summary><div></div>'
      field('rackDials').after(fine)
      const knobs=[]
      for(let i=0;i<6;i++){
        const group=document.createElement('fieldset')
        group.innerHTML='<legend>OP '+(i+1)+'</legend>'
        for(const [key,title,min,max,step] of [['ratio','Ratio',.25,12,.01],['attack','Attack ms',1,250,1],['decay','Decay ms',20,2000,1]]){
          const label=document.createElement('label'),input=document.createElement('input')
          label.append(title,input);group.append(label)
          input.type='number';input.setAttribute('aria-label','OP '+(i+1)+' '+title)
          Object.assign(input,{min,max,step})
          knobs.push(()=>input.value=s.patch.operators[i][key])
          input.onchange=()=>{
            if(!tape.armed&&input.value&&input.checkValidity()){
              s.patch.operators[i][key]=+input.value;choice.value=''
            }
            input.value=s.patch.operators[i][key]
          }
        }
        fine.lastChild.append(group)
      }
      const diagram=field('fmDiagram')
      s.paintFM=()=>{
        knobs.forEach(f=>f())
        const links=StudioSynth.graph(s.patch.algorithm)
        route.value=s.patch.algorithm
        diagram.replaceChildren()
        const stack=(op)=>{
          const from=links.flatMap((n,i)=>n===op?[stack(i)]:[])
          return (from.length?(from.length===1?from[0]:'('+from.join('+')+')')+' → ':'')+(op+1)
        }
        for(const [i,target] of links.entries()){
          if(target<0){
            const line=document.createElement('span')
            line.textContent=stack(i);diagram.append(line)
          }
          const label=field('rackDials').querySelector('[data-control="op'+(i+1)+'"]').parentElement
          label.dataset.role=target<0?'OUT':'→ OP '+(target+1)
        }
      }
      route.onchange=()=>{
        if(!tape.armed){s.patch.algorithm=route.value;choice.value=''}
        s.paintFM()
      }
    }
    if(drum)field('partTabs').firstChild.click()
    s.notes=hit?V.notes:Array.from({length:12},(_,i)=>(kick?36:48)+i)
    s.notes.forEach((n,i)=>{
      const b=button(hit?V.names[i]:pitch(n),e=>{if(e.detail===0)tap(s,s.notes[i])})
      const cap=document.createElement('small');cap.textContent=letters[i].toUpperCase();b.append(cap)
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(s,'p'+e.pointerId,s.notes[i])}
      b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>release('p'+e.pointerId)
      field('rackPads').append(b);s.pads.set(n,b)
    })
    if(fm){
      const range=document.createElement('select')
      range.setAttribute('aria-label','Keyboard octave')
      for(let i=1;i<=6;i++)range.add(new Option('Octave '+i,i))
      range.value=3
      range.onchange=()=>{
        s.panic();s.pads.clear()
        s.notes=Array.from({length:12},(_,i)=>(+range.value+1)*12+i)
        s.notes.forEach((n,i)=>{
          const b=field('rackPads').children[i],cap=b.querySelector('small')
          b.replaceChildren(pitch(n),cap);s.pads.set(n,b)
        })
      }
      field('rackPreset').after(range)
    }
    s.receive=wire=>{
      const ready=owner?.state==='running'&&!!s.gain&&!s.muted
      const data=s.split?.checked?V.split(wire,+ch.value):wire
      const action=s.desk.process(data||wire,ready&&!!data,wire)
      if(!data)return
      const [status,n,v]=data,chNo=(status&15)+1,op=status>>4
      if(status<240&&chNo!==+ch.value)return
      s.monitor.receive(wire,ready,action?.label)
      if(!ready||action)return
      if(status===255||op===11&&(n===120||n>=123))return s.panic()
      if(data.length!==3)return
      const id='m'+n
      if((fm||s.keys)&&op===11&&(n===64||n===121))record({type:n===64?'pedal':'reset',value:v})
      if(s.keys&&op===14)record({type:'bend',value:n+128*v})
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
        if(ctx===owner&&ctx.state!=='running'){tape.stop('audio');panic();say('Audio paused. Play a pad to resume.')}
      }
      const modules=new Map()
      ready=Promise.all(slots.map(async s=>{
        if(solo&&s!==focus)return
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
    const previous=held.get(id)
    if(previous?.live){held.delete(id);previous.slot.lift(id,previous.n)}
    else release(id)
    const item={slot,n}
    held.set(id,item)
    try{
      const running=await wake()
      if(held.get(id)!==item)return
      if(!running){held.delete(id);return}
      item.live=true;item.began=performance.now()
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
    // A pointer click inside one worklet block must still sound. MIDI
    // releases bypass this gesture-only minimum and retain their timing.
    const left=40-(performance.now()-item.began)
    if(left>0&&(item.slot.keys||item.slot.model==='fm')){
      if(!item.timer)item.timer=setTimeout(()=>{if(held.get(id)===item){held.delete(id);item.slot.lift(id,item.n)}},left)
      return
    }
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
      g.beginPath();g.strokeStyle=focus.model==='fm'?'#ff7452':'#83ebcd';g.lineWidth=2
      for(let i=0;i<800;i++)g.lineTo(i,50-105*buf[i])
      g.stroke()
    }
    animation=requestAnimationFrame(draw)
  }
  function conflict(s,input,n){
    return !!input&&slots.some(t=>t!==s&&t.input===input&&
      (s.split?.checked?+t.ch.value<=6:t.split?.checked?n<=6:+t.ch.value===n))
  }
  function unroute(s){
    const old=s.input
    if(old&&tape.has(s.index))tape.stop('input')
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
      s.port.disabled=tape.armed||solo&&s!==focus;s.port.value=s.input?.id||''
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
    if(tape.armed)tape.stop('input')
    if(pending||access){disconnect();say('MIDI off.');return}
    if(!page&&(ports.input||ports.output||ports.buses?.length)){say('Disconnect Studio routes before enabling Rack MIDI.');return}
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
  $('rackSave').onclick=()=>MidiDesk.save('Studio-MIDI-Rack.json',{format:slots.some(s=>s.split?.checked)?'studio-midi-rack/3':'studio-midi-rack/2',slots:slots.map(s=>({
    profile:{...s.desk.profile(),port:(s.input?.name||s.hint||s.desk.profile().port).slice(0,120)},
    patch:s.patch,muted:s.muted,velocity:s.velocity,...(s.split?.checked?{split:true}:{})
  }))})
  $('rackLoad').onclick=()=>$('rackFile').click()
  $('rackFile').onchange=async e=>{
    const f=e.target.files[0],id=++load;e.target.value=''
    if(!f)return
    try{
      if(f.size>262144)throw Error()
      const data=JSON.parse(await f.text())
      const legacy=data?.format==='studio-midi-rack/1',split=data?.format==='studio-midi-rack/3'
      if(!MidiDesk.shape(data,['format','slots'])||!legacy&&!split&&data.format!=='studio-midi-rack/2'||
        !Array.isArray(data.slots)||data.slots.length!==(legacy?7:slots.length))throw Error()
      if(legacy)data.slots.push(...slots.slice(7).map(s=>s.initial))
      // Validate every slot before disturbing a live route or sounding note.
      const rows=data.slots.map((r,i)=>{
        const s=slots[i]
        if(split&&s.split&&r?.split!==true)throw Error()
        if(!MidiDesk.shape(r,['profile','patch','velocity','muted',...(split&&s.split?['split']:[])])||!Number.isInteger(r.velocity)||
          r.velocity<1||r.velocity>127||typeof r.muted!=='boolean')throw Error()
        const patch=s.model==='fm'?s.V.read({format:'studio-fm-solo/1',patch:r.patch}):
          s.model==='beats'?s.V.read({format:'volca-beats-kit/1',kit:r.patch}):s.V.validate(r.patch)
        const profile=s.desk.spec.validate(r.profile)
        if(!profile.channel)throw Error()
        return {...r,profile,patch}
      })
      if(id!==load||!dlg.open||solo||tape.armed)return
      for(const [i,r] of rows.entries()){
        const s=slots[i];unroute(s);s.hint=r.profile.port;s.ch.value=r.profile.channel
        if(s.split)s.split.checked=split
        s.desk.apply(r.profile,true);s.velocity=r.velocity;s.replace(r.patch);s.mute(r.muted)
      }
      say('Nine sounds restored. Review channel assignments, then match ports or select inputs manually.')
    }catch{if(id===load)say('Invalid rack. Current sounds and routes unchanged.')}
  }
  function shutAudio(){
    tape.stop('audio');panic()
    const ctx=owner
    owner=scope=noise=ready=null
    for(const s of slots){s.node?.disconnect();s.node=s.gain=null}
    ctx?.close().catch(()=>{})
  }
  function shutdown(){load++;tape.stop('audio');disconnect();shutAudio();cancelAnimationFrame(animation)}
  function open(single,index=3){
    if(!page&&(playing||recorder?.active||recordPending||ports.input)){message('Stop playback and recording, then disconnect the Studio input.');return}
    if(!page&&dialogOpen())return
    if(!slots.length)slots=models.flatMap((m,i)=>!page||page===m[0]?[strip(m,i)]:[])
    solo=single;select(single?slots.find(s=>s.index===index):slots[0])
    tape.open()
    say(single?'Play a pad. Drag the knobs vertically or use the sliders. Double-click a knob to reset it.':
      'Choose a sound, then play a pad or enable MIDI. Profiles and rack files stay on your device.')
    if(page)dlg.show();else dlg.showModal()
    waveform()
  }
  function stage(enabled){
    dlg.classList.toggle('stageView',enabled)
    $('rackStage').setAttribute('aria-pressed',String(enabled))
    $('rackStage').textContent=enabled?'Exit full screen':'Full screen'
    if(enabled)dlg.scrollTop=0
  }
  let ownsScreen=false
  async function setScreen(enabled){
    const button=$('rackStage')
    if(button.disabled)return
    button.disabled=true
    try{
      if(enabled){
        // The viewport layout also works when the host declines fullscreen.
        stage(true)
        if(!document.fullscreenElement){
          try{
            await document.documentElement.requestFullscreen()
            ownsScreen=document.fullscreenElement===document.documentElement
          }catch{}
        }
      }
      if(!enabled||!dlg.open){
        if(ownsScreen&&document.fullscreenElement===document.documentElement)
          await document.exitFullscreen().catch(()=>{})
        ownsScreen=false;stage(false)
      }
    }finally{button.disabled=false}
  }
  $('rackStage').onclick=()=>setScreen(!dlg.classList.contains('stageView'))
  document.addEventListener('fullscreenchange',()=>{
    if(ownsScreen&&!document.fullscreenElement){ownsScreen=false;stage(false)}
  })
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&dlg.classList.contains('stageView')){
      e.preventDefault();setScreen(false)
    }
  })
  dlg.addEventListener('close',()=>setScreen(false))
  $('rackPanic').onclick=()=>{tape.stop('stop');panic();say('All voices released.')}
  $('rackExpand').onclick=()=>{
    // A single-player context has no other processors. Replace it before opening
    // the other strips, leaving their previously saved patches intact.
    disconnect();shutAudio();solo=false;select(focus);tape.open();say('Rack open. Enable MIDI to select inputs.')
  }
  $('rackClose').onclick=()=>dlg.close()
  dlg.addEventListener('close',shutdown)
  window.addEventListener('studio-suspend',()=>{
    if(dlg.open){disconnect();shutAudio();say('Audio and MIDI paused. Play a pad or enable MIDI again.')}
  })
  window.addEventListener('blur',()=>{tape.stop('audio');panic()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dlg.open){disconnect();shutAudio();say('Paused. Play a pad or enable MIDI again.')}
  })
  window.addEventListener('keydown',e=>{
    if(!dlg.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return
    const i=letters.indexOf(e.key.toLowerCase())
    if(i>=0&&i<focus.notes.length&&e.key.length===1){e.preventDefault();press(focus,'k'+e.code,focus.notes[i])}
  })
  window.addEventListener('keyup',e=>{if(dlg.open)release('k'+e.code)})
  if(page){
    $('rackClose').textContent='Studio'
    $('rackClose').setAttribute('aria-label','Open Studio')
    $('rackClose').onclick=()=>{$('studioHome').click()}
    open(true,RackTape.ids.indexOf(page));return
  }
  $('playKick').onclick=()=>open(true)
  $('playNu').onclick=()=>open(true,7)
  $('playDrum').onclick=()=>open(true,8)
  $('openRack').onclick=()=>open(false)
  const params=new URLSearchParams(location.search)
  const target=[3,7,8].find(i=>params.has(RackTape.ids[i]+'-solo'))
  if(target||params.has('midi-rack'))window.addEventListener('DOMContentLoaded',()=>open(!!target,target),{once:true})
})()
