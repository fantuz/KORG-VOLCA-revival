// The rehearsal monitor reads a frozen score. It never runs the transport or MIDI.
'use strict'
globalThis.StudioRehearsal=(()=>{
  // One click per denominator unit, with a distinct accent at each bar start.
  function pulse(step,meter){
    return step===0?2:step%(16/Number(meter.split('/')[1]))===0?1:0
  }
  function checkStart(map,bar,step){
    if(!Number.isInteger(bar)||bar<1||bar>map.bars.length)throw Error('Choose a bar in this arrangement.')
    if(!Number.isInteger(step)||step<1||step>map.bars[bar-1].steps)
      throw Error('Choose a starting step in bar '+bar+'.')
  }
  // Move to the strictly adjacent click, using the meter on each side of a bar line.
  function beat(song,bar,step,direction){
    if(direction!==1&&direction!==-1)throw Error('Choose the previous or next beat.')
    const map=Score.timeline(song)
    checkStart(map,bar,step)
    const bars=map.bars
    do{
      step+=direction
      if(step<1){
        bar=bar===1?bars.length:bar-1
        step=bars[bar-1].steps
      }else if(step>bars[bar-1].steps){
        bar=bar===bars.length?1:bar+1
        step=1
      }
    }while(!pulse(step-1,bars[bar-1].meter))
    return {bar,step}
  }
  function range(song,bar,step,count,speed=100){
    if(!Number.isInteger(count)||count<1||count>64)throw Error('Choose 1–64 steps.')
    if(!Number.isInteger(speed)||speed<50||speed>100)throw Error('Choose 50–100% speed.')
    const map=Score.timeline(song)
    checkStart(map,bar,step)
    const cursor=Score.cue(map,bar-1,step-1),begin=map.bars[bar-1].tick+24*(step-1)
    // Stretch musical time before synthesis. Oscillators and samples keep their pitch.
    const scale=100/speed,start=map.loopTime(begin)
    const time=t=>(map.loopTime(begin+t)-start)*scale
    const steps=[],changes=[]
    for(let j=0;j<count;j++){
      const source=map.bars[cursor.index],tick=source.tick+cursor.step*24
      const us=map.tempoAt(tick)*scale
      if(!j||us!==changes.at(-1).us||source.meter!==steps.at(-1).meter)
        changes.push({t:j*24,us,meter:source.meter})
      for(const e of map.events){
        if(e.tick>=tick+24)break
        if(e.tick>tick&&e.us)changes.push({t:j*24+e.tick-tick,us:e.us*scale,meter:source.meter})
      }
      steps.push({bar:source.bar,step:cursor.step+1,scene:cursor.scene,position:cursor.position,
        meter:source.meter,us,at:time(j*24),pulse:pulse(cursor.step,source.meter)})
      Score.advance(cursor,song,source.steps)
    }
    return {steps,time,changes,speed,seconds:time(count*24)}
  }
  // Render up to 16 quarters once, even for a long rehearsal. The same plan
  // drives both snapshots, with the current routing of bars to scene letters.
  async function renderLoop(song,plan,rate=44100){
    if(typeof OfflineAudioContext==='undefined')throw Error('A/B playback needs offline Web Audio support.')
    const frames=Math.round(plan.seconds*rate),lead=16384
    const context=new OfflineAudioContext(2,lead+frames,rate)
    // At 40 BPM and half speed, a dotted eighth takes 2.25 seconds.
    const mix=new StudioMix(context,song,true,2.25)
    const rack=song.rackClips?await RackClips.prepare(context,song,{speed:plan.speed}):null
    mix.output.connect(context.destination)
    for(const e of plan.changes)
      mix.delay.delayTime.setValueAtTime(e.us*3/4000000,lead/rate+plan.time(e.t))
    for(const [j,s] of plan.steps.entries()){
      const when=lead/rate+s.at
      if(j&&plan.steps[j-1].scene!==s.scene)mix.voices.stop(when)
      const elapsed=t=>plan.time(j*24+t)-s.at
      if(rack)rack.step(mix,rack.map.bars[s.bar-1].tick+24*(s.step-1),when,elapsed(24))
      if(SoloParts.enabled(song))SoloTransport.step(mix,song,s,when,elapsed,!j)
      for(const [i,row] of song.scenes[s.scene].entries()){
        if(SoloParts.enabled(song)&&SoloTransport.owns(song,i))continue
        if(!Score.audible(song,i)||!song.mix[i].level)continue
        const n=Score.timeAt(song,i,s.position)
        if(n===null)continue
        for(const e of Score.playEvents(song,s.scene,i,n,n+plan.steps.length-j,{chase:j===0}))
          mix.hit(song,i,e,when,Score.params(song,s.scene,i,n),elapsed)
      }
    }
    const rendered=await context.startRendering()
    const clip=context.createBuffer(2,frames,rate),fade=Math.round(rate*.003)
    for(let ch=0;ch<2;ch++){
      const samples=clip.getChannelData(ch)
      samples.set(rendered.getChannelData(ch).subarray(lead))
      for(let k=0;k<fade;k++){
        samples[k]*=k/fade
        samples[frames-1-k]*=k/fade
      }
    }
    return clip
  }
  function clickSound(samples,offset,accent,rate){
    const length=Math.min(Math.round(.036*rate),samples.length-offset)
    for(let i=0;i<length;i++){
      const t=i/rate
      samples[offset+i]=(accent ? .48 : .31)*Math.sin(2*Math.PI*(accent?1470:980)*t)*
        Math.exp(-150*t)*Math.min(1,i/12,(length-i-1)/32)
    }
  }
  const helpers={pulse,beat,range,clickSound,renderLoop}
  if(typeof document==='undefined')return helpers

  const dialog=$('rehearsal'),bar=$('loopBar'),step=$('loopStep'),length=$('loopLength')
  const speed=$('loopSpeed'),previous=$('loopPrev'),next=$('loopNext')
  for(let n=100;n>=50;n-=5)speed.add(new Option(n+'%',n))
  const buttons=[...$('loopModes').children],lamps=[...document.querySelectorAll('.clickPulse')]
  const notice=text=>$('loopStatus').textContent=text
  const clickToggles=[$('clickOn'),$('loopClick')],levels=[$('clickLevel'),$('loopLevel')]
  let enabled=false,volume=.36,clickBus,sounds,beats=[],light=0
  let current,reference,plan,run,rendering,mode='current',cells=[],columns=[]
  const pending=new Set()
  function lamp(value){
    if(light===value)return
    for(const el of lamps)el.dataset.beat=value
    light=value
  }
  function monitor(){
    if(!clickBus){
      clickBus=ctx.createGain()
      clickBus.gain.value=enabled?volume:0
      clickBus.connect(ctx.destination)
    }
    return clickBus
  }
  function silence(){
    for(const node of pending){node.stop();node.disconnect()}
    pending.clear();beats=[];lamp(0)
  }
  function click(n,meter,when){
    if(!enabled)return
    const kind=pulse(n,meter)
    if(!kind)return
    sounds??=[false,true].map(accent=>{
      const buf=ctx.createBuffer(1,Math.round(ctx.sampleRate*.036),ctx.sampleRate)
      clickSound(buf.getChannelData(0),0,accent,ctx.sampleRate)
      return buf
    })
    const node=ctx.createBufferSource()
    node.buffer=sounds[kind-1]
    node.connect(monitor())
    pending.add(node)
    node.onended=()=>{node.disconnect();pending.delete(node)}
    node.start(when)
    beats.push({when,kind})
    if(beats.length>8)beats.shift()
  }
  function updateLamp(now){
    if(!enabled||run||!beats.length)return
    while(beats.length&&beats[0].when+.075<now)beats.shift()
    lamp(beats[0]?.when<=now?beats[0].kind:0)
  }
  function syncClick(){
    for(const b of clickToggles)pressed(b,enabled)
    for(const v of levels){v.value=Math.round(volume*100);v.title='Click · '+v.value+'%'}
    if(clickBus)clickBus.gain.setTargetAtTime(enabled?volume:0,ctx.currentTime,.004)
    if(!enabled)silence()
  }
  for(const b of clickToggles)b.onclick=()=>{enabled=!enabled;syncClick()}
  for(const v of levels)v.oninput=()=>{volume=+v.value/100;syncClick()}
  syncClick()

  function stop(){
    if(run){
      for(const node of run.nodes){node.stop();node.disconnect()}
      run=null
      $('loopPlay').textContent='Play loop'
      cells.forEach(cell=>cell.classList.remove('listening'))
      paint(mode==='current'?current:reference)
      notice('Stopped · closing keeps the cue and pinned reference for this project.')
    }
    silence()
  }
  function reset(){
    stop()
    reference=current=plan=null
    mode='current'
    bar.value=step.value=1;length.value=16;speed.value=100
  }
  function showModes(){
    for(const b of buttons){
      b.disabled=!reference&&b.dataset.hear!=='current'
      pressed(b,mode===b.dataset.hear)
    }
    $('loopKeep').textContent=reference?'Replace reference':'Pin reference'
    $('loopForget').hidden=!reference
    $('loopPin').textContent=reference?'In memory · '+reference.name:'No reference pinned'
    if(!run)paint(mode==='current'?current:reference)
  }
  function paint(song){
    if(!song)return
    for(const [index,cell] of cells.entries()){
      const s=columns[index]
      const levels=S.attacks(song,s.scene,s.position)
      for(const [g,level] of levels.entries()){
        const mark=cell.children[g+1]
        mark.style.background=level?colors[g]:''
        mark.style.opacity=level ? .45+level/240 : 1
      }
    }
  }
  function address(s){return fmt(s.bar)+'.'+fmt(s.step)}
  function draw(){
    stop()
    plan=null;cells=[]
    $('loopChart').replaceChildren()
    $('loopMap').textContent=$('loopDuration').textContent=$('loopRange').textContent=''
    for(const b of $('loopPresets').querySelectorAll('button'))pressed(b,+length.value===Number(b.textContent)*4)
    try{
      step.max=S.barSteps(current,+bar.value-1)
      plan=range(current,+bar.value,+step.value,+length.value,+speed.value)
      $('loopRange').textContent='A  '+address(plan.steps[0])+'  →  B  '+address(plan.steps.at(-1))
      $('loopDuration').textContent=plan.seconds.toFixed(3)+' s'
      const changes=plan.changes.map(c=>c.meter+' · '+Number((6e7/c.us).toFixed(2))+' BPM')
      $('loopMap').textContent=changes.slice(0,4).join('  →  ')+(changes.length>4?'  +'+(changes.length-4):'')
      // Show complete rows of 16 so the end can be extended by tapping as well.
      const count=Math.ceil(plan.steps.length/16)*16
      const strip=count===plan.steps.length?plan:range(current,+bar.value,+step.value,count,+speed.value)
      columns=strip.steps
      columns.forEach((s,j)=>{
        const end='End on bar '+s.bar+', step '+s.step+' · scene '+S.letters[s.scene]
        const cell=button($('loopChart'),'','',end,()=>{length.value=j+1;draw();cells[j].focus()})
        pressed(cell,j===plan.steps.length-1)
        cell.classList.toggle('beyond',j>=plan.steps.length)
        cell.classList.toggle('downbeat',s.pulse===2)
        add(cell,'span','',s.step===1?S.letters[s.scene]:s.step)
        for(const group of S.groups)add(cell,'i')
        cells.push(cell)
      })
      paint(mode==='current'?current:reference)
      notice('Local preview · no recording or MIDI output.')
      previous.disabled=next.disabled=$('loopPlay').disabled=false
    }catch(error){
      previous.disabled=next.disabled=$('loopPlay').disabled=true
      notice(error.message)
    }
  }
  function here(){
    const item=shown
    bar.value=item&&current.chaining&&item.index>=0&&item.index<current.chain.length?item.index+1:1
    step.value=Math.min((item?.step??0)+1,S.barSteps(current,+bar.value-1))
    draw()
  }
  $('loopHere').onclick=here
  function restartPreview(){
    const resume=!!run
    draw()
    if(resume&&plan)playLoop()
  }
  function move(direction){
    if(!plan)return
    const target=beat(current,+bar.value,+step.value,direction)
    bar.value=target.bar;step.value=target.step
    restartPreview()
  }
  speed.onchange=restartPreview
  previous.onclick=()=>move(-1)
  next.onclick=()=>move(1)
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.matches('input,select'))return
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault()
    if(e.repeat||!plan)return
    const left=e.key==='ArrowLeft'
    if(e.target.closest('#loopChart'))(left?previous:next).focus()
    move(left?-1:1)
  })
  for(const n of [1,2,4,8,16])button($('loopPresets'),'',n,n+' quarter notes',()=>{length.value=n*4;draw()})
  for(const field of [bar,step,length])field.oninput=draw
  $('loopKeep').onclick=()=>{
    stop();reference=current;mode='current';showModes()
    notice('Reference pinned. Close, edit your song and return to compare.')
  }
  $('loopForget').onclick=()=>{stop();reference=null;mode='current';showModes()}
  $('openLoop').onclick=()=>{
    if(playing||recordPending||recorder?.active||$('play').disabled||ports.mode==='follow'){
      message('Pause playback, finish recording and leave Follow MIDI clock before rehearsing.')
      return
    }
    current=S.clone(p)
    bar.max=StudioMix.bars(current)
    if(+bar.value<1||+bar.value>+bar.max)bar.value=1
    if(+step.value<1||+step.value>S.barSteps(current,+bar.value-1))step.value=1
    if(+length.value<1||+length.value>64)length.value=16
    $('loopHere').disabled=!shown
    showModes();draw();dialog.showModal()
  }
  dialog.onclose=stop
  dialog.oncancel=stop
  function source(buffer,out,start,offset=0){
    const node=ctx.createBufferSource()
    const nodes=run.nodes
    nodes.add(node)
    node.onended=()=>{node.disconnect();nodes.delete(node)}
    node.buffer=buffer;node.loop=true
    node.connect(out);node.start(start,offset)
    return node
  }
  function selectAudio(r){
    if(mode==='alternate'&&!r.alternate){
      const {length,sampleRate}=r.current
      r.alternate=ctx.createBuffer(2,length*2,sampleRate)
      for(let ch=0;ch<2;ch++){
        r.alternate.copyToChannel(r.reference.getChannelData(ch),ch)
        r.alternate.copyToChannel(r.current.getChannelData(ch),ch,length)
      }
    }
    const start=Math.max(ctx.currentTime+.005,r.start)
    const offset=(start-r.start)%r[mode].duration
    if(r.music)r.music.stop(start)
    r.music=source(r[mode],ctx.destination,start,offset)
    notice(mode==='alternate'?'Alternating reference and current each pass.':'Listening to '+mode+'.')
  }
  for(const b of buttons)b.onclick=()=>{
    mode=b.dataset.hear;showModes()
    if(run?.music)selectAudio(run)
  }
  function animate(r){
    if(run!==r)return
    const elapsed=ctx.currentTime-r.start
    if(elapsed>=0){
      const now=elapsed%r.current.duration
      const idx=plan.steps.findLastIndex(s=>s.at<=now)
      if(idx!==r.index){
        if(r.index!=null)cells[r.index].classList.remove('listening')
        r.index=idx;cells[idx].classList.add('listening')
      }
      const s=plan.steps[idx]
      lamp(enabled&&now-s.at<.075?s.pulse:0)
      const heard=mode==='alternate'?(Math.floor(elapsed/r.current.duration)%2?'current':'reference'):mode
      if(heard!==r.heard){
        r.heard=heard;paint(heard==='current'?current:reference)
        notice('Listening to '+heard+(mode==='alternate'?' · alternating each pass.':'.'))
      }
    }
    requestAnimationFrame(()=>animate(r))
  }
  $('loopPlay').onclick=playLoop
  async function playLoop(){
    if(run){stop();return}
    if(!plan||!dialog.open)return
    const r=run={nodes:new Set()}
    $('loopPlay').textContent='Stop loop'
    notice('Preparing loop…')
    try{
      await audio()
      // A rapid sequence of beat or speed changes needs only the last render.
      if(rendering)await rendering.catch(()=>{})
      if(run!==r)return
      try{
        rendering=renderLoop(current,plan)
        r.current=await rendering
        if(run!==r)return
        if(reference){
          if(reference!==current)rendering=renderLoop(reference,plan)
          r.reference=await rendering
        }
      }finally{rendering=null}
      if(run!==r||!dialog.open)return
      const beat=ctx.createBuffer(1,r.current.length,r.current.sampleRate)
      for(const s of plan.steps)if(s.pulse)
        clickSound(beat.getChannelData(0),Math.round(s.at*beat.sampleRate),s.pulse===2,beat.sampleRate)
      r.start=ctx.currentTime+.04
      r.beat=source(beat,monitor(),r.start)
      selectAudio(r)
      animate(r)
    }catch(error){if(run===r){stop();notice('Preview unavailable. '+error.message)}}
  }
  // The monitor gain belongs to one AudioContext, even across loop previews.
  function disposeAudio(){
    clickBus?.disconnect()
    clickBus=sounds=null
  }
  return {...helpers,click,stop,reset,silence,updateLamp,disposeAudio,get clickEnabled(){return enabled}}
})()
