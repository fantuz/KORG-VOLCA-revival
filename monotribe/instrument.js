'use strict'
;(()=>{
  const $=id=>document.getElementById(id),bass=document.body.classList.contains('bass')
  const poly=document.body.classList.contains('keys'),tribe=!bass&&!poly
  const V=poly?KeysVoice:bass?BassVoice:TribeVoice
  const status=text=>$('status').textContent=text
  const name=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B♭','B'][n%12]+(Math.floor(n/12)-1)
  const labels={noise:'Noise',glide:'Glide',cutoff:'Cutoff',peak:'Peak',rate:'Rate',depth:'Depth',level:'Synth',drums:'Rhythm',pitch1:'Tune 1',pitch2:'Tune 2',pitch3:'Tune 3',...V.labels}
  const letters='awsedftgyhujkolp;\'',codes=Array.from(letters,k=>k===';'?'Semicolon':k==="'"?'Quote':'Key'+k.toUpperCase())
  const notes=[],pads=!tribe?[]:['kick','snare','hat'],strikes=new Set()
  const fingers=new Map()
  const muted=['saw','saw','square']
  let patch={...V.defaults,...Object.values(V.patches)[0]},ctx,node,meter,pending,epoch=0,active,scopeTimer
  const display=$('scope').getContext('2d'),trace=new Float32Array(1024)
  if(location.protocol==='file:')$('studioLink').href=/\/docs\/(solo|bass|keys-solo)\.html$/.test(location.pathname)?'index.html':'studio.html'
  function draw(){
    display.clearRect(0,0,460,108)
    if(meter)meter.getFloatTimeDomainData(trace)
    else trace.fill(0)
    let start=0
    while(start<500&&!(trace[start]<0&&trace[start+1]>=0))start++
    display.beginPath()
    for(let i=0;i<460;i++)display.lineTo(i,54-Math.max(-52,Math.min(52,trace[i+start]*115)))
    display.strokeStyle='#81e3bc';display.lineWidth=2;display.stroke()
    if(meter)scopeTimer=requestAnimationFrame(draw)
  }
  draw()
  function releaseAudio(){
    ++epoch;pending=null;resuming=null;node?.port.close();node=null
    meter=null;cancelAnimationFrame(scopeTimer);draw()
    ctx?.close().catch(()=>{});ctx=null
    $('power').textContent='STANDBY'
    $('resumeAudio').hidden=true
  }
  // Prepare the source without opening audio, a port or a permission prompt.
  let clockSerial=0,resuming=null,source
  const workletUrl=()=>source??='data:text/javascript;charset=utf-8,'+encodeURIComponent(V.worklet())
  if(poly&&window.requestIdleCallback)window.requestIdleCallback(workletUrl)
  async function movingClock(context,ticket,confirmRender=false){
    // An installed worklet and a resolved resume() can still precede the
    // first render quantum. A complete MIDI gesture can otherwise land at 0.
    const first=context.currentTime,deadline=performance.now()+4000
    while((!poly||!confirmRender)&&context.currentTime<=first){
      if(ticket!==epoch)return
      if(performance.now()>=deadline)throw Error('Audio clock did not start. Select an active audio output and retry.')
      await new Promise(resolve=>setTimeout(resolve,5))
    }
    if(!poly||!confirmRender||ticket!==epoch||!node)return
    const port=node.port,id=++clockSerial
    await new Promise((resolve,reject)=>{
      const cleanup=()=>{clearTimeout(timer);port.removeEventListener('message',reply)}
      const reply=e=>{
        if(e.data?.rendered!==id)return
        cleanup();resolve()
      }
      const timer=setTimeout(()=>{cleanup();reject(Error('Keys audio did not resume. Press Resume audio again.'))},3500)
      port.addEventListener('message',reply);port.start()
      port.postMessage({checkClock:id})
    })
  }
  function unlock(){
    if(node){
      if($('power').textContent==='STARTING')return pending
      if(ctx.state!=='running'||$('power').textContent==='PAUSED')return resumeAudio()
      return Promise.resolve()
    }
    if(pending)return pending
    const ticket=epoch
    pending=(async()=>{
      const context=ctx=new AudioContext({latencyHint:'interactive'})
      if(!context.audioWorklet)throw Error('Use HTTPS or open the offline file in Chrome or Edge.')
      const url=workletUrl()
      await Promise.all([context.resume(),context.audioWorklet.addModule(url)])
      if(epoch!==ticket)return
      node=new AudioWorkletNode(context,poly?'keys-voice':bass?'bass-voice':'tribe-voice',{numberOfInputs:0,numberOfOutputs:1,
        outputChannelCount:[1],processorOptions:patch})
      if(reference){node.port.postMessage({reference});if(hearingA)node.port.postMessage({compare:true})}
      if(tribe&&bypass)node.port.postMessage({bypass})
      meter=context.createAnalyser()
      meter.fftSize=1024
      node.connect(meter).connect(context.destination)
      context.onstatechange=()=>{
        if(context!==ctx||!node||$('power').textContent==='STARTING')return
        if(context.state==='interrupted'||context.state==='suspended'){
          panic()
          $('power').textContent='PAUSED'
          $('resumeAudio').hidden=false
          status('Audio paused. Resume before playing. Held keys were cleared.')
        }
      }
      node.onprocessorerror=()=>{panic();releaseAudio();status('Audio stopped. Press a key to restart.')}
      $('power').textContent='STARTING'
      await movingClock(context,ticket,poly)
      if(ticket!==epoch)return
      $('power').textContent='AUDIO ON'
      draw()
    })().catch(e=>{
      if(epoch===ticket){releaseAudio();panic();status('Audio unavailable. '+e.message)}
    })
    return pending
  }
  function resumeAudio(){
    if(resuming)return resuming
    const job=resumeOnce().finally(()=>{if(resuming===job)resuming=null})
    resuming=job
    return job
  }
  async function resumeOnce(){
    const context=ctx,ticket=epoch
    if(!node||!context)return
    try{
      await context.resume()
      if(ticket!==epoch)return
      await movingClock(context,ticket,true)
      if(ticket!==epoch||context.state!=='running')return
      $('power').textContent='AUDIO ON'
      $('resumeAudio').hidden=true
      status('Audio resumed. Play a new note.')
    }catch(e){if(ticket===epoch)status(e.message)}
  }
  $('resumeAudio').onclick=resumeAudio
  function post(message){
    if(message.panic||message.off){
      node?.port.postMessage(message)
      return
    }
    if(node&&ctx.state==='running'&&$('power').textContent==='AUDIO ON')node.port.postMessage(message)
    else if(!message.off&&!message.panic){
      const ticket=epoch
      const ready=node&&$('power').textContent!=='STARTING'?resumeAudio():unlock()
      ready.then(()=>{if(ticket===epoch&&message===active&&ctx?.state==='running'&&$('power').textContent==='AUDIO ON')
        node?.port.postMessage({...message,trigger:true})})
    }
  }
  function showNote(e){
    active=e.note===undefined?null:e
    // Get the note to the worklet before relabelling or painting the panel.
    flushControls();post(e)
    displayKeys()
  }
  function displayKeys(){
    const stacked=poly&&!patch.voice.startsWith('poly')
    const held=active?(stacked?[active]:(active.notes||[active])):[]
    const sounding=held.map(n=>Math.round(Math.max(0,n.note)))
    $('pitch').textContent=sounding.map(name).join(' ')||'—'
    const range={...patch,ribbon:'key'}
    notes.forEach((key,i)=>key.classList.toggle('lit',sounding.includes(V.pitchAt(i/17,range))))
    if(poly)document.querySelectorAll('.vcos span').forEach((el,i)=>{
      const n=stacked&&active?sounding[0]+(i!==2?0:patch.voice==='octave'?12:patch.voice==='fifth'?7:0):sounding[i]
      el.classList.toggle('lit',n!==undefined)
      el.textContent=n===undefined?'0'+(i+1):name(n)
    })
  }
  function hit(part,velocity=110){
    const ticket=epoch
    unlock().then(()=>{
      if(!node||ticket!==epoch)return
      $(part).classList.add('lit')
      setTimeout(()=>$(part).classList.remove('lit'),120)
      const voice=TribeAudio.hit(ctx,{drumModel:'analog'},part,Math.round(velocity*patch.drums/100))
      strikes.add(voice)
      setTimeout(()=>strikes.delete(voice),3000)
    })
  }
  let bypass=false
  function compareDry(next){
    if(!tribe)return
    bypass=next
    $('dryMatch').setAttribute('aria-pressed',String(next))
    $('dryMatch').textContent=next?'Dry · return to Warmth':'Compare dry · level matched'
    node?.port.postMessage({bypass})
  }
  if(tribe)$('dryMatch').onclick=()=>compareDry(!bypass)
  let reference,hearingA=false,capture,lastTake,visualFrame
  function showComparison(){
    if(!reference)return
    const count=Object.keys(reference).filter(id=>patch[id]!==reference[id]).length
    $('pairInfo').textContent=(hearingA?'A · matched':'B · live')+' / '+count+' changes'
    $('hearA').textContent=hearingA?'Hear B':'Hear A'
    $('hearA').setAttribute('aria-pressed',String(hearingA))
    $('hearA').disabled=!!capture?.armed
  }
  function listen(next){
    hearingA=next
    node?.port.postMessage({compare:next})
    showComparison()
  }
  if(poly){
    $('storeA').onclick=()=>{
      reference={...patch};hearingA=false
      node?.port.postMessage({reference})
      showComparison()
    }
    $('hearA').onclick=()=>listen(!hearingA)
    capture=SoloRecord({name:'Keys',
      create:finish=>KeysCapture.recorder(()=>patch,finish),
      ready:async()=>{await unlock();return node&&$('power').textContent==='AUDIO ON'?ctx:null},
      reset(){panic();listen(false)},
      update(armed){$('storeA').disabled=armed;$('hearA').disabled=armed||!reference},
      describe:t=>t.notes.length+' notes · '+t.pedal.length+' pedal changes.'
    })
  }
  // Paint controller traffic at most once per frame. Flush the last value to
  // audio before a fresh attack even when the browser has yet to repaint.
  let dirty=false
  function flushControls(){
    if(dirty){node?.port.postMessage({patch});dirty=false}
  }
  function cc(k,v){
    if(patch[k]===v)return
    patch[k]=v;$(k).value=v
    if(!visualFrame){
      node?.port.postMessage({patch})
      visualFrame=requestAnimationFrame(()=>{visualFrame=null;flushControls();refresh(false)})
    }else if(!dirty){dirty=true;setTimeout(flushControls,4)}
  }
  const inputKeys=V.keys(showNote,hit,cc,()=>patch)
  const keys=poly?{
    down(id,pitch,v){capture.down(id,pitch,v);inputKeys.down(id,pitch,v)},
    move(id,pitch){capture.expression();inputKeys.move(id,pitch)},
    up(id){capture.up(id);inputKeys.up(id)},
    clear(){capture.stop();inputKeys.clear()},
    midi(data,ch){capture.midi(data,ch);inputKeys.midi(data,ch)},
    retune(){inputKeys.retune()}
  }:inputKeys
  function toggle(i){
    const key='wave'+i
    if(patch[key]==='off')patch[key]=muted[i-1]
    else {muted[i-1]=patch[key];patch[key]='off'}
    refresh()
  }
  if(bass)for(let i=1;i<=3;i++)$('mute'+i).onclick=()=>toggle(i)
  const choices=[...document.querySelectorAll('[data-voice]')]
  function choose(voice){capture?.control('voice',voice);patch.voice=voice;refresh()}
  choices.forEach(el=>el.onclick=()=>choose(el.dataset.voice))
  function panic(){
    fingers.clear();keys.clear()
    for(const voice of strikes)voice.stop()
    strikes.clear()
  }
  $('panic').onclick=()=>{panic();status('All notes released.')}
  function refresh(send=true){
    if(poly)showComparison()
    const match=Object.keys(V.patches).find(k=>{
      const preset={...V.defaults,...V.patches[k]}
      return Object.keys(preset).every(id=>patch[id]===preset[id])
    })
    $('preset').value=match??''
    for(const [id,value] of Object.entries(patch)){
      const field=$(id)
      field.value=value
      if(V.menus[id])continue
      const [min,max]=V.bounds?.[id]??[0,100]
      field.parentElement.style.setProperty('--sweep',((value-min)*280/(max-min))+'deg')
      const label=id.startsWith('pitch')?(value>0?'+':'')+value+' ct':
        poly&&id==='time'?Math.round(25+665*(value/100)**2)+' ms':
        !tribe&&id==='rate'?+(.05*800**(value/100)).toPrecision(3)+' Hz':id==='rate'?((patch.mode==='fast'?5000**(value/100):.05*360**(value/100))).toPrecision(3)*1+' Hz':
        id==='cutoff'?Math.round(35*2**(value*.085))+' Hz':value+'%'
      field.setAttribute('aria-valuetext',label)
      document.querySelector('output[for="'+id+'"]').textContent=label
    }
    if(bass)for(let i=1;i<=3;i++){
      const button=$('mute'+i),off=patch['wave'+i]==='off'
      button.setAttribute('aria-pressed',String(off))
      button.title=(off?'Restore':'Mute')+' oscillator '+i+' ('+i+')'
    }
    $('range').textContent=name(V.pitchAt(0,patch))+' — '+name(V.pitchAt(1,patch))
    $('octave').disabled=patch.ribbon==='wide'
    for(const [i,k] of notes.entries())k.setAttribute('aria-label',name(Math.round(V.pitchAt(i/17,{...patch,ribbon:'key'})))+' · '+letters[i])
    if(poly){
      choices.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.voice===patch.voice)))
      displayKeys()
    }
    if(send){dirty=false;node?.port.postMessage({patch})}
  }
  for(const group of document.querySelectorAll('[data-knobs]')){
    for(const id of group.dataset.knobs.split(',')){
      const label=document.createElement('label')
      label.innerHTML=labels[id]+'<span class="dial"><input id="'+id+'" type="range" min="0" max="100" aria-label="'+labels[id]+'"></span><output for="'+id+'"></output>'
      group.append(label)
      const field=$(id)
      const [min,max]=V.bounds?.[id]??[0,100]
      field.min=min;field.max=max
      let drag
      field.onpointerdown=e=>{
        e.preventDefault();field.focus({preventScroll:true});field.setPointerCapture(e.pointerId)
        drag={id:e.pointerId,y:e.clientY,x:e.clientX,value:+field.value}
      }
      field.onpointermove=e=>{
        if(drag?.id!==e.pointerId)return
        field.value=drag.value+Math.round((drag.y-e.clientY+e.clientX-drag.x)*(e.shiftKey ? (max>100?1:.18) : (max-min)*.0085))
        field.dispatchEvent(new Event('input'))
      }
      field.onlostpointercapture=()=>{drag=null}
      field.ondblclick=()=>{field.value=V.defaults[id];field.dispatchEvent(new Event('input'))}
    }
  }
  for(const [id,choices] of Object.entries(V.menus))
    for(const v of choices)$(id).add(new Option(id==='octave'?v+'′':v==='eg'?'EG':v==='hold'?'S & H':v==='1shot'?'1-shot':v[0].toUpperCase()+v.slice(1),v))
  for(const id of Object.keys(patch))$(id).oninput=()=>{
    patch[id]=typeof V.defaults[id]==='number'?+$(id).value:$(id).value
    capture?.control(id,patch[id])
    refresh()
    if(!tribe&&id==='octave')keys.retune()
  }
  for(const key in V.patches)$('preset').add(new Option(key,key))
  const custom=new Option('Custom','')
  custom.disabled=true
  $('preset').add(custom)
  $('preset').onchange=()=>{desk.rearm();panic();compareDry(false);if(poly)listen(false);patch={...V.defaults,...V.patches[$('preset').value]};refresh()}
  $('savePatch').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(V.patchFile(patch))],{type:'application/json'}))
    a.download=poly?'volca-keys.voice.json':bass?'volca-bass.voice.json':'monotribe.voice.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  $('openPatch').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const f=e.target.files[0]
    e.target.value=''
    if(!f)return
    try{
      if(f.size>16384)throw Error()
      const next=V.read(JSON.parse(await f.text()))
      desk.rearm();panic();compareDry(false);if(poly)listen(false);patch=next;$('preset').selectedIndex=-1;refresh();status('Solo patch opened.')
    }catch{status('Invalid patch. The current sound is unchanged.')}
  }
  const strip=$('keys')
  let whites=0
  for(const [i,letter] of Array.from(letters).entries()){
    const k=document.createElement('button'),black=[1,3,6,8,10].includes((9+i)%12)
    k.classList.toggle('black',black)
    k.style.left=(whites*100/11-(black?2.8:0))+'%'
    if(!black)whites++
    k.textContent=letter.toUpperCase()
    k.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();press(i)}}
    k.onkeyup=k.onblur=()=>keys.up('key'+i)
    k.onclick=e=>{if(!e.detail){press(i);setTimeout(()=>keys.up('key'+i),240)}}
    strip.append(k);notes.push(k)
  }
  function press(i){keys.down('key'+i,V.pitchAt(i/17,{...patch,ribbon:'key'}))}
  function position(e){
    const rect=strip.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width
    if(patch.ribbon!=='key')return V.pitchAt(x,patch)
    const target=notes.slice().sort((a,b)=>b.classList.contains('black')-a.classList.contains('black')).find(k=>{
      const r=k.getBoundingClientRect()
      return r.left<=e.clientX&&e.clientX<r.right&&e.clientY<=r.bottom
    })
    return V.pitchAt(target?notes.indexOf(target)/17:x,patch)
  }
  strip.onpointerdown=e=>{
    if(!poly&&fingers.size)return
    const id='strip'+e.pointerId
    e.preventDefault();strip.setPointerCapture(e.pointerId);fingers.set(e.pointerId,id);keys.down(id,position(e))
  }
  strip.onpointermove=e=>{
    const id=fingers.get(e.pointerId)
    if(id)keys.move(id,position(e))
  }
  strip.onpointercancel=strip.onpointerup=strip.onlostpointercapture=e=>{
    const id=fingers.get(e.pointerId)
    if(id){keys.up(id);fingers.delete(e.pointerId)}
  }
  for(const part of pads)$(part).onclick=()=>hit(part)
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape')return panic()
    if(e.target.closest?.('.take-tools label,.controlDesk'))return
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
    const i=codes.indexOf(e.code)
    if(i!==-1){e.preventDefault();press(i)}
    if(['KeyZ','KeyX'].includes(e.code)&&!$('octave').disabled){
      const f=$('octave')
      f.selectedIndex=Math.max(0,Math.min(f.options.length-1,f.selectedIndex+(e.code==='KeyX'?1:-1)))
      f.dispatchEvent(new Event('input'))
    }
    if(/^Digit[123]$/.test(e.code))poly?choices[+e.code.at(-1)-1].click():bass?toggle(+e.code.at(-1)):hit(pads[+e.code.at(-1)-1])
  })
  document.addEventListener('keyup',e=>keys.up('key'+codes.indexOf(e.code)))
  const input=$('input'),enable=$('enable'),channel=$('channel')
  let connecting=false,attempt=0
  for(let c=1;c<=16;c++)if(!tribe||c!==10)channel.add(new Option(String(c),c))
  const watch=MidiWatch($('midiWatch'),{...V.mapping,64:'sustain',120:'panic',121:'reset',123:'panic'},channel,tribe)
  const desk=MidiDesk.mount($('midiWatch'),{
    model:poly?'keys':bass?'bass':'monotribe',V,port:input,channel,read:id=>patch[id],
    write:(id,v)=>{capture?.control(id,v);cc(id,v);if(id==='octave')inputKeys.retune()},
    locked:()=>!!capture?.armed,
    change:ch=>{channel.value=ch;channel.onchange()}
  })
  channel.onchange=()=>{desk.reset();watch.reset();panic()}
  const link=TribeClock.device('input',{
    ports:list=>{
      input.replaceChildren(new Option('Choose an input',''),...list.map(p=>new Option(p.name,p.id)))
      // The port list may arrive before the worklet is installed. Do not
      // accept a route until both are ready or overwrite a completed selection.
      input.disabled=connecting||!link.enabled
      input.value=link.pending?.id||''
    },
    receive:e=>{
      // A controller can send notes while the output device is asleep.
      // The state change clears held notes once. Drop traffic until the clock advances.
      const ready=node&&ctx.state==='running'&&$('power').textContent==='AUDIO ON'
      const action=desk.process(e.data,ready)
      watch.receive(e.data,ready,action?.label)
      if(action)return
      if(!ready){
        if(node&&active)panic()
        return
      }
      keys.midi(e.data,+channel.value)
    },
    detach:lost=>{desk.reset();watch.reset();panic();if(lost)status('MIDI disconnected. Select the returning input manually.')}
  })
  function close(){
    ++attempt
    connecting=false;link.close();panic();enable.textContent='Enable MIDI'
  }
  enable.onclick=async()=>{
    if(connecting||link.enabled){close();status('MIDI disabled.');return}
    const ticket=++attempt
    connecting=true;enable.textContent='Cancel'
    try{
      const audio=unlock()
      if(!await link.enable())return
      await audio
      if(ticket!==attempt||!link.enabled)return
      if(!node)throw Error('Check your audio device.')
      // The user may be enabling MIDI on an existing, resumed context.
      await movingClock(ctx,epoch)
      if(ticket!==attempt||!link.enabled)return
      connecting=false;input.disabled=false;enable.textContent='Disable MIDI'
      status(input.options.length>1?(!tribe?'Select a MIDI input.':'Select an input. Channel 10 plays the drums.'):'No MIDI input detected. Connect a keyboard.')
    }catch(e){if(ticket===attempt){close();status(e.message)}}
  }
  input.onchange=async()=>{
    const id=input.value
    try{
      if(!await link.select(id))return
      status(id?(poly?'MIDI ready. Keys on the selected channel.':bass?'MIDI ready. Bass on the selected channel.':'MIDI ready. Synth on the selected channel and drums on 10.'):'No MIDI input selected.')
    }catch(e){status(e.message)}
    input.value=link.selected
  }
  window.addEventListener('blur',panic)
  function disarm(){close();releaseAudio();status('Audio stopped. Reselect MIDI or play a key to resume.')}
  window.addEventListener('pagehide',disarm)
  document.addEventListener('freeze',disarm)
  refresh()
})()
