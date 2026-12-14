// One offline codec for the browser rehearsal and the Node verification run.
'use strict'
globalThis.RecoveryRig=(()=>{
  const format='revival-virtual-rig/1', limit=4*1024*1024
  const profiles=[
    ['bass','Bass',8],['keys','Keys',8],['beats','Beats',8],['kick','Kick',16],
    ['fm','Original FM',16],['monotribe-a','Monotribe A',1],['monotribe-b','Monotribe B',1]
  ]
  // One extra observation per model. These labels are for a human transcription.
  const settings={
    bass:['vcoGroup','VCO grouping',['1+2+3','1+2 / 3','1 / 2 / 3']],
    keys:['ratio','Tempo ratio',['1/1','1/2','1/4']],
    beats:['stutterMotion','Stutter motion',['Recorded','Absent']],
    kick:['chain','Chain',['1','1–4','1–8','1–16']],
    fm:['chain','Chain',['1','1–4','1–8','1–16']],
    monotribe:['startup','Startup',['Saved','Initial','Demo']]
  }
  const faults={
    exact:'Clean copy', swapped:'Exchange FM voices 1 and 32', missing:'Lose FM voice 1',
    bank:'Reverse the entire FM bank', relinked:'Exchange voices and follow their new slots',
    edit:'Lose the live Keys phrase', config:'Change the Bass clock',
    pair:'Exchange Monotribe patterns', release:'Reverse the FM transfer order',
    beat:'Lose the eighth Beats sequence', kick:'Change the last Kick step',
    studio:'Change the Studio tempo', corrupt:'Damage the backup file'
  }
  const bytes=text=>new TextEncoder().encode(text)
  const decode=buf=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf)
  const encode=JSON.stringify, copy=Score.clone
  const same=(a,b)=>encode(a)===encode(b)
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const int=(x,max,min=0)=>Number.isInteger(x)&&x>=min&&x<=max
  const list=(x,n)=>Array.isArray(x)&&x.length===n
  const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
    same(Object.keys(x).sort(),keys.split(' ').sort())
  function check(ok,message){if(!ok)throw Error(message)}
  async function hash(data){
    check(globalThis.crypto?.subtle,'Open the saved page locally or use HTTPS for SHA-256.')
    const raw=await crypto.subtle.digest('SHA-256',data)
    return Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('')
  }
  function project(raw){
    check(typeof raw==='string'&&bytes(raw).length<=limit,'Choose a Studio project up to 4 MiB.')
    return Score.validate(parse(raw))
  }
  function parse(raw){
    const parsed=JSON.parse(raw.replace(/^\uFEFF/,''))
    // JSON.parse keeps the last value for a repeated key. Check object keys in
    // the original, already syntax-checked text, including escaped spellings.
    const stack=[]
    for(let i=0;i<raw.length;i++){
      if(raw[i]==='{')stack.push(new Set())
      if(raw[i]==='}')stack.pop()
      if(raw[i]!=='"')continue
      const start=i++
      while(raw[i]!=='"')i+=raw[i]==='\\'?2:1
      let j=i+1
      while(j<raw.length&&/\s/.test(raw[j]))j++
      if(raw[j]!==':')continue
      const key=JSON.parse(raw.slice(start,i+1))
      check(!stack.at(-1).has(key),'Duplicate key in JSON file.')
      stack.at(-1).add(key)
    }
    return parsed
  }
  function voice(i){
    const patch=StudioSynth.make('fm')
    patch.operators[0].level=50+i
    patch.operators[1].decay=80+13*i
    return patch
  }
  function fixture(refs){
    const units={}
    profiles.forEach(([id,,count],i)=>{
      const model=id.split('-')[0], fm=model==='fm'
      const patterns=series(count,j=>({
        steps:series(model==='monotribe'?8:16,k=>(k+i+j)%3===0?0:36+(i*7+j+k)%28),
        motion:series(model==='monotribe'?8:16,k=>(7*i+11*j+5*k)%128),
        ...(fm?{program:j===15?32:j+1}:{})
      }))
      const live=copy(patterns[0])
      live.steps[0]=72+i
      const [key,,choices]=settings[model]
      units[id]={model,firmware:copy(refs[model]),config:{clock:i?'external':'internal',
        channel:i+1,tempo:110+i,[key]:choices[id==='monotribe-b'?1:0]},patterns,live,
        ...(fm?{programs:series(32,voice),currentVoice:voice(32)}:{})}
    })
    return {format,units,studio:encode(Score.make(true))}
  }
  function validate(rig,refs){
    if(rig?.format==='revival-virtual-rig/2'){
      check(shape(rig,'format units studio preservation'),'Incomplete preservation backup.')
      Preservation.validate(rig.preservation)
    }else check(shape(rig,'format units studio')&&rig.format===format,'Unsupported virtual backup.')
    check(shape(rig.units,profiles.map(p=>p[0]).join(' ')),'Expected all seven unit aliases.')
    for(const [id,label,n] of profiles){
      const u=rig.units[id], model=id.split('-')[0], fm=model==='fm'
      check(shape(u,'model firmware config patterns live'+(fm?' programs currentVoice':''))&&
        u.model===model&&same(u.firmware,refs[model]),label+' identity or firmware mismatch.')
      const {config:c}=u
      const [key,,choices]=settings[model]
      check(shape(c,'clock channel tempo '+key)&&choices.includes(c[key])&&int(c.channel,16,1)&&int(c.tempo,240,40)&&
        ['internal','external'].includes(c.clock),label+' configuration is incomplete.')
      const m=model==='monotribe'?8:16
      check(list(u.patterns,n)&&[...u.patterns,u.live].every(p=>
        shape(p,fm?'steps motion program':'steps motion')&&(!fm||int(p.program,32,1))&&
        ['steps','motion'].every(key=>list(p[key],m)&&p[key].every(x=>int(x,127)))),
        label+' has an invalid saved or working sequence.')
      if(fm)check(list(u.programs,32)&&[...u.programs,u.currentVoice].every(p=>
        p&&StudioSynth.validate('fm',p)),'FM requires 32 voices and a working voice.')
    }
    project(rig.studio)
  }
  async function backup(rig,refs){
    validate(rig,refs)
    const data=bytes(encode(rig))
    check(data.length<=limit,'Backup exceeds 4 MiB. Try a smaller Studio project.')
    return {data,pin:await hash(data)}
  }
  // Verify the separately kept digest before parsing anything from the file.
  async function open(data,pin,refs){
    check(data instanceof Uint8Array&&data.length<=limit,'Choose a virtual backup up to 4 MiB.')
    check(typeof pin==='string'&&/^[0-9a-f]{64}$/i.test(pin),'Enter the separate 64-digit SHA-256.')
    const frozen=new Uint8Array(data)
    check(await hash(frozen)===pin.toLowerCase(),'SHA-256 mismatch. Check the file and the separate digest.')
    const raw=decode(frozen), state=parse(raw)
    check(encode(state)===raw,'Use an unedited backup with unique keys.')
    validate(state,refs)
    return state
  }
  // Only plain ASCII names and numeric values occur in the virtual FM objects.
  // Match the Python librarian's compact, sorted UTF-8 convention.
  function canonical(v){
    if(Array.isArray(v))return v.map(canonical)
    if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))
    return v
  }
  const digest=v=>hash(bytes(encode(canonical(v))))
  async function inventory(u){
    const programs=await Promise.all(u.programs.map(v=>v?digest(v):null))
    const sequences=await Promise.all(u.patterns.map(async ({program,...phrase})=>({
      program,sha256:await digest(phrase)})))
    return {format:'revival-fm-slots/1',unit:'fm-a',model:'fm',programs,sequences}
  }
  function inject(candidate,fault){
    const {fm,keys,bass,beats,kick}=candidate.units
    const a=candidate.units['monotribe-a'], b=candidate.units['monotribe-b']
    switch(fault){
      case 'exact':break
      case 'swapped':case 'relinked':
        [fm.programs[0],fm.programs[31]]=[fm.programs[31],fm.programs[0]]
        if(fault==='relinked')for(const seq of fm.patterns){
          if(seq.program===1)seq.program=32
          else if(seq.program===32)seq.program=1
        }
        break
      case 'missing':fm.programs[0]=null;break
      case 'bank':fm.programs.reverse();break
      case 'config':bass.config.clock=bass.config.clock==='internal'?'external':'internal';break
      case 'pair':[a.patterns,b.patterns]=[b.patterns,a.patterns];break
      case 'release':fm.firmware.transfers.reverse();break
      case 'edit':keys.live=copy(keys.patterns[0]);break
      case 'beat':beats.patterns.pop();break
      case 'kick':kick.patterns[15].steps[15]^=1;break
      case 'studio':{
        const p=project(candidate.studio)
        p.bpm=p.bpm===240?239:p.bpm+1
        candidate.studio=encode(p);break
      }
      default:throw Error('Unknown restore trial.')
    }
  }
  async function restore(data,pin,refs,fault='exact'){
    const input=new Uint8Array(data)
    if(fault==='corrupt')input[0]^=1
    const baseline=await open(input,pin,refs)
    // Deserialize independently into an empty destination, including the project.
    const candidate=JSON.parse(decode(input))
    inject(candidate,fault)
    const changes=[]
    for(const [id,label] of profiles){
      const a=baseline.units[id], b=candidate.units[id]
      for(const [k,what] of Object.entries({config:'settings',firmware:'firmware identity',
        live:'working sequence',currentVoice:'working voice'})){
        if(!same(a[k],b[k]))changes.push(label+' · '+what)
      }
      for(const k of ['patterns','programs']){
        const changed=[]
        a[k]?.forEach((v,i)=>{if(!same(v,b[k][i]))changed.push(i+1)})
        if(changed.length)changes.push(label+' · '+k+' '+changed.join(', '))
      }
    }
    if(candidate.studio!==baseline.studio)changes.push('Studio project')
    if(!same(candidate.preservation,baseline.preservation))changes.push('Preservation records')
    const before=await inventory(baseline.units.fm),after=await inventory(candidate.units.fm)
    const links=[]
    before.sequences.forEach(({program},i)=>{
      const next=after.sequences[i].program
      if(before.programs[program-1]!==after.programs[next-1])links.push(i+1)
    })
    const readback=await hash(bytes(encode(candidate)))
    const ok=readback===pin.toLowerCase()&&!changes.length&&!links.length
    if(ok)validate(candidate,refs)
    return {ok,readback,changes,links,before,after,restored:ok?candidate:null,physical_restore:'unverified'}
  }
  return {fixture,profiles,settings,faults,limit,backup,restore,open,hash,bytes,decode,parse,project,inventory}
})()
