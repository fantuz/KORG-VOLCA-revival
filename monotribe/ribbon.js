// Local monophonic ribbon. No microphone or device API is used.
'use strict'
globalThis.TribeRibbon=(()=>{
  function create({state,unlock,stop,commit,position,next,backing,start,level}){
    const $=id=>document.getElementById(id)
    const strip=$('ribbon'),rec=$('record'), msg=$('recordStatus')
    let armed=false, capture=null, t0, duration, animation, contact=null, voice, cents=6000
    const dub=$('dub'), monitored=new Map()
    let synced=false,turn=null,last=0,heldPitch
    let written=0, offset=null, heldTime=null
    function bounds(){return $('range').value==='wide'?[24,96]:[48,72]}
    function tick(pos=position()){
      if(!synced)return Math.max(0,Math.min(192,Math.floor(192*(performance.now()-t0)/duration)))
      if(pos!==null && turn!==null)last=Math.min(192,Math.max(last,Math.floor(24*(pos-turn))))
      return last
    }
    // Progress follows the transport. Only the captured gesture uses the
    // input timestamp, and can legitimately lag a displayed progress tick.
    function inputTick(time,end=false){
      if(!Number.isFinite(time))return tick()
      const t=synced?24*(position(time,offset)-turn):192*(time+offset-t0)/duration
      return Math.max(0,Math.min(end?192:191,Math.floor(t+1e-8)))
    }
    function write(value,at){
      // Mixed pointer/MIDI moves and reordered deliveries cannot rewind a
      // monophonic gesture. Last value wins within a tick.
      written=Math.max(written,at)
      capture.write(written,value)
    }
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
      rec.disabled=external||synced
      rec.textContent=synced?'Record':capture?'Finish':armed?'Cancel':'Record'
      rec.setAttribute('aria-pressed',String(armed&&!synced))
      dub.disabled=armed&&!synced
      dub.textContent=synced?'Cancel':'Overdub'
      dub.setAttribute('aria-pressed',String(synced))
      $('range').disabled=$('speed').disabled=armed
      if (!armed) msg.textContent=external?'Overdub follows MIDI clock. Record needs Internal clock.':
        track.events.length?track.events.length+' pitch events · '+(track.on?'Flux playing':'Pads playing'):
        'Drag to play. Press Record to capture eight positions.'
      plot(track)
    }
    function release(time){
      if(contact===null)return
      contact=null
      heldTime=null
      if(capture)write(null,inputTick(time,true))
      voice?.stop()
      voice=null
      strip.classList.remove('held')
      $('ribbonPitch').textContent=''
    }
    function cancel(){
      release()
      for(const item of monitored.values())item.voice.stop()
      monitored.clear()
      cancelAnimationFrame(animation)
      $('progress').style.width='0'
      armed=false
      capture=null
      synced=false
      turn=null
      last=0
      written=0
      offset=null
      display()
    }
    function finish(){
      const result=capture?.finish(Math.max(written,tick()))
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
    function sync(pos){
      if(!synced)return
      turn??=next(pos)
      if(pos<turn){
        msg.textContent='Armed · '+Math.ceil(turn-pos)+' steps until the next turn. Hold to start on beat.'
        return
      }
      if(!capture){
        capture=TribePerformance.record()
        if(contact!==null)write(heldPitch,heldTime===null?0:inputTick(heldTime))
      }
      const t=tick(pos)
      if(t===192){
        const events=capture.finish(192), from=turn
        capture=null
        cancel()
        if(events.length)commit({on:true,events:TribeDub.merge(backing(from),events)},true)
        else msg.textContent='No notes played. Original phrase kept.'
        return
      }
      $('progress').style.width=t/192*100+'%'
      msg.textContent='Overdub '+(1+Math.floor(t/24))+' / 8 · Lift to keep the original.'
    }
    dub.onclick=()=>{
      if(synced){cancel();return}
      if(state().launching){msg.textContent='Wait for the queued scene or cancel its launch first.';return}
      const pos=position()
      if(next(0)===null){msg.textContent='Select a unit and pattern in the playback order.';return}
      cancel()
      synced=armed=true
      display()
      if(pos===null && state().external){
        msg.textContent='Armed · Send Start or Continue and MIDI clock.'
      }else{
        turn=next(pos??0)
        if(pos===null)start(turn)
        else sync(pos)
      }
    }
    function move(value,first=false,at=null){
      const [lo,hi]=bounds()
      value=Math.max(lo,Math.min(hi,value))
      cents=$('range').value==='key'?Math.round(value)*100:Math.round(value*100)
      strip.setAttribute('aria-valuenow',cents/100)
      strip.style.setProperty('--touch',(cents/100-lo)*100/(hi-lo)+'%')
      if(contact===null)return
      heldPitch=cents
      $('ribbonPitch').textContent=(cents/100).toFixed(2)
      if(capture)write(cents,at??tick())
      try {
        const volume=level(state().unit,100)
        if(first)voice?.start(cents/100,volume)
        else voice?.move(cents/100,volume)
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
      if(armed && !capture && !synced){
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
    // Notes are local monitors only. A synth on the armed unit can write to
    // the same take as the ribbon without forwarding the input to a port.
    function note({unit,part,pitch,velocity,bend=0,move=false,time=performance.now(),offset:trim=0}){
      const key=unit+part, old=monitored.get(key)
      const {patches,bpm,unit:editing}=state()
      const actual=Math.max(0,Math.min(12700,pitch*100+bend)), volume=level(unit,velocity)
      if(move){
        if(contact==='midi'+pitch&&editing===unit){
          heldPitch=actual
          heldTime=time
          if(capture)write(actual,inputTick(time))
          $('ribbonPitch').textContent='MIDI '+actual/100
          voice?.move(actual/100,volume)
        }else if(old?.pitch===pitch)old.voice.move(actual/100,volume)
        return
      }
      if(part==='synth'&&armed&&editing===unit){
        if(!velocity){if(contact==='midi'+pitch)release(time);return}
        if(contact!==null && !String(contact).startsWith('midi'))return
        offset??=trim
        release(time)
        contact='midi'+pitch
        heldTime=time
        heldPitch=actual
        if(!synced&&!capture){
          t0=time
          duration=8*15000/bpm*Number($('speed').value)
          capture=TribePerformance.record()
          display()
          follow()
        }
        if(capture)write(heldPitch,inputTick(time))
        $('ribbonPitch').textContent='MIDI '+actual/100
        try{voice=TribeAudio.live(unlock(),patches[unit],bpm);voice.start(actual/100,volume)}
        catch{msg.textContent='Live preview unavailable.'}
        return
      }
      if(!velocity && (part!=='synth'||old?.pitch!==pitch))return
      old?.voice.stop()
      monitored.delete(key)
      if(!velocity)return
      try{
        const instrument=part==='synth'?TribeAudio.live(unlock(),patches[unit],bpm)
          :TribeAudio.hit(unlock(),patches[unit],part,volume)
        if(part==='synth')instrument.start(actual/100,volume)
        monitored.set(key,{voice:instrument,pitch})
      }catch{msg.textContent='MIDI preview unavailable.'}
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
    return {display,cancel,sync,note,get recordingEnd(){return synced&&turn!==null?turn+8:0}}
  }
  return {create}
})()
