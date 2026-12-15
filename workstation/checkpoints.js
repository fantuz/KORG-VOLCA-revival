// Optional browser-local recovery. Each successful commit replaces both slots atomically.
'use strict'
globalThis.StudioCheckpoints=(()=>{
  const database='volca-revival-studio-recovery-v1',store='workspace',key='points'
  const R=RecoveryRig,T=RecoveryTransaction,refs=RigReferences
  const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join('')
  const conflict=()=>Error('A different tab changed the checkpoints. Refresh and review them before saving again.')
  function connect(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(database,1)
      request.onupgradeneeded=()=>request.result.createObjectStore(store)
      request.onerror=()=>reject(request.error)
      request.onblocked=()=>{
        request.onsuccess=()=>request.result.close()
        reject(Error('Close other Studio windows and try again.'))
      }
      request.onsuccess=()=>{
        const db=request.result
        db.onversionchange=()=>db.close()
        resolve(db)
      }
    })
  }
  // All hashing is outside the short-lived transaction. Compare revisions in
  // the same read/write transaction that rotates the two committed copies.
  async function transaction(id,change,interrupt=false){
    const db=await connect()
    try{
      return await new Promise((resolve,reject)=>{
        const tx=change?db.transaction(store,'readwrite',{durability:'strict'}):db.transaction(store)
        const records=tx.objectStore(store),read=records.get(id)
        let result,failure,deliberate=false
        tx.oncomplete=()=>resolve(result)
        tx.onabort=()=>deliberate?resolve('aborted'):reject(failure||tx.error||Error('Storage transaction interrupted.'))
        read.onsuccess=()=>{
          result=read.result
          if(!change)return
          try{
            const next=change(result)
            const write=next===null?records.delete(id):records.put(next,id)
            if(interrupt)write.onsuccess=()=>{deliberate=true;tx.abort()}
          }catch(e){failure=e;tx.abort()}
        }
      })
    }finally{db.close()}
  }
  async function inspect(){
    const row=await transaction(key)
    if(row===undefined)return {token:null,points:[]}
    if(!row||typeof row.token!=='string'||!Array.isArray(row.copies)||row.copies.length>2)
      throw Error('Unknown checkpoint format. Keep your independent files and use a compatible editor.')
    const points=[]
    for(const copy of row.copies){
      try{
        if(!Number.isSafeInteger(copy?.time)||!Number.isFinite(new Date(copy.time).valueOf()))throw Error()
        const state=await T.stage(copy,refs)
        if(!state.preservation)throw Error()
        points.push({copy,name:R.project(state.studio).name})
      }catch{points.push({invalid:true})}
    }
    return {token:row.token,points}
  }
  async function save(snapshot,view){
    const saved=await R.backup(snapshot,refs)
    await T.stage(saved,refs)
    // Preserve an earlier readable copy if the newest one was damaged.
    const valid=view.points.filter(x=>!x.invalid)
    const previous=valid.find(x=>x.copy.pin!==saved.pin)
    const copies=[{...saved,time:Date.now()}]
    if(previous)copies.push(previous.copy)
    const generation=token()
    await transaction(key,current=>{
      if((current?.token??null)!==view.token)throw conflict()
      return {token:generation,copies}
    })
    const checked=await inspect()
    if(checked.token!==generation)throw conflict()
    if(checked.points[0]?.copy?.pin!==saved.pin)throw Error('Saved checkpoint failed readback. Keep your file backup.')
    return checked
  }
  async function clear(view){
    await transaction(key,current=>{
      if(current?.token!==view.token)throw conflict()
      return null
    })
    return inspect()
  }
  async function drill(){
    // Disposable key with synthetic data. The test must never modify the user's row.
    const id='trial-'+token()
    const old={...R.fixture(refs),format:'revival-virtual-rig/2',preservation:Preservation.empty()}
    const before=await R.backup(old,refs)
    old.units.fm.patterns[0].program=32
    const next=await R.backup(old,refs)
    try{
      await transaction(id,()=>before)
      const outcome=await transaction(id,()=>next,true)
      const actual=await transaction(id)
      if(outcome!=='aborted'||actual?.pin!==before.pin)throw Error('The original test copy did not survive.')
      await T.stage(actual,refs)
      await transaction(id,()=>next)
      await T.verify(old,await transaction(id),refs)
    }finally{await transaction(id,()=>null)}
  }
  function mount({snapshot,review,busy}){
    const panel=$('prStorage'),status=$('prPointStatus'),auto=$('prAuto')
    let view,working=false,timer,dirty=false
    function tell(text,bad=false){
      status.textContent=text
      status.classList.toggle('prBad',bad)
      $('prPointCount').textContent=bad?'· Check storage':view?.points.length?'· '+view.points.length+' saved':'· On this device'
    }
    function display(){
      const rows=$('prPoints')
      rows.replaceChildren()
      $('prClearPoints').hidden=!view.points.length
      $('openPreserve').classList.toggle('hasRecovery',!!view.points.length)
      for(const [i,point] of view.points.entries()){
        const row=add(rows,'div','prLine')
        const name=add(row,'strong','prWide',(i?'Previous':'Latest')+' · '+(point.invalid?'Unavailable':point.name))
        if(point.invalid){
          add(name,'small','','Integrity or format check failed. Try the other copy or a separate backup.')
          continue
        }
        add(name,'small','',new Date(point.copy.time).toLocaleString()+' · '+point.copy.pin.slice(0,12))
        button(row,'','Review','Review '+(i?'previous':'latest')+' checkpoint',async()=>{
          if(working||busy())return
          try{
            const latest=await transaction(key)
            if(!latest||latest.token!==view.token)throw conflict()
            const current=latest.copies[i]
            if(current?.pin!==point.copy.pin)throw conflict()
            if(await review(current)){
              panel.open=false
              $('prPreview').scrollIntoView({block:'nearest'})
            }
          }catch(e){error(e)}
        })
      }
    }
    function error(e){
      if(auto.checked)message('Checkpoint saving paused. Open Librarian → Backups → Crash recovery for details.')
      auto.checked=false
      dirty=false
      clearTimeout(timer)
      const msg=e?.name==='QuotaExceededError'?'Local storage is full.':
        ['SecurityError','InvalidStateError','UnknownError'].includes(e?.name)?'Local storage is unavailable here.':
        e?.message||'Could not verify local storage.'
      tell(msg+' Checkpoint saving paused. Use Create backup to save a file.',true)
    }
    async function task(fn){
      if(working)return
      working=true
      panel.setAttribute('aria-busy','true')
      try{
        await fn()
      }catch(e){error(e)}
      finally{
        working=false
        panel.removeAttribute('aria-busy')
        if(dirty&&auto.checked)edited()
      }
    }
    async function refresh(){
      view=await inspect()
      display()
      tell(view.points.length?'Choose Review to check a copy before restoring.':'No checkpoints in this profile.')
    }
    function edited(){
      if(!auto.checked)return
      dirty=true
      clearTimeout(timer)
      timer=setTimeout(()=>{
        if(working||busy()){edited();return}
        if(auto.checked&&dirty)write()
      },1800)
    }
    async function write(){
      if(working)return
      if(busy()){tell('Stop playback and finish the current operation before saving.');return}
      await task(async()=>{
        dirty=false
        const state=snapshot()
        if(!view)await refresh()
        if(view.points.some(p=>p.invalid)){
          if(auto.checked)throw Error('A saved copy failed verification. Review the other copy first.')
          if(!confirm('Replace unreadable checkpoints? Any verified previous copy will be retained.'))return
        }
        tell('Saving and checking this device…')
        view=await save(state,view)
        display()
        tell('Checkpoint saved and verified. Keep an independent file and digest too.')
      })
    }
    function allow(){
      return confirm('Store the full song, samples, virtual instruments and private records unencrypted in this profile? Only the two latest distinct copies are retained.')
    }
    $('prRefresh').onclick=()=>task(refresh)
    $('prSavePoint').onclick=()=>{if(!working&&allow())write()}
    auto.checked=false
    auto.onchange=()=>{
      clearTimeout(timer)
      if(auto.checked&&(working||busy()||!allow()))auto.checked=false
      if(auto.checked)write()
      else{dirty=false;tell('Automatic checkpoints off. Saved copies stay in this profile.')}
    }
    $('prClearPoints').onclick=()=>task(async()=>{
      if(!view||!confirm('Delete both local checkpoints and turn off automatic checkpoints? File backups stay on disk.'))return
      auto.checked=false;dirty=false;clearTimeout(timer)
      view=await clear(view)
      display()
      tell('Local checkpoints deleted.')
    })
    $('prCrashTest').onclick=()=>task(async()=>{
      tell('Interrupting a test write…')
      await drill()
      tell('Interrupted write rolled back. Original and retry verified. Your copies were untouched.')
    })
    panel.ontoggle=()=>{if(panel.open&&!view)task(refresh)}
    // Only offer recovery. Opening Studio never replaces a song or enables writes.
    if(!embedded)task(refresh)
    return {edited}
  }
  return {mount,inspect,save,clear,drill}
})()
