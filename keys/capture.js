// A gesture is timed in microseconds. Studio, unlike Solo, schedules 96 ticks per quarter.
'use strict'
globalThis.KeysCapture=(()=>{
  const V=typeof module==='object'&&module.exports?require('./voice'):globalThis.KeysVoice
  const format='volca-keys-take/1',extended='volca-keys-take/2',automated='volca-keys-take/3'
  const length=(bpm,bars=1)=>Math.round(240000000*bars/bpm)
  const accepts=t=>[format,extended,automated].includes(t?.format)
  function check(ok){if(!ok)throw Error('Invalid Keys Solo take.')}
  function shape(o,keys){
    check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)))
  }
  function int(x,a,b){check(Number.isInteger(x)&&x>=a&&x<=b)}
  function validate(t){
    const motion=t?.format===automated,multi=motion||t?.format===extended
    shape(t,['format','bpm','patch','notes','pedal','expression','trimmed',...(multi?['bars']:[]),...(motion?['controls']:[])])
    check(accepts(t)&&typeof t.expression==='boolean'&&typeof t.trimmed==='boolean')
    if(multi)check([1,2,4,8].includes(t.bars))
    int(t.bpm,40,240);V.validate(t.patch)
    const end=length(t.bpm,t.bars)
    check(Array.isArray(t.notes)&&t.notes.length>0&&t.notes.length<=(multi?1024:256))
    let last=0
    for(const e of t.notes){
      shape(e,['at','pitch','velocity','up','end'])
      int(e.pitch,0,16500);int(e.velocity,1,127);int(e.at,last,end-1)
      int(e.up,e.at,end);int(e.end,e.up,end)
      last=e.at
    }
    check((multi||t.notes[0].at===0)&&Array.isArray(t.pedal)&&t.pedal.length<=512)
    last=0
    for(const e of t.pedal){
      shape(e,['at','value']);int(e.at,last,end);int(e.value,0,127);last=e.at
    }
    if(motion){
      check(Array.isArray(t.controls)&&t.controls.length>0&&t.controls.length<=2048)
      last=t.notes[0].at
      for(const e of t.controls){
        shape(e,['at','id','value'])
        int(e.at,last,end-1);last=e.at
        check(typeof e.id==='string'&&Object.hasOwn(V.defaults,e.id))
        V.validate({...t.patch,[e.id]:e.value})
      }
    }
    return t
  }
  function recorder(getPatch,finish,now=()=>performance.now()){
    let take,start,limit,damper=0,bend=0,held=new Map(),sustained=[]
    const elapsed=()=>start===null?0:Math.min(limit,Math.max(0,Math.round((now()-start)*1000)))
    function arm(bpm,bars=1,at=null){
      int(bpm,40,240)
      take={format,bpm,patch:null,notes:[],pedal:[],expression:false,trimmed:false}
      check([1,2,4,8].includes(bars))
      if(bars!==1||at!==null)Object.assign(take,{format:extended,bars})
      held.clear();sustained=[];limit=length(bpm,bars);start=at;damper=bend=0
    }
    function stop(cut=false){
      if(!take)return
      const t=take,at=elapsed()
      take=null
      if(!t.notes.length){finish(null);return}
      t.trimmed=cut||held.size>0||sustained.length>0
      for(const e of t.notes){e.up??=at;e.end??=at}
      held.clear();sustained=[]
      finish(validate(t))
    }
    function down(id,pitch,velocity=100){
      if(!take)return
      if(start!==null&&now()<start)return
      const first=start===null
      if(first)start=now()
      if(!take.patch)take.patch={...getPatch()}
      const at=first?0:elapsed()
      if(at>=limit||take.notes.length>=(take.bars?1024:256))return stop(true)
      const e={at,pitch:Math.round(Math.min(165,Math.max(0,pitch))*100),velocity}
      const list=held.get(id)||[]
      held.set(id,[...list,e]);take.notes.push(e)
    }
    function up(id){
      const list=held.get(id)
      if(!take||!list)return
      const e=list.shift()
      if(!list.length)held.delete(id)
      e.up=elapsed()
      if(damper>=64&&id.startsWith('m'))sustained.push(e)
      else e.end=e.up
    }
    function midi(data,channel){
      if(!take||start!==null&&now()<start)return
      const [status,key,value]=data,type=status>>4,id='m'+key
      if(status===255)return stop()
      if(data.length!==3||(status&15)+1!==channel||![key,value].every(n=>Number.isInteger(n)&&n>=0&&n<=127))return
      if(type===9&&value)down(id,key+12*Math.log2(16/getPatch().octave)+bend,value)
      else if(type===9||type===8)up(id)
      else if(type===14){bend=2*((value*128+key)-8192)/8192;expression()}
      else if(type===11){
        if(key===120||key>=123)return stop()
        if(key===64||key===121){
          if(take.pedal.length>=512)return stop(true)
          if(key===121)bend=0
          damper=key===64?value:0
          const at=elapsed()
          take.pedal.push({at,value:damper})
          if(damper<64){for(const e of sustained)e.end=at;sustained=[]}
        }else if(V.mapping[key])control(V.mapping[key],V.convert(V.mapping[key],value))
      }
    }
    function control(id,value){
      if(!take?.notes.length)return
      const at=elapsed()
      if(at>=limit||take.controls?.length>=2048)return stop(true)
      if(!take.controls){
        take.format=automated;take.bars??=1;take.controls=[]
      }
      take.controls.push({at,id,value})
    }
    function expression(){if(take?.notes.length)take.expression=true}
    function poll(){
      if(!take)return null
      const at=elapsed()
      if(at>=limit){stop();return null}
      return {count:take.notes.length,beat:1+Math.floor(4*(take.bars||1)*at/limit)}
    }
    return {arm,stop,poll,down,up,midi,control,expression,get armed(){return !!take}}
  }

  // The source remains independent of the editable projection. Never replace a
  // user's grid edits silently. Undoing the change makes the original audible.
  function project(t,S){
    validate(t)
    const p=S.make(),parts=prepare(t,S)
    p.name='Keys Solo take';p.bpm=t.bpm;p.chain=S.letters.slice(0,parts.length);p.chaining=parts.length>1
    p.keysTake=S.clone(t)
    parts.forEach(({row},i)=>{p.scenes[i][3]=row})
    p.mix[3].cutoff=Math.round(t.patch.cutoff*1.27)
    p.meta.notes='Keys Solo · '+t.notes.length+' attacks. Original patch, releases and pedal stored in the project.'
    return S.validate(p)
  }
  const cache=new WeakMap()
  function prepare(t,S){
    // Keep each bar independently editable. A note across a scene change
    // becomes a continuation attack here. The native player keeps one gate.
    const bars=t.bars||1,scale=384*bars/length(t.bpm,bars)
    const parts=Array.from({length:bars},()=>({row:S.empty(3),hits:[]}))
    for(const e of t.notes){
      let at=Math.min(384*bars-1,Math.round(e.at*scale))
      const end=Math.max(at+1,Math.round(e.end*scale))
      while(at<end){
        const local=at%384,gate=Math.min(end-at,384-local)
        parts[Math.floor(at/384)].hits.push({at:local,note:Math.min(127,Math.round(e.pitch/100)),velocity:e.velocity,gate})
        at+=gate
      }
    }
    for(const {row,hits} of parts)for(let i=0;i<16;i++){
      const group=hits.filter(h=>Math.floor(h.at/24)===i)
      if(!group.length)continue
      const pitches=[...new Set(group.map(h=>h.note))].sort((a,b)=>a-b)
      const root=pitches[0],shape=pitches.map(n=>n-root).join()
      const chord=Object.keys(S.chords).find(k=>S.chords[k].join()===shape)||'Single'
      const first=group[0]
      Object.assign(row.steps[i],{note:root,chord,offset:first.at%24,gate:Math.min(96,first.gate),velocity:first.velocity})
    }
    return parts
  }
  function source(p,scene=0){
    const t=p.keysTake
    const bar=p.soloPlacement?.keys?.[scene]??scene
    if(!t||bar<0||p.soloGrid||p.soloPair?.keys.grid||bar>=(t.bars||1))return null
    if(!cache.has(t))cache.set(t,prepare(t,globalThis.Score))
    const {row,hits}=cache.get(t)[bar],part=p.scenes[scene][3]
    return part.length===16&&row.steps.every((s,i)=>s.note===part.steps[i].note&&s.gate===part.steps[i].gate&&
      s.chord===part.steps[i].chord&&s.velocity===part.steps[i].velocity&&s.offset===part.steps[i].offset)?hits:null
  }
  function events(p,n,limit,chase,scene=0){
    const hits=source(p,scene)
    if(!hits)return null
    const at=n%16*24,output=[],part=p.scenes[scene][3],i=n%16
    for(const h of hits){
      const offset=Math.max(0,h.at-at)
      if(offset>=24||h.at<at&&(!chase||h.at+h.gate<=at))continue
      const gate=Math.min(h.at+h.gate-at-offset,(limit-n)*24-offset)
      if(gate>0)output.push({note:h.note,velocity:h.velocity,offset,gate,cutoff:part.locks[i]?.cutoff??part.steps[i].cutoff})
    }
    return output
  }
  return {format,extended,automated,accepts,validate,recorder,project,source,events,length}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.KeysCapture
