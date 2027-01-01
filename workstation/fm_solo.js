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
      c.onstatechange=()=>{if(owner===c&&c.state!=='running'){panic();feedback('Audio paused. Play a key to resume.')}}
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
    if(v.channel&&pedal.has(v.channel)){v.released=true;return}
    drop(id);paint()
  }
  function drop(id){
    down.get(id)?.voice.stop()
    down.delete(id)
  }
  function panic(){
    pedal.clear()
    for(const id of down.keys())drop(id)
    paint()
  }
  function hit(id,n,velocity=96,ch=0){
    if(!dlg.open||n<0||n>127)return
    try{
      wake();drop(id)
      if(down.size>=3)drop(down.keys().next().value)
      const voice=new Voices(owner,null,noise)
      const level=ch&&$('fmExpressive').checked?velocity:+$('fmStrike').value
      voice.hit(analyser,owner.currentTime,180,n,level,'keys',{voice:'fm',patch,cutoff:106,decay:63,color:64})
      down.set(id,{voice,note:n,channel:ch});paint()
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
  choice.onchange=()=>{loadId++;patch=FMSolo.preset(+choice.value);draw()}
  $('fmAlgo').onchange=()=>{loadId++;patch.algorithm=$('fmAlgo').value;choice.value='';draw()}
  octave.onchange=keyboard;channel.onchange=panic
  $('fmStrike').oninput=()=>{$('fmLevel').textContent=$('fmStrike').value}
  $('fmPanic').onclick=panic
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
      patch=loaded;choice.value='';draw();feedback('Patch loaded. Play a key to hear it.')
    }catch{if(ticket===loadId)feedback('Invalid Studio FM Solo patch. Sound unchanged.')}
  }
  function midi(e){
    if(!dlg.open||!input||e.currentTarget!==input||input.state!=='connected')return
    const [status,n,value]=e.data,ch=(status&15)+1,op=status&240,id='m'+ch+'/'+n
    if(+channel.value&&ch!==+channel.value)return
    if(op===144&&value)hit(id,n,value,ch)
    else if(op===128||op===144)release(id)
    else if(op===176){
      if(n===41){$('fmStrike').value=Math.max(1,value);$('fmStrike').oninput()}
      if(n===64){
        if(value>=64)pedal.add(ch)
        else{pedal.delete(ch);for(const [k,v] of down)if(v.channel===ch&&v.released)release(k)}
      }
      if(n===120||n===123)panic()
    }
  }
  function detach(){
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
    loadId++;patch=S.clone(track.patch);choice.value='';draw();feedback('Loaded the track’s six operators.')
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
  window.addEventListener('blur',panic)
  function shutdown(){
    disconnect();loadId++
    cancelAnimationFrame(raf);analyser=noise=null
    owner?.close().catch(()=>{});owner=null
  }
  dlg.addEventListener('close',shutdown)
  window.addEventListener('pagehide',shutdown)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dlg.open){shutdown();feedback('Paused. Play again or reselect a MIDI input.')}})
  $('fmClose').onclick=()=>dlg.close()
  $('playFM').onclick=()=>{
    if(playing||recorder?.active||recordPending){message('Stop playback and recording before opening FM Solo.');return}
    if(ports.input){message('Disconnect Studio input before playing FM Solo.');return}
    $('fmTarget').value=S.voices(part).includes('fm')?part:1
    draw();keyboard();waveform();dlg.showModal()
  }
  if(new URLSearchParams(location.search).has('fm-solo'))
    window.addEventListener('DOMContentLoaded',()=>$('playFM').click(),{once:true})
})()
