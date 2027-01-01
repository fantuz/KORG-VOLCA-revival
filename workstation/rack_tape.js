// One microsecond timeline for the Rack. Routes, device labels and learned
// CC numbers stay in the controller profile, separate from performance data.
'use strict'
if(typeof module==='object'&&module.exports){
  require('../monotribe/controllers')
  require('../keys/voice');require('../bass/voice');require('../beats/voice')
  require('../monotribe/voice');require('../kick/voice');require('../drum/voice');require('../nubass/voice')
  require('./synth');require('./fm_solo')
}
globalThis.RackTape=(()=>{
  const ids=['keys','bass','beats','kick','fm','monotribe','monotribe','nubass','drum']
  const names=['Keys','Bass','Beats','Kick','FM','Monotribe A','Monotribe B','NuBass','Drum']
  const voice=i=>[globalThis.KeysVoice,globalThis.BassVoice,globalThis.BeatsVoice,globalThis.KickVoice,globalThis.FMSolo,
    globalThis.TribeVoice,globalThis.TribeVoice,globalThis.NuVoice,globalThis.DrumVoice][i]
  const format='studio-rack-take/1',limit=120000000,maxEvents=16384
  const shape=(o,fields)=>MidiDesk.shape(o,fields.split(' '))
  const int=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi
  const check=ok=>{if(!ok)throw Error('Invalid Rack take. Check tracks, times and parameter values.')}
  function readPatch(i,patch){
    const V=voice(i)
    if(i===4)return V.read({format:'studio-fm-solo/1',patch})
    if(i===2)return V.read({format:'volca-beats-kit/1',kit:patch})
    return V.validate(patch)
  }
  function validControl(i,id,value){
    if(typeof id!=='string')return false
    if(i===4)return id==='velocity'?int(value,1,127):/^op[1-6]$/.test(id)&&int(value,0,100)
    const V=voice(i)
    if(!Object.hasOwn(V.defaults,id)||id==='ribbon'||id==='drums')return false
    const menu=V.menus?.[id]
    return menu?menu.includes(value):int(value,...(V.bounds?.[id]??[0,100]))
  }
  function validate(t){
    check(shape(t,'format bpm duration tracks reason')&&t.format===format&&int(t.bpm,40,240)&&int(t.duration,1,limit)&&
      ['stop','limit','input','audio','capacity'].includes(t.reason)&&Array.isArray(t.tracks)&&int(t.tracks.length,1,9))
    let count=0
    const seen=new Set()
    for(const row of t.tracks){
      const i=row.slot
      check(shape(row,'slot channel patch velocity events')&&int(i,0,8)&&!seen.has(i)&&int(row.channel,1,16)&&
        int(row.velocity,1,127)&&Array.isArray(row.events)&&(count+=row.events.length)<=maxEvents)
      seen.add(i);readPatch(i,row.patch)
      let last=0
      const active=new Map()
      for(const e of row.events){
        check(e&&int(e.at,last,t.duration));last=e.at
        if(e.type==='set')check(shape(e,'at type id value')&&validControl(i,e.id,e.value))
        else if(e.type==='on'){
          check(shape(e,'at type key note velocity midi')&&int(e.note,0,127)&&int(e.velocity,1,127)&&typeof e.midi==='boolean'&&
            int(e.key,0,maxEvents)&&!active.has(e.key)&&(i!==2||BeatsVoice.notes.includes(e.note))&&(i!==8||DrumVoice.pad(e.note)>=0))
          active.set(e.key,e.note)
        }else if(e.type==='off'){
          check(shape(e,'at type key')&&active.has(e.key));active.delete(e.key)
        }else if(e.type==='clear'){check(shape(e,'at type'));active.clear()}
        else check(['pedal','bend','reset'].includes(e.type)&&shape(e,'at type value')&&int(e.value,0,e.type==='bend'?16383:127))
      }
    }
    check(count>0)
    return t
  }
  function recorder(done,now=()=>performance.now()){
    let take,start,rows,serial,total,last
    function arm(input,bpm){
      if(take||!input.length||!int(bpm,40,240))throw Error('Choose at least one track and 40–240 BPM.')
      const tracks=input.map(({slot,channel,patch,velocity})=>({slot,channel,patch:readPatch(slot,patch),velocity,events:[]}))
      rows=new Map(tracks.map(row=>[row.slot,{row,held:new Map()}]))
      take={format,bpm,tracks};start=null;serial=total=last=0
    }
    const elapsed=()=>start===null?0:Math.min(limit,Math.max(last,Math.round((now()-start)*1000)))
    function stop(reason='stop'){
      if(!take)return
      const result=total?{...take,duration:Math.max(1,elapsed()),reason}:null
      take=null;rows=null;start=null
      done(result&&validate(result))
    }
    function event(slot,e){
      const entry=rows?.get(slot)
      if(!entry)return
      const {row,held}=entry
      if(e.type==='off'&&!held.has(e.key))return
      if((e.type==='clear'||e.type==='reset')&&start===null)return
      if(start===null)start=now()
      const at=elapsed()
      if(at>=limit)return stop('limit')
      if(total>=maxEvents)return stop('capacity')
      if(e.type==='on'){
        if(held.has(e.key)){
          row.events.push({type:'off',key:held.get(e.key),at});held.delete(e.key)
          if(++total>=maxEvents)return stop('capacity')
        }
        held.set(e.key,serial);e={...e,key:serial++}
      }else if(e.type==='off'){
        const key=held.get(e.key);held.delete(e.key);e={type:'off',key}
      }else if(e.type==='clear')held.clear()
      row.events.push({...e,at});last=at;total++
      if(total===maxEvents)stop('capacity')
    }
    function poll(){
      if(!take)return
      const at=elapsed()
      if(at>=limit)return stop('limit')
      return {at,total,tracks:rows.size}
    }
    return {arm,event,stop,poll,get armed(){return !!take},has:slot=>!!rows?.has(slot)}
  }
  function extract(t,slot){
    validate(t)
    const tracks=t.tracks.filter(r=>(slot===-1||r.slot===slot)&&r.events.length)
    if(!tracks.length)throw Error('No recorded events on this strip.')
    return structuredClone({...t,tracks})
  }
  // Interpolate a single pair into ordinary points. Existing take readers,
  // MIDI, the Kick grid and offline engines all consume the same stepped data.
  function ramp(t,index){
    const q=structuredClone(t),row=q.tracks.find(r=>r.slot===3),a=row?.events[index]
    if(a?.type!=='set')throw Error('Select the first Kick point.')
    const b=row.events.find((e,i)=>i>index&&e.id===a.id)
    if(!b||b.at-a.at<2||a.value===b.value)throw Error('Choose two distinct points on this control.')
    const count=Math.min(b.at-a.at,Math.abs(b.value-a.value))
    for(let i=1;i<count;i++)row.events.push({type:'set',id:a.id,at:Math.round(a.at+(b.at-a.at)*i/count),value:Math.round(a.value+(b.value-a.value)*i/count)})
    row.events.sort((a,b)=>a.at-b.at||(a.type==='set'?0:1)-(b.type==='set'?0:1))
    return validate(q)
  }
  function edit(t,slot,index,change){
    const q=structuredClone(t),row=q.tracks.find(r=>r.slot===slot)
    if(!row||index!==-1&&row.events[index]?.type!=='set')throw Error('Choose a control point.')
    if(change===null){check(index>=0);row.events.splice(index,1)}
    else{
      const e={...change,type:'set'}
      if(index<0)row.events.push(e)
      else row.events[index]=e
      row.events.sort((a,b)=>a.at-b.at||(a.type==='set'?0:1)-(b.type==='set'?0:1))
    }
    return validate(q)
  }
  // MIDI file export uses separate tracks, no device access. Model-specific
  // parameters without a factory CC remain in the full-resolution JSON.
  function messages(row,end,send){
    const i=row.slot,held=new Map(),spec=MidiDesk.spec(ids[i],voice(i))
    const clear=at=>{
      for(const n of held.values())send(at,128,n,0)
      held.clear();send(at,176,64,0)
    }
    for(const e of row.events){
      if(e.type==='on'){send(e.at,144,e.note,e.velocity);held.set(e.key,e.note)}
      if(e.type==='off'){send(e.at,128,held.get(e.key),0);held.delete(e.key)}
      if(e.type==='clear')clear(e.at)
      if(e.type==='pedal'||e.type==='reset')send(e.at,176,e.type==='pedal'?64:121,e.value)
      if(e.type==='bend')send(e.at,224,e.value&127,e.value>>7)
      if(e.type==='set'){
        const cc=Object.keys(spec.mapping).find(k=>spec.mapping[k]===e.id)
        if(cc!==undefined)send(e.at,176,+cc,spec.position(e.id,e.value))
      }
    }
    clear(end)
  }
  function midi(t){
    validate(t)
    const ppq=960,enc=new TextEncoder()
    const n32=x=>[x>>>24,x>>>16&255,x>>>8&255,x&255]
    const vlq=x=>{const a=[x&127];while(x>>>=7)a.unshift(128|x&127);return a}
    const tick=at=>Math.round(at*ppq*t.bpm/60000000)
    const part=a=>[77,84,114,107,...n32(a.length),...a]
    const tempo=Math.round(60000000/t.bpm)
    const tracks=[part([0,255,81,3,tempo>>16,tempo>>8&255,tempo&255,...vlq(tick(t.duration)),255,47,0])]
    for(const row of t.tracks){
      const i=row.slot,channel=row.channel-1,title=enc.encode(names[i])
      const bytes=[0,255,3,title.length,...title]
      let last=0
      const send=(at,op,k,v)=>{const x=tick(at);bytes.push(...vlq(x-last),op|channel,k,v);last=x}
      messages(row,t.duration,send)
      bytes.push(0,255,47,0);tracks.push(part(bytes))
    }
    return Uint8Array.from([77,84,104,100,0,0,0,6,0,1,0,tracks.length,ppq>>8,ppq&255,...tracks.flat()])
  }
  function commands(row){
    const V=voice(row.slot),kit=row.slot===2
    let patch={...row.patch},active=[]
    const keys=V.keys?.(e=>active.push(e),()=>{},()=>{},()=>patch)
    return e=>{
      active=[]
      switch(e.type){
        case 'set':
          patch={...patch,[e.id]:e.value}
          active.push(kit?{kit:patch}:{patch})
          if(e.id==='octave')keys?.retune()
          break
        case 'on':
          if(keys)keys.down(e.key,e.note,e.velocity,e.midi)
          else if(kit||row.slot===8)active.push({pad:kit?V.notes.indexOf(e.note):V.pad(e.note),velocity:e.velocity})
          else active.push({note:e.note,velocity:e.velocity})
          break
        case 'off':keys?.up(e.key);break
        case 'clear':if(keys)keys.clear();else active.push({panic:true});break
        case 'bend':keys?.midi([224,e.value&127,e.value>>7],1);break
        case 'pedal':case 'reset':keys?.midi([176,e.type==='pedal'?64:121,e.value],1);break
        case 'end':if(keys)active.push({off:true});break
      }
      return active
    }
  }
  async function renderRow(row,rate,out,until,cancel=()=>false){
    const V=voice(row.slot),engine=new V.Engine(rate,row.patch),translate=commands(row)
    let pos=0,index=0,stopped=false
    // Yield even when one long held note is the only captured event.
    while(pos<out.length){
      const end=Math.min(pos+32768,out.length)
      const to=n=>{if(n>pos){engine.render(out.subarray(pos,n));pos=n}}
      while(index<row.events.length){
        const e=row.events[index],frame=Math.round(e.at*rate/1e6)
        if(frame>=end)break
        to(frame)
        for(const m of translate(e))engine.command(m)
        index++
      }
      if(!stopped&&until<end){
        to(until);stopped=true
        for(const m of translate({type:'end'}))engine.command(m)
      }
      to(end)
      if(end<out.length){
        await new Promise(r=>setTimeout(r,0))
        if(cancel())return
      }
    }
  }
  // Reuse the FM oscillator graph. Compute voice stealing and pedal-held
  // releases before scheduling so only three voices can overlap.
  function fmSpans(row,end){
    const held=new Map(),notes=[]
    let patch=structuredClone(row.patch),velocity=row.velocity,pedal=false
    const drop=(key,at)=>{
      const note=held.get(key)
      if(note){note.end=at;held.delete(key)}
    }
    const clear=at=>{for(const key of held.keys())drop(key,at);pedal=false}
    for(const e of row.events){
      if(e.type==='set'){
        if(e.id==='velocity')velocity=e.value
        else{patch=structuredClone(patch);patch.operators[+e.id.slice(2)-1].level=e.value}
      }else if(e.type==='on'){
        if(held.size>=3)drop(held.keys().next().value,e.at)
        const note={...e,patch,velocity}
        held.set(e.key,note);notes.push(note)
      }else if(e.type==='off'){
        if(pedal&&held.get(e.key)?.midi)held.get(e.key).released=true
        else drop(e.key,e.at)
      }else if(e.type==='pedal'||e.type==='reset'){
        pedal=e.type==='pedal'&&e.value>=64
        if(!pedal)for(const [id,n] of held)if(n.released)drop(id,e.at)
      }else if(e.type==='clear')clear(e.at)
    }
    clear(end)
    return notes
  }
  async function render(t,rate=44100,cancel=()=>false){
    validate(t)
    const until=Math.ceil(t.duration*rate/1e6),length=until+Math.ceil(1.5*rate),out=new Float32Array(length)
    for(const row of t.tracks){
      if(!row.events.length)continue
      await new Promise(r=>setTimeout(r,0))
      if(cancel())return
      let data
      if(row.slot===4){
        const ctx=new OfflineAudioContext(1,length,rate)
        const v=new Voices(ctx,null,ctx.createBuffer(1,1,rate))
        for(const n of fmSpans(row,t.duration))
          v.hit(ctx.destination,n.at/1e6,Math.max(.004,(n.end-n.at)/1e6),n.note,n.velocity,'keys',
            {voice:'fm',patch:n.patch,cutoff:106,decay:63,color:64})
        data=(await ctx.startRendering()).getChannelData(0)
      }else{
        data=new Float32Array(length)
        await renderRow(row,rate,data,until,cancel)
        if(cancel())return
      }
      for(let i=0;i<length;i++)out[i]+=data[i]
    }
    for(let i=0;i<length;i++)out[i]=Math.tanh(out[i]*.8)
    return out
  }
  // A dry strike comparison is local and silent. Rising crossings provide
  // a deliberately rough fundamental for a single decaying resonator.
  function sweep(data,rate){
    let peak=0
    for(const sample of data)peak=Math.max(peak,Math.abs(sample))
    if(!(peak>.0001))throw Error('No measurable strike.')
    const first=data.findIndex(x=>Math.abs(x)>peak*.08)
    return [[12,68],[68,155],[155,300]].map(([a,b])=>{
      const start=first+Math.round(rate*a/1000),end=Math.min(data.length,first+Math.round(rate*b/1000))
      const points=[]
      let low=false
      for(let i=start;i<end;i++){
        if(data[i]<-peak*.012)low=true
        if(low&&data[i]>=0){points.push(i);low=false}
      }
      if(points.length<3)return null
      const period=(points.at(-1)-points[0])/(points.length-1)
      if(period<rate/650||period>rate/25||points.slice(1).some((v,i)=>Math.abs(v-points[i]-period)>period*.6))return null
      return Math.round(rate/period*10)/10
    })
  }
  function wav(data,rate=44100){
    const buf=new ArrayBuffer(44+2*data.length),view=new DataView(buf)
    const n=(i,v)=>view.setUint32(i,v,true),s=(i,v)=>view.setUint16(i,v,true)
    const word=(i,t)=>new Uint8Array(buf,i,4).set(new TextEncoder().encode(t))
    word(0,'RIFF');n(4,buf.byteLength-8);word(8,'WAVE');word(12,'fmt ');n(16,16);s(20,1);s(22,1)
    n(24,rate);n(28,rate*2);s(32,2);s(34,16);word(36,'data');n(40,data.length*2)
    for(let i=0;i<data.length;i++)view.setInt16(44+2*i,Math.round(Math.min(1,Math.max(-1,data[i]))*32767),true)
    return buf
  }
  return {names,ids,voice,limit,validate,readPatch,validControl,recorder,extract,edit,ramp,messages,midi,renderRow,fmSpans,render,sweep,wav}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.RackTape
