'use strict'
;(() => {
  const $ = id=>document.getElementById(id)
  const {render,parts,cycle}=TribePanel
  const model=TribePerformance
  const program=JSON.parse($('reference').textContent)
  const {project:factory,frames:reference,size,digest}=program
  const names={synth:'Synth',kick:'Kick',snare:'Snare',hat:'Hat'}
  const pitches=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
  const pitch=n=>n===null?'–':Number.isInteger(n)?pitches[n%12]+(Math.floor(n/12)-1):n.toFixed(2)
  const pad2=n=>String(n).padStart(2,'0')
  const copy=obj=>JSON.parse(JSON.stringify(obj))
  const past=[], rate=44100, length=32
  let set=model.read(factory), bank='a', lane='synth', slot=0, mask=false, studioSource=null
  const pattern=()=>set.patterns[set.selected]
  let p=pattern().panel, start=0, cursor=0, take, original, editNumber=0, playlist, shown=-1
  const selected=()=>p[bank][lane][slot]
  function notice(text){ $('status').textContent=text }
  function button(el,on){el.setAttribute('aria-pressed',String(on))}
  function fill(input){
    input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%')
  }
  if(JSON.stringify(render(factory,length))!==JSON.stringify(reference)){
    notice('The demo trace failed its CPU check. Please open a fresh copy of the simulator.')
    return
  }
  $('proof').textContent='A small interpreter runs a '+size+'-byte Thumb-2 sequencer and a '+(program.ribbon.length*2)+'-byte Flux program. Each displayed loop is checked against a separate step and gate model. The original demo matches a saved run on a virtual Cortex-M3. Counts show instructions, not hardware cycles. The guide explains how to check a saved performance in Unicorn. Sequencer SHA-256 '+digest+'.'

  const sound=(frames,pat=pattern(),bpm=p.bpm)=>TribeAudio.render(frames,bpm,rate,model.patch(pat))
  function chain(){
    playlist??=model.chain(set,program)
    return playlist
  }
  function plan(chained=set.chain){
    if(!chained)return {length,order:[0],loops:[[0,{frames:take,patch:model.patch(pattern())}]]}
    const loops=Array.from(chain().loops,([key,{frames}])=>
      [key,{frames,patch:model.patch(set.patterns[key])}])
    return {length,order:set.order,loops}
  }
  function audio(bpm,chained=set.chain){
    return TribeAudio.arrange(plan(chained),bpm,rate)
  }
  function show(position){
    const slot=set.chain?Math.floor(position/length):-1
    if(slot===shown && cursor===position%length)return
    cursor=position%length
    if(shown!==slot){
      shown=slot
      sceneHighlight()
      timeline()
    }
    readout()
  }
  let queuedScene=null,sceneTake=null,unsavedTake=false,sceneMode={}
  function keepScenes(saved,dirty=true){
    sceneTake=saved
    unsavedTake=dirty
    $('takeEvents').replaceChildren(...saved.launches.map(({at,slot,grid})=>{
      const el=document.createElement('li')
      el.innerHTML='Step '+(at+1)+' → <b>'+pad2(slot+1)+' P'+(saved.set.order[slot]+1)+
        '</b> · '+(grid===8?'Turn':'Pattern')
      return el
    }))
  }
  const canReplace=()=>!unsavedTake||confirm('Replace the unsaved scene take? Cancel to save it first.')
  function takeState(running,{armed,recording,replaying,count}){
    const active=recording||replaying
    const hidden=$('scenes').hidden
    $('sceneTakes').hidden=hidden&&!sceneTake
    if($('sceneTakes').hidden)return
    const changed=!running&&sceneTake&&JSON.stringify(sceneTake.set)!==JSON.stringify(set)
    const record=$('recordScenes'),replay=$('replayScenes')
    record.hidden=hidden
    button(record,!!recording)
    button(replay,!!replaying)
    record.disabled=running||!!replaying
    record.textContent=recording?(armed?'Cancel recording':'Recording scenes'):'Record scenes'
    replay.textContent=replaying?(armed?'Cancel replay':'Replaying'):'Replay take'
    replay.hidden=!sceneTake||!!recording
    replay.disabled=running||!!changed
    $('saveScenes').hidden=!sceneTake||!!recording
    $('sceneHistory').hidden=!sceneTake?.launches.length||!!recording
    const end={stop:'',limit:' · Limit reached',loss:' · Clock lost',disconnect:' · Disconnected'}
    $('takeStatus').textContent=armed?'Send MIDI Start and clock':active?
      (replaying?'Replay · '+count+' / '+sceneTake.launches.length:'Landed · '+count+' · Stop to keep'):
      sceneTake?(changed?'':'Take ready · ')+(sceneTake.clock==='midi'?'MIDI':'Internal')+' · '+sceneTake.steps+' steps · '+
        sceneTake.launches.length+' launches'+end[sceneTake.end]+
        (changed?' · Set changed. Save and reopen the take to replay.':unsavedTake?' · Unsaved':''):
      running?'Stop to record scene changes':'Record a separate pass from step 1'
  }
  function sceneHighlight(){
    for(const [index,el] of [...$('sceneSlots').children].entries()){
      el.setAttribute('aria-current',String(index===shown))
    }
  }
  function sceneState(running,cue,mode=sceneMode){
    queuedScene=cue
    sceneMode=mode
    takeState(running,mode)
    if($('scenes').hidden)return
    const replaying=!!mode.replaying
    $('sceneGrid').disabled=!!cue||replaying
    $('cancelScene').hidden=!cue||replaying
    $('cancelScene').disabled=!!cue?.locked
    for(const [index,el] of [...$('sceneSlots').children].entries()){
      el.disabled=!running||!!cue?.locked||replaying
      el.classList.toggle('queued',index===cue?.slot)
    }
    $('sceneStatus').textContent=cue?
      (cue.locked?'Launching':replaying?'Next':'Queued')+' · '+pad2(cue.slot+1)+' at step '+(cue.at+1):
      replaying?'Following take':running?'Tap a slot to cue':'Play to cue a slot'
    if(!running)for(const el of $('sceneSlots').children)el.removeAttribute('aria-current')
  }
  function sceneButtons(){
    $('scenes').hidden=!set.chain||set.order.length<2
    $('sceneSlots').replaceChildren(...set.order.map((pattern,index)=>{
      const el=document.createElement('button')
      el.innerHTML='<small>'+pad2(index+1)+'</small>P'+(pattern+1)
      el.title='Launch slot '+(index+1)+' · Pattern '+(pattern+1)
      el.setAttribute('aria-label',el.title)
      el.onclick=()=>transport.queue(index,+$('sceneGrid').value)
      return el
    }))
    sceneState(transport.running,queuedScene)
    sceneHighlight()
  }
  $('cancelScene').onclick=()=>transport.queue(null)
  const transport=TribeTransport.create({makeAudio:audio,plan,tempo:()=>p.bpm,show,sceneState,
    liveSet:()=>set,keepScenes,
    frames:()=>set.chain?chain().frames:take,
    connected:()=>ribbon.display(),resetView,notice})
  $('recordScenes').onclick=()=>{
    if(sceneMode.armed||canReplace())transport.scenePlay('record')
  }
  $('replayScenes').onclick=()=>transport.scenePlay(sceneTake)
  $('saveScenes').onclick=()=>{
    download('scenes.json',JSON.stringify(sceneTake)+'\n','application/json')
    unsavedTake=false
    takeState(transport.running,sceneMode)
  }
  const motion=TribeControl.create({
    state:()=>({unit:bank,pattern:pattern(),external:transport.external,launching:transport.queued}),
    position:transport.position,next:pos=>TribeDub.next(set,bank,pos),
    start:pos=>transport.play(pos,null,true),cancelRibbon:()=>ribbon.cancel(),
    commit:(cc,points,playing=false)=>change(()=>{
      if(!pattern().automation)set=model.modern(set)
      model.lane(pattern(),bank,cc,points)
    },true,playing)
  })
  function monitored(unit){
    const controls=motion.monitor(unit)
    return TribeAudio.modulated(model.patch(pattern())[unit],controls)
  }
  const ribbon=TribeRibbon.create({
    state:()=>({unit:bank,track:pattern().flux[bank],patch:monitored(bank),launching:transport.queued,
               bpm:p.bpm,external:transport.external,patches:{a:monitored('a'),b:monitored('b')}}),
    level:(unit,v)=>Math.round(v*TribeAudio.gain(motion.monitor(unit))),
    position:transport.position,next:pos=>TribeDub.next(set,bank,pos),
    backing:pos=>TribeDub.phrase(pattern(),take,bank,pos),
    start:pos=>transport.play(pos,null,true),
    unlock:transport.unlock, stop,
    commit:(track,dub)=>change(()=>{pattern().flux[bank]=track},true,dub)
  })
  let drumPreview
  transport.attach({
    recordingEnd:()=>Math.max(ribbon.recordingEnd,motion.recordingEnd),
    sync(pos){ribbon.sync(pos);motion.sync(pos)},
    cancel(){drumPreview?.stop();drumPreview=null;ribbon.cancel();motion.cancel()},
    note:ribbon.note,cc:motion.incoming,reset:motion.reset
  })
  function stop(){
    transport.stop()
    resetView()
  }
  function resetView(){
    if(shown!==-1){
      shown=-1
      timeline()
      readout()
    }
  }
  function audition(){
    const single=copy(p)
    single.mode=bank
    single[bank][lane].forEach((pad,i)=>pad.active=i===slot)
    const frame=render(single,1)[0]
    if(lane!=='synth')frame.notes=[]
    frame.hits=frame.hits.filter(h=>h.part===lane)
    return sound([frame])
  }
  function status(){
    notice(original?'Demo loaded · Use Link to hear the two units alternate.':
                    'Edited locally · Save project to keep all patterns.')
  }
  function bind(keepPlaying=false){
    p=pattern().panel
    start=pattern().start
    if(!keepPlaying){
      playlist=null
      shown=-1
      transport.invalidate()
    }
    $('mergeStudio').disabled=!studioSource
  }
  function change(fn,refresh=true,keepPlaying=false){
    if(!keepPlaying)stop()
    const before=copy(set), source=studioSource
    try{
      fn()
      if(pattern().start>=cycle(pattern().panel))pattern().start=0
      model.validate(set)
    }catch(e){
      stop()
      set=before
      studioSource=source
      bind()
      draw()
      notice(e.message)
      return
    }
    if(source===studioSource && JSON.stringify(before)===JSON.stringify(set))return
    if(past.length===32)past.shift()
    past.push({before,source})
    editNumber++
    bind(keepPlaying)
    if(!draw(refresh,keepPlaying))return
    status()
    if(keepPlaying)transport.revise()
  }
  function toggleActive(){
    change(()=>{selected().active=!selected().active})
  }
  function select(part,index){
    lane=part;slot=index
    if (mask) toggleActive()
    grid()
    inspector()
    readout()
  }
  // Keep pad buttons mounted so edits retain keyboard focus.
  $('grid').innerHTML='<div></div>'+Array.from({length:8},(_,i)=>'<div class="number">'+pad2(i+1)+'</div>').join('')
  for (const part of parts) {
    const label=document.createElement('div')
    label.className='rowLabel '+part
    label.id='label-'+part
    $('grid').append(label)
    for (let i=0;i<8;i++) {
      const el=document.createElement('button')
      el.id=part+i
      el.onclick=()=>select(part,i)
      $('grid').append(el)
    }
  }
  function grid(){
    for (const el of $('bank').children) button(el,el.dataset.bank===bank)
    for (const el of $('mode').children) button(el,el.dataset.mode===p.mode)
    $('grid').classList.toggle('mask',mask)
    button($('mask'),mask)
    $('hint').textContent=mask?'Active Step is on. Select a pad to skip or restore it. Each row needs one active pad.':
      'Select a pad to edit its two halves. Use Active Step to skip pads without erasing them.'
    for (const part of parts) {
      const row=p[bank][part], synth=part==='synth'
      $('label-'+part).innerHTML='<b>'+names[part]+'</b><small>'+row.filter(x=>x.active).length+' / 8</small>'
      row.forEach((pad,i)=>{
        const el=$(part+i)
        const data=[synth?pad.note:pad.level,pad.half]
        el.className='pad '+part+(pad.active?'':' skip')
        el.innerHTML=data.map(v=>{
          const rest=synth?v===null:v===0
          const text=synth?pitch(v):rest?'':pad.roll>1?'<em>×'+pad.roll+'</em>':
            '<i style="height:'+Math.ceil(v*21/127)+'px"></i>'
          return '<span class="'+(rest?'rest':'')+'">'+text+'</span>'
        }).join('')
        button(el,mask?pad.active:lane===part&&slot===i)
        const desc=names[part]+' '+(i+1)+(pad.active?', active':', skipped')+', '+
          data.map(v=>synth?pitch(v):v||'rest').join(' / ')+(synth?(pad.tie?', tied':''):', roll ×'+pad.roll)
        el.setAttribute('aria-label',desc)
        el.title=desc
      })
    }
    const tone=p[bank].tone
    $('wave').value=tone.wave
    $('env').value=tone.env
    $('cutoff').value=tone.cutoff
    toneLabel()
  }
  function toneLabel(){
    fill($('cutoff'))
    $('hz').textContent=$('cutoff').value+' Hz'
  }

  const options='<option value="">Rest</option>'+Array.from({length:128},(_,i)=>
    '<option value="'+i+'">'+pitch(i)+'</option>').join('')
  function inspector(){
    const pad=selected(), synth=lane==='synth'
    $('edit').className=lane
    $('selection').textContent=names[lane]+' · '+bank.toUpperCase()+pad2(slot+1)
    button($('active'),pad.active)
    $('active').textContent=pad.active?'Active':'Skipped'
    const choice=(title,key)=>'<label>'+title+'<select id="'+key+'">'+options+'</select></label>'
    const range=(title,key,min,max)=>'<label>'+title+'<output id="'+key+'Out" for="'+key+'"></output>'+
        '<input type="range" id="'+key+'" min="'+min+'" max="'+max+'"></label>'
    $('parameters').innerHTML=synth?
      '<div class="pitches">'+choice('On beat','note')+choice('Midpoint','half')+'</div>'+
      range('Gate','gate',1,24)+range('Volume','volume',0,127)+
      '<label class="tie"><input id="tie" type="checkbox"> Tie from previous pad</label>':
      range('On-beat level','level',0,127)+range('Midpoint level','half',0,127)+range('Roll per hit','roll',1,4)
    for (const el of $('parameters').querySelectorAll('input,select')){
      const k=el.id
      if (k==='tie') el.checked=pad.tie
      else el.value=pad[k]??''
      if (el.type==='range') {
        el.oninput=()=>{
          $(k+'Out').textContent=el.value+(k==='gate'?' ticks':k==='roll'?'×':'')
          fill(el)
        }
        el.oninput()
      }
      el.onchange=()=>{
        change(()=>{selected()[k]=k==='tie'?el.checked:el.value===''?null:Number(el.value)},false)
        padInfo()
      }
    }
    padInfo()
  }
  function padInfo(){
    const pad=selected()
    let title,text
    if (lane==='synth') {
      title=(pad.note===null?'Rest':pitch(pad.note))+'  /  '+(pad.half===null?'Rest':pitch(pad.half))
      text=pad.half!==null?'The midpoint starts at tick 12. Each gate is limited to 12 ticks.':
        pad.tie?'Joins the same pitch if its previous gate reaches this pad.':'One position lasts 24 ticks. Volume applies to both halves.'
    } else {
      const ticks=[]
      for(let t=0;t<24;t+=12/pad.roll) if(t<12?pad.level:pad.half) ticks.push(t)
      title=ticks.length?'Ticks '+ticks.join(' · '):'Rest'
      text='Each nonzero half plays '+pad.roll+(pad.roll===1?' hit.':' hits, '+12/pad.roll+' ticks apart.')
    }
    $('padDetail').innerHTML='<b>'+title+'</b>'+(pad.active?text:'Skipped in playback. Audition still plays this stored pad.')
  }

  const turns=[]
  for (let i=0;i<length;i++){
    if (i%8===0) $('turns').append(document.createElement('div'))
    const el=document.createElement('button')
    el.onclick=()=>seek(i)
    $('turns').lastChild.append(el)
    turns.push(el)
  }
  function readout(){
    for (const el of $('grid').querySelectorAll('.current')) el.classList.remove('current')
    for(const [i,el] of turns.entries()) el.setAttribute('aria-current',String(i===cursor))
    const active=visible(),base=set.patterns[active].start
    const frames=shown<0?take:chain().loops.get(active).frames
    $('position').textContent='STEP '+pad2(base+cursor+1)
    $('values').textContent=''
    const events=[]
    for (const f of frames.filter(f=>f.index===base+cursor)){
      if (active===set.selected && f.unit===bank) for (const part of parts) $(part+(f.pads[part]-1)).classList.add('current')
      const row=document.createElement('span')
      const notes=f.notes.map(n=>(n.tie?'~':'')+pitch(n.pitch)+'@'+n.tick).join(' ')||'Rest'
      row.textContent=f.unit.toUpperCase()+' · Synth '+f.pads.synth+' '+notes+'   ·   Kick '+f.pads.kick+
        ' / Snare '+f.pads.snare+' / Hat '+f.pads.hat+'   ·   '+f.hits.length+' drum hit'+(f.hits.length===1?'':'s')
      $('values').append(row)
      events.push(f.unit.toUpperCase()+' · Local position '+(f.local+1)+' · Volume '+f.volume)
      const lines=[...f.notes.map(n=>pad2(n.tick)+'  Synth  '+pitch(n.pitch)+' · '+n.gate+' ticks'+(n.tie?' · tie':'')),
                   ...(f.controls||[]).map(e=>pad2(e.tick)+'  CC '+e.cc+'   '+e.value),
                   ...f.hits.map(h=>pad2(h.tick)+'  '+names[h.part].padEnd(7)+h.level)]
      events.push(lines.length?lines.sort().join('\n'):'Rest')
    }
    $('events').textContent=events.join('\n')
  }
  function seek(i){
    stop()
    cursor=i
    readout()
  }
  function draw(refresh=true,overdub=false){
    original=!overdub&&JSON.stringify(model.save(set))===JSON.stringify(factory)
    $('undo').disabled=!past.length
    $('bpm').value=p.bpm
    $('pattern').replaceChildren(...set.patterns.map((_,i)=>new Option(pad2(i+1),i)))
    $('pattern').value=set.selected
    $('copy').disabled=set.patterns.length===8
    $('remove').disabled=set.patterns.length===1
    $('order').value=set.order.map(i=>i+1).join(' ')
    button($('chain'),set.chain)
    if(!overdub)sceneButtons()
    $('prev').disabled=start===0
    $('next').disabled=start+length>=cycle(p)
    try{
      const result=model.checked(pattern(),program)
      take=result.frames
      // An overdub only changes one pattern's Flux or CC data. Preserve
      // checked traces of the other patterns and every repeated position.
      if(overdub && playlist && set.chain){
        playlist.loops.set(set.selected,result)
        playlist.frames=set.order.flatMap((i,n)=>playlist.loops.get(i).frames.map(f=>({
          ...f,index:f.index-set.patterns[i].start+length*n
        })))
      }
      timeline(result)
    }catch(e){
      stop()
      document.querySelector('.machine').inert=true
      $('export').disabled=true
      notice('Virtual CPU mismatch. Playback is disabled. Save your project for review.')
      return false
    }
    if(!overdub){
      grid()
      if(refresh) inspector()
      analogControls()
      voiceControls()
    }
    ribbon.display()
    motion.display()
    readout()
    return true
  }
  function visible(){
    return shown<0?set.selected:set.order[shown]
  }
  function timeline(ready){
    const i=visible(), pat=set.patterns[i]
    const result=shown<0?ready||model.checked(pat,program):chain().loops.get(i)
    $('cpu').textContent='CPU matched '+result.frames.length+' frames · '+result.steps.toLocaleString('en-US')+' instructions'
    $('period').textContent='Phase repeats every '+model.cycleLength(pat)+' steps'
    $('chainStep').textContent=shown<0?(set.chain?set.order.length*32+' steps':'Loop'):
      (shown+1)+' / '+set.order.length+' · P'+(i+1)
    $('window').textContent=pad2(pat.start+1)+' – '+pad2(pat.start+length)
    for (const [j,el] of turns.entries()){
      const rows=result.frames.filter(f=>f.index===pat.start+j)
      const unit=rows.length===2?'both':rows[0].unit
      el.parentElement.className='bar '+unit
      const bins=[0,0,0,0]
      for (const row of rows){
        for (const e of [...row.notes,...row.hits]) bins[Math.floor(e.tick/6)]++
      }
      const label=(unit==='both'?'':unit.toUpperCase())+(j%8+1)
      el.innerHTML='<i>'+bins.map(n=>'<b style="height:'+Math.min(12,2+n*3)+'px;opacity:'+(n?1:.25)+'"></b>').join('')+'</i>'+label
      const title='Position '+(pat.start+j+1)+' · '+rows.map(f=>f.unit.toUpperCase()+' local '+(f.local+1)).join(' + ')
      el.title=title
      el.setAttribute('aria-label',title)
    }
  }
  const voiceKeys={voiceLevel:'level',voiceTune:'tune',voiceDecay:'decay'}
  const partName=()=>$('voicePart').value
  function voiceControls(){
    const voice=(pattern().analog[bank].drums||model.kit())[partName()]
    for(const [name,key] of Object.entries(voiceKeys)){
      $(name).value=voice[key]
      $(name).oninput()
    }
  }
  $('voicePart').onchange=voiceControls
  for(const [name,key] of Object.entries(voiceKeys)){
    const slider=$(name)
    slider.oninput=()=>{fill(slider);$(name+'Out').textContent=slider.value+(key==='tune'?' st':'%')}
    slider.onchange=()=>change(()=>{
      if(!pattern().automation)set=model.modern(set)
      pattern().analog[bank].drums[partName()][key]=Number(slider.value)
    },false)
  }
  $('voiceReset').onclick=()=>change(()=>{
    if(pattern().automation)pattern().analog[bank].drums[partName()]=model.kit()[partName()]
  },false)
  $('voiceListen').onclick=()=>{
    try{
      drumPreview?.stop()
      drumPreview=TribeAudio.hit(transport.unlock(),monitored(bank),partName(),Math.round(108*TribeAudio.gain(motion.monitor(bank))))
    }catch{notice('Drum preview unavailable. Check audio access.')}
  }
  const analogKeys=['depth','hold','target','resonance','drive','seed',...Object.keys(model.colors)]
  $('hold').replaceChildren(...TribeAudio.holds.map(k=>new Option(k,k)))
  function analogControls(){
    const a={...model.colors,...pattern().analog[bank]}
    for(const key of analogKeys){
      $(key).value=a[key]
      if($(key).type==='range') $(key).oninput()
    }
    $('seed').disabled=a.lfo!=='hold'
    $('periodLabel').textContent=a.lfo==='hold'?'Hold in ticks':'¼ cycle in ticks'
    $('drumTune').disabled=$('drumDecay').disabled=a.drumModel!=='analog'
    const label=a.lfo==='hold'?'S&H':a.lfo
    $('analogSummary').textContent=(a.depth?label+' · '+a.depth+'%':'LFO off')+' · '+a.drumModel
  }
  for(const key of analogKeys){
    const el=$(key)
    if(el.type==='range')el.oninput=()=>{fill(el);$(key+'Out').textContent=el.value+(key==='drumTune'?' st':'%')}
    el.onchange=()=>change(()=>{
      if(Object.hasOwn(model.colors,key)&&!Object.hasOwn(pattern().analog[bank],key))set=model.upgrade(set)
      pattern().analog[bank][key]=['target','lfo','drumModel'].includes(key)?el.value:Number(el.value)
    },false)
  }
  $('pattern').onchange=()=>{
    stop()
    set.selected=Number($('pattern').value)
    cursor=0
    editNumber++
    bind()
    draw()
  }
  $('copy').onclick=()=>change(()=>{
    set.patterns.push(copy(pattern()))
    set.selected=set.patterns.length-1
    if(set.order.length<16)set.order.push(set.selected)
    cursor=0
  })
  $('remove').onclick=()=>change(()=>{
    const k=set.selected
    set.patterns.splice(k,1)
    set.order=set.order.filter(i=>i!==k).map(i=>i>k?i-1:i)
    if(!set.order.length)set.order=[0]
    set.selected=Math.min(k,set.patterns.length-1)
    cursor=0
  })
  $('order').onchange=()=>change(()=>{set.order=model.order($('order').value,set.patterns.length)})
  $('order').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  $('chain').onclick=()=>change(()=>{set.chain=!set.chain})
  $('tryFlux').onclick=()=>{
    load(model.demo(factory))
    $('analog').open=true
    notice('Press Play for 1 → 2 → 1. Pattern 2 brings both units together.')
  }
  $('tryLive').onclick=()=>{
    load(model.liveDemo(factory))
    $('analog').open=true
    notice('Press Play for analog drums and a moving filter. Try Overdub on the next turn.')
  }
  $('motionDemo').onclick=()=>{
    $('controller').value='74'
    load(model.motionDemo(factory))
    $('analog').open=true
    notice('Play the cutoff sweep on A, then select unit B and CC 1 for LFO depth.')
  }
  $('bank').onclick=e=>{
    if(!e.target.dataset.bank) return
    ribbon.cancel()
    motion.cancel()
    bank=e.target.dataset.bank
    draw()
  }
  $('mode').onclick=e=>{
    if(e.target.dataset.mode) change(()=>{p.mode=e.target.dataset.mode})
  }
  $('mask').onclick=()=>{mask=!mask;grid();readout()}
  $('active').onclick=toggleActive
  $('undo').onclick=()=>{
    if(!past.length) return
    stop()
    const entry=past.pop()
    set=entry.before
    studioSource=entry.source
    bind()
    editNumber++
    draw()
    status()
  }
  $('clear').onclick=()=>change(()=>{
    const pad=selected()
    if (lane==='synth') {pad.note=null;pad.tie=false;pad.half=null}
    else {pad.level=0;pad.half=0;pad.roll=1}
  })
  $('cutoff').oninput=toneLabel
  for (const key of ['wave','env','cutoff'])
    $(key).onchange=()=>change(()=>{p[bank].tone[key]=key==='cutoff'?Number($(key).value):$(key).value},false)
  $('bpm').onchange=()=>{
    if (!$('bpm').value || !$('bpm').validity.valid) {
      $('bpm').value=p.bpm
      notice('Choose a whole tempo from 40 to 240 BPM.')
    } else change(()=>{for(const pat of set.patterns)pat.panel.bpm=Number($('bpm').value)})
  }
  $('play').onclick=()=>transport.running?stop():transport.play(set.chain?0:cursor)
  $('listen').onclick=()=>transport.play(0,audition)
  $('rewind').onclick=()=>seek(0)
  $('step').onclick=()=>seek((cursor+1)%length)
  for(const id of ['prev','next']) $(id).onclick=()=>change(()=>{
    pattern().start+=id==='prev'?-length:length
    cursor=0
  })
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape') stop()
    if(event.code==='Space' && event.target===document.body && !event.repeat){
      event.preventDefault()
      $('play').click()
    }
  })
  function load(project,source=null){
    const next=model.read(project)
    stop()
    cursor=slot=0
    bank=next.patterns[next.selected].panel.mode==='b'?'b':'a'
    lane='synth'
    mask=false
    change(()=>{set=next;studioSource=source})
    bind()
    draw()
  }
  $('reset').onclick=()=>{load(copy(factory));status()}
  $('open').onclick=()=>$('file').click()
  $('importStudio').onclick=()=>$('file').click()
  const exchange=$('exchange')
  $('cancelStudio').onclick=()=>exchange.close()
  exchange.onclose=()=>{$('acceptStudio').onclick=$('openSource').onclick=null}
  $('keepFlux').onchange=()=>{$('keepSource').disabled=!$('keepFlux').checked}
  function preview({counts,warnings},title,action,accept){
    const version=editNumber
    $('exchangeTitle').textContent=title
    $('exchangeStats').textContent=counts.patterns+' patterns · '+counts.notes+' synth slots · '+counts.hits+' drum steps'
    $('losses').replaceChildren(...warnings.map(message=>{
      const li=document.createElement('li')
      li.textContent=message
      return li
    }))
    $('openSource').hidden=true
    $('acceptStudio').textContent=action
    $('acceptStudio').onclick=()=>{
      exchange.close()
      if(version!==editNumber){notice('Project changed. Review the conversion again.');return}
      accept()
    }
    exchange.showModal()
  }
  function studioExport(merge){
    try{
      const source=merge?studioSource:null
      const result=TribeStudio.toStudio(set,source,{preserveFlux:$('keepFlux').checked,includeOriginal:$('keepSource').checked})
      const samples=Score.sampleCount(result.project)
      if(samples)result.warnings.push('This copy includes embedded sample audio from '+samples+' parts, even if muted.')
      const json=JSON.stringify(result.project)+'\n'
      if(new Blob([json]).size>4194304){notice('Studio projects must fit in 4 MiB. Keep the original and save the simulator set.');return}
      preview(result,merge?'Update a copy of '+source.name:'New Studio project','Download project',()=>{
        download(merge?'update.volca.json':'.volca.json',json,'application/json')
      })
    }catch{notice('Studio cannot represent this set. Save it as a simulator project.')}
  }
  $('exportStudio').onclick=()=>studioExport(false)
  $('mergeStudio').onclick=()=>studioExport(true)
  $('file').onchange=async()=>{
    const file=$('file').files[0], version=editNumber
    if(!file) return
    $('file').value=''
    try {
      if(file.size>4194304) throw Error()
      const incoming=RecoveryRig.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
      if(version!==editNumber) {notice('Project edited during import. Please open the file again.');return}
      if(incoming?.format===TribeScenes.format){
        const saved=TribeScenes.read(incoming)
        if(transport.running||sceneMode.armed){notice('Stop or cancel recording before opening a scene take.');return}
        if(!canReplace())return
        load(saved.set)
        keepScenes(saved,false)
        sceneButtons()
        notice('Scene take opened. Replay take follows the launches. Play follows the saved order.')
        return
      }
      if([Score.version,'volca-revival/project-1'].includes(incoming?.format)){
        const result=TribeStudio.fromStudio(incoming)
        preview(result,'Import from '+incoming.name,'Import both units',()=>{
          load(result.set,incoming)
          $('studio').open=true
          notice('Studio parts loaded. Use Update a copy to keep the other instruments.')
        })
        if(incoming.monotribeOriginal){
          $('openSource').hidden=false
          $('openSource').onclick=()=>{
            exchange.close()
            if(version!==editNumber){notice('Project changed. Review the conversion again.');return}
            load(model.read(incoming.monotribeOriginal))
            notice('Original Live set opened. Studio edits remain in the Studio file.')
          }
        }
        return
      }
      load(incoming)
      notice('Project opened. Both units and all pad settings are available.')
    } catch {
      notice('Cannot open this project. Your current project is unchanged.')
    }
  }
  function download(name,data,type){
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([data],{type}))
    link.download='Monotribe'+(name.startsWith('.')?'':'-')+name
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    $('downloads').close()
  }
  $('save').onclick=()=>{
    const saved=model.save(set)
    download(saved.format==='monotribe-panel/1'?'panel.json':'set.json',JSON.stringify(saved,null,2)+'\n','application/json')
  }
  $('export').onclick=()=>{
    $('take').textContent='Pattern '+(set.selected+1)+' · Loop '+(start+1)+'–'+(start+length)+' · '+p.bpm+
      ' BPM · '+(length*15/p.bpm).toFixed(2)+' s · Chain '+set.order.length*length+' steps'
    $('downloads').showModal()
  }
  $('close').onclick=()=>$('downloads').close()
  $('wav').onclick=()=>download('loop.wav',TribeAudio.wav(sound(take),rate),'audio/wav')
  $('mid').onclick=()=>download('loop.mid',TribeMidi.encode(take.map(f=>({...f,index:f.index-start})),p.bpm),'audio/midi')
  $('full').onclick=()=>download('cycle.mid',TribeMidi.encode(model.full(pattern()),p.bpm),'audio/midi')
  $('json').onclick=()=>download('trace.json',JSON.stringify(take,null,2)+'\n','application/json')
  $('chainWav').onclick=()=>download('chain.wav',TribeAudio.wav(audio(p.bpm,true).samples,rate),'audio/wav')
  $('chainMidi').onclick=()=>download('chain.mid',TribeMidi.encode(chain().frames,p.bpm),'audio/midi')
  $('chainTrace').onclick=()=>download('chain.json',JSON.stringify(chain().frames,null,2)+'\n','application/json')
  draw()
  status()
  function tryScenes(){
    const demo=model.motionDemo(factory)
    for(const pat of demo.patterns)pat.panel.bpm=120
    const saved=TribeScenes.read({format:TribeScenes.format,set:demo,clock:'internal',steps:96,end:'stop',
      launches:[{at:8,slot:1,grid:8},{at:24,slot:0,grid:8},{at:32,slot:2,grid:32},{at:72,slot:1,grid:8}]})
    load(saved.set)
    keepScenes(saved,false)
    sceneButtons()
    notice('Take ready · Replay take follows four launches. Play follows the saved order.')
  }
  $('tryScenes').onclick=()=>{
    if(transport.running||sceneMode.armed){notice('Stop or cancel recording before trying the scene take.');return}
    if(canReplace())tryScenes()
  }
  // Initial deep link only. Never replace a musician's work on hash changes.
  if(location.hash==='#scenes')tryScenes()
})()
