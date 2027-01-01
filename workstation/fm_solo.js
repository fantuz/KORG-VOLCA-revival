// Original six-operator Studio programs. Only the numeric operator patch
// crosses into a project. The local input is never forwarded to an output.
'use strict'
globalThis.FMSolo=(()=>{
  const programs=[
    ['Arc light','trios6',[1,87,2,620],[2,57,2,340],[3,31,1,125],[2.01,60,4,520],[5,42,1,265],[1,14,9,620]],
    ['Felt piano','pairs6',[1,85,3,765],[1,40,1,310],[2,45,8,610],[2,35,3,216],[4.01,33,1,190],[6,22,2,144]],
    ['Glass tide','fan6',[1,85,48,1300],[1.99,23,30,1250],[3.01,18,124,925],[2.5,14,28,645],[4,5,165,810],[1,25,40,620]],
    ['Low current','cascade6',[1,92,3,460],[1,61,4,490],[.5,42,2,315],[2,26,1,230],[3,31,2,90],[1,19,1,154]]
  ]
  const names=programs.map(row=>row[0])
  function preset(index){
    const [,algorithm,...ops]=programs[index]
    return {algorithm,operators:ops.map(([ratio,level,attack,decay])=>({ratio,level,attack,decay}))}
  }
  function read(file){
    if(!file||file.format!=='studio-fm-solo/1'||Object.keys(file).length!==2||
      !StudioSynth.validate('fm',file.patch)||file.patch.operators.length!==6)
      throw Error('Open a six-operator Studio FM Solo patch.')
    return structuredClone(file.patch)
  }
  return {preset,names,read}
})()
if(typeof module==='object')module.exports=globalThis.FMSolo
if(typeof document!=='undefined')(()=>{
  const dlg=$('fmPlayer'),piano=$('fmPiano'),keys='awsedftgyhujkolp;\''
  const tones=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
  const name=n=>tones[n%12]+(Math.floor(n/12)-1)
  const feedback=text=>$('fmFeedback').textContent=text
  const choice=$('fmPreset'),octave=$('fmOctave'),port=$('fmPort'),channel=$('fmChannel')
  const scope=$('fmScope'),g=scope.getContext('2d'),samples=new Float32Array(1024)
  const down=new Map(),pedal=new Set(),buttons=[]
  let patch=FMSolo.preset(0),input,access,connection=0,pending=false,owner,analyser,noise,raf,loadId=0
  let dirty=false,loose=null,preview=null,recordTimer,importId=0
  const bank=$('fmLibrary'),list=$('fmList'),report=text=>$('fmReport').textContent=text
  const selectedTake=()=>list.value==='new'?loose:p.fmTakes?.[Number(list.value)]?.take
  const selectedIndex=()=>list.value==='new'?-1:Number(list.value)
  const fmPart=$('fmPart'),fmScene=$('fmScene')
  const lock=on=>{
    for(const id of ['fmPreset','fmAlgo','fmLoad','fmRecall','fmApply','fmBars','fmBpm','fmExpressive','fmReview','fmChannel','fmOctave','fmBacking'])
      $(id).disabled=on
    for(const level of $('fmOperators').querySelectorAll('input'))level.disabled=on
    pressed($('fmArm'),on);$('fmArm').textContent=on?'■ Stop':'● Record'
  }
  function stopPreview(){
    const on=preview
    if(!on)return
    preview=null;clearTimeout(on.timer)
    on.bus.disconnect();on.voice.stop()
    $('fmListen').textContent='Play take';pressed($('fmListen'),false)
  }
  const backing=$('fmBacking')
  let backingClip,backingNode,preparing=false,prepId=0,sceneNode,sceneId=0
  function stopBacking(){
    prepId++;preparing=false;backingClip=null
    backingNode?.stop();backingNode?.disconnect();backingNode=null
    lock(false)
  }
  function stopScene(){
    sceneId++
    sceneNode?.stop();sceneNode?.disconnect();sceneNode=null
    $('fmHear').textContent='Hear destination'
  }
  $('fmHear').onclick=async()=>{
    if(sceneNode)return stopScene()
    const t=selectedTake()
    if(!t||record.armed)return
    try{
      panic();wake()
      const song=FMCapture.place(p,t,+fmPart.value,+fmScene.value,$('fmAppend').checked,selectedIndex())
      const ticket=++sceneId
      $('fmHear').textContent='Preparing…'
      const clip=await SceneCue.prepare(owner,song,+fmScene.value)
      if(ticket!==sceneId||!dlg.open)return
      sceneNode=SceneCue.source(owner,analyser,clip)
      sceneNode.onended=()=>{if(ticket===sceneId)stopScene()}
      $('fmHear').textContent='Stop destination'
    }catch{stopScene();feedback('Unable to preview this placement. Check the destination.')}
  }
  for(let i=0;i<8;i++)backing.add(new Option('Scene '+S.letters[i],i))
  function drawTake(t){
    SceneCue.overview($('fmOverview'),p)
    $('fmEvents').replaceChildren()
    if(t){
      const table=document.createElement('table')
      const line=values=>{const tr=table.insertRow();for(const v of values)tr.insertCell().textContent=v}
      line(['Note','Start','Up','End','Vel','Bar · step','Grid'])
      const seen=new Set(),ms=v=>(v/1000).toFixed(1)
      for(const n of t.notes){
        const cell=Math.floor(Math.min(384*t.bars-1,Math.round(n.at*t.bpm*96/60000000))/24)
        line([name(n.note),ms(n.at),ms(n.up??n.end),ms(n.end),n.velocity,
          (1+Math.floor(cell/16))+' · '+(1+cell%16),seen.has(cell)?'Shared':'First'])
        seen.add(cell)
      }
      $('fmEvents').append(table)
    }
    const c=$('fmRoll'),g=c.getContext('2d')
    g.clearRect(0,0,c.width,c.height)
    if(!t)return
    const x=n=>Math.round(n*c.width/FMCapture.length(t))
    for(let i=0;i<t.bars*4;i++){
      g.fillStyle=i%4?'#292e3c':'#666878'
      g.fillRect(i*c.width/t.bars/4,0,1,c.height)
    }
    const pitches=t.notes.map(n=>n.note),lo=Math.min(...pitches),hi=Math.max(...pitches)
    for(const n of t.notes){
      const y=5+(hi-n.note)*60/Math.max(hi-lo,6)
      g.fillStyle='#83cdbd'
      g.fillRect(x(n.at),y,Math.max(2,x(n.end)-x(n.at)),5)
      g.fillStyle='#ff9967'
      g.fillRect(x(n.at),y,Math.max(2,x(n.up??n.end)-x(n.at)),5)
    }
  }
  function plan(){
    stopScene()
    $('fmHear').disabled=true
    const t=selectedTake(),index=selectedIndex()
    $('fmPlace').textContent=index===-1?'Add to project':'Move take'
    $('fmRemove').hidden=!t||index===-1
    for(const id of ['fmListen','fmExport','fmPart','fmScene','fmPlace','fmReadTake','fmAppend'])$(id).disabled=!t
    const label=$('fmPlan')
    if(!t){label.textContent='Record on the keyboard or open a saved FM take.';return}
    const a=+fmScene.value,i=+fmPart.value
    try{
      if(index!==-1&&p.fmTakes[index].at===a&&p.fmTakes[index].track===i){
        $('fmPlace').disabled=true
        label.textContent='Placed on '+nameOf(i)+' · '+S.letters.slice(a,a+t.bars)+'. Choose another destination to move.'
      }else{
        FMCapture.place(p,t,i,a,$('fmAppend').checked,index)
        $('fmHear').disabled=false
        label.textContent='Replace '+nameOf(i)+' rows and locks in '+S.letters.slice(a,a+t.bars)+
          (index===-1?'.':'. Old unedited FM rows will clear.')+' Project tempo stays at '+p.bpm+' BPM. Undo is available.'
      }
    }catch(e){label.textContent=e.message;$('fmPlace').disabled=true}
  }
  function choose(){
    stopPreview()
    const t=selectedTake(),slot=p.fmTakes?.[selectedIndex()]
    fmPart.value=slot?.track??(part<3?part:0)
    fmScene.value=slot?.at??Math.min(p.scene,8-(t?.bars||1))
    drawTake(t);plan()
    report(t?t.notes.length+' notes · '+t.controls.length+' controls · '+t.bpm+' BPM · '+t.bars+' bar(s) · '+
      (t.reason==='input'?'Input disconnected':t.reason==='audio'?'Interrupted':t.reason==='capacity'?'Event limit':t.reason==='limit'?'Full length':'Stopped')+
      '. Orange shows key time, mint shows sustain.': '')
  }
  function refreshBank(value){
    list.replaceChildren()
    if(loose)list.add(new Option('New recording','new'))
    for(const [i,s] of (p.fmTakes??[]).entries())
      list.add(new Option('Take '+(i+1)+' · VCO '+(s.track+1)+' · '+S.letters.slice(s.at,s.at+s.take.bars),i))
    if(!list.options.length)list.add(new Option('No takes','new'))
    if(value!==undefined)list.value=value
    $('fmReview').textContent='Takes · '+((p.fmTakes?.length??0)+(loose?1:0))
    choose()
  }
  const record=FMCapture.recorder(t=>{
    clearInterval(recordTimer);stopBacking()
    $('fmCount').textContent=t?t.notes.length+' notes · unsaved':'Start on first note'
    if(!t)return
    loose=t;dirty=true;bank.hidden=false;refreshBank('new')
    feedback('New take ready. Add it to this project or download it before reloading.')
  })
  for(let n=1;n<=8;n++)$('fmBars').add(new Option(n,n))
  for(let i=0;i<3;i++)fmPart.add(new Option(nameOf(i),i))
  for(let i=0;i<8;i++)fmScene.add(new Option(S.letters[i],i))
  $('fmArm').onclick=async()=>{
    let request=prepId
    if(preparing){stopBacking();$('fmCount').textContent='Cancelled';return}
    if(record.armed){record.stop();panic();return}
    if(dirty&&!confirm('Replace the unsaved recording on the first new note? Download it first to keep a copy.'))return
    try{
      panic();wake();importId++;loadId++
      const bpm=+$('fmBpm').value
      if(!Number.isInteger(bpm)||bpm<40||bpm>240)throw Error()
      if(backing.value!==''){
        request=++prepId
        preparing=true;lock(true);$('fmCount').textContent='Preparing backing…'
        const [scene,bar]=backing.value.split(':').map(Number)
        const clip=await SceneCue.prepare(owner,p,scene,bpm,bar)
        if(request!==prepId||!dlg.open)return
        backingClip=clip;preparing=false
      }
      record.arm(bpm,+$('fmBars').value,patch,$('fmExpressive').checked,backingClip?.time)
      lock(true);bank.hidden=true
      $('fmCount').textContent='Armed · play a note'
      recordTimer=setInterval(()=>{
        const r=record.poll()
        if(r)$('fmCount').textContent='Beat '+r.beat+' · '+r.count+' notes'
      },60)
    }catch{if(prepId!==request)return;stopBacking();feedback('Choose 40–240 BPM and an available audio device.')}
  }
  $('fmReview').onclick=()=>{
    stopPreview();bank.hidden=!bank.hidden
    if(!bank.hidden)refreshBank()
  }
  list.onchange=choose;fmPart.onchange=fmScene.onchange=$('fmAppend').onchange=plan
  $('fmPlace').onclick=()=>{
    const t=selectedTake(),index=selectedIndex()
    if(!t||playing||record.armed||recorder?.active||recordPending)return
    try{
      const q=FMCapture.place(p,t,+fmPart.value,+fmScene.value,$('fmAppend').checked,index)
      if(!confirm($('fmPlan').textContent))return
      stopPreview();change(()=>{p=q})
      if(index===-1){loose=null;dirty=false}
      refreshBank(index===-1?p.fmTakes.length-1:index)
      $('fmCount').textContent=loose?'New recording · unsaved':'Stored in project'
      feedback('Close FM Solo and press Play to hear the arrangement. Save a project or Project MIDI to keep the originals.')
    }catch(e){report(e.message)}
  }
  $('fmRemove').onclick=()=>{
    const i=selectedIndex()
    if(i<0||!selectedTake()||!confirm('Remove this take and clear its unedited rows? Grid edits remain. Undo restores the original.'))return
    stopPreview()
    const q=FMCapture.remove(p,i)
    change(()=>{p=q});refreshBank();$('fmCount').textContent=loose?'New recording · unsaved':'Start on first note'
  }
  $('fmReadTake').onclick=()=>{
    const t=selectedTake()
    if(t){loadId++;choice.value='';patch=S.clone(t.patch);draw();report('Patch loaded. The recorded version is preserved.')}
  }
  $('fmExport').onclick=()=>{
    const t=selectedTake()
    if(!t)return
    download('FM-Solo.take.json',t)
    if(t===loose){dirty=false;$('fmCount').textContent='Take download requested'}
  }
  $('fmImport').onclick=()=>$('fmTakeFile').click()
  $('fmTakeFile').onchange=async e=>{
    const f=e.target.files[0],ticket=++importId
    e.target.value=''
    if(!f)return
    try{
      if(f.size>1048576)throw Error()
      const t=FMCapture.validate(JSON.parse(await f.text()))
      if(ticket!==importId||!dlg.open||record.armed)return
      if(dirty&&!confirm('Replace the unsaved recording with the opened file?'))return
      loose=t;dirty=false;refreshBank('new');$('fmCount').textContent='Opened take'
    }catch{if(ticket===importId)report('Invalid FM Solo take. Recording unchanged.')}
  }
  $('fmListen').onclick=()=>{
    if(preview){stopPreview();return}
    const t=selectedTake()
    if(!t||record.armed)return
    try{
      panic();wake()
      const ctx=owner,bus=ctx.createGain(),voice=new Voices(ctx,null,noise)
      bus.connect(analyser)
      const session=preview={voice,bus},start=ctx.currentTime+.04
      pressed($('fmListen'),true);$('fmListen').textContent='Stop take'
      let i=0
      const pump=()=>{
        if(preview!==session)return
        const now=ctx.currentTime-start
        while(i<t.notes.length&&t.notes[i].at/1e6<now+.12){
          const n=t.notes[i++]
          if(n.end/1e6<=now)continue
          const at=Math.max(now,n.at/1e6)
          voice.hit(bus,start+at,n.end/1e6-at,n.note,n.velocity,'keys',
            {voice:'fm',patch:t.patch,cutoff:106,decay:63,color:64})
        }
        if(now>=FMCapture.length(t)/1e6+.6)stopPreview()
        else session.timer=setTimeout(pump,25)
      }
      pump()
    }catch{stopPreview();report('Audio unavailable.')}
  }
  window.addEventListener('beforeunload',e=>{
    if(dirty||record.armed){e.preventDefault();e.returnValue=''}
  })
  function waveform(){
    g.clearRect(0,0,scope.width,scope.height);g.beginPath()
    if(analyser)analyser.getFloatTimeDomainData(samples)
    else samples.fill(0)
    for(let i=0;i<scope.width;i++)g.lineTo(i,34-Math.min(31,Math.max(-31,samples[i]*170)))
    g.strokeStyle='#ff975f';g.lineWidth=2;g.stroke()
    if(analyser)raf=requestAnimationFrame(waveform)
  }
  function wake(){
    if(!owner){
      const c=owner=new AudioContext({latencyHint:'interactive'})
      analyser=c.createAnalyser();analyser.fftSize=1024;analyser.connect(c.destination)
      noise=c.createBuffer(1,1,c.sampleRate)
      c.onstatechange=()=>{if(owner===c&&c.state!=='running'){record.stop('audio');panic();feedback('Audio paused. Play a key to resume.')}}
      waveform()
    }
    if(owner.state!=='running')owner.resume().catch(()=>{panic();feedback('Cannot start audio. Check the selected output.')})
  }
  const base=()=>12*(+octave.value+1)
  function paint(){
    const held=Array.from(down.values(),x=>x.note)
    $('fmNotes').textContent=held.map(name).join('  ')||'Ready'
    buttons.forEach((b,i)=>pressed(b,held.includes(base()+i)))
  }
  function release(id){
    const v=down.get(id)
    if(!v)return
    record.up(v.capture)
    if(v.channel&&pedal.has(v.channel)){v.released=true;return}
    drop(id);paint()
  }
  function drop(id){
    record.end(down.get(id)?.capture)
    down.get(id)?.voice.stop()
    down.delete(id)
  }
  function panic(){
    stopScene();stopPreview();pedal.clear()
    for(const id of down.keys())drop(id)
    paint()
  }
  function hit(id,n,velocity=96,ch=0){
    if(!dlg.open||n<0||n>127)return
    try{
      if(preparing)return
      stopScene();stopPreview();wake();drop(id)
      if(record.armed&&backingClip&&!backingNode)backingNode=SceneCue.source(owner,analyser,backingClip,true)
      if(down.size>=3)drop(down.keys().next().value)
      const voice=new Voices(owner,null,noise)
      const level=ch&&$('fmExpressive').checked?velocity:+$('fmStrike').value
      voice.hit(analyser,owner.currentTime,180,n,level,'keys',{voice:'fm',patch,cutoff:106,decay:63,color:64})
      down.set(id,{voice,note:n,channel:ch,capture:record.down(n,velocity,level,ch)});paint()
    }catch{panic();feedback('Unable to start the local FM voice. Check your audio device.')}
  }
  function keyboard(){
    panic();buttons.length=0;piano.replaceChildren()
    let white=0
    for(let i=0;i<24;i++){
      const n=base()+i,black=tones[n%12].length>1
      const b=add(piano,'button',black?'accidental':'natural')
      b.style.left=(white-(black ? .31 : 0))*100/14+'%'
      if(!black)white++
      b.setAttribute('aria-label',name(n));pressed(b,false)
      add(b,'span',null,keys[i]?.toUpperCase()??'')
      if(i%12===0)add(b,'small',null,name(n))
      b.onpointerdown=e=>{
        if(e.button)return
        e.preventDefault();b.setPointerCapture(e.pointerId);hit('p'+e.pointerId,n)
      }
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>release('p'+e.pointerId)
      b.onclick=e=>{if(!e.detail){const id='a'+i;hit(id,n);const v=down.get(id);setTimeout(()=>{if(down.get(id)===v)release(id)},350)}}
      buttons.push(b)
    }
  }
  function draw(){
    $('fmAlgo').value=patch.algorithm
    const routing=StudioSynth.graph(patch.algorithm),box=$('fmOperators')
    box.replaceChildren()
    patch.operators.forEach((op,i)=>{
      const label=add(box,'label',routing[i]===-1?'out':'')
      add(label,'strong',null,'OP '+(i+1))
      add(label,'small',null,routing[i]===-1?'Output':'→ OP '+(routing[i]+1))
      const display=add(label,'output',null,op.level)
      const f=add(label,'input')
      Object.assign(f,{type:'range',min:0,max:100,value:op.level})
      f.setAttribute('aria-label','Operator '+(i+1)+' level')
      f.oninput=()=>{display.textContent=op.level=+f.value;choice.value='';loadId++}
    })
  }
  FMSolo.names.forEach((n,i)=>choice.add(new Option(n,i)))
  choice.add(new Option('Custom',''));choice.lastElementChild.disabled=true
  for(const [k,v] of Object.entries(StudioSynth.sixNames))$('fmAlgo').add(new Option(v,k))
  for(let i=1;i<=6;i++)octave.add(new Option('C'+i,i));octave.value='3'
  for(let i=0;i<=16;i++)channel.add(new Option(i||'All',i))
  S.tracks.forEach((t,i)=>{if(S.voices(i).includes('fm'))$('fmTarget').add(new Option(nameOf(i),i))})
  choice.onchange=()=>{desk.rearm();loadId++;patch=FMSolo.preset(+choice.value);draw()}
  $('fmAlgo').onchange=()=>{loadId++;patch.algorithm=$('fmAlgo').value;choice.value='';draw()}
  octave.onchange=keyboard;channel.onchange=panic
  $('fmStrike').oninput=()=>{record.control(0,41,+$('fmStrike').value);$('fmLevel').textContent=$('fmStrike').value}
  $('fmPanic').onclick=()=>{if(preparing)stopBacking();if(backingNode)record.stop();panic()}
  $('fmSave').onclick=()=>download('FM-Solo.voice.json',{format:'studio-fm-solo/1',patch})
  $('fmLoad').onclick=()=>$('fmPatchFile').click()
  $('fmPatchFile').onchange=async e=>{
    const f=e.target.files[0],ticket=++loadId
    e.target.value=''
    if(!f)return
    try{
      if(f.size>8192)throw Error()
      const loaded=FMSolo.read(JSON.parse(await f.text()))
      if(ticket!==loadId||!dlg.open)return
      desk.rearm();patch=loaded;choice.value='';draw();feedback('Patch loaded. Play a key to hear it.')
    }catch{if(ticket===loadId)feedback('Invalid Studio FM Solo patch. Sound unchanged.')}
  }
  const watch=MidiWatch($('fmWatch'),{41:'velocity',64:'sustain',120:'panic',123:'panic'},channel)
  const desk=MidiDesk.mount($('fmWatch'),{model:'fm',port,channel,
    read:id=>id==='velocity'?+$('fmStrike').value:patch.operators[+id.slice(2)-1].level,
    write:(id,v,ch,raw)=>{
      if(id==='velocity'){
        record.control(ch,41,raw);$('fmStrike').value=v;$('fmLevel').textContent=v
      }else{
        if(record.armed||preparing)return false
        const f=$('fmOperators').querySelectorAll('input')[+id.slice(2)-1]
        f.value=v;f.oninput()
      }
    },
    locked:()=>record.armed||preparing,change:ch=>{channel.value=ch;channel.dispatchEvent(new Event('change'))}})
  channel.addEventListener('change',()=>{desk.reset();watch.reset()})
  function midi(e){
    if(!dlg.open||!input||e.currentTarget!==input||input.state!=='connected')return
    const action=desk.process(e.data)
    watch.receive(e.data,true,action?.label)
    if(action)return
    const [status,n,value]=e.data,ch=(status&15)+1,op=status&240,id='m'+ch+'/'+n
    if(+channel.value&&ch!==+channel.value)return
    if(op===144&&value)hit(id,n,value,ch)
    else if(op===128||op===144)release(id)
    else if(op===176){
      if(n===64){
        record.control(ch,n,value)
        if(value>=64)pedal.add(ch)
        else{pedal.delete(ch);for(const [k,v] of down)if(v.channel===ch&&v.released)release(k)}
      }
      if(n===120||n===123)panic()
    }
  }
  function detach(){
    desk.reset();watch.reset()
    if(preparing)stopBacking()
    if(input)record.stop('input')
    const previous=input
    input=null
    previous?.removeEventListener('midimessage',midi)
    previous?.close().catch(()=>{})
    port.value='';panic()
  }
  function scan(){
    if(!access)return
    if(input&&(input.state!=='connected'||access.inputs.get(input.id)!==input)){
      detach();feedback('Input changed. Choose the returning port again.')
    }
    port.replaceChildren(new Option('None',''))
    for(const device of access.inputs.values())if(device.state==='connected')
      port.add(new Option(device.name||'MIDI input',device.id))
    port.value=input?.id||''
  }
  function disconnect(){
    connection++;pending=false
    detach();access?.removeEventListener('statechange',scan);access=null
    port.replaceChildren(new Option('None',''));port.disabled=true;$('fmEnable').textContent='Enable MIDI'
  }
  port.onchange=()=>{
    const selected=access?.inputs.get(port.value)
    detach()
    if(!selected||selected.state!=='connected')return
    input=selected;port.value=selected.id;input.addEventListener('midimessage',midi)
    feedback('MIDI input active · CC 41 velocity · CC 64 sustain · no output.')
  }
  $('fmEnable').onclick=async()=>{
    if(access||pending){disconnect();feedback('MIDI off.');return}
    if(ports.input||ports.output||ports.buses?.length){feedback('Disconnect Studio routes first to avoid doubled notes.');return}
    const ticket=++connection
    try{
      pending=true;$('fmEnable').textContent='Cancel';wake()
      const result=await navigator.requestMIDIAccess({sysex:false})
      if(!dlg.open||ticket!==connection)return
      access=result;pending=false
      access.addEventListener('statechange',scan);scan();port.disabled=false
      $('fmEnable').textContent='Disable MIDI';feedback('Select a MIDI input. New ports are never selected automatically.')
    }catch{if(ticket===connection){disconnect();feedback('Web MIDI unavailable. Use the on-screen keys or desktop Chrome.')}}
  }
  $('fmRecall').onclick=()=>{
    const track=p.mix[+$('fmTarget').value]
    if(track.patch?.operators?.length!==6){feedback('Choose a track with a six-operator patch.');return}
    desk.rearm();loadId++;patch=S.clone(track.patch);choice.value='';draw();feedback('Loaded the track’s six operators.')
  }
  $('fmApply').onclick=()=>{
    const i=+$('fmTarget').value
    if(playing||recorder?.active||recordPending||ports.input||!S.voices(i).includes('fm')){feedback('Stop playback and disconnect Studio input before applying.');return}
    if(i===3&&SoloTransport.owns(p,3)){feedback('Keys Solo owns this track. Choose a different track or switch Keys to Studio sound.');return}
    if((p.mix[i].sample||p.mix[i].patch||p.mix[i].voice)&&!confirm('Replace the current sound on '+nameOf(i)+' in all scenes? Undo restores it.'))return
    change(()=>{delete p.mix[i].sample;Object.assign(p.mix[i],{voice:'fm',patch:S.clone(patch)})})
    feedback('Applied to '+nameOf(i)+'. Open its patch editor for ratios and envelopes.')
  }
  window.addEventListener('keydown',e=>{
    if(!dlg.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select,textarea'))return
    const i=keys.indexOf(e.key.toLowerCase())
    if(i>=0&&e.key.length===1){e.preventDefault();hit('k'+e.code,base()+i)}
  })
  window.addEventListener('keyup',e=>{if(dlg.open)release('k'+e.code)})
  window.addEventListener('blur',()=>{if(preparing)stopBacking();record.stop('audio');panic()})
  function shutdown(){
    if(preparing)stopBacking()
    record.stop('audio');disconnect();loadId++;importId++
    cancelAnimationFrame(raf);analyser=noise=null
    owner?.close().catch(()=>{});owner=null
  }
  dlg.addEventListener('close',shutdown)
  window.addEventListener('studio-suspend',()=>{
    if(dlg.open){shutdown();feedback('Audio and MIDI paused. Reselect the input to continue.')}
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dlg.open){shutdown();feedback('Paused. Play again or reselect a MIDI input.')}})
  $('fmClose').onclick=()=>dlg.close()
  $('playFM').onclick=()=>{
    if(playing||recorder?.active||recordPending){message('Stop playback and recording before opening FM Solo.');return}
    if(ports.input){message('Disconnect Studio input before playing FM Solo.');return}
    $('fmTarget').value=S.voices(part).includes('fm')?part:1
    while(backing.options.length>9)backing.remove(9)
    if(p.chaining)Array.from(p.chain).forEach((letter,i)=>{
      if(p.chain.indexOf(letter)<i)backing.add(new Option('Scene '+letter+' · bar '+(i+1),S.letters.indexOf(letter)+':'+(i+1)))
    })
    backing.onchange=()=>{
      if(!backing.value){$('fmPlan').textContent='';return}
      const [scene,occurrence]=backing.value.split(':').map(Number)
      const {time,bar,meter,seconds}=SceneCue.range(p,scene,+$('fmBpm').value||p.bpm,occurrence)
      $('fmPlan').textContent='Bar '+bar+' · '+meter+' · '+seconds.toFixed(3)+' s · '+(p.timing?.length?'project timing':'take tempo')+
        (time.events.length>1?' · '+time.events.length+' tempo segments':'')+' · one loop per 16-step take bar'
    }
    $('fmBpm').onchange=()=>{if(+$('fmBpm').value>=40&&+$('fmBpm').value<=240)backing.onchange()}
    $('fmBpm').value=p.bpm;backing.onchange();bank.hidden=!loose
    refreshBank();draw();keyboard();waveform();dlg.showModal()
  }
  if(new URLSearchParams(location.search).has('fm-solo'))
    window.addEventListener('DOMContentLoaded',()=>$('playFM').click(),{once:true})
})()
