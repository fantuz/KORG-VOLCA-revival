// Local monophonic ribbon. No microphone or device API is used.
'use strict'
globalThis.TribeRibbon=(()=>{
  function create({state,unlock,stop,commit}){
    const $=id=>document.getElementById(id)
    const strip=$('ribbon'),rec=$('record'), msg=$('recordStatus')
    let armed=false, capture=null, t0, duration, animation, contact=null, voice, cents=6000
    function bounds(){return $('range').value==='wide'?[24,96]:[48,72]}
    function tick(){return Math.min(192,Math.floor(192*(performance.now()-t0)/duration))}
    function plot(track){
      // Horizontal axis is time. Vertical position shows pitch, including bends.
      const [lo,hi]=bounds()
      const y=n=>Math.max(2,Math.min(58,58-56*(n/100-lo)/(hi-lo)))
      $('gesture').setAttribute('d',track.events.map(e=>
        (e.tie?'L':'M')+(e.at*5)+' '+y(e.pitch)+'h'+e.gate*5).join(' '))
      $('gesture').style.opacity=track.on?1:.4
    }
    function display(){
      const {unit,track,external}=state()
      $('ribbonTitle').textContent='Ribbon '+unit.toUpperCase()
      const [lo,hi]=bounds()
      $('low').textContent='C'+(lo/12-1)
      $('high').textContent='C'+(hi/12-1)
      strip.setAttribute('aria-valuemin',lo)
      strip.setAttribute('aria-valuemax',hi)
      cents=Math.max(lo*100,Math.min(hi*100,cents))
      strip.setAttribute('aria-valuenow',cents/100)
      $('flux').setAttribute('aria-pressed',String(track.on))
      $('flux').disabled=$('erase').disabled=!track.events.length||armed
      rec.disabled=external
      rec.textContent=capture?'Finish':armed?'Cancel':'Record'
      rec.setAttribute('aria-pressed',String(armed))
      $('range').disabled=$('speed').disabled=armed
      if (!armed) msg.textContent=external?'Switch to Internal clock to record.':
        track.events.length?track.events.length+' pitch events · '+(track.on?'Flux playing':'Pads playing'):
        'Drag to play. Press Record to capture eight positions.'
      plot(track)
    }
    function release(){
      if(contact===null)return
      contact=null
      if(capture)capture.write(tick(),null)
      voice?.stop()
      voice=null
      strip.classList.remove('held')
      $('ribbonPitch').textContent=''
    }
    function cancel(){
      release()
      cancelAnimationFrame(animation)
      $('progress').style.width='0'
      armed=false
      capture=null
      display()
    }
    function finish(){
      const result=capture?.finish(tick())
      capture=null
      cancel()
      if(result?.length)commit({on:true,events:result})
    }
    function follow(){
      if(!capture)return
      const t=tick()
      if(t>=192){finish();return}
      $('progress').style.width=t/192*100+'%'
      msg.textContent='Recording '+(1+Math.floor(t/24))+' / 8 · Lift for a rest. Esc cancels.'
      animation=requestAnimationFrame(follow)
    }
    function move(value,first=false,at=null){
      const [lo,hi]=bounds()
      value=Math.max(lo,Math.min(hi,value))
      cents=$('range').value==='key'?Math.round(value)*100:Math.round(value*100)
      strip.setAttribute('aria-valuenow',cents/100)
      strip.style.setProperty('--touch',(cents/100-lo)*100/(hi-lo)+'%')
      if(contact===null)return
      $('ribbonPitch').textContent=(cents/100).toFixed(2)
      if(capture)capture.write(at??tick(),cents)
      try {
        if(first)voice?.start(cents/100)
        else voice?.move(cents/100)
      } catch {
        voice?.stop()
        voice=null
        msg.textContent='Live audio interrupted. Gesture capture is still available.'
      }
    }
    function down(id,value){
      if(contact!==null)return
      const {patch,bpm}=state()
      contact=id
      strip.classList.add('held')
      // Mark the contact before allocating the preview voice. Even a slow
      // first AudioContext must leave tick zero on the downbeat.
      const at=capture?tick():0
      if(armed && !capture){
        t0=performance.now()
        duration=8*15000/bpm*Number($('speed').value)
        capture=TribePerformance.record()
        display()
        follow()
      }
      try {voice=TribeAudio.live(unlock(),patch,bpm)}
      catch {msg.textContent='Live audio unavailable. Gesture capture is still available.'}
      move(value,true,at)
    }
    function pointer(e){
      const rect=strip.getBoundingClientRect(), [lo,hi]=bounds()
      return lo+(hi-lo)*(e.clientX-rect.left)/rect.width
    }
    strip.onpointerdown=e=>{
      if(contact!==null || e.button!==0)return
      strip.setPointerCapture(e.pointerId)
      down(e.pointerId,pointer(e))
    }
    strip.onpointermove=e=>{if(contact===e.pointerId)move(pointer(e))}
    strip.onpointerup=strip.onlostpointercapture=e=>{if(contact===e.pointerId)release()}
    strip.onpointercancel=e=>{if(contact===e.pointerId)cancel()}
    strip.onkeydown=e=>{
      if(!['Space','ArrowRight','ArrowLeft','Home','End'].includes(e.code))return
      e.preventDefault()
      if(e.code==='Space'){
        if(!e.repeat)down('keyboard',cents/100)
        return
      }
      const [lo,hi]=bounds(),increment=e.shiftKey?12:e.altKey ? .1 : 1
      move(e.code==='Home'?lo:e.code==='End'?hi:cents/100+(e.code==='ArrowRight'?increment:-increment))
    }
    strip.onkeyup=e=>{if(e.code==='Space'&&contact==='keyboard')release()}
    strip.onblur=()=>{if(contact==='keyboard')release()}
    $('range').onchange=display
    rec.onclick=()=>{
      if(armed){finish();return}
      stop()
      try{unlock()}catch{}
      armed=true
      display()
      msg.textContent='Armed · Touch the ribbon or hold Space on it to start.'
    }
    $('flux').onclick=()=>{const {track}=state();commit({...track,on:!track.on})}
    $('erase').onclick=()=>commit({on:false,events:[]})
    window.addEventListener('blur',cancel)
    window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
    display()
    return {display,cancel}
  }
  return {create}
})()
