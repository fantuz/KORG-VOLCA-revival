// Pre-render patterns once per tempo. AudioContext owns the playing clock.
// The display follows the buffer or the selected MIDI input, never a JS timer.
'use strict'
globalThis.TribeTransport=(()=>{
  function create({makeAudio,plan,frames,tempo,show,connected,resetView,notice}){
    const $=id=>document.getElementById(id)
    const rate=44100
    let context, source, cache, animation, serial=0, pending=false, ribbon
    let origin, base, speed, running=false, follows=0, candidate
    let io,timer,pulseStep,pulseTime,pulseTempo,pulseStamp
    let job,changed=false,fadeEnd=0
    const outputs=new Map()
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
    function release(node){
      const output=outputs.get(node)
      if(!output)return
      node.onended=null
      node.disconnect()
      output.disconnect()
      outputs.delete(node)
      if(node===source)source=null
    }
    function drop(){
      for(const node of outputs.keys()){
        node.stop()
        release(node)
      }
      fadeEnd=0
    }
    function cancelJob(){
      if(!job)return
      const old=job
      job=null
      clearTimeout(old.timeout)
      old.worker?.terminate()
    }
    function halt(){
      serial++
      cancelJob()
      if(changed){
        cache=null
        changed=false
        notice('Overdub kept. Play to hear the latest take.')
      }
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
    function connect(buffer,loop,level){
      const node=context.createBufferSource()
      const output=context.createGain()
      node.buffer=buffer
      node.loop=loop
      output.gain.value=level
      node.connect(output)
      output.connect(context.destination)
      outputs.set(node,output)
      node.onended=()=>release(node)
      return node
    }
    function launch(buffer,position,count,loop,lead=0){
      drop()
      const node=connect(buffer,loop,1)
      base=position
      origin=context.currentTime+.005+lead
      speed=1
      node.start(origin,buffer.duration*(position%count)/count)
      source=node
      running=loop
      paint()
    }
    function current(time=context.currentTime){
      return base+Math.max(0,time-origin)*speed*cache.count/cache.buffer.duration
    }
    // Schedule both sides of the handoff on the same audio clock. A new
    // buffer can have a different duration after a stable MIDI tempo change.
    // Preserve the running phase and the number of musical steps per second.
    function handoff(next){
      const {count,buffer}=next
      const old=source, incoming=connect(buffer,true,0)
      const when=Math.max(context.currentTime+.012,fadeEnd,origin)
      const end=when+.008
      const position=current(when)
      const newSpeed=speed*(buffer.duration/cache.buffer.duration)
      try{
        incoming.playbackRate.value=newSpeed
        incoming.start(when,buffer.duration*(position%count)/count)
        const up=outputs.get(incoming).gain, down=outputs.get(old).gain
        up.setValueAtTime(0,when)
        up.linearRampToValueAtTime(1,end)
        down.setValueAtTime(1,when)
        down.linearRampToValueAtTime(0,end)
        old.stop(end+.002)
      }catch(error){
        try{incoming.stop()}catch{}
        release(incoming)
        const down=outputs.get(old).gain
        down.cancelScheduledValues(when)
        down.setValueAtTime(1,when)
        throw error
      }
      source=incoming
      cache=next
      speed=newSpeed
      fadeEnd=end
    }
    // A touch between external pulses may advance at most one pulse. Stalled
    // clocks cannot silently write a recording from the free-running audio.
    function position(eventTime,offset=0){
      if(!running)return null
      // Event capture is separate from current() and the outgoing queue.
      // Translate performance timestamps to the playing audio buffer, or
      // measure them against the most recent external pulse's own stamp.
      if(Number.isFinite(eventTime)){
        if(midi.selected)return TribeClock.inputStep(pulseStep,pulseStamp,pulseTempo,eventTime,offset)
        return current(context.currentTime+(eventTime+offset-performance.now())/1000)
      }
      if(!midi.selected)return current()
      return pulseStep+Math.min(1/6,Math.max(0,performance.now()-pulseTime)*pulseTempo/15000)
    }
    function service(first){
      if(!running || midi.selected)return
      const at=first??current()
      io.advance(at,cache.bpm,performance.now()+1000*Math.max(0,origin-context.currentTime))
      ribbon.sync(at)
    }
    function background(bpm){
      cancelJob()
      const task=job={bpm,token:serial}
      const active=()=>job===task && running && task.token===serial
      function fail(){
        if(!active())return
        cancelJob()
        if(changed)notice('Overdub kept. The previous backing is playing. Stop and play to hear the edit.')
      }
      try{
        const worker=task.worker=TribeAudio.worker()
        task.timeout=setTimeout(fail,15000)
        worker.onerror=e=>{e.preventDefault();fail()}
        worker.onmessageerror=fail
        worker.onmessage=({data})=>{
          if(!active())return
          try{
            const {samples,count}=data
            if(count!==cache.count || !(samples instanceof Float32Array) ||
                samples.length!==Math.round(rate*count*15/bpm))throw Error('Invalid backing')
            handoff({bpm,count,buffer:make(samples)})
          }catch{fail();return}
          cancelJob()
          if(changed){
            changed=false
            try{
              io.start(frames(),{revise:true})
              io.advance(position(),midi.selected?pulseTempo:bpm)
              if(running)notice('Overdub playing. Save project to keep this take.')
            }catch{
              io.stop()
              notice('Overdub playing locally. Check MIDI output before restarting.')
            }
          }
        }
        worker.postMessage({plan:plan(),bpm,rate})
      }catch{fail()}
    }
    function revise(){
      if(!running){cache=null;return}
      changed=true
      notice('Overdub kept. Updating the backing during playback.')
      background(job?.bpm??cache.bpm)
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
      const refresh=!running || !cache
      // A warm Continue can use the old buffer at the incoming rate now.
      // Only a genuinely cold cache needs synchronous rendering here.
      if(!cache)prepare(rounded)
      else if(follows===8 && job?.bpm!==rounded){
        if(rounded!==cache.bpm || job && changed)background(rounded)
        else cancelJob()
      }
      const {count,buffer,bpm}=cache
      const pos=e.position
      if(!running)io.start(frames())
      if(refresh)launch(buffer,pos,count,true)
      else {
        base=current()
        origin=context.currentTime
        if(Math.abs(pos-base)>.7 && origin>=fadeEnd){
          base=pos
          handoff(cache)
        }
      }
      const error=Math.max(-.035,Math.min(.035,(pos-base)*.1))
      speed=(target/bpm)*(1+error)
      for(const node of outputs.keys())
        node.playbackRate.value=speed*(node.buffer.duration/cache.buffer.duration)
      pulseStep=pos
      pulseTime=performance.now()
      pulseStamp=TribeClock.inputTime(e.time,pulseTime)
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
    return {play,stop,unlock,position,revise,attach(view){ribbon=view},
      invalidate(){cancelJob();cache=null;changed=false},
      get external(){return !!midi.selected},get running(){return running}}
  }
  return {create}
})()
