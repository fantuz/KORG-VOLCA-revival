// One held Studio synth, controlled by position. The pad never calls trigger()
// or the live MIDI path. Only the explicit mix route reaches the recorder.
'use strict'
globalThis.StudioPad=(()=>{
  const semitones=Array.from({length:13},(_,i)=>i)
  const scales={Minor:[0,2,3,5,7,8,10,12],Major:[0,2,4,5,7,9,11,12],
    'Minor pentatonic':[0,3,5,7,10,12],Chromatic:semitones,Glide:semitones}
  const clamp=x=>Math.max(0,Math.min(1,x))
  function position(mode,root,x,y){
    const steps=scales[mode],count=steps.length
    const offset=clamp(x)*count
    const lane=Math.min(count-1,Math.floor(offset))
    const glide=mode==='Glide'
    const pitch=root+(glide?Math.max(0,Math.min(12,offset-.5)):steps[lane])
    return {pitch,lane,x:glide?clamp(x):(lane+.5)/count,level:clamp(1-y)}
  }

  // Detune the existing oscillator layers together so dragging sustains one
  // note, including the Keys overtones. A separate gain leaves the original
  // attack and the short stop fade in Voices intact.
  function start(context,noise,destination,timbre,tone,point,trim){
    const voice=new Voices(context,null,noise)
    const gain=context.createGain(),at=context.currentTime
    gain.gain.value=point.level*trim
    gain.connect(destination)
    voice.hit(gain,at,60,point.pitch,100,timbre,tone)
    const [note]=voice.live
    let stopped=false
    return {
      move(next){
        if(stopped)return
        const t=context.currentTime
        for(const osc of note.sources)if(!osc.studioLFO)osc.detune.setTargetAtTime(100*(next.pitch-point.pitch),t,.008)
        gain.gain.setTargetAtTime(next.level*trim,t,.006)
      },
      stop(){
        if(stopped)return
        stopped=true
        voice.stop()
        setTimeout(()=>gain.disconnect(),50)
      }
    }
  }
  if(typeof document==='undefined')return {scales,position,start}

  const dialog=$('expression')
  dialog.setAttribute('aria-labelledby','xyHeading')
  button(dialog,'close','Close','Close XY pad',()=>{release();dialog.close()})
  add(dialog,'h2',null,'XY pad').id='xyHeading'
  const controls=add(dialog,'div','xyControls')
  function field(label,id){
    const input=add(add(controls,'label',null,label),'select')
    input.id=id
    input.onchange=()=>{release();reset(input===instrument)}
    return input
  }
  const instrument=field('Part','xyPart'),mode=field('Pitch','xyMode')
  const tonic=field('Root','xyRoot'),register=field('Octave','xyOctave')
  const parts=S.tracks.flatMap((t,i)=>['bass','keys','synth'].includes(t.type)?[i]:[])
  for(const i of parts)option('xyPart',i,nameOf(i).replace('Volca ',''))
  for(const label of Object.keys(scales))option('xyMode',label,label)
  for(let n=0;n<12;n++)option('xyRoot',n,S.note(n+60).slice(0,-1))
  for(let n=1;n<=5;n++)option('xyOctave',n,n)
  const readout=add(dialog,'div','xyReadout')
  const state=add(readout,'span'),value=add(readout,'strong')
  const surface=button(dialog,'xySurface','','XY pad',null)
  surface.id='xyPad'
  surface.setAttribute('aria-describedby','xyHelp')
  const grid=add(surface,'span','xyGrid')
  add(surface,'span','xyHorizontal')
  add(surface,'span','xyVertical')
  add(surface,'span','xyDot')
  const help=add(dialog,'p',null,'Drag right for pitch and up for level. Or hold Space here and use the arrow keys.')
  help.id='xyHelp'
  const route=add(dialog,'label','xyRoute')
  const mix=add(route,'input')
  mix.type='checkbox';mix.id='xyMix'
  add(route,'span',null,'Include in mix & live take')
  const notice=add(dialog,'div','xyNotice')
  mix.onchange=()=>{release();routing();draw(point.x,1-point.level)}
  function routing(){
    const i=+instrument.value
    if(!p.master)notice.textContent='Master is at zero. Raise it in the main window to hear the pad.'
    else if(!mix.checked)notice.textContent='Dry monitor only. Ignores track mute. No recording, pattern edits or MIDI.'
    else if(!S.audible(p,i)||!p.mix[i].level)notice.textContent='Silent in the mix. Check track level, mute and solo in the main window.'
    else notice.textContent='Follows track level, mute and effects. Start Record set before opening the pad to capture audio.'
  }

  let active,point
  const root=()=>12*(+register.value+1)+Number(tonic.value)
  function draw(x,y){
    point=position(mode.value,root(),x,y)
    const pitch=Math.round(point.pitch),cents=Math.round((point.pitch-pitch)*100)
    const detune=cents?' '+(cents>0?'+':'')+cents+'¢':''
    const text=S.note(pitch)+detune+' · '+Math.round(point.level*100)+'%'
    value.textContent=text
    state.textContent=active?'Playing':mix.checked?'Mix':'Monitor'
    pressed(surface,!!active)
    surface.setAttribute('aria-label','XY pad · '+text)
    surface.style.setProperty('--xy-x',point.x*100+'%')
    surface.style.setProperty('--xy-y',(1-point.level)*100+'%')
    for(const [i,node] of [...grid.children].entries())node.classList.toggle('xyTarget',i===point.lane)
    active?.sound?.move(point)
  }
  function reset(newPart){
    const i=+instrument.value,t=S.tracks[i]
    if(newPart)register.value=Math.floor(t.pitch/12)-1
    dialog.style.setProperty('--xy',colors[t.group])
    grid.replaceChildren()
    const steps=scales[mode.value]
    grid.classList.toggle('xyDense',steps.length>8)
    for(const n of steps){
      const name=S.note(root()+n)
      add(grid,'span',n%12===0?'xyRoot':'',n%12===0?name:name.slice(0,-1))
    }
    routing()
    draw(.5/steps.length,.35)
  }
  function release(){
    const held=active
    if(!held)return
    active=null
    clearTimeout(held.timeout)
    held.sound?.stop()
    if(held.pointer!==undefined&&surface.hasPointerCapture(held.pointer))
      surface.releasePointerCapture(held.pointer)
    draw(point.x,1-point.level)
  }
  async function play(held,x,y){
    active=held
    draw(x,y)
    held.timeout=setTimeout(()=>{if(active===held)release()},60000)
    try{
      await audio()
      if(active!==held||!dialog.open)return
      const i=+instrument.value
      held.sound=start(ctx,voices.noise,mix.checked?graph.parts[i].input:ctx.destination,
        S.tracks[i].type,p.mix[i],point,mix.checked ? .8 : p.master/160)
    }catch(err){
      if(active===held){release();notice.textContent='Audio unavailable. '+err.message}
    }
  }
  function coords(e){
    const box=surface.getBoundingClientRect()
    return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height]
  }
  surface.onpointerdown=e=>{
    if(active||e.button!==0||!e.isPrimary)return
    e.preventDefault()
    surface.focus({preventScroll:true})
    surface.setPointerCapture(e.pointerId)
    play({pointer:e.pointerId},...coords(e))
  }
  surface.onpointermove=e=>{
    if(active?.pointer===e.pointerId)draw(...coords(e))
  }
  surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{
    if(active?.pointer===e.pointerId)release()
  }
  surface.oncontextmenu=e=>e.preventDefault()
  surface.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='Space'||e.code==='Enter'){
      e.preventDefault()
      if(!e.repeat&&!active)play({key:e.code},point.x,1-point.level)
      return
    }
    const direction={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key]
    if(!direction)return
    e.preventDefault()
    const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight'
    const perStep=1/grid.children.length
    const x=horizontal?Math.max(perStep/2,Math.min(1-perStep/2,point.x+direction*perStep)):point.x
    draw(x,1-point.level-(horizontal?0:direction*.05))
  }
  surface.onkeyup=e=>{if(active?.key===e.code)release()}
  surface.onblur=dialog.oncancel=dialog.onclose=release
  window.addEventListener('blur',release)
  window.addEventListener('pagehide',release)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
  $('openPad').onclick=()=>{
    if(parts.includes(part))instrument.value=part
    mix.checked=false
    reset(true)
    dialog.showModal()
    surface.focus({preventScroll:true})
  }
  return {release,start}
})()
