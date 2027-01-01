// Shared key ownership for the standalone instruments.
'use strict'
globalThis.SoloKeys=(()=>{
  // Most recently pressed wins. Moving a ribbon or releasing to a held key
  // preserves the envelope. Note-off and damper messages own only MIDI keys.
  function keys(emit,hit,control,{mapping,drums=true,transpose=()=>0,convert=(id,v)=>Math.round(v*100/127)}={}){
    const stack=new Map()
    let pedal=false,bend=0
    const current=()=>Array.from(stack.values()).at(-1)
    const sound=(trigger=false)=>{
      const row=current()
      emit(row?{note:row.pitch+(row.midi?bend+transpose():0),velocity:row.velocity,trigger}:{off:true})
    }
    function down(id,pitch,velocity=100,midi=false){
      stack.delete(id)
      stack.set(id,{pitch,velocity,midi,pressed:true})
      sound(true)
    }
    function up(id){
      const old=stack.get(id)
      if(!old)return
      if(pedal&&old.midi){old.pressed=false;return}
      const active=old===current()
      stack.delete(id)
      if(active)sound()
    }
    function move(id,pitch){
      const item=stack.get(id)
      if(item){item.pitch=pitch;if(item===current())sound()}
    }
    function clear(){
      stack.clear();pedal=false;bend=0;emit({panic:true})
    }
    function midi(data,channel){
      if(data.length===1&&data[0]===255)return clear()
      if(data.length!==3)return
      const [status,key,value]=data,ch=(status&15)+1,type=status>>4,id='m'+key
      if(![key,value].every(n=>Number.isInteger(n)&&n>=0&&n<=127))return
      if(drums&&ch===10){
        const part={36:'kick',38:'snare',42:'hat'}[key]
        if(part&&type===9&&value)hit(part,value)
        if(type===11&&[120,123].includes(key))clear()
        return
      }
      if(ch!==channel)return
      if(type===9&&value)down(id,key,value,true)
      else if(type===8||type===9)up(id)
      else if(type===14){bend=2*((value*128+key)-8192)/8192;if(current()?.midi)sound()}
      else if(type===11){
        if(key===120||key===123)return clear()
        if(key===64||key===121){
          pedal=key===64&&value>=64
          if(key===121)bend=0
          if(!pedal){
            for(const [k,n] of stack)if(!n.pressed)stack.delete(k)
            sound()
          }
        }else if(mapping[key]){
          control(mapping[key],convert(mapping[key],value))
          if(mapping[key]==='octave'&&current()?.midi)sound()
        }
      }
    }
    return {down,move,up,midi,clear}
  }
  return keys
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloKeys
