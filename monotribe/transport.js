// Pre-render patterns once per tempo. AudioContext owns the playing clock.
// The display follows the buffer or the selected MIDI input, never a JS timer.
'use strict'
globalThis.TribeTransport=(()=>{
  // Commit before the output lookahead (up to 50 ms or one pulse), including
  // up to 50 ms of negative MIDI compensation. A late tap waits one grid.
  const guard=bpm=>.25+100*bpm/15000
  function boundary(position,bpm,phase,count,slot,grid,recordingEnd=0){
    if(![8,32].includes(grid)||!Number.isInteger(slot)||slot<0||slot*32>=count)return null
    const earliest=Math.max(position+guard(bpm),recordingEnd-phase)
    const at=Math.ceil(earliest/grid)*grid
    return {slot,at,phase:(slot*32+count-at%count)%count,locked:false}
  }
  function create({makeAudio,plan,frames,tempo,show,connected,resetView,notice,sceneState,liveSet,keepScenes}){
    const $=id=>document.getElementById(id)
    const rate=44100
    let context, source, cache, animation, serial=0, pending=false, ribbon
    let origin, base, speed, running=false, follows=0, candidate
    let io,timer,pulseStep,pulseTime,pulseTempo,pulseStamp
    let job,changed=false,fadeEnd=0
    let phase=0,cue=null
    let armed=null,record=null,replay=null,nextLaunch=0,prepared=0
    let followerGain
    function releaseView(){
      const state=replay?io.releaseState:''
      const label=$('releaseState')
      if(label.dataset.state===state)return
      label.dataset.state=state
      label.hidden=!state
      label.textContent=state?'MIDI release '+state:''
      label.title=state==='guarded'?'An emergency release is scheduled if the incoming clock stops.':
        state==='pending'?'A note is waiting for a release. A stalled page may delay it.':''
    }
    function sceneView(){
      sceneState(running,cue,{armed:!!armed,recording:!!record||armed==='record',
        replaying:!!replay||!!armed&&armed!=='record',count:record?.count??nextLaunch})
    }
    function replayCue(event){
      const {at,slot}=event, n=cache.count
      return {...event,phase:(slot*32+n-at%n)%n,locked:false}
    }
    function nextCue(){
      const event=replay?.launches[nextLaunch]
      cue=event?replayCue(event):null
    }
    function beginTake(request){
      armed=null
      prepared=nextLaunch=0
      if(request==='record')record=TribeScenes.recording(midi.selected?'midi':'internal')
      else if(request){
        replay=request
        nextCue()
      }
    }
    function finishTake(reason){
      // On device loss the MIDI input may have been detached already.
      const external=record?.clock==='midi'
      if(record&&running&&(external||context.currentTime>=origin)){
        // During a stalled UI poll, internal audio may already have passed
        // a scheduled handoff. A queued MIDI launch needs an actual pulse.
        const pos=external?pulseStep:current()
        if(cue?.prepared&&pos>=cue.at)record.land(cue)
        try{keepScenes(record.finish(liveSet(),pos,reason))}
        catch{notice('Could not keep this take. Save the Live project.')}
      }
      record=replay=null
      nextLaunch=0
    }
    const endStep=()=>replay?.steps??(record?TribeScenes.limit:Infinity)
    function ended(at){
      if(at<endStep())return false
      // A positive output trim can place the queued release and Stop
      // slightly after the audio end. Don't clear them on natural finish.
      if(replay&&!midi.selected&&io.finishing)return true
      if(midi.selected)pulseStep=at
      stop()
      resetView()
      return true
    }
    function trim(node){
      // Internal playback has a known end time. Cut the audio at that
      // sample even if the final service callback is a few ms late.
      if(!midi.selected&&(replay||record)){
        node.stop(origin+(endStep()-base)*node.buffer.duration/cache.count/speed)
      }
    }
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
      sceneView()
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
    function halt(reason='stop',keepArm=false){
      if(!keepArm)armed=null
      finishTake(reason)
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
      followerGain?.disconnect()
      followerGain=null
      running=false
      cue=null
      releaseView()
      follows=0
      paint()
    }
    function stop(){
      midi.pause()
      halt()
      phase=0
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
      output.connect(followerGain??context.destination)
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
      node.start(origin,buffer.duration*((position+phase)%count)/count)
      if(loop)trim(node)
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
      const position=current(when)+(cue?.prepared?cue.phase:phase)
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
      trim(incoming)
      fadeEnd=end
    }
    // A touch between external pulses may advance at most one pulse. Stalled
    // clocks cannot silently write a recording from the free-running audio.
    function clockPosition(eventTime,offset=0){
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
    function position(eventTime,offset=0){
      return running?clockPosition(eventTime,offset)+phase:null
    }
    function queue(slot,grid){
      if(!running||replay||cue?.locked)return
      const bpm=midi.selected?pulseTempo:cache.bpm
      cue=slot===null?null:boundary(clockPosition(),bpm,phase,cache.count,slot,grid,ribbon.recordingEnd())
      if(cue&&cue.at>=endStep()){
        cue=null
        notice('That launch would pass the 4,096-step recording limit.')
      }
      if(cue)cue.grid=grid
      sceneView()
    }
    // Start the target slot on the existing audio clock. The zero attack
    // and short release prevent the skipped slot's first transient leaking.
    // Worker revisions scheduled after this use the new phase as well.
    function switchAudio(event){
      const {at}=event
      const {buffer,count}=cache
      const step=buffer.duration/count/speed
      const now=context.currentTime
      const when=midi.selected?now+.003:Math.max(now,origin+(at-base)*step)
      const from=midi.selected?at:current(when)
      const node=connect(buffer,true,1), down=outputs.get(source).gain
      try{
        node.playbackRate.value=speed
        node.start(when,((from+event.phase)%count)*buffer.duration/count)
        down.setValueAtTime(1,Math.max(now,when-.002))
        down.linearRampToValueAtTime(0,when)
        source.stop(when)
      }catch(e){
        release(node)
        throw e
      }
      if(midi.selected){
        base=at
        origin=when
      }
      source=node
      trim(node)
      fadeEnd=when
      event.prepared=true
    }
    function replayAudio(at){
      const launches=replay.launches
      const horizon=at+TribePorts.replayLeadMs*cache.count/(1000*cache.buffer.duration)
      // Advance the display only for landed jumps. Audio can prepare
      // several adjacent eight-step launches in the same callback.
      let repaint=false
      while(cue&&cue.at<=at){
        phase=cue.phase
        nextLaunch++
        nextCue()
        repaint=true
      }
      // A pause longer than the reserve can span several unprepared
      // launches. Seek the currently sounding slot, skipping missed ones.
      prepared=Math.max(prepared,nextLaunch-1)
      while(launches[prepared]?.at<=horizon){
        switchAudio(replayCue(launches[prepared++]))
      }
      if(cue&&!cue.locked&&nextLaunch<prepared){
        cue.prepared=cue.locked=true
        repaint=true
      }
      if(repaint)sceneView()
    }
    function scenes(at,bpm){
      if(replay&&!midi.selected)return replayAudio(at)
      if(!cue)return
      if(!cue.locked&&cue.at-at<=guard(bpm)){
        cue.locked=true
        io.scene(cue.at,cue.phase)
        // The internal deadline is known. An external pulse can move or
        // stop, so the follower waits for the actual boundary before audio.
        if(!midi.selected)switchAudio(cue)
        sceneView()
      }
      if(at<cue.at)return
      if(midi.selected)switchAudio(cue)
      // Flush the old turn before the recording cursor changes slots.
      if(ribbon.recordingEnd())ribbon.sync(cue.at+phase)
      phase=cue.phase
      record?.land(cue)
      cue=null
      if(replay){nextLaunch++;nextCue()}
      sceneView()
    }
    function service(first){
      if(!running || midi.selected)return
      const at=first??current()
      if(ended(at))return
      try{scenes(at,cache.bpm)}
      catch{stop();notice('Scene launch stopped. Check audio access.');return}
      io.advance(at,cache.bpm,performance.now()+1000*Math.max(0,origin-context.currentTime),endStep())
      if(replay)releaseView()
      if(running)ribbon.sync(at+phase)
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
              io.start(frames(),{revise:true,phase})
              io.advance(clockPosition(),midi.selected?pulseTempo:bpm,undefined,endStep())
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
    function scenePlay(request){
      if(running)return
      if(!midi.selected)return play(0,null,false,request)
      armed=armed?null:request
      sceneView()
    }
    async function play(position,solo,overdub=false,request=null){
      if(midi.selected)return
      if(overdub)halt()
      else stop()
      if(!solo&&io.ready?.()===false){
        notice('Wait for the previous MIDI queue to finish, then press Play again.')
        return
      }
      phase=0
      const token=serial
      try{
        const ctx=unlock()
        if(ctx.state!=='running')await ctx.resume()
        if(token!==serial || midi.selected)return
        if(solo){launch(make(solo()),0,1,false);return}
        const {count,buffer}=prepare(tempo())
        beginTake(request)
        io.start(frames(),{replay,overdub})
        launch(buffer,position,count,true,io.preroll())
        service(position)
        if(!running || token!==serial)return
        timer=setInterval(service,12)
        function follow(){
          if(token!==serial || !running)return
          const at=current()
          if(ended(at))return
          show(replay?TribeScenes.cursor(replay,Math.floor(at)):
            Math.floor(at+(cue?.prepared&&at>=cue.at?cue.phase:phase))%count)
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
      if(ended(pos))return
      if(!running){
        if(io.ready?.(!!replay)===false){
          midi.pause()
          $('midiState').textContent='Previous MIDI queue active. Wait, then send Start or Continue.'
          return
        }
        beginTake(armed)
        io.start(frames(),{phase,follower:replay})
        if(replay){
          followerGain=context.createGain()
          followerGain.connect(context.destination)
        }
      }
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
      scenes(pos,target)
      if(replay){
        // A blocked page cannot service the clock watchdog. Bound the
        // free-running audio on the rendering thread as well. Renew this
        // gate on every real pulse without predicting a scene launch.
        const now=context.currentTime
        const remaining=(endStep()-pos)*15/target
        const cutoff=now+Math.min(TribeClock.timeout/1000,remaining)
        const gate=followerGain.gain
        gate.cancelScheduledValues(now)
        gate.setValueAtTime(1,now)
        gate.setValueAtTime(1,Math.max(now,cutoff-.002))
        gate.linearRampToValueAtTime(0,cutoff)
      }
      if(!replay||pulseTime-pulseStamp<2500/target){
        // A delayed pulse can keep the input alive while being too old
        // to schedule MIDI. If the output guard expired in the meantime,
        // a fresh Start or Continue must restart both paths together.
        if(io.advance(pos,target,pulseTime,endStep())===false){
          midi.pause()
          $('midiState').textContent='Clock lost · MIDI release guarded. Send Start or Continue.'
          return
        }
      }
      if(replay)releaseView()
      if(!running)return
      ribbon.sync(pos+phase)
      show(Math.floor(pos+phase)%count)
      $('midiState').textContent=(e.bpm===null?'Finding tempo':e.bpm+' BPM')+' · Position '+(Math.floor(pos)+1)
    }
    const midi=TribeClock.create({
      ports(list){
        const select=$('midiInput')
        select.replaceChildren(new Option('Internal clock',''),...list.map(p=>new Option(p.name+(p.returned?' · reconnect':''),p.id)))
        select.value=midi.selected
        select.disabled=!midi.enabled
        paint()
      },
      event(e){
        if(e.type==='tick'){
          try{pulse(e)}catch{midi.pause();$('midiState').textContent='Clock paused. Check audio access.'}
          return
        }
        const skipped=armed&&e.type==='continue'
        const release=e.type==='loss'&&replay&&io.releaseState
        if(e.type==='loss'&&replay)io.rememberLoss?.(pulseTime)
        halt(['loss','disconnect'].includes(e.type)?e.type:'stop',e.type==='start')
        if(skipped)notice('Scene take cancelled. Arm again and send MIDI Start to begin at step 1.')
        if(['start','disconnect','locate'].includes(e.type))phase=0
        if(['stop','pause','disconnect','loss'].includes(e.type))ribbon?.cancel()
        resetView()
        const labels={start:'Waiting for first clock',continue:'Waiting to continue',
          stop:'Stopped',pause:'Paused locally',loss:'Clock lost',disconnect:'Disconnected',
          locate:'Located at '+(Math.floor(e.position)+1)}
        $('midiState').textContent=labels[e.type]+(release==='pending'?' · MIDI release requested. Check held notes.':
          release==='guarded'?' · MIDI release guarded.':'')+
          (e.type==='loss'||e.type==='pause'?' · Send Start or Continue.':'')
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
    io=TribePorts.create({unlock,stop:reason=>{
      // A shared input can notify the note listener before the clock listener.
      if(reason==='disconnect'&&record?.clock==='midi')finishTake(reason)
      stop()
      resetView()
    },note:e=>ribbon?.note(e),
      cc:e=>ribbon?.cc(e),reset:()=>ribbon?.reset(),external:()=>!!midi.selected})
    window.addEventListener('pagehide',()=>{close();io.close()})
    return {play,stop,unlock,position,revise,queue,scenePlay,attach(view){ribbon=view},
      invalidate(){cancelJob();cache=null;changed=false;phase=0},
      get queued(){return !!cue||!!replay||!!armed},
      get external(){return !!midi.selected},get running(){return running}}
  }
  return {create,boundary}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeTransport
