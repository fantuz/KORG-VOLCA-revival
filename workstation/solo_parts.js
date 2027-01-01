// Source files stay intact. Routes and replacement control lanes belong to the song.
'use strict'
globalThis.SoloParts=(()=>{
  const kinds=['keys','beats']
  const kind=p=>p.keysTake?'keys':'beats'
  const take=(p,k=kind(p))=>p[k+'Take']
  const length=t=>Math.round((t.bars||1)*240000000/t.bpm)
  const enabled=p=>!!(p.kickSolo||p.soloNative||p.soloPair?.keys.native||p.soloPair?.beats.native)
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
  // A null slot is the source currently in the ordinary take editor.
  // Each other slot owns its own original, movement overrides and bar map.
  const slots=(p,k)=>p.soloBank?.[k]??[null]
  function entry(p,k){
    const {grid,frozen}=route(p,k)
    return {take:take(p,k),map:mapping(p,k).slice(),curves:p.soloCurves?.[k]??null,grid,frozen}
  }
  function forScene(p,k,scene){
    if(!p.soloBank?.[k])return p
    const source=slots(p,k).find(x=>x&&x.map[scene]>=0)
    if(!source)return p
    const {grid,frozen}=source
    const view={...p,[k+'Take']:source.take,soloPlacement:{...p.soloPlacement,[k]:source.map},
      soloCurves:{...p.soloCurves,[k]:source.curves??undefined}}
    if(p.soloPair)view.soloPair={...p.soloPair,[k]:{...p.soloPair[k],grid,frozen}}
    else {view.soloGrid=grid;view.soloStatic=frozen}
    return view
  }
  function switchTake(song,k,n,remove=false){
    const p=Score.snapshot(song),list=slots(p,k),active=list.indexOf(null),other=list[n]
    if(!other||!Number.isInteger(n))throw Error('Select another take.')
    list[active]=entry(p,k);list[n]=null
    p[k+'Take']=other.take
    p.soloPlacement={...p.soloPlacement,[k]:other.map}
    setting(p,k,'grid',other.grid);setting(p,k,'frozen',other.frozen)
    if(other.curves)p.soloCurves={...p.soloCurves,[k]:other.curves}
    else if(p.soloCurves){
      delete p.soloCurves[k]
      if(!Object.keys(p.soloCurves).length)delete p.soloCurves
    }
    if(remove){
      list.splice(active,1)
      if(list.length===1){
        delete p.soloBank[k]
        if(!Object.keys(p.soloBank).length)delete p.soloBank
      }
      if(!other.map.some(i=>i>=0)&&!list.some(x=>x?.map.some(i=>i>=0)))
        throw Error('Place a different take before removing the only scheduled take.')
    }
    return Score.validate(p)
  }
  function validateBank(p,check){
    check(object(p.soloBank)&&Object.keys(p.soloBank).length>0)
    for(const [k,list] of Object.entries(p.soloBank)){
      check(kinds.includes(k)&&take(p,k)&&Array.isArray(list)&&list.length>=2&&list.length<=4)
      check(list.filter(x=>x===null).length===1)
      const used=mapping(p,k).map(i=>i>=0)
      for(const x of list){
        if(x===null)continue
        check(object(x)&&Object.keys(x).length===5&&typeof x.grid==='boolean'&&typeof x.frozen==='boolean')
        try{(k==='keys'?KeysCapture:BeatsCapture).validate(x.take)}catch{check(false)}
        check(Array.isArray(x.map)&&x.map.length===8)
        for(let i=0;i<8;i++){
          const b=x.map[i]
          check(Number.isInteger(b)&&b>=-1&&b<(x.take.bars||1))
          if(b>=0){check(!used[i]);used[i]=true}
        }
        if(x.curves!==null)validate({[k+'Take']:x.take,soloCurves:{[k]:x.curves}},check)
      }
      check(used.some(Boolean))
    }
  }
  function validate(p,check){
    if(Object.hasOwn(p,'soloPair')){
      check(p.keysTake&&p.beatsTake&&object(p.soloPair)&&Object.keys(p.soloPair).length===2)
      for(const k of kinds){
        const r=p.soloPair[k]
        check(object(r)&&Object.keys(r).length===3&&['grid','native','frozen'].every(x=>typeof r[x]==='boolean'))
      }
      check(!p.soloGrid&&!p.soloNative&&!p.soloStatic)
    }
    if(Object.hasOwn(p,'soloPlacement')){
      check(object(p.soloPlacement)&&Object.keys(p.soloPlacement).length)
      for(const [k,map] of Object.entries(p.soloPlacement)){
        check(kinds.includes(k)&&take(p,k)&&Array.isArray(map)&&map.length===8&&(p.soloBank?.[k]||map.some(i=>i>=0)))
        check(Array.from(map).every(i=>Number.isInteger(i)&&i>=-1&&i<(take(p,k).bars||1)))
      }
    }
    if(Object.hasOwn(p,'soloBank'))validateBank(p,check)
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
  function mapping(p,k){
    const t=take(p,k)
    return p.soloPlacement?.[k]??Array.from({length:8},(_,i)=>i<(t?.bars??(t?1:0))?i:-1)
  }
  function bar(p,k,scene){
    const map=p.soloPlacement?.[k]
    return map?map[scene]:scene<(take(p,k)?.bars??1)?scene:-1
  }
  function placement(t,{at=0,first=0,size=(t.bars||1)-first,times=1}={}){
    if(![at,first,size,times].every(Number.isInteger)||at<0||first<0||times<1||size<1||
        first+size>(t.bars||1)||at+size*times>8)
      throw Error('Choose whole source bars and a destination that ends by scene H.')
    return Array.from({length:size*times},(_,i)=>({scene:at+i,bar:first+i%size}))
  }
  // Move or duplicate a range in capture time. Never quantize unselected
  // points or overwrite them just because two targets share a timestamp.
  function range(t,rows,{from,to,beats=0,copy=false,snap=0}){
    if(![from,to].every(Number.isInteger)||from<0||to<from||to>=rows.length||
        !Number.isFinite(beats)||Math.abs(beats)>32||![0,1,2,4,8].includes(snap))
      throw Error('Check the first and last point and the beat offset.')
    const beat=60000000/t.bpm,keep=rows.filter((_,i)=>copy||i<from||i>to)
    const used=new Set(keep.map(x=>x.at))
    const moved=rows.slice(from,to+1).map(({at,value})=>{
      const target=at+beats*beat
      at=Math.round(snap?Math.round(target*snap/beat)*beat/snap:target)
      if(at<0||at>=length(t))throw Error('The selection would fall outside the take.')
      if(used.has(at))throw Error('Two points would overlap. Choose another shift or a finer grid.')
      used.add(at)
      return {at,value}
    })
    return {list:keep.concat(moved).sort((a,b)=>a.at-b.at),moved}
  }
  // Copying a selection reuses its original take and curve edits. Importing
  // a new source replaces only the projected rows shown in the review.
  function merge(song,t,{native=false,extend=false,place=null,reuse=false,keep=false}={}){
    const S=Score,k=KeysCapture.accepts(t)?'keys':'beats',other=k==='keys'?'beats':'keys'
    if(reuse&&t!==take(song,k))throw Error('Take changed. Reopen the review.')
    const incoming=(k==='keys'?KeysCapture:BeatsCapture).project(t,S)
    const p=S.snapshot(song),previous=take(p,k),bars=t.bars||1
    const plan=placement(t,place||{})
    const tracks=k==='keys'?[3]:Array.from({length:10},(_,i)=>12+i)
    if(previous&&keep){
      const list=slots(p,k)
      if(list.length>=4)throw Error('Four takes already stored. Remove one or replace the selected take.')
      list[list.indexOf(null)]=S.clone(entry(p,k))
      list.push(null)
      p.soloBank={...p.soloBank,[k]:list}
    }
    const map=reuse&&!keep?mapping(p,k).slice():Array(8).fill(-1)
    for(const {scene,bar} of plan){
      for(const other of p.soloBank?.[k]??[])if(other)other.map[scene]=-1
      map[scene]=bar
      for(const i of tracks)p.scenes[scene][i]=S.clone(incoming.scenes[bar][i])
    }
    // Older direct imports replaced all preceding source rows. Explicit
    // placement instead protects every row outside the selected scenes.
    const count=place?plan.length:Math.max(bars,previous?(previous.bars||1):0)
    if(!place&&!p.soloBank?.[k])for(let j=bars;j<count;j++)for(const i of tracks)p.scenes[j][i]=S.empty(i)
    if(!reuse){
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
    }
    if(map.some((b,i)=>b!==(i<bars?i:-1)))p.soloPlacement={...p.soloPlacement,[k]:map}
    else if(p.soloPlacement){
      delete p.soloPlacement[k]
      if(!Object.keys(p.soloPlacement).length)delete p.soloPlacement
    }
    if(native)for(const id of kinds)if(take(p,id))setting(p,id,'native',true)
    if(extend){
      const chain=p.chaining?p.chain:S.letters[p.scene]
      const extra=plan.map(x=>S.letters[x.scene]).filter(x=>!chain.includes(x)).join('')
      if(extra){p.chain=chain+extra;p.chaining=true}
    }
    return {project:S.validate(p),k,tracks,count,bars,replacing:!!previous,plan}
  }
  return {slots,entry,switchTake,forScene,bar,mapping,placement,range,kinds,kind,take,length,enabled,route,setting,select,points,lane,events,setLane,validate,merge}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloParts
