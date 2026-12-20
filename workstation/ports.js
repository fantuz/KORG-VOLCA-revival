// Web MIDI transport is separate from MIDI files. Nothing connects on page load.
'use strict'
globalThis.LiveMidi=class LiveMidi {
  static defaultChannels(){
    return Array.from({length:14},(_,i)=>i+1)
  }
  static identity(port){
    return {id:port.id,name:port.name||'',maker:port.manufacturer||''}
  }
  static matches(port,key){
    return port?.state==='connected'&&port.id===key.id&&
      (port.name||'')===key.name&&(port.manufacturer||'')===key.maker
  }
  static validateChannels(channels){
    if(!Array.isArray(channels)||channels.length!==14||new Set(channels).size!==14||
       ![...channels].every(ch=>Number.isInteger(ch)&&ch>=1&&ch<=16))
      throw Error('Assign 14 different MIDI channels using numbers from 1 to 16.')
    return [...channels]
  }
  constructor(handlers){
    this.handlers=handlers
    this.access=this.input=this.output=null
    this.buses=[]
    this.sent=new Map()
    this.revision=0
    this.wakeCycle=0
    this.player=this.device=null
    this.cc=new Map()
    this.mode='internal'
    this.notes=false
    this.controls=false
    this.started=false
    this.channels=Object.freeze(LiveMidi.defaultChannels())
    // Reuse the file writer's controller assignments, including all ten Beats parts.
    this.timbre=new Map()
    Score.tracks.forEach((_,i)=>{
      const [ch]=MidiFile.route(i,0)
      MidiFile.controls(i,{}).slice(-3).forEach(([cc],index)=>{
        this.timbre.set(ch*128+cc,[i,['cutoff','color','decay'][index]])
      })
    })
    this.resetStats()
  }
  resetStats(){
    this.lastIn=this.lastOut=null
    this.stats={rx:0,tx:0,noteOns:0,controlChanges:0,programChanges:0,clocks:0,
      disconnects:0,errors:0,ignored:0,stale:0,panics:0,jitterMs:null}
    this.resetClock()
  }
  resetClock(){
    this.lastClock=null
    this.intervals=[]
    this.stats.jitterMs=null
  }
  clockSample(time){
    this.stats.clocks++
    if(!Number.isFinite(time)||time<0)return
    if(this.lastClock!==null){
      const dt=time-this.lastClock
      if(dt<0||dt>1000)this.resetClock()
      else{
        this.intervals.push(dt)
        if(this.intervals.length>24)this.intervals.shift()
        const n=this.intervals.length
        if(n>=2){
          const mean=this.intervals.reduce((a,b)=>a+b,0)/n
          this.stats.jitterMs=Math.sqrt(this.intervals.reduce((a,x)=>a+(x-mean)**2,0)/n)
        }
      }
    }
    this.lastClock=time
  }
  cancelAccess(){
    const request=this.request
    this.request=null
    request?.cancel()
  }
  suspend(){
    // A driver may return the very same objects after resume. Invalidate
    // even plans prepared before a sleep that have not started opening yet.
    this.wakeCycle++
    const access=this.access
    if(access)access.onstatechange=null
    this.disconnect()
    this.access=null
    if(access)this.handlers.ports?.()
  }
  async enable(ready=()=>true){
    if(!navigator.requestMIDIAccess)throw Error('Web MIDI is unavailable here. Use HTTPS in a supported browser or work with MIDI files.')
    if(this.request)throw Error('A MIDI permission request is in progress.')
    // A browser prompt can outlive sleep or a closed dialog. Detach from
    // the old request immediately and never install its delayed response.
    const request=this.request={}
    let access
    try{
      access=await new Promise((resolve,reject)=>{
        request.cancel=()=>resolve(null)
        Promise.resolve(navigator.requestMIDIAccess({sysex:false})).then(resolve,reject)
      })
      if(!access||this.request!==request||!ready())return false
    }finally{
      if(this.request===request)this.request=null
    }
    if(this.access&&this.access!==access){
      this.disconnect()
      this.access.onstatechange=null
    }
    this.access=access
    const changed=()=>{
      if(this.access===access&&access.onstatechange===changed)this.portsChanged()
    }
    access.onstatechange=changed
    this.handlers.ports?.()
    return true
  }
  portsChanged(){
    // A port can disappear and return as the same object before open()
    // settles. Latch the interruption while it is still observable.
    if(this.pending&&!this.pending.valid())this.cancelOpen()
    if(this.activeCheck&&!this.activeCheck())
      this.lost('MIDI port disconnected or changed. Check any held notes on the receiver and select the ports again.')
    this.handlers.ports?.()
  }
  plan(inputId,outputId,mode='internal',notes=false,controls=false,channels=LiveMidi.defaultChannels(),options={}){
    const routes=LiveMidi.validateChannels(channels)
    if(!['internal','follow','send'].includes(mode)||typeof notes!=='boolean'||typeof controls!=='boolean')
      throw Error('Invalid MIDI routing choices.')
    const input=inputId&&this.access?.inputs.get(inputId)
    const output=outputId&&this.access?.outputs.get(outputId)
    if((inputId&&!input)||(outputId&&!output)||input?.state==='disconnected'||output?.state==='disconnected')
      throw Error('A selected port is no longer available.')
    if(mode==='follow'&&!input)throw Error('Choose an input to follow its clock.')
    if((mode==='send'||notes||controls)&&!output)throw Error('Choose an output for transmission.')
    if(controls&&!notes)throw Error('Enable note output before adding controllers.')
    const player=input&&options.player?new MidiPlayer(options.player,this.handlers):null
    const device=options.device?MidiDevices.prepare(options.device):null
    if(device&&(!notes||controls))throw Error('Instrument profiles send notes only. Enable note output and disable Studio CCs.')
    const extra=options.extra??[]
    if(!Array.isArray(extra))throw Error('Check the list of additional outputs.')
    const rows=[{id:outputId||'',notes,clock:mode==='send',config:device,channels:routes,controls}]
    for(const row of extra){
      if(!row||!row.id||typeof row.notes!=='boolean'||typeof row.clock!=='boolean'||!(row.notes||row.clock))
        throw Error('Choose a port and enable notes or clock on each additional output.')
      if(row.clock&&mode==='follow')throw Error('Switch to internal timing before sending MIDI clock.')
      rows.push({id:row.id,notes:row.notes,clock:row.clock,channels:routes,
        config:row.notes&&row.config?MidiDevices.prepare(row.config):null,controls:false})
    }
    if(extra.length){
      const {issues}=StudioPreflight.inspect(rows)
      if(issues.length)throw Error(issues.join(' '))
    }
    // Share a single scheduled queue and emergency releases across all
    // non-overlapping rows addressed to one physical output.
    const grouped=new Map()
    for(const row of rows){
      if(!row.id)continue
      const port=this.access?.outputs.get(row.id)
      if(!port||port.state==='disconnected')throw Error('A selected port is no longer available.')
      if(!grouped.has(port))grouped.set(port,{port,rows:[],clock:false,started:false,sent:new Map(),cc:new Map()})
      const bus=grouped.get(port)
      if(row.clock)bus.clock=true
      if(row.notes)bus.rows.push(row)
    }
    const buses=[...grouped.values()]
    const selected=[input,...grouped.keys()].map((port,i)=>{
      if(!port)return null
      const key=LiveMidi.identity(port)
      const matches=()=>LiveMidi.matches(port,key)&&(!port.type||port.type===(i?'output':'input'))&&
        (i?this.access?.outputs:this.access?.inputs)?.get(key.id)===port
      if(i)buses[i-1].available=matches
      return matches
    })
    const cycle=this.wakeCycle
    const available=()=>cycle===this.wakeCycle&&selected.every(check=>!check||check())
    return {input:input||null,output:buses[0]?.port||null,buses,available,mode:buses.some(b=>b.clock)?'send':mode,
      notes:buses.some(b=>b.rows.length),controls,routes,player,device}
  }
  connect(...args){this.install(this.plan(...args))}
  cancelOpen(){
    this.pending?.cancel()
  }
  // Stage explicit port opens before replacing the working route. A disconnect,
  // late permission result or hotplug during open must never arm a stale route.
  async arm(plan,ready=()=>true,timeout=8000){
    if(this.opening)throw Error('Wait for the port check to finish.')
    const token=this.revision
    this.opening=true
    const {input,buses}=plan
    const outputs=buses.map(b=>b.port)
    const active=port=>port===this.input||this.buses.some(b=>b.port===port)
    const staged=[],opened=[]
    let cancelled=false,abort
    const changed=()=>Error('MIDI route changed. Check the ports and apply again.')
    const valid=()=>!cancelled&&token===this.revision&&ready()&&plan.available()&&
      opened.every(port=>!port.connection||port.connection==='open')
    this.pending={staged,valid,cancel:()=>{cancelled=true;abort?.(changed())}}
    try{
      for(const port of [input,...outputs]){
        if(!valid())throw changed()
        if(!port||active(port))continue
        staged.push(port)
        if(port.open){
          let timer
          try{
            await new Promise((resolve,reject)=>{
              abort=reject
              timer=setTimeout(()=>reject(Error('MIDI port did not respond. Reconnect it and try again.')),timeout)
              Promise.resolve(port.open()).then(()=>{
                // Web MIDI cannot abort an outstanding native open. Close it
                // again on late success unless a newer route now owns it.
                if(!active(port)&&!this.pending?.staged.includes(port)&&port.connection!=='closed')this.closePort(port)
                resolve()
              },reject)
            })
          }finally{clearTimeout(timer);abort=null}
        }
        if(port.connection&&port.connection!=='open')throw Error('The MIDI port did not open. Check the device.')
        opened.push(port)
      }
      if(!valid())throw changed()
      this.pending=null
      this.install(plan)
    }finally{
      this.pending=null
      this.opening=false
      for(const port of staged)if(!active(port))this.closePort(port)
    }
  }
  install({input,output,buses,mode,notes,controls,routes,player,device,available,afterWake}){
    if(!this.disconnect([input,...buses.map(bus=>bus.port)]))throw Error('Could not release the previous MIDI route. Check the receiver.')
    const opened=[input,...buses.map(b=>b.port)].filter(port=>port?.connection==='open')
    this.activeCheck=()=>available()&&opened.every(port=>port.connection==='open')
    for(const bus of buses)bus.opened=opened.includes(bus.port)
    this.buses=buses
    this.sent=buses[0]?.sent??new Map()
    this.cc=buses[0]?.cc??new Map()
    this.player=player;this.device=device
    this.channels=Object.freeze(routes)
    this.resetClock()
    this.mode=mode
    this.input=input||null;this.output=output||null
    this.notes=notes;this.controls=controls
    if(input){
      // A manual replacement or clock change forgets the shortcut, but it
      // must not let an older Start, note or controller into the new route.
      const armedAt=this.wakeCycle||afterWake?performance.now():null
      const message=e=>{
        if(this.input!==input||input.onmidimessage!==message)return
        if(armedAt!==null&&(!Number.isFinite(e.timeStamp)||e.timeStamp<armedAt)){
          this.stats.ignored++
          this.stats.stale++
          return
        }
        // An input event can beat the driver's state-change notification.
        if(!this.activeCheck()){this.portsChanged();return}
        this.receive(e.data,e.timeStamp)
      }
      input.onmidimessage=message
    }
  }
  receive(data,time){
    // A queued packet can arrive before the wake timer. Do not overdub it.
    if(this.handlers.beforeInput?.()===false)return
    this.stats.rx++
    if(!data||data.length<1||data.length>3||!Number.isInteger(data[0])){
      this.stats.ignored++
      return
    }
    const [cmd,n,v]=data
    const valid=x=>Number.isInteger(x)&&x>=0&&x<128
    const three=data.length===3&&valid(n)&&valid(v)
    const channel=this.channels.indexOf((cmd&15)+1)
    if(cmd>=0x80&&cmd<0xf0&&(three||data.length===2&&valid(n)))this.lastIn=[...data]
    // A dedicated recording arm owns its selected lane only. Respect the
    // active keyboard filter and keep Bridge expression on its existing path.
    const filter=this.player?.options
    if(three&&cmd>=0xb0&&cmd<0xc0&&channel>=0&&filter?.mode!=='bridge'&&
        (!filter?.channel||filter.channel===(cmd&15)+1)&&
        this.handlers.automation?.(channel+1,n,v,time)){
      this.stats.controlChanges++
      return
    }
    if(this.player&&cmd>=0x80&&cmd<0xf0&&(three||cmd>>4===12&&data.length===2&&valid(n))){
      const consumed=this.player.play(cmd,n,v,time,channel)
      if(consumed!==null){
        if(!consumed)this.stats.ignored++
        else if(cmd>>4===9&&v)this.stats.noteOns++
        else if(cmd>>4===11)this.stats.controlChanges++
        return
      }
    }
    if(channel!==-1&&cmd>=0x80&&cmd<0xa0&&three){
      if(cmd<0x90||!v)this.handlers.release?.(channel,n,time)
      else{
        this.stats.noteOns++
        this.handlers.note?.(channel,n,v,time)
      }
      return
    }
    if(channel!==-1&&cmd>=0xb0&&cmd<0xc0&&three){
      const target=this.timbre.get(channel*128+n)
      if(target){
        this.stats.controlChanges++
        this.handlers.control?.(channel,n,v,time,...target)
        return
      }
    }
    if(channel!==-1&&cmd>=0xc0&&cmd<0xd0&&data.length===2&&valid(n)){
      this.stats.programChanges++
      this.handlers.program?.(channel,n)
      return
    }
    if(data.length===1&&[0xfa,0xfb,0xfc,0xf8].includes(cmd)){
      if(cmd===0xf8)this.clockSample(time)
      else this.resetClock()
      if(this.mode==='follow')this.handlers.transport?.(cmd,time)
      return
    }
    if(this.mode==='follow'&&cmd===0xf2&&three){
      this.handlers.transport?.(cmd,time,n+(v<<7))
      return
    }
    this.stats.ignored++
  }
  connected(bus){
    // Sending even an immediate release can implicitly reopen a closed
    // Web MIDI output. Only send to the original, still-open destination.
    return bus.available()&&(!bus.opened||bus.port.connection==='open')
  }
  send(bytes,t,bus=this.buses[0]){
    if(!bus||!this.output)return false
    if(!this.connected(bus)){
      this.lost('MIDI output disconnected or changed. Check the receiver for held notes.')
      return false
    }
    try{
      bus.port.send(bytes,t)
      if(bytes[0]<0xf0)this.lastOut=bytes
      this.stats.tx++
      return true
    }catch{
      this.stats.errors++
      this.lost('MIDI send failed. Output disarmed. Check the receiver for held notes.')
      return false
    }
  }
  lost(message){
    const following=this.mode==='follow'
    this.stats.disconnects++
    this.disconnect()
    this.handlers.lost?.(message,following)
  }
  // The output queue is timestamped in performance milliseconds, not context seconds.
  start(resume,time){
    for(const bus of this.buses)if(bus.clock){
      if(!this.send([resume?0xfb:0xfa],time,bus))return
      bus.started=this.started=true
    }
  }
  tick(at,stepMs){
    if(this.mode==='send'&&this.started)
      for(let j=0;j<6;j++){
        const delta=typeof stepMs==='function'?stepMs(j*4):stepMs*j/6
        for(const bus of this.buses)if(bus.started&&!this.send([0xf8],at+delta,bus))return
      }
  }
  hit(i,event,mix,at,tickMs){
    if(!this.output||!this.notes)return
    for(const bus of this.buses)for(const row of bus.rows){
      if(!this.output)return
      this.hitRoute(bus,row,i,event,mix,at,tickMs)
    }
  }
  hitRoute(bus,row,i,event,mix,at,tickMs){
    let ch,note,velocity
    if(row.config){
      const target=MidiDevices.route(row.config,i,event)
      if(!target)return
      ;[ch,note,velocity]=target
    }else{
      const [logical,pitch]=MidiFile.route(i,event.note)
      ch=this.channels[logical]-1;note=pitch;velocity=event.velocity
    }
    const elapsed=typeof tickMs==='function'?tickMs:n=>n*tickMs
    const t=at+elapsed(event.offset)
    if(row.controls){
      for(const [number,value] of MidiFile.controls(i,{...mix,cutoff:event.cutoff??mix.cutoff})){
        if(this.handlers.automated?.(ch+1,number))continue
        const id=ch*128+number
        if(bus.cc.get(id)!==value){
          if(!this.send([0xb0|ch,number,value],t,bus))return
          bus.cc.set(id,value)
        }
      }
    }
    const end=at+elapsed(event.offset+event.gate)
    if(!this.send([0x90|ch,note,velocity],t,bus))return
    // Track immediately: even a failing scheduled Note Off needs an emergency release.
    const key=ch*128+note
    bus.sent.set(key,Math.max(bus.sent.get(key)??0,end))
    this.send([0x80|ch,note,0],end,bus)
  }
  drain(stopClock,interrupted=false){
    // Cancel scheduled attacks before issuing immediate releases. Do not clear
    // twice on Stop followed by disconnect or discard the new releases.
    let ok=true
    for(const bus of this.buses){
      const out=bus.port
      if(!bus.sent.size&&!bus.cc.size&&!bus.started)continue
      try{out.clear()}catch{this.stats.errors++;ok=false}
      const immediate=bytes=>{
        if(!this.connected(bus)){ok=false;return}
        try{out.send(bytes);this.stats.tx++}
        catch{this.stats.errors++;ok=false}
      }
      const now=performance.now()
      for(const [key,end] of bus.sent)if(interrupted||end>=now-100)immediate([0x80|(key>>7),key&127,0])
      if(stopClock&&bus.started)immediate([0xfc])
      bus.sent.clear();bus.cc.clear()
      if(stopClock)bus.started=false
    }
    if(stopClock)this.started=false
    return ok
  }
  silence(stopClock=true,interrupted=false){
    if(!this.drain(stopClock,interrupted))this.lost('MIDI queue or note release failed. Check the receiver.')
  }
  panic(){
    this.stats.panics++
    this.handlers.disarm?.()
    this.player?.clear()
    this.silence()
  }
  closePort(port){
    try{port?.close?.()?.catch(()=>{this.stats.errors++})}
    catch{this.stats.errors++}
  }
  disconnect(keep=[]){
    this.cancelAccess()
    this.cancelOpen()
    const {input,buses}=this
    if(input)input.onmidimessage=null
    this.activeCheck=null
    this.handlers.disarm?.()
    this.revision++
    const ok=this.drain(true)
    this.input=this.output=null
    this.buses=[]
    this.player=this.device=null
    this.lastIn=this.lastOut=null
    this.mode='internal'
    this.notes=this.controls=false
    for(const port of [input,...buses.map(bus=>bus.port)])if(!ok||!keep.includes(port))this.closePort(port)
    return ok
  }
}
