// Session-only MIDI input. It can play the local mixer, never a MIDI output.
'use strict'
globalThis.MidiPlayer=class MidiPlayer {
  constructor({mode='selected',channel=0,velocity='natural',transpose=0,bend=2,voice=3}={},handlers={}){
    if(!['selected','channels','bridge'].includes(mode)||!Number.isInteger(channel)||channel<0||channel>16||
       !['light','natural','firm'].includes(velocity)||!Number.isInteger(transpose)||Math.abs(transpose)>24||
       ![0,2,12].includes(bend)||!['bass','keys','synth'].includes(Score.tracks[voice]?.type)||!Number.isInteger(voice))
      throw Error('Check input channel, part, touch and transpose settings.')
    this.options=Object.freeze({mode,channel:mode==='bridge'?2:channel,velocity,transpose,bend,voice})
    this.handlers=handlers
    this.bindings=new Map()
    this.clear()
  }
  clear(){
    this.sustain=new Set()
    this.deferred=new Set()
    this.bends=new Map()
    this.pitch=null
    this.level=0
    this.learning=null
    this.pickup=new Map()
  }
  static binding({wire,n,target,kind}){
    if(!Number.isInteger(wire)||wire<0||wire>15||!Number.isInteger(n)||n<0||n>119||n===64||
       !['cutoff','decay','color'].includes(target)||!['direct','pickup','twos','offset'].includes(kind))
      throw Error('Unsupported controller assignment.')
    return Object.freeze({wire,n,target,kind})
  }
  static validateMap(rows){
    if(!Array.isArray(rows)||!rows.length||rows.length>3)throw Error('Use one to three controller assignments.')
    const bindings=new Map(),targets=new Set()
    for(const row of rows){
      const binding=MidiPlayer.binding(row)
      const key=binding.wire*128+binding.n
      if(bindings.has(key)||targets.has(binding.target))throw Error('Each control and channel/CC pair must be unique.')
      targets.add(binding.target)
      bindings.set(key,binding)
    }
    return bindings
  }
  useMap(rows,channels){
    const next=MidiPlayer.validateMap(rows)
    const {mode,channel}=this.options
    if(mode==='bridge')throw Error('Choose a keyboard input first.')
    for(const {wire} of next.values()){
      if((channel&&wire+1!==channel)||(mode==='channels'&&!channels?.includes(wire+1)))
        throw Error('This map needs input channel '+(wire+1)+'. Check the applied MIDI route.')
    }
    this.bindings=next
    this.pickup.clear()
    this.learning=null
  }
  get knob(){return [...this.bindings.values()].at(-1)}
  learn(target,kind='direct'){
    if(this.options.mode==='bridge')throw Error('Choose a keyboard input first.')
    MidiPlayer.binding({target,kind,wire:0,n:0})
    this.learning=target
    this.learnKind=kind
  }
  forget(target){
    this.learning=null
    for(const [id,binding] of this.bindings){
      if(target&&binding.target!==target)continue
      this.bindings.delete(id)
      this.pickup.delete(id)
    }
  }
  handleKnob(ch,wire,n,v,time){
    const id=wire*128+n,binding=this.bindings.get(id)
    if(this.learning){
      const target=this.learning,kind=this.learnKind
      this.learning=null
      if(binding&&binding.target!==target){
        this.handlers.mapConflict?.('Channel '+(wire+1)+' · CC'+n+' already controls '+binding.target+'. Clear that assignment first.')
        return true
      }
      this.forget(target)
      this.bindings.set(id,MidiPlayer.binding({wire,n,target,kind}))
      this.handlers.learned?.({wire,n,target})
      return true
    }
    if(!binding)return null
    const {target,kind}=binding
    if(kind!=='direct'){
      const current=this.handlers.knobState?.(target)
      if(!current){this.pickup.delete(id);return true}
      const {lane,step,value}=current
      if(kind==='pickup'){
        // Each step has its own lock. Re-arm after a lane change or a manual edit.
        const prior=this.pickup.get(id)
        const same=prior&&prior.lane===lane&&prior.step===step&&prior.value===value
        const caught=v===value||!!(same&&(prior.caught||(prior.physical-value)*(v-value)<=0))
        this.pickup.set(id,{lane,step,value:caught?v:value,physical:v,caught})
        if(!caught||v===value)return true
      }else{
        const delta=kind==='offset'?v-64:v<64?v:v-128
        v=Math.max(0,Math.min(127,value+delta))
        if(v===value)return true
      }
    }
    this.handlers.knob?.(ch,n,v,time,target)
    return true
  }
  pedalUp(ch,time){
    this.sustain.delete(ch)
    for(const key of this.deferred)if(key>>7===ch){
      this.deferred.delete(key)
      this.handlers.release?.(ch,key&127,time)
    }
  }
  // Return null for Studio tone / program messages. Everything else is consumed or filtered.
  play(status,n,v,time,logical){
    const wire=status&15,type=status>>4
    const {mode,channel,velocity,transpose,bend,voice}=this.options
    if(channel&&channel!==wire+1)return false
    const ch=mode==='channels'?logical:wire
    if(ch<0)return false
    if(type===11&&(n===120||n===123)){
      this.pedalUp(ch,time)
      this.bends.delete(ch)
      this.handlers.stopChannel?.(ch)
      if(mode==='bridge'){this.pitch=null;this.level=0;this.handlers.bridge?.(null)}
      return true
    }
    if(mode==='bridge'){
      // Bridge's phone companion maps C3–C6 to CC18, level to CC7 on channel 2.
      if(type!==11||(n!==18&&n!==7))return false
      if(n===18)this.pitch=48+transpose+36*v/127
      else this.level=v/127
      if(this.pitch!==null)this.handlers.bridge?.(this.level?{pitch:this.pitch,level:this.level,voice}:null)
      return true
    }
    if(type===8||type===9){
      const track=mode==='channels'?MidiFile.inverse(logical,n):null
      if(mode==='channels'&&track===null)return false
      if(!Score.tracks[track]?.drum)n+=transpose
      if(n<0||n>127)return false
      const key=128*ch+n
      if(type===8||!v){
        if(this.sustain.has(ch))this.deferred.add(key)
        else this.handlers.release?.(ch,n,time)
      }else{
        this.deferred.delete(key)
        const curved=velocity==='light'?Math.sqrt(v/127)*127:velocity==='firm'?v*v/127:v
        this.handlers.note?.(ch,n,Math.max(1,Math.round(curved)),time)
      }
      return true
    }
    if(type===14&&bend){
      const delta=(v*128+n)-8192
      const cents=bend*100*delta/(delta<0?8192:8191)
      this.bends.set(ch,cents)
      this.handlers.bend?.(ch,cents)
      return true
    }
    if(type===11&&n===64){
      if(v>=64)this.sustain.add(ch)
      else this.pedalUp(ch,time)
      return true
    }
    if(type===11&&n<120)return this.handleKnob(ch,wire,n,v,time)
    return null
  }
}
