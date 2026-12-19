// An authenticated, read-only inventory. Only the allowlisted report is downloadable.
'use strict'
globalThis.StudioInspection=(()=>{
  const R=RecoveryRig,A=StudioArchive
  function count(rows,value){return rows.filter(x=>x===value).length}
  function inventory(state){
    const song=R.project(state.studio),book=state.preservation
    const lanes=song.automation??[]
    const records=book?.instrumentRecords??{}
    const positions={}
    const instruments=R.profiles.map(([id,,slots])=>{
      const manual=book?.manual[id]
      const row={id,slots,live:true,observations:0,coverage:null}
      if(manual){
        row.coverage=Object.fromEntries(Preservation.states.map(k=>[k,count(manual.slots,k)]))
        const evidence=slot=>id==='fm'?(book.fmTakes??[]).filter(t=>t.slot===slot).length:
          Number(Object.hasOwn(records,id+'/'+slot))
        positions[id]=[...manual.slots,manual.working].map((status,i)=>{
          const slot=i===slots?'live':i+1,observations=evidence(slot)
          row.observations+=observations
          return {slot,status,observations}
        })
      }
      return row
    })
    const report={
      format:'revival-archive-inspection/1',archive:state.format,records:book?.format??null,
      song:{scenes:song.scenes.length,bars:song.chaining?song.chain.length:1,
        samples:Score.sampleCount(song),patches:song.mix.filter(m=>m.patch).length,
        lanes:lanes.length,points:lanes.reduce((n,l)=>n+l.points.length,0)},
      instruments,
      privateData:book?{
        records:Object.keys(records).length,fmTakes:book.fmTakes?.length??0,
        notes:Object.values(book.manual).filter(m=>m.note.length>0).length,
        report:!!book.report,bank:!!book.bank,comparison:!!book.comparison
      }:null
    }
    return {title:song.name,positions,report}
  }
  async function verified(input,digest='',pass){
    if(!(input instanceof Uint8Array)||input.length>A.limit)throw Error('Choose a Studio backup up to 4 MiB of content.')
    const encrypted=A.encrypted(input)
    const file=encrypted?await A.unseal(input,pass,digest):{data:input,pin:digest}
    try{
      const state=await R.open(file.data,file.pin,RigReferences)
      return {state,encrypted,size:input.length,pin:file.pin.toLowerCase(),filePin:file.sealedPin??file.pin.toLowerCase()}
    }finally{
      if(encrypted)file.data.fill(0)
    }
  }
  async function inspect(...args){
    const {state,...identity}=await verified(...args)
    return {...inventory(state),...identity}
  }
  return Object.freeze({inspect,verified})
})()
