// A mute change and a hit can share a timestamp. Preserve their order.
'use strict'
globalThis.BeatsCapture=(()=>{
  const V=typeof module==='object'&&module.exports?require('./voice'):globalThis.BeatsVoice
  const format='volca-beats-take/1',automated='volca-beats-take/2',cache=new WeakMap()
  const accepts=t=>[format,automated].includes(t?.format)
  const length=(bpm,bars)=>Math.round(240000000*bars/bpm)
  const maskOf=muted=>muted.reduce((mask,m,i)=>mask|(+m<<i),0)
  function check(ok){if(!ok)throw Error('Invalid BEATS Solo take.')}
  function exact(o,fields){
    check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k)))
  }
  function int(n,lo,hi){check(Number.isInteger(n)&&n>=lo&&n<=hi)}
  function validate(t){
    exact(t,['format','kit','bpm','bars','events','trimmed','expression'])
    check(accepts(t)&&typeof t.trimmed==='boolean'&&typeof t.expression==='boolean')
    int(t.bpm,40,240);check([1,2,4,8].includes(t.bars))
    V.read({format:'volca-beats-kit/1',kit:t.kit})
    check(Array.isArray(t.events)&&t.events.length>=2&&t.events.length<=2048)
    check(t.events[0]?.at===0&&Number.isInteger(t.events[0].mask))
    let last=0,hits=0
    for(const e of t.events){
      int(e?.at,last,length(t.bpm,t.bars)-1);last=e.at
      if(Object.hasOwn(e,'mask')){
        exact(e,['at','mask']);int(e.mask,0,1023)
      }else if(t.format===automated&&Object.hasOwn(e,'id')){
        exact(e,['at','id','value'])
        check(hits>0&&typeof e.id==='string'&&Object.hasOwn(V.defaults,e.id))
        int(e.value,0,100)
      }else{
        exact(e,['at','pad','velocity']);int(e.pad,0,9);int(e.velocity,1,127);hits++
      }
    }
    check(hits>0)
    return t
  }
  function recorder(getKit,muted,finish,now=()=>performance.now()){
    let take,start,limit,hits
    const elapsed=()=>start===null?0:Math.round((now()-start)*1000)
    function arm(bpm,bars=1,at=null){
      int(bpm,40,240);check([1,2,4,8].includes(bars))
      take={format,bpm,bars,kit:null,events:[],trimmed:false,expression:false}
      start=at;limit=length(bpm,bars);hits=0
    }
    function stop(trimmed=false){
      if(!take)return
      const t=take;take=null
      t.trimmed=trimmed
      finish(hits?validate(t):null)
    }
    function push(e){
      if(!take)return
      const first=start===null
      const at=first?0:elapsed()
      if(at<0)return
      if(at>=limit||take.events.length>=2048)return stop(true)
      if(!hits){
        if(e.pad===undefined||muted[e.pad])return
        if(first)start=now()
        take.kit={...getKit()}
        take.events.push({at:0,mask:maskOf(muted)})
      }
      if(e.id!==undefined)take.format=automated
      take.events.push({at,...e})
      if(e.pad!==undefined)hits++
    }
    function poll(){
      if(!take)return null
      const at=elapsed()
      if(at>=limit){stop();return null}
      return {count:hits,beat:1+Math.floor(4*take.bars*at/limit)}
    }
    return {arm,stop,poll,get armed(){return !!take},hit:(pad,velocity)=>push({pad,velocity}),
      mutes:()=>push({mask:maskOf(muted)}),control:(id,value)=>push({id,value}),expression(){if(take&&hits)take.expression=true}}
  }
  function prepare(t,S){
    const parts=Array.from({length:t.bars},()=>Array.from({length:10},(_,i)=>({row:S.empty(i+12),hits:[]})))
    let mask=0
    for(const e of t.events){
      if(e.mask!==undefined){mask=e.mask;continue}
      if(e.id!==undefined||mask&(1<<e.pad))continue
      const pos=Math.min(384*t.bars-1,Math.round(e.at*384*t.bars/length(t.bpm,t.bars)))
      const {row,hits}=parts[Math.floor(pos/384)][e.pad],at=pos%384
      hits.push({at,velocity:e.velocity})
      // A single grid cell shows the first strike. Source playback keeps flams.
      const cell=row.steps[Math.floor(at/24)]
      if(!cell.velocity)cell.velocity=e.velocity
    }
    return parts
  }
  function project(t,S){
    validate(t)
    const p=S.make()
    p.name='BEATS Solo take';p.bpm=t.bpm;p.chain=S.letters.slice(0,t.bars);p.chaining=t.bars>1
    p.beatsTake=S.clone(t)
    prepare(t,S).forEach((parts,scene)=>parts.forEach(({row},i)=>{p.scenes[scene][i+12]=row}))
    p.meta.notes='BEATS Solo · Original kit, hits, velocities and mute changes stored in project.'
    return S.validate(p)
  }
  function source(p,scene,i){
    const t=p.beatsTake
    const bar=p.soloPlacement?.beats?.[scene]??scene
    if(!t||bar<0||p.soloGrid||p.soloPair?.beats.grid||bar>=t.bars||i<12||i>21)return null
    if(!cache.has(t))cache.set(t,prepare(t,globalThis.Score))
    const {row,hits}=cache.get(t)[bar][i-12],part=p.scenes[scene][i]
    return part.length===16&&row.steps.every((s,n)=>['velocity','condition','depth','stutter'].every(
      k=>s[k]===part.steps[n][k]))?hits:null
  }
  function events(p,scene,i,n){
    const hits=source(p,scene,i)
    if(!hits)return null
    const begin=(n%16)*24
    return hits.filter(h=>h.at>=begin&&h.at<begin+24).map(h=>({note:V.notes[i-12],velocity:h.velocity,
      offset:h.at-begin,gate:Math.min(12,begin+24-h.at)}))
  }
  return {format,automated,accepts,length,validate,recorder,project,source,events}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.BeatsCapture
