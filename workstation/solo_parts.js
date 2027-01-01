// Source files stay intact. Routes and replacement control lanes belong to the song.
'use strict'
globalThis.SoloParts=(()=>{
  const kinds=['keys','beats']
  const kind=p=>p.keysTake?'keys':'beats'
  const take=(p,k=kind(p))=>p[k+'Take']
  const length=t=>Math.round((t.bars||1)*240000000/t.bpm)
  const enabled=p=>!!(p.soloNative||p.soloPair?.keys.native||p.soloPair?.beats.native)
  function route(p,k){
    return p.soloPair?.[k]??{native:!!p.soloNative,grid:!!p.soloGrid,frozen:!!p.soloStatic}
  }
  function setting(p,k,name,value){
    if(p.soloPair)p.soloPair[k][name]=value
    else{
      const key={native:'soloNative',grid:'soloGrid',frozen:'soloStatic'}[name]
      if(value)p[key]=true
      else delete p[key]
    }
  }
  function select(p,k){
    if(!p.soloPair)return p
    const {keysTake,beatsTake,soloPair,...rest}=p,r=soloPair[k]
    return {...rest,[k+'Take']:take(p,k),soloNative:r.native,soloGrid:r.grid,soloStatic:r.frozen}
  }
  const points=t=>t.controls||t.events?.filter(e=>e.id!==undefined)||[]
  function lane(p,k,id){
    return p.soloCurves?.[k]?.[id]??points(take(p,k)).filter(e=>e.id===id).map(({at,value})=>({at,value}))
  }
  // Preserve unchanged events in capture order, including simultaneous mutes.
  // Prefer the original slot at an existing time. Added points precede new
  // attacks at the same time so that their settings apply to that attack.
  function events(p,k){
    const t=take(p,k),base=t.events||t.controls||[],curves=p.soloCurves?.[k]
    if(!curves)return base
    const added=[],remaining=[],positions=new Map()
    for(const [id,rows] of Object.entries(curves)){
      for(const e of rows){
        const key=id+'-'+e.at
        if(!positions.has(key))positions.set(key,[])
        const item={at:e.at,value:e.value,id}
        positions.get(key).push(item);added.push(item)
      }
    }
    const claimed=new Set()
    for(const e of base){
      if(!e.id||!Object.hasOwn(curves,e.id)){remaining.push(e);continue}
      const same=positions.get(e.id+'-'+e.at)?.shift()
      if(same){claimed.add(same);remaining.push(same)}
    }
    return added.filter(x=>!claimed.has(x)).concat(remaining).sort((a,b)=>a.at-b.at)
  }
  function setLane(p,k,id,rows){
    // Copy on write. The sequencer caches the event index by curve identity.
    const part={...p.soloCurves?.[k]},next={...p.soloCurves}
    if(rows===null)delete part[id]
    else part[id]=rows.map(r=>({...r})).sort((a,b)=>a.at-b.at)
    if(Object.keys(part).length)next[k]=part
    else delete next[k]
    if(Object.keys(next).length)p.soloCurves=next
    else delete p.soloCurves
  }
  const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o)
  function validate(p,check){
    if(Object.hasOwn(p,'soloPair')){
      check(p.keysTake&&p.beatsTake&&object(p.soloPair)&&Object.keys(p.soloPair).length===2)
      for(const k of kinds){
        const r=p.soloPair[k]
        check(object(r)&&Object.keys(r).length===3&&['grid','native','frozen'].every(x=>typeof r[x]==='boolean'))
      }
      check(!p.soloGrid&&!p.soloNative&&!p.soloStatic)
    }
    if(!Object.hasOwn(p,'soloCurves'))return
    check(object(p.soloCurves)&&Object.keys(p.soloCurves).length)
    for(const [k,curves] of Object.entries(p.soloCurves)){
      check(kinds.includes(k)&&take(p,k)&&object(curves)&&Object.keys(curves).length)
      const t=take(p,k),patch=t.patch||t.kit,limit=length(t)
      let total=points(t).filter(e=>!Object.hasOwn(curves,e.id)).length
      for(const [id,rows] of Object.entries(curves)){
        check(Object.hasOwn(patch,id)&&Array.isArray(rows)&&(total+=rows.length)<=2048)
        let last=0
        const menu=k==='keys'&&KeysVoice.menus[id]
        for(const e of rows){
          check(object(e)&&Object.keys(e).length===2&&Number.isInteger(e.at)&&e.at>=last&&e.at<limit)
          check(menu?menu.includes(e.value):Number.isInteger(e.value)&&e.value>=0&&e.value<=100)
          last=e.at
        }
      }
    }
  }
  // Produce a fully validated candidate first. The caller can cancel the swap.
  function merge(song,t,{native=false,extend=false}={}){
    const S=Score,k=KeysCapture.accepts(t)?'keys':'beats',other=k==='keys'?'beats':'keys'
    const incoming=(k==='keys'?KeysCapture:BeatsCapture).project(t,S)
    const p=S.snapshot(song),previous=take(p,k)
    const bars=t.bars||1,count=Math.max(bars,previous?(previous.bars||1):0)
    const tracks=k==='keys'?[3]:Array.from({length:10},(_,i)=>12+i)
    for(let s=0;s<count;s++)for(const i of tracks)p.scenes[s][i]=incoming.scenes[s][i]
    if(p.soloCurves?.[k]){
      delete p.soloCurves[k]
      if(!Object.keys(p.soloCurves).length)delete p.soloCurves
    }
    if(take(p,other)&&!p.soloPair){
      p.soloPair={[other]:route(p,other),[k]:{native:false,grid:false,frozen:false}}
      delete p.soloNative;delete p.soloGrid;delete p.soloStatic
    }
    p[k+'Take']=take(incoming,k)
    setting(p,k,'grid',false);setting(p,k,'frozen',false)
    if(native)for(const id of kinds)if(take(p,id))setting(p,id,'native',true)
    if(extend&&bars>1){
      const chain=p.chaining?p.chain:S.letters[p.scene]
      const extra=Array.from(S.letters.slice(0,bars)).filter(x=>!chain.includes(x)).join('')
      if(extra){p.chain=chain+extra;p.chaining=true}
    }
    return {project:S.validate(p),k,tracks,count,bars,replacing:!!previous}
  }
  return {kinds,kind,take,length,enabled,route,setting,select,points,lane,events,setLane,validate,merge}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloParts
