// Web MIDI transport is separate from MIDI files. Nothing connects on page load.
'use strict'
globalThis.LiveMidi=class LiveMidi {
  constructor(handlers){
    this.handlers=handlers
    this.access=this.input=this.output=null
    this.sent=new Map()
    this.cc=new Map()
    this.mode='internal'
    this.notes=false
    this.controls=false
    this.started=false
  }
  async enable(){
    if(!navigator.requestMIDIAccess)throw Error('Web MIDI is unavailable here. Use HTTPS in a supported browser or work with MIDI files.')
    this.access=await navigator.requestMIDIAccess({sysex:false})
    this.access.onstatechange=()=>{
      if(this.input?.state==='disconnected'||this.output?.state==='disconnected'){
        this.disconnect()
        this.handlers.lost('MIDI port disconnected. Select the ports again.')
      }
      this.handlers.ports()
    }
    this.handlers.ports()
  }
  connect(inputId,outputId,mode,notes,controls){
    const input=inputId&&this.access?.inputs.get(inputId)
    const output=outputId&&this.access?.outputs.get(outputId)
    if((inputId&&!input)||(outputId&&!output))throw Error('A selected port is no longer available.')
    if(mode==='follow'&&!input)throw Error('Choose an input to follow its clock.')
    if((mode==='send'||notes||controls)&&!output)throw Error('Choose an output for transmission.')
    if(controls&&!notes)throw Error('Enable note output before adding controllers.')
    this.disconnect()
    this.mode=mode
    this.input=input||null;this.output=output||null
    this.notes=notes;this.controls=controls
    if(input)input.onmidimessage=e=>this.receive(e.data,e.timeStamp)
  }
  receive(data,time){
    const [cmd,n,v]=data
    if(cmd>=0x80 && cmd<0xa0 && data.length===3 && n<128 && v<128){
      if(cmd<0x90||!v)this.handlers.release(cmd&15,n,time)
      else this.handlers.note(cmd&15,n,v,time)
    }else if(this.mode==='follow'){
      if(cmd===0xf2&&data.length===3&&n<128&&v<128)this.handlers.transport(cmd,time,n+(v<<7))
      else if([0xfa,0xfb,0xfc,0xf8].includes(cmd))this.handlers.transport(cmd,time)
    }
  }
  send(bytes,t){
    try{if(this.output?.state!=='disconnected')this.output?.send(bytes,t)}
    catch{
      this.output=null;this.started=false
      this.handlers.lost('MIDI send failed. Output disarmed.')
    }
  }
  // The output queue is timestamped in performance milliseconds, not context seconds.
  start(resume,time){
    if(this.mode==='send'){
      this.send([resume?0xfb:0xfa],time)
      this.started=true
    }
  }
  tick(at,stepMs){
    if(this.mode==='send')for(let j=0;j<6;j++)this.send([0xf8],at+stepMs*j/6)
  }
  hit(i,event,mix,at,tickMs){
    if(!this.output||!this.notes)return
    const [ch,note]=MidiFile.route(i,event.note)
    const t=at+tickMs*event.offset
    if(this.controls){
      for(const [number,value] of MidiFile.controls(i,{...mix,cutoff:event.cutoff??mix.cutoff})){
        const id=ch*128+number
        if(this.cc.get(id)!==value){
          this.send([0xb0|ch,number,value],t)
          this.cc.set(id,value)
        }
      }
    }
    const end=t+tickMs*event.gate
    this.send([0x90|ch,note,event.velocity],t)
    this.send([0x80|ch,note,0],end)
    this.sent.set(ch*128+note,end)
  }
  silence(stopClock=true){
    if(this.output && (this.notes||this.started)){
      try{this.output.clear()}catch{}
      const now=performance.now()
      for(const [key,end] of this.sent)if(end>=now-100)this.send([0x80|(key>>7),key&127,0])
      if(stopClock&&this.started)this.send([0xfc])
    }
    this.sent.clear();this.cc.clear()
    if(stopClock)this.started=false
  }
  disconnect(){
    this.silence()
    if(this.input)this.input.onmidimessage=null
    this.input=this.output=null
    this.mode='internal'
    this.notes=this.controls=false
  }
}
