// Version 1 of the encrypted portable container. Local checkpoints have a separate policy.
'use strict'
globalThis.StudioArchive=(()=>{
  const R=RecoveryRig,magic=R.bytes('VRSBKP01')
  const headerBytes=36,overhead=headerBytes+16
  const supported=()=>{if(!globalThis.crypto?.subtle)throw Error('Encryption needs Web Crypto. Open the offline app or use HTTPS.')}
  function password(text){
    if(typeof text!=='string'||text.length>1024||[...text.trim()].length<12||
        /[\r\n\ud800-\udfff]/u.test(text))throw Error('Use at least 12 characters, on one line, up to 1024 UTF-8 bytes.')
    const value=R.bytes(text)
    if(value.length>1024)throw Error('Passphrase exceeds 1024 UTF-8 bytes.')
    return value
  }
  async function derive(pass,salt,operation){
    const value=password(pass)
    try{
      const material=await crypto.subtle.importKey('raw',value,'PBKDF2',false,['deriveKey'])
      return await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},
        material,{name:'AES-GCM',length:256},false,[operation])
    }finally{value.fill(0)}
  }
  const params=header=>({name:'AES-GCM',iv:header.subarray(24),additionalData:header,tagLength:128})
  function encrypted(data){return data instanceof Uint8Array&&magic.every((v,i)=>data[i]===v)}
  async function seal(archive,pass){
    supported()
    const plain=new Uint8Array(archive.data)
    await R.open(plain,archive.pin,RigReferences)
    const header=new Uint8Array(headerBytes)
    header.set(magic)
    crypto.getRandomValues(header.subarray(8))
    const key=await derive(pass,header.subarray(8,24),'encrypt')
    const payload=await crypto.subtle.encrypt(params(header),key,plain)
    const data=new Uint8Array(headerBytes+payload.byteLength)
    data.set(header)
    data.set(new Uint8Array(payload),headerBytes)
    return {data,pin:await R.hash(data)}
  }
  async function unseal(data,pass,expected=''){
    supported()
    if(!encrypted(data)||data.length<=overhead||data.length>R.limit+overhead)
      throw Error('Invalid or unsupported encrypted backup.')
    const input=new Uint8Array(data)
    const sealedPin=await R.hash(input)
    if(expected&&expected.toLowerCase()!==sealedPin)throw Error('SHA-256 mismatch. Use the encrypted file’s digest.')
    const header=input.subarray(0,headerBytes)
    const key=await derive(pass,header.subarray(8,24),'decrypt')
    let plain
    try{
      plain=new Uint8Array(await crypto.subtle.decrypt(params(header),key,input.subarray(headerBytes)))
    }catch{throw Error('Cannot unlock. Check the passphrase and whether the encrypted file is intact.')}
    const pin=await R.hash(plain)
    await R.open(plain,pin,RigReferences)
    return {data:plain,pin,sealedPin}
  }

  // Rotate one envelope. Never load the payload into the active workspace.
  async function verifyCopy(data,pass,receipt){
    if(!receipt?.pin||!receipt.plainPin||receipt.pin===receipt.sourcePin)
      throw Error('Missing copy receipt.')
    const copy=await unseal(data,pass,receipt.pin)
    try{
      if(copy.pin!==receipt.plainPin)throw Error('Copy contents differ from the original.')
      return true
    }finally{copy.data.fill(0)}
  }
  async function migrate(data,current,next,expected=''){
    if(current===next)throw Error('Choose a different new passphrase.')
    password(next).fill(0)
    const opened=await unseal(data,current,expected)
    try{
      const sealed=await seal(opened,next)
      const receipt={sourcePin:opened.sealedPin,pin:sealed.pin,plainPin:opened.pin}
      await verifyCopy(sealed.data,next,receipt)
      return {data:sealed.data,receipt}
    }finally{opened.data.fill(0)}
  }

  const ids=R.profiles.map(([id])=>id)
  const options=withRecords=>['song',...ids,...(withRecords?[...ids.map(id=>'record/'+id),'report']:[])]
  // Replace whole instruments so an FM phrase cannot silently lose its bank.
  function select(prior,saved,choices){
    const valid=options(!!saved.preservation)
    const scope=new Set(choices)
    if(!scope.size||[...scope].some(k=>!valid.includes(k)))throw Error('Choose at least one available section.')
    const out=Score.clone(prior)
    if(scope.has('song'))out.studio=saved.studio
    for(const id of ids)if(scope.has(id))out.units[id]=Score.clone(saved.units[id])
    if(saved.preservation){
      const from=saved.preservation,to=out.preservation
      const observations=to.instrumentRecords||{}
      for(const id of ids){
        if(!scope.has('record/'+id))continue
        to.manual[id]=Score.clone(from.manual[id])
        for(const k of Object.keys(observations))if(k.startsWith(id+'/'))delete observations[k]
        for(const [k,v] of Object.entries(from.instrumentRecords||{})){
          if(k.startsWith(id+'/'))observations[k]=Score.clone(v)
        }
        if(id==='fm'){
          for(const k of ['bank','comparison','fmTakes']){
            if(Object.hasOwn(from,k))to[k]=Score.clone(from[k])
            else delete to[k]
          }
        }
      }
      if(Object.keys(observations).length)to.instrumentRecords=observations
      else delete to.instrumentRecords
      if(scope.has('report'))to.report=Score.clone(from.report)
      Preservation.setFormat(to)
      Preservation.validate(to)
    }
    return out
  }
  return Object.freeze({seal,unseal,migrate,verifyCopy,encrypted,limit:R.limit+overhead,options,select,password})
})()
