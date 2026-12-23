// Pre-render patterns once per tempo. AudioContext owns the playing clock.
// The display follows the buffer or the selected MIDI input, never a JS timer.
'use strict'
globalThis.TribeTransport=(()=>{
  function create({makeAudio,tempo,show,connected,resetView,notice}){
    const $=id=>document.getElementById(id)
    const rate=44100
    let context, source, cache, animation, serial=0, pending=false, ribbon
    let origin, base, speed, running=false, follows=0, candidate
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
    function launch(buffer,position,count,loop){
      drop()
      const node=context.createBufferSource()
      node.buffer=buffer
      node.loop=loop
      node.connect(context.destination)
      base=position
      origin=context.currentTime+.005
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
    async function play(position,solo){
      if(midi.selected)return
      stop()
      const token=serial
      try{
        const ctx=unlock()
        if(ctx.state!=='running')await ctx.resume()
        if(token!==serial || midi.selected)return
        if(solo){launch(make(solo()),0,1,false);return}
        const {count,buffer}=prepare(tempo())
        launch(buffer,position,count,true)
        function follow(){
          if(token!==serial || !running)return
          show(Math.floor(current())%count)
          animation=requestAnimationFrame(follow)
        }
        follow()
      }catch{
        if(token===serial){halt();notice('Audio unavailable. You can still inspect the trace and export.')}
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
      if(refresh || Math.abs(pos-current())>.7)launch(buffer,pos,count,true)
      else {
        base=current()
        origin=context.currentTime
      }
      const error=Math.max(-.035,Math.min(.035,(pos-base)*.1))
      speed=(target/bpm)*(1+error)
      source.playbackRate.value=speed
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
        resetView()
        const labels={start:'Waiting for first clock',continue:'Waiting to continue',
          stop:'Stopped',pause:'Paused locally',loss:'Clock lost',disconnect:'Disconnected',
          locate:'Located at '+(Math.floor(e.position)+1)}
        $('midiState').textContent=labels[e.type]+(e.type==='loss'||e.type==='pause'?' · Send Start or Continue.':'')
        if(e.type==='disconnect'){cache=null;connected()}
      }
    })
    function close(){
      pending=false
      stop()
      midi.close()
      cache=null
      $('midiConnect').textContent='Enable MIDI input'
      $('midiState').textContent='Internal clock · No MIDI is sent.'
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
      paint()
      connected()
    }
    window.addEventListener('pagehide',close)
    return {play,stop,unlock,attach(view){ribbon=view},invalidate(){cache=null},
      get external(){return !!midi.selected},get running(){return running}}
  }
  return {create}
})()
