// Web MIDI transport is separate from MIDI files. Nothing connects on page load.
'use strict'
globalThis.LiveMidi=class LiveMidi {
  static defaultChannels(){
    return Array.from({length:14},(_,i)=>i+1)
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
    this.sent=new Map()
    this.revision=0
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
      disconnects:0,errors:0,ignored:0,panics:0,jitterMs:null}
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
  async enable(){
    if(!navigator.requestMIDIAccess)throw Error('Web MIDI is unavailable here. Use HTTPS in a supported browser or work with MIDI files.')
    const access=await navigator.requestMIDIAccess({sysex:false})
    if(this.access&&this.access!==access){
      this.disconnect()
      this.access.onstatechange=null
    }
    this.access=access
    this.access.onstatechange=()=>{
      if(this.access!==access)return
      const gone=(port,list)=>port&&(port.state==='disconnected'||list.get(port.id)!==port)
      if(gone(this.input,access.inputs)||gone(this.output,access.outputs))
        this.lost('MIDI port disconnected. Check any held notes on the receiver and select the ports again.')
      this.handlers.ports?.()
    }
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
    return {input:input||null,output:output||null,mode,notes,controls,routes,player,device}
  }
  connect(...args){this.install(this.plan(...args))}
  // Stage explicit port opens before replacing the working route. A disconnect,
  // late permission result or hotplug during open must never arm a stale route.
  async arm(plan,ready=()=>true,timeout=8000){
    if(this.opening)throw Error('Wait for the port check to finish.')
    const token=this.revision
    this.opening=true
    const {input,output}=plan
    const valid=()=>token===this.revision&&ready()&&
      (!input||this.access?.inputs.get(input.id)===input&&input.state==='connected')&&
      (!output||this.access?.outputs.get(output.id)===output&&output.state==='connected')
    const staged=[]
    try{
      for(const port of [input,output]){
        if(!valid())throw Error('MIDI route changed. Check the ports and apply again.')
        if(!port||port===this.input||port===this.output)continue
        staged.push(port)
        if(port.open){
          let timer
          const deadline=new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(Error('MIDI port did not respond. Reconnect it and try again.')),timeout)
          })
          try{await Promise.race([port.open(),deadline])}
          finally{clearTimeout(timer)}
        }
        if(port.connection&&port.connection!=='open')throw Error('The MIDI port did not open. Check the device.')
      }
      if(!valid())throw Error('MIDI route changed. Check the ports and apply again.')
      this.install(plan)
    }finally{
      this.opening=false
      for(const port of staged)if(port!==this.input&&port!==this.output)this.closePort(port)
    }
  }
  install({input,output,mode,notes,controls,routes,player,device}){
    if(!this.disconnect([input,output]))throw Error('Could not release the previous MIDI route. Check the receiver.')
    this.player=player;this.device=device
    this.channels=Object.freeze(routes)
    this.resetClock()
    this.mode=mode
    this.input=input||null;this.output=output||null
    this.notes=notes;this.controls=controls
    if(input){
      const message=e=>{
        if(this.input===input&&input.onmidimessage===message)this.receive(e.data,e.timeStamp)
      }
      input.onmidimessage=message
    }
  }
  receive(data,time){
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
  send(bytes,t){
    if(!this.output)return false
    if(this.output.state==='disconnected'){
      this.lost('MIDI output disconnected. Check the receiver for held notes.')
      return false
    }
    try{
      this.output.send(bytes,t)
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
    if(this.mode==='send'){
      this.started=this.send([resume?0xfb:0xfa],time)
    }
  }
  tick(at,stepMs){
    if(this.mode==='send'&&this.started)
      for(let j=0;j<6;j++){
        const delta=typeof stepMs==='function'?stepMs(j*4):stepMs*j/6
        if(!this.send([0xf8],at+delta))break
      }
  }
  hit(i,event,mix,at,tickMs){
    if(!this.output||!this.notes)return
    let ch,note,velocity
    if(this.device){
      const target=MidiDevices.route(this.device,i,event)
      if(!target)return
      ;[ch,note,velocity]=target
    }else{
      const [logical,pitch]=MidiFile.route(i,event.note)
      ch=this.channels[logical]-1;note=pitch;velocity=event.velocity
    }
    const elapsed=typeof tickMs==='function'?tickMs:n=>n*tickMs
    const t=at+elapsed(event.offset)
    if(this.controls){
      for(const [number,value] of MidiFile.controls(i,{...mix,cutoff:event.cutoff??mix.cutoff})){
        const id=ch*128+number
        if(this.cc.get(id)!==value){
          if(!this.send([0xb0|ch,number,value],t))return
          this.cc.set(id,value)
        }
      }
    }
    const end=at+elapsed(event.offset+event.gate)
    if(!this.send([0x90|ch,note,velocity],t))return
    // Track immediately: even a failing scheduled Note Off needs an emergency release.
    const key=ch*128+note
    this.sent.set(key,Math.max(this.sent.get(key)??0,end))
    this.send([0x80|ch,note,0],end)
  }
  drain(stopClock){
    // Cancel scheduled attacks before issuing immediate releases. Do not clear
    // twice on Stop followed by disconnect or discard the new releases.
    const out=this.output
    let ok=true
    if(out&&(this.sent.size||this.cc.size||this.started)){
      try{out.clear()}catch{this.stats.errors++;ok=false}
      const immediate=bytes=>{
        if(out.state==='disconnected'){ok=false;return}
        try{out.send(bytes);this.stats.tx++}
        catch{this.stats.errors++;ok=false}
      }
      const now=performance.now()
      for(const [key,end] of this.sent)if(end>=now-100)immediate([0x80|(key>>7),key&127,0])
      if(stopClock&&this.started)immediate([0xfc])
    }
    this.sent.clear();this.cc.clear()
    if(stopClock)this.started=false
    return ok
  }
  silence(stopClock=true){
    if(!this.drain(stopClock))this.lost('MIDI queue or note release failed. Check the receiver.')
  }
  panic(){
    this.stats.panics++
    this.player?.clear()
    this.silence()
  }
  closePort(port){
    try{port?.close?.()?.catch(()=>{this.stats.errors++})}
    catch{this.stats.errors++}
  }
  disconnect(keep=[]){
    this.revision++
    const ok=this.drain(true)
    const {input,output}=this
    if(input)input.onmidimessage=null
    this.input=this.output=null
    this.player=this.device=null
    this.lastIn=this.lastOut=null
    this.mode='internal'
    this.notes=this.controls=false
    for(const port of [input,output])if(!ok||!keep.includes(port))this.closePort(port)
    return ok
  }
}
