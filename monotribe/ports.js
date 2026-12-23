// Optional MIDI note monitoring and performance output. No MIDI thru.
'use strict'
globalThis.TribePorts=(()=>{
  const {device}=globalThis.TribeClock??require('./clock.js')
  const drums=[['kick',36],['snare',38],['hat',42]]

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

  function monitor(note,now) {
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
      if(pitch>127||value>127)return
      if(kind===11&&(pitch===120||pitch===123))return release(channel)
      const lane=lanes.find(l=>l.channel===channel)
      if(!lane)return
      const time=Number.isFinite(timeStamp)?timeStamp:now()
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
  function sequence(frames,lanes) {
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
    // At an equal timestamp release the old key, retune, then reattack.
    const order={8:0,14:1,9:2}
    events.sort((a,b)=>a.at-b.at||order[a.data[0]>>4]-order[b.data[0]>>4])
    return {events,length}
  }

  const connected=port=>port&&port.state!=='disconnected'&&port.connection!=='closed'
  function player(port,{events,length},now) {
    let cycle=0, next=0, previous, lastStamp=0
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
        for(const [id,end] of releases)if(end>=time){
          try{port.send([128+(id>>7),id&127,0])}catch{}
        }
        for(const ch of wheels)try{port.send([224+ch,0,64])}catch{}
      }
      releases.clear()
      wheels.clear()
      previous=undefined
      lastStamp=0
    }
    function seek(position,time){
      cycle=Math.floor(position/length)*length
      next=0
      // Chase a gate already open at a locate or after a stall. Never replay
      // the intervening attacks or the previous loop's ending note-offs.
      const notes=new Map(), bends=new Map()
      while(next<events.length&&cycle+events[next].at<position){
        const {data}=events[next++], kind=data[0]>>4, ch=data[0]&15
        if(kind===9)notes.set(ch,data)
        if(kind===8)notes.delete(ch)
        if(kind===14)bends.set(ch,data)
      }
      // A gate ending exactly at the locate point is already silent. Do not
      // briefly retrigger the old key before starting the next one.
      for(let i=next;i<events.length&&cycle+events[i].at===position;i++){
        const status=events[i].data[0]
        if(status>>4===8)notes.delete(status&15)
      }
      for(const [ch,data] of notes){
        if(bends.has(ch))send(bends.get(ch),time)
        send(data,time)
      }
    }
    function advance(position,bpm,time=now()){
      if(!events.length||!connected(port))return
      if(!Number.isFinite(position)||position<0||!(bpm>=40&&bpm<=240)||!Number.isFinite(time))return
      const tick=position*24, ms=625/bpm
      if(tick<previous||tick-previous>24)stop()
      if(previous===undefined)seek(tick,time)
      previous=tick
      // Cover one clock interval (four Flux ticks) or two internal polls.
      // An event cursor prevents double-firing across overlapping windows.
      const until=tick+Math.max(4,25/ms)
      for(;;){
        if(next===events.length){next=0;cycle+=length}
        const {at,data}=events[next], absolute=cycle+at
        if(absolute>until)break
        send(data,time+Math.max(0,absolute-tick)*ms)
        next++
      }
    }
    return {advance,stop}
  }

  function create({unlock,stop,note},browser=globalThis) {
    const $=id=>browser.document.getElementById(id)
    const now=()=>browser.performance.now()
    const status=text=>{$('portState').textContent=text}
    const input=monitor(note,now)
    let playback
    function silence(){
      input.release()
      playback?.stop()
      playback=null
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
      }
      return {link,close,get lanes(){return lanes}}
    }
    const incoming=bind('input','in','notesConnect','notesInput')
    const out=bind('output','out','outConnect','notesOutput')
    status('No note devices selected.')
    $('panic').onclick=()=>{
      stop()
      silence()
      const port=out.link.port
      if(connected(port))for(const {channel} of out.lanes){
        try{port.send([175+channel,123,0])}catch{}
      }
      status('Stopped. Local notes released.'+(connected(port)?' All Notes Off requested on routed channels.':''))
    }
    function start(frames){
      playback?.stop()
      playback=null
      const port=out.link.port
      if(connected(port)&&frames.length&&out.lanes.length)
        playback=player(port,sequence(frames,out.lanes),now)
    }
    function advance(position,bpm,time){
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
    return {start,advance,stop:silence,close}
  }
  return {create,routes,monitor,sequence,player}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribePorts
