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
    this.clear()
  }
  clear(){
    this.sustain=new Set()
    this.deferred=new Set()
    this.bends=new Map()
    this.pitch=null
    this.level=0
    this.learning=null
  }
  learn(target){
    if(this.options.mode==='bridge'||!['cutoff','decay','color'].includes(target))throw Error('Choose a keyboard input first.')
    this.learning=target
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
    if(type===11&&n<120){
      if(this.learning){
        this.knob={wire,n,target:this.learning}
        this.learning=null
        this.handlers.learned?.(this.knob)
        return true
      }
      if(this.knob?.wire===wire&&this.knob.n===n){
        this.handlers.knob?.(ch,n,v,time,this.knob.target)
        return true
      }
    }
    return null
  }
}
