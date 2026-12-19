// A private, ordered inventory. Only previously inspected files can be appended in Studio.
'use strict'
globalThis.StudioArchiveHistory=(()=>{
  const R=RecoveryRig,A=StudioArchive
  const format='revival-archive-history/1',limit=64,maxBytes=16384
  const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
  const check=(ok,msg='Invalid backup history.')=>{if(!ok)throw Error(msg)}
  function validate(entries){
    check(Array.isArray(entries)&&entries.length>0&&entries.length<=limit)
    const seen=new Set()
    return entries.map(row=>{
      check(row&&typeof row==='object')
      const {kind,size,file,content}=row
      const plain=kind==='plain'
      check((plain||kind==='encrypted')&&Number.isInteger(size)&&size>(plain?0:52)&&size<=(plain?R.limit:A.limit))
      check(digest(file)&&digest(content)&&plain===(file===content))
      check(!seen.has(file),'This file is already in the history.')
      seen.add(file)
      return {kind,size,file,content}
    })
  }
  const encode=entries=>R.bytes(JSON.stringify({format,entries:validate(entries)})+'\n')
  function append(entries,inspection){
    check(entries.length<limit,'History full. Save this list before starting another.')
    return validate([...entries,{kind:inspection.encrypted?'encrypted':'plain',
      size:inspection.size,file:inspection.filePin,content:inspection.pin}])
  }
  async function load(data,expected,prior=[]){
    const pin=String(expected).trim().toLowerCase()
    check(digest(pin),'Enter the separate 64-digit history SHA-256.')
    check(data instanceof Uint8Array&&data.length>0&&data.length<=maxBytes)
    const copy=data.slice()
    check(await R.hash(copy)===pin,'History SHA-256 mismatch. Keep the original list and digest.')
    let parsed
    try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copy))}catch{throw Error('Invalid backup history.')}
    const rows=validate(parsed?.entries),canonical=encode(rows)
    check(copy.length===canonical.length&&copy.every((v,i)=>v===canonical[i]))
    if(prior.length){
      const prefix=validate(prior)
      check(rows.length>=prefix.length&&prefix.every((entry,i)=>JSON.stringify(entry)===JSON.stringify(rows[i])),
        'This list changes or removes earlier entries. Save and clear the current list to review it separately.')
    }
    return rows
  }
  // File order and names do not identify a version. Check one bounded file at a time.
  async function verify(entries,files){
    const rows=validate(entries)
    check(files.length>0&&files.length<=limit*2,'Select between 1 and 128 backup files.')
    const matched=rows.map(()=>null),extra=[],duplicates=[]
    for(let i=0;i<files.length;i++){
      const source=files[i]
      check(source.size>0&&source.size<=A.limit,'File '+(i+1)+' is empty or too large.')
      let data
      try{data=new Uint8Array(await source.arrayBuffer())}catch{throw Error('Could not read file '+(i+1)+'.')}
      check(data.length===source.size,'File changed during verification.')
      const pin=await R.hash(data)
      const n=rows.findIndex(r=>r.file===pin)
      if(n<0){extra.push(i+1);continue}
      check(rows[n].size===data.length&&A.encrypted(data)===(rows[n].kind==='encrypted'),
        'File metadata differs from the history.')
      if(matched[n]!==null)duplicates.push(i+1)
      else matched[n]=i+1
    }
    const missing=matched.flatMap((x,i)=>x===null?[i+1]:[])
    return {ok:!missing.length&&!extra.length&&!duplicates.length,matched,missing,extra,duplicates}
  }
  return Object.freeze({append,encode,load,verify,limit,maxBytes})
})()
