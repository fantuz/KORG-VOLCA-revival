// Pre-render patterns once per tempo. AudioContext owns the playing clock.
// The display follows the buffer or the selected MIDI input, never a JS timer.
'use strict'
globalThis.TribeTransport=(()=>{
  function create({makeAudio,frames,tempo,show,connected,resetView,notice}){
    const $=id=>document.getElementById(id)
    const rate=44100
    let context, source, cache, animation, serial=0, pending=false, ribbon
    let origin, base, speed, running=false, follows=0, candidate
    let io,timer,pulseStep,pulseTime,pulseTempo
    function unlock(){
      context??=new AudioContext()
      if(context.state==='suspended')context.resume().catch(()=>notice('Audio could not resume.'))
      return context
    }
    function paint(){
      $('play').disabled=!!midi.selected&&!running
      $('play').classList.toggle('running',running)
      $('play').querySelector('span').textContent=running?'Stop':'Play'
      $('syncLabel').textContent=midi.selected?'External':'Internal'
      $('listen').disabled=!!midi.selected
    }
    function drop(){
      if(source){
        source.onended=null
        source.stop()
        source.disconnect()
        source=null
      }
    }
    function halt(){
      serial++
      cancelAnimationFrame(animation)
      clearInterval(timer)
      io?.stop()
      drop()
      running=false
      follows=0
      paint()
    }
    function stop(){
      midi.pause()
      halt()
      ribbon?.cancel()
    }
    function make(pcm){
      const buffer=context.createBuffer(1,pcm.length,rate)
      buffer.copyToChannel(pcm,0)
      return buffer
    }
    function prepare(bpm){
      if(cache?.bpm!==bpm){
        const pcm=makeAudio(bpm)
        cache={bpm,buffer:make(pcm.samples),count:pcm.count}
      }
      return cache
    }
    function launch(buffer,position,count,loop,lead=0){
      drop()
      const node=context.createBufferSource()
      node.buffer=buffer
      node.loop=loop
      node.connect(context.destination)
      base=position
      origin=context.currentTime+.005+lead
      speed=1
      node.start(origin,buffer.duration*(position%count)/count)
      source=node
      running=loop
      paint()
      if(!loop)node.onended=()=>{node.disconnect();if(source===node)source=null}
    }
    function current(){
      return base+Math.max(0,context.currentTime-origin)*speed*cache.count/cache.buffer.duration
    }
    // A touch between external pulses may advance at most one pulse. Stalled
    // clocks cannot silently write a recording from the free-running audio.
    function position(){
      if(!running)return null
      if(!midi.selected)return current()
      return pulseStep+Math.min(1/6,Math.max(0,performance.now()-pulseTime)*pulseTempo/15000)
    }
    function service(first){
      if(!running || midi.selected)return
      const at=first??current()
      io.advance(at,cache.bpm,performance.now()+1000*Math.max(0,origin-context.currentTime))
      ribbon.sync(at)
    }
    function revise(){
      if(!running){cache=null;return}
      const {bpm,count}=cache, oldSpeed=speed
      const pcm=makeAudio(bpm), buffer=make(pcm.samples)
      const pos=current()
      cache={buffer,bpm,count}
      launch(buffer,pos,count,true)
      source.playbackRate.value=speed=oldSpeed
      io.start(frames(),{revise:true})
      io.advance(position(),pulseTempo&&midi.selected?pulseTempo:bpm)
    }
    async function play(position,solo,overdub=false){
      if(midi.selected)return
      if(overdub)halt()
      else stop()
      const token=serial
      try{
        const ctx=unlock()
        if(ctx.state!=='running')await ctx.resume()
        if(token!==serial || midi.selected)return
        if(solo){launch(make(solo()),0,1,false);return}
        const {count,buffer}=prepare(tempo())
        io.start(frames())
        launch(buffer,position,count,true,io.preroll())
        service(position)
        if(!running || token!==serial)return
        timer=setInterval(service,12)
        function follow(){
          if(token!==serial || !running)return
          show(Math.floor(current())%count)
          animation=requestAnimationFrame(follow)
        }
        follow()
      }catch{
        if(token===serial){stop();notice('Audio unavailable. You can still inspect the trace and export.')}
      }
    }
    function pulse(e){
      const target=e.bpm??tempo(), rounded=Math.round(target)
      // Replace time-stretched audio at a stable new tempo to restore pitch.
      // Wait for agreement instead of rebuilding in response to clock jitter.
      if(candidate!==rounded){candidate=rounded;follows=0}
      follows++
      let refresh=!running || !cache
      if(refresh || follows===8 && Math.abs(rounded-cache.bpm)>=1){
        if(prepare(rounded).bpm===rounded)refresh=true
      }
      const {count,buffer,bpm}=cache
      const pos=e.position
      if(!running)io.start(frames())
      if(refresh || Math.abs(pos-current())>.7)launch(buffer,pos,count,true)
      else {
        base=current()
        origin=context.currentTime
      }
      const error=Math.max(-.035,Math.min(.035,(pos-base)*.1))
      speed=(target/bpm)*(1+error)
      source.playbackRate.value=speed
      pulseStep=pos
      pulseTime=performance.now()
      pulseTempo=target
      io.advance(pos,target,pulseTime)
      if(!running)return
      ribbon.sync(pos)
      show(Math.floor(pos)%count)
      $('midiState').textContent=(e.bpm===null?'Finding tempo':e.bpm+' BPM')+' · Position '+(Math.floor(pos)+1)
    }
    const midi=TribeClock.create({
      ports(list){
        const select=$('midiInput')
        select.replaceChildren(new Option('Internal clock',''),...list.map(p=>new Option(p.name,p.id)))
        select.value=midi.selected
        select.disabled=!midi.enabled
        paint()
      },
      event(e){
        if(e.type==='tick'){
          try{pulse(e)}catch{midi.pause();$('midiState').textContent='Clock paused. Check audio access.'}
          return
        }
        halt()
        if(['stop','pause','disconnect','loss'].includes(e.type))ribbon?.cancel()
        resetView()
        const labels={start:'Waiting for first clock',continue:'Waiting to continue',
          stop:'Stopped',pause:'Paused locally',loss:'Clock lost',disconnect:'Disconnected',
          locate:'Located at '+(Math.floor(e.position)+1)}
        $('midiState').textContent=labels[e.type]+(e.type==='loss'||e.type==='pause'?' · Send Start or Continue.':'')
        if(e.type==='disconnect'){cache=null;io.clockChanged();connected()}
      }
    })
    function close(){
      pending=false
      stop()
      midi.close()
      io.clockChanged()
      cache=null
      $('midiConnect').textContent='Enable MIDI input'
      $('midiState').textContent='Internal clock'
      connected()
    }
    $('midiConnect').onclick=async()=>{
      if(midi.enabled||pending){close();return}
      stop()
      pending=true
      $('midiConnect').textContent='Cancel'
      try{
        unlock()
        if(!await midi.enable())return
        $('midiConnect').textContent='Disconnect'
        $('midiState').textContent=$('midiInput').options.length>1?'Choose a clock input.':'No input available.'
      }catch(e){close();$('midiState').textContent=e.message}
      finally{pending=false}
    }
    $('midiInput').onchange=async()=>{
      const id=$('midiInput').value
      stop()
      try{
        if(id){
          unlock()
          prepare(tempo())
        }
        if(!await midi.select(id))return
        $('midiState').textContent=id?'Waiting for Start or Continue.':'Internal clock'
      }catch(e){await midi.select('');$('midiState').textContent=e.message}
      $('midiInput').value=midi.selected
      io.clockChanged()
      paint()
      connected()
    }
    io=TribePorts.create({unlock,stop:()=>{stop();resetView()},note:e=>ribbon?.note(e),
      cc:e=>ribbon?.cc(e),reset:()=>ribbon?.reset(),external:()=>!!midi.selected})
    window.addEventListener('pagehide',()=>{close();io.close()})
    return {play,stop,unlock,position,revise,attach(view){ribbon=view},invalidate(){cache=null},
      get external(){return !!midi.selected},get running(){return running}}
  }
  return {create}
})()
