// Optional MIDI monitoring, sequencer and clock output. No MIDI thru.
'use strict'
globalThis.TribePorts=(()=>{
  const {device}=globalThis.TribeClock??require('./clock.js')
  const drums=[['kick',36],['snare',38],['hat',42]]
  const controls=[1,7,11,74]
  const offsetMs=value=>Math.max(-50,Math.min(100,Math.round(Number(value)||0)))

  // Channel numbers here and in the controls are one-based. Channel ten is
  // reserved for Beats in Studio's default mapping.
  function routes(a,b,includeDrums) {
    const lanes=[]
    for(const unit of ['a','b']){
      const channel=unit==='a'?a:b
      if(channel)lanes.push({unit,part:'synth',channel})
      if(includeDrums)drums.forEach(([part,key],i)=>{
        lanes.push({unit,part,key,channel:(unit==='a'?6:11)+i})
      })
    }
    if(new Set(lanes.map(l=>l.channel)).size!==lanes.length)
      throw Error('Use a different channel for each synth and drum lane.')
    return lanes
  }

  function monitor(note,now,cc) {
    const held=new Map(), wheels=new Map()
    function release(channel){
      if(channel)wheels.delete(channel)
      else wheels.clear()
      for(const [key,e] of held)if(!channel||channel===e.channel){
        held.delete(key)
        note({...e,time:now(),velocity:0})
      }
    }
    function receive({data,timeStamp},lanes){
      if(data?.length===1&&data[0]===255)return release()
      if(data?.length!==3)return
      const [status,pitch,value]=data, channel=(status&15)+1, kind=status>>4
      if(!Number.isInteger(pitch)||pitch<0||pitch>127||!Number.isInteger(value)||value<0||value>127)return
      if(kind===11&&(pitch===120||pitch===123))return release(channel)
      const lane=lanes.find(l=>l.channel===channel)
      if(!lane)return
      const time=Number.isFinite(timeStamp)?timeStamp:now()
      if(lane.part==='synth'&&kind===11&&controls.includes(pitch)){
        cc?.({unit:lane.unit,cc:pitch,value,time})
        return
      }
      if(lane.part==='synth' && (kind===14||kind===11&&pitch===121)){
        const bend=kind===14?Math.round(((value*128+pitch)-8192)*200/8192):0
        wheels.set(channel,bend)
        for(const e of held.values())if(e.channel===channel)note({...e,bend,time,move:true})
        return
      }
      if(kind!==8&&kind!==9 || lane.key!==undefined&&lane.key!==pitch)return
      const key=128*channel+pitch, velocity=kind===9?value:0
      const e={...lane,pitch,velocity,time,bend:wheels.get(channel)||0}
      if(velocity)held.set(key,e)
      else if(!held.delete(key))return
      note(e)
    }
    return {receive,release}
  }

  // Compile once per performance, using the same 24 ticks per step as Flux.
  // A hardware receiver's bend range is left untouched. Assume +/-2 semitones
  // and re-anchor wider slides to the nearest key instead of sending RPNs.
  function sequence(frames,lanes,includeCC=false) {
    const first=frames[0].index, length=(frames.at(-1).index-first+1)*24
    const events=[]
    function emit(at,...data){
      const e={at,data}
      events.push(e)
      return e
    }
    for(const {unit,part,key,channel} of lanes){
      const ch=channel-1
      let off, center, wheel=8192
      for(const frame of frames){
        if(frame.unit!==unit)continue
        const start=(frame.index-first)*24
        if(part!=='synth'){
          for(const hit of frame.hits)if(hit.part===part){
            emit(start+hit.tick,144+ch,key,hit.level)
            emit(start+hit.tick+1,128+ch,key,0)
          }
          continue
        }
        if(includeCC)for(const {tick,cc,value} of frame.controls||[]){
          if(controls.includes(cc)&&Number.isInteger(value)&&value>=0&&value<=127&&
              Number.isInteger(tick)&&tick>=0&&tick<24)emit(start+tick,176+ch,cc,value)
        }
        if(!frame.volume)continue
        for(const {tick,pitch,gate,tie,flux} of frame.notes){
          const at=start+tick, end=at+gate
          if(tie&&off?.at===at&&Math.abs(pitch-off.data[1])<=2){
            off.at=end
            if(center)center.at=end
          }else{
            const anchor=Math.round(pitch)
            const velocity=Math.max(1,Math.round(frame.volume*(tick&&!flux?86:96)/127))
            emit(at,144+ch,anchor,velocity)
            off=emit(end,128+ch,anchor,0)
            center=null
            wheel=8192
          }
          const value=Math.min(16383,8192+Math.round((pitch-off.data[1])*4096))
          if(value!==wheel){
            emit(at,224+ch,value&127,value>>7)
            center??=emit(end,224+ch,0,64)
            wheel=value
          }
        }
      }
    }
    // At an equal timestamp release, apply automation, retune, then attack.
    const order={8:0,11:1,14:2,9:3}
    events.sort((a,b)=>a.at-b.at||order[a.data[0]>>4]-order[b.data[0]>>4])
    return {events,length}
  }

  const connected=port=>port&&port.state!=='disconnected'&&port.connection!=='closed'
  function player(port,{events,length},now,{clock=false,offset=0,resume=false}={}) {
    const shift=offsetMs(offset)
    let cycle=0, next=0, previous, lastStamp=0, through, pending
    let nextPulse, started=false, anchor, tempo
    const releases=new Map(), wheels=new Set()
    function send(data,time){
      const [status,key]=data, ch=status&15, id=128*ch+key
      if(status>>4===8&&!releases.has(id))return
      if(status>>4===14&&key===0&&data[2]===64&&!wheels.has(ch))return
      lastStamp=Math.max(lastStamp,time)
      port.send(data,lastStamp)
      if(status>>4===9)releases.set(id,Infinity)
      if(status>>4===8)releases.set(id,lastStamp)
      if(status>>4===14)wheels.add(ch)
    }
    function stop(){
      // Clearing the queue can remove a pending note-off. Release every key
      // whose off might still be pending, including notes from the last loop.
      if(connected(port)){
        const time=now()
        try{port.clear()}catch{}
        if(started)try{port.send([0xfc])}catch{}
        for(const [id,end] of releases)if(end>=time){
          try{port.send([128+(id>>7),id&127,0])}catch{}
        }
        for(const ch of wheels)try{port.send([224+ch,0,64])}catch{}
      }
      releases.clear()
      wheels.clear()
      previous=undefined
      started=false
      lastStamp=0
    }
    function seek(position,time){
      cycle=Math.floor(position/length)*length
      next=0
      // Chase a gate already open at a locate or after a stall. Never replay
      // the intervening attacks or the previous loop's ending note-offs.
      const notes=new Map(), bends=new Map(), settings=new Map()
      const key=data=>data[0]*128+data[1]
      // Preserve automation from the preceding turn if this turn has no
      // earlier value yet. A fresh start at zero does not inherit the tail.
      if(cycle)for(const {data} of events)if(data[0]>>4===11)settings.set(key(data),data)
      while(next<events.length&&cycle+events[next].at<position){
        const {data}=events[next++], kind=data[0]>>4, ch=data[0]&15
        if(kind===9)notes.set(ch,data)
        if(kind===8)notes.delete(ch)
        if(kind===14)bends.set(ch,data)
        if(kind===11)settings.set(key(data),data)
      }
      // A gate ending exactly at the locate point is already silent. Do not
      // briefly retrigger the old key before starting the next one.
      for(let i=next;i<events.length&&cycle+events[i].at===position;i++){
        const status=events[i].data[0]
        if(status>>4===8)notes.delete(status&15)
        if(status>>4===11)settings.delete(key(events[i].data))
      }
      for(const data of settings.values())send(data,time)
      for(const [ch,data] of notes){
        if(bends.has(ch))send(bends.get(ch),time)
        send(data,time)
      }
    }
    function advance(position,bpm,time=now()){
      if(!connected(port))return
      if(!Number.isFinite(position)||position<0||!(bpm>=40&&bpm<=240)||!Number.isFinite(time))return
      const tick=position*24, ms=625/bpm, wall=now()
      const observed=time+shift-tick*ms
      // AudioContext advances in blocks. Follow its slow drift without
      // imprinting each poll's block quantization on a steady clock.
      if(clock&&previous!==undefined&&tick>=previous&&bpm===tempo&&Math.abs(observed-anchor)<10)
        anchor+=(observed-anchor)/16
      else anchor=observed
      tempo=bpm
      const due=at=>anchor+at*ms
      const when=at=>Math.max(wall,due(at))
      // Never compress a backlog of missed clocks into a burst. After a
      // stall or locate, rejoin on a complete sixteenth (SPP resolution).
      if(tick<previous||tick-previous>24||started&&wall-due(nextPulse)>=4*ms)stop()
      function pulses(until){
        if(!clock)return
        while(nextPulse<=until){
          let stamp=when(nextPulse)
          if(!started){
            // MIDI 1.0 recommends at least 1 ms before the first F8.
            // Normally this fits inside the audio engine's 5 ms lead.
            if(nextPulse===0&&!resume)send([0xfa],Math.max(wall,stamp-1))
            else{
              // A long-running loop may exceed the 14-bit song pointer.
              const step=nextPulse/24
              const spp=step<=16383?step:step%(length/24)
              send([0xf2,spp&127,spp>>7],Math.max(wall,stamp-2))
              send([0xfb],Math.max(lastStamp+1,stamp-1))
            }
            stamp=Math.max(lastStamp+1,stamp)
            started=true
          }
          send([0xf8],stamp)
          nextPulse+=4 // 96 timeline ticks / 24 MIDI clocks per quarter
        }
      }
      // Negative compensation needs extra lead. A first internal launch
      // delays audio by that amount. External timestamps clamp to now.
      let until=tick+Math.max(4,25/ms)+Math.max(0,-shift/ms)
      if(previous===undefined||pending){
        if(pending){
          events=pending.events
          length=pending.length
          pending=null
        }
        let at=tick
        if(previous===undefined){
          nextPulse=Math.ceil(tick/24)*24
          pulses(at)
        }else{
          // Switch a live edit just beyond what Web MIDI already owns.
          // Clearing that queue would also cancel the outgoing clock.
          at=Math.max(tick,Math.floor(through)+1)
          until=Math.max(until,at)
          pulses(at)
          for(const [id,end] of releases)if(end===Infinity)
            send([128+(id>>7),id&127,0],when(at))
          for(const ch of wheels)send([224+ch,0,64],when(at))
        }
        seek(at,when(at))
      }
      previous=tick
      through=until
      while(events.length){
        if(next===events.length){next=0;cycle+=length}
        const {at,data}=events[next], absolute=cycle+at
        if(absolute>until)break
        pulses(absolute)
        send(data,when(absolute))
        next++
      }
      pulses(until)
    }
    return {advance,stop,clock,revise(plan){pending=plan}}
  }

  function create({unlock,stop,note,cc,reset,external=()=>false},browser=globalThis) {
    const $=id=>browser.document.getElementById(id)
    const now=()=>browser.performance.now()
    const status=text=>{$('portState').textContent=text}
    const clock=$('outClock'), delay=$('outOffset'), inCC=$('inCC'), outCC=$('outCC')
    clock.checked=inCC.checked=outCC.checked=false
    const input=monitor(note,now,e=>{if(inCC.checked)cc?.(e)})
    let playback
    function silence(){
      input.release()
      playback?.stop()
      playback=null
    }
    function clockChanged(){
      const follows=external(), available=connected(out.link.port)
      clock.disabled=follows||!available
      if(clock.disabled){
        clock.checked=false
        if(playback?.clock)silence()
      }
      $('clockOutState').textContent=follows?
        'Clock out blocked while following external clock. Use Internal to avoid feedback.':
        !available?'Select a MIDI output to send clock.':
        clock.checked?'Clock out armed · 24 PPQN · Start or Continue on Play.':'Clock out off.'
    }
    function bind(type,prefix,buttonId,selectId){
      const button=$(buttonId), select=$(selectId), initial=button.textContent
      const a=$(prefix+'A'), b=$(prefix+'B'), kit=$(prefix+'Drums')
      for(const [field,channel] of [[a,5],[b,9]]){
        field.replaceChildren(...Array.from({length:17},(_,i)=>new browser.Option(i||'Off',i)))
        field.value=channel
      }
      let lanes=[], requesting=false
      function configure(){
        lanes=[]
        try{lanes=routes(+a.value,+b.value,kit.checked)}
        catch(error){status('MIDI '+type+' muted. '+error.message);return}
        status('MIDI '+type+' · '+lanes.length+' active lanes.')
      }
      configure()
      for(const field of [a,b,kit])field.onchange=()=>{
        stop()
        silence()
        if(type==='input')reset?.()
        configure()
      }
      const link=device(type,{
        ports(list){
          select.replaceChildren(new browser.Option('No '+type,''),
            ...list.map(p=>new browser.Option(p.name,p.id)))
          select.value=link.pending?.id||''
          select.disabled=!link.enabled
        },
        receive:type==='input'?e=>input.receive(e,lanes):null,
        detach(lost){
          silence()
          if(type==='input'){
            inCC.checked=false
            reset?.()
          }else{
            outCC.checked=false
            clockChanged()
          }
          if(lost){
            stop()
            status('MIDI '+type+' disconnected. Select it again to resume.')
          }
        }
      },browser)
      function close(){
        requesting=false
        link.close()
        button.textContent=initial
      }
      button.onclick=async()=>{
        if(requesting||link.enabled){
          stop()
          close()
          status('MIDI '+type+' closed.')
          return
        }
        requesting=true
        button.textContent='Cancel'
        try{
          if(type==='input')unlock()
          if(!await link.enable())return
          requesting=false
          button.textContent='Close note '+type
          status(select.options.length>1?'Choose a note '+type+'.':'No MIDI '+type+' available.')
        }catch(error){close();status(error.message)}
      }
      select.onchange=async()=>{
        const id=select.value, name=select.selectedOptions[0]?.textContent.trim().toLowerCase()
        stop()
        silence()
        try{
          const other=(type==='input'?out:incoming).link.pending
          if(id&&other&&(id===other.id||name===other.name?.trim().toLowerCase())){
            await link.select('')
            status('Choose separate note input and output devices to avoid echoes.')
          }else{
            if(id&&type==='input')unlock()
            if(!await link.select(id))return
            if(!id)status('No note '+type+'.')
            else configure()
          }
        }catch(error){status(error.message)}
        select.value=link.selected
        clockChanged()
      }
      return {link,close,get lanes(){return lanes}}
    }
    const incoming=bind('input','in','notesConnect','notesInput')
    const out=bind('output','out','outConnect','notesOutput')
    status('No note devices selected.')
    clockChanged()
    for(const field of [clock,delay,inCC,outCC])field.onchange=()=>{
      stop()
      silence()
      delay.value=offsetMs(delay.value)
      if(field===inCC&&!inCC.checked)reset?.()
      clockChanged()
    }
    $('panic').onclick=()=>{
      stop()
      silence()
      const port=out.link.port
      if(connected(port))for(const {channel} of out.lanes){
        try{port.send([175+channel,123,0])}catch{}
      }
      status('Stopped. Local notes released.'+(connected(port)?' All Notes Off requested on routed channels.':''))
    }
    function preroll(){
      if(!connected(out.link.port)||external()||!clock.checked&&!out.lanes.length)return 0
      return Math.max(0,-offsetMs(delay.value))/1000
    }
    function start(frames,{resume=false,revise=false}={}){
      clockChanged()
      const port=out.link.port, emitClock=clock.checked&&!clock.disabled
      const plan=connected(port)&&frames.length&&(out.lanes.length||emitClock)?
        sequence(frames,out.lanes,outCC.checked):null
      if(revise&&playback?.clock&&emitClock&&plan){
        playback.revise(plan)
        return
      }
      playback?.stop()
      playback=plan?player(port,plan,now,{clock:emitClock,resume,offset:delay.value}):null
    }
    function advance(position,bpm,time){
      if(playback?.clock&&external())clockChanged()
      try{playback?.advance(position,bpm,time)}
      catch{
        silence()
        out.close()
        stop()
        status('MIDI output failed. Check your device and select it again.')
      }
    }
    function close(){
      silence()
      incoming.close()
      out.close()
      status('No note devices selected.')
    }
    return {start,advance,stop:silence,close,clockChanged,preroll}
  }
  return {create,routes,monitor,sequence,player}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribePorts
