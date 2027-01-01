// Reuse the arrangement's clock. An unplaced scene uses bar one's map.
'use strict'
globalThis.KickCapture=(()=>{
  function range(p,scene,bpm=p.bpm,occurrence=0){
    const q=Score.snapshot(p)
    if(!Number.isInteger(scene)||scene<0||scene>=Score.letters.length)throw Error('Choose a scene.')
    if(!q.timing?.length)q.bpm=bpm
    let bar=q.chaining?q.chain.indexOf(Score.letters[scene])+1:0
    if(occurrence&&q.chaining&&q.chain[occurrence-1]===Score.letters[scene])bar=occurrence
    if(!bar){bar=1;q.scene=scene;q.chaining=false}
    const time=Score.timeline(q,bar,bar)
    return {q,bar,time,seconds:time.seconds,meter:time.bars[0].meter}
  }
  // Store sub-tick offsets separately from the editable first-hit grid.
  const index=new WeakMap()
  function plan(t){
    if(index.has(t))return index.get(t)
    const row=Score.empty(22),steps=Array.from({length:t.steps},()=>({hits:[],moves:[]}))
    row.length=Math.min(t.steps,row.length)
    for(const e of t.events){
      const i=Math.floor(e.at/24000),offset=e.at%24000/1000
      if(e.id)steps[i].moves.push({offset,id:e.id,value:e.value})
      else{
        const {note,velocity}=e
        steps[i].hits.push({offset,note,velocity,gate:12})
        if(row.steps[i]?.note===null)Object.assign(row.steps[i],{note,velocity})
      }
    }
    let patch=t.patch
    for(const cell of steps){
      cell.patch=patch
      for(const e of cell.moves){
        patch={...patch,[e.id]:e.value}
        e.patch=patch
      }
    }
    const data={row,steps};index.set(t,data)
    return data
  }
  function validate(t){
    const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
    const bad=()=>{throw Error('Invalid Kick placement.')}
    if(!MidiDesk.shape(t,['scene','patch','events','steps'])||!int(t.scene,0,7)||!int(t.steps,1,32)||
       !Array.isArray(t.events)||!int(t.events.length,1,16384))bad()
    KickVoice.validate(t.patch)
    let last=0
    for(const e of t.events){
      if(!e||!int(e.at,last,t.steps*24000-1))bad()
      last=e.at
      if(e.id){
        if(!MidiDesk.shape(e,['at','id','value'])||!RackTape.validControl(3,e.id,e.value))bad()
      }else if(!MidiDesk.shape(e,['at','note','velocity'])||!int(e.note,0,127)||!int(e.velocity,1,127))bad()
    }
    return t
  }
  function place(p,t,scene){
    const {time}=range(p,scene),[row]=RackTape.extract(t,3).tracks
    const events=[]
    for(const e of row.events){
      if(e.at>=time.seconds*1e6)break
      const at=Math.min(time.ticks*1000-1,Math.round(time.tickAt(e.at/1e6)*1000))
      if(e.type==='set')events.push({at,id:e.id,value:e.value})
      if(e.type==='on')events.push({at,note:e.note,velocity:e.velocity})
    }
    if(!events.some(e=>e.note!==undefined))throw Error('First destination bar has no Kick attacks. Full take unchanged.')
    p.kickSolo=validate({scene,patch:row.patch,steps:time.steps.length,events})
    p.scenes[scene][22]=structuredClone(plan(p.kickSolo).row)
  }
  function events(p,scene,n,midi=false){
    const t=p.kickSolo
    if(!t||scene!==t.scene)return null
    const {row,steps}=plan(t),current=p.scenes[scene][22]
    // Editing a single cell takes precedence there. In long meters two
    // positions can share a grid cell, but each keeps its own original hits.
    const j=n%steps.length,i=j%row.length
    const cell=current.steps[i]
    if(current.length!==row.length||Object.keys(row.steps[i]).some(k=>cell[k]!==row.steps[i][k]))return null
    return steps[j].hits.map(e=>({...e,offset:midi?Math.min(23,Math.round(e.offset)):e.offset}))
  }
  return {range,plan,place,validate,events}
})()
if(typeof module==='object')module.exports=KickCapture
