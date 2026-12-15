// Mutable working state, a sealed archive and a separate comparison receipt.
;(()=>{
  const $=id=>document.getElementById(id),R=RecoveryRig,T=RecoveryTransaction
  const labels=Object.fromEntries(R.profiles.map(([id,name])=>[id,name]))
  let current=R.fixture(refs),selected='fm',slot=0,stage=0,busy=false
  let archive,pin,baseline,trial,checkpoint
  const options=(select,entries)=>select.replaceChildren(...entries.map(([key,name])=>new Option(name,key)))
  const show=(id,condition)=>{$(id).hidden=!condition}
  const message=(text,kind='')=>{
    $('status').className=kind
    $('status').textContent=text
  }
  options($('fault'),Object.entries(R.faults))
  options($('voice'),Array.from({length:32},(_,i)=>[i+1,'Voice '+(i+1)]))
  function download(name,content){
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:'application/json'}))
    a.href=url;a.download=name;a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  async function run(task){
    if(busy)return
    busy=true
    $('error').textContent=''
    const active=document.activeElement
    const controls=[...document.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')]
    controls.forEach(el=>el.disabled=true)
    try{await task()}
    catch(e){$('error').textContent=(e instanceof SyntaxError?'Invalid JSON.':e.message)+' No changes applied.'}
    finally{
      controls.forEach(el=>el.disabled=false)
      busy=false
      draw()
      if(active?.isConnected&&!active.disabled)active.focus()
    }
  }
  async function read(file){
    if(file.size>R.limit)throw Error('Choose a file up to 4 MiB.')
    return new Uint8Array(await file.arrayBuffer())
  }
  function choice(id,work){
    $(id).onchange=e=>{
      const file=e.target.files[0]
      e.target.value=''
      if(file)run(()=>work(file))
    }
  }
  function draw(){
    const editing=stage===0
    $('badge').textContent=['Editable','Backed up','Cleared','Restored'][stage]
    $('command').textContent=['Create backup','Clear virtual rig','Restore and verify','Edit restored copy'][stage]
    $('pin').textContent=pin||''
    show('receipt',!!archive)
    show('editor',!!current)
    show('empty',!current)
    show('choose',editing)
    show('download',stage===3)
    show('withNotes',!!current?.preservation)
    show('after',!!trial)
    show('existing',editing)
    show('trial',stage===2)
    show('rack',!!current)
    Array.from($('bar').children).forEach((node,i)=>node.className=i<stage?'done':i===stage?'now':'')
    if(!current){
      $('rack').replaceChildren()
      $('steps').replaceChildren()
      $('studioName').textContent='Waiting for restore'
      return
    }
    const p=R.project(current.studio)
    $('studioName').textContent=p.name+' · '+p.scenes.length+' scenes · '+p.bpm+' BPM'
    const unit=current.units[selected],fm=selected==='fm'
    $('rack').replaceChildren(...R.profiles.map(([id,name,count])=>{
      const button=document.createElement('button'),info=document.createElement('span')
      button.textContent=name
      button.setAttribute('aria-pressed',String(id===selected))
      info.textContent=count+(count===1?' slot':' slots')+' · '+current.units[id].firmware.version
      button.append(info)
      button.onclick=()=>{selected=id;slot=0;draw();$('rack').querySelector('[aria-pressed=true]').focus()}
      return button
    }))
    options($('slot'),[...unit.patterns.map((_,i)=>[i,'Slot '+(i+1)]),[-1,'Live edit']])
    $('slot').value=slot
    show('voiceField',fm)
    const pattern=slot===-1?unit.live:unit.patterns[slot]
    if(fm)$('voice').value=pattern.program
    $('voice').disabled=$('clock').disabled=!editing
    $('clock').value=unit.config.clock
    const [key,label,choices]=R.settings[unit.model]
    $('settingName').textContent=label
    options($('setting'),choices.map(x=>[x,x]))
    $('setting').value=unit.config[key]
    $('setting').disabled=!editing
    $('hint').textContent=labels[selected]+' · Channel '+unit.config.channel+' · '+unit.config.tempo+' BPM. '+
      (editing?'Toggle notes on this phrase. The bars show motion.':'Explore the saved slots and the separate live edit.')
    $('steps').style.gridTemplateColumns=pattern.steps.length===8?'repeat(8,minmax(0,1fr))':''
    $('steps').replaceChildren(...pattern.steps.map((note,i)=>{
      const b=document.createElement('button'),n=document.createElement('span')
      b.disabled=!editing
      b.title='Step '+(i+1)+(note?' · Note '+note:' · Rest')+' · Motion '+pattern.motion[i]
      b.setAttribute('aria-label',b.title)
      b.setAttribute('aria-pressed',String(!!note))
      b.style.setProperty('--h',8+pattern.motion[i]*.46+'%')
      n.textContent=i+1
      b.append(n)
      b.onclick=()=>{pattern.steps[i]=note?0:60;draw();$('steps').children[i].focus()}
      return b
    }))
  }
  $('slot').onchange=()=>{slot=Number($('slot').value);draw()}
  $('voice').onchange=()=>{
    const u=current.units.fm
    ;(slot===-1?u.live:u.patterns[slot]).program=Number($('voice').value)
    draw()
  }
  $('clock').onchange=()=>{current.units[selected].config.clock=$('clock').value;draw()}
  $('setting').onchange=()=>{
    const u=current.units[selected]
    u.config[R.settings[u.model][0]]=$('setting').value
    draw()
  }
  choice('project',async file=>{
    const raw=R.decode(await read(file))
    await R.backup({...current,studio:raw},refs)
    current.studio=raw
    message('Studio project checked. Create a backup to include the original file.')
  })
  async function seal(data,expected,state){
    const slots=await R.inventory(state.units.fm)
    checkpoint=await R.backup(current,refs)
    current=state
    archive=data;pin=expected;baseline=slots;trial=null
    stage=1
    $('existing').open=false
    $('rollback').open=false
    $('checks').textContent=''
    $('digest').value=''
    message('Backup checked. Save it and keep its SHA-256 separately. Clear only the virtual copy to continue.','good')
  }
  choice('archive',async file=>{
    const expected=$('digest').value.trim().toLowerCase(),data=await read(file)
    const state=await R.open(data,expected,refs)
    await seal(data,expected,state)
  })
  $('save').onclick=()=>download('rig.private.json',archive)
  $('download').onclick=()=>download('restored.volca.json',R.bytes(current.studio))
  $('before').onclick=()=>download('fm-before.case.json',JSON.stringify(baseline,null,2))
  $('after').onclick=()=>download('fm-trial.case.json',JSON.stringify(trial,null,2))
  $('interrupt').onclick=()=>run(async()=>{
    $('checks').textContent=''
    const {interruptions,rollbacks}=await T.rehearse({data:archive,pin},refs)
    $('checks').textContent=interruptions+' interruptions · '+rollbacks+' verified rollbacks · clean retry passed.'
  })
  $('undo').onclick=()=>run(async()=>{
    const prior=await T.stage(checkpoint,refs)
    await T.verify(prior,checkpoint,refs)
    current=prior
    stage=0
    archive=pin=baseline=trial=checkpoint=null
    message('Previous edits recovered and verified. Files on disk are unchanged.','good')
  })
  $('command').onclick=()=>run(async()=>{
    if(stage===0){
      const saved=await R.backup(current,refs)
      await seal(saved.data,saved.pin,current)
    }else if(stage===1){
      current=null
      stage=2
      $('fault').value='exact'
      message('Working copy cleared. Restore the clean backup or introduce a fault in a disposable copy.')
    }else if(stage===2){
      const fault=$('fault').value
      let result
      try{result=await R.restore(archive,pin,refs,fault)}
      catch(e){
        if(fault!=='corrupt'||!e.message.startsWith('SHA-256 mismatch'))throw e
        trial=null
        message('Damaged file rejected before opening. The backup is intact. Try Clean copy.','bad')
        return
      }
      trial=result.after
      if(!result.ok){
        const links=result.links.length?'Wrong or missing FM sound in sequence '+result.links.join(', ')+'.':
          'All 16 FM sound links match.'
        const fm=['swapped','missing','bank','relinked'].includes(fault)
        const detail=fm?RestorePreview.explainFM(result.before,result.after):result.changes.join(' / ')+'. '+links
        message('Restore rejected. '+detail+'. Try Clean copy.','bad')
        return
      }
      const restored=await T.stage({data:archive,pin},refs)
      await T.verify(restored,{data:archive,pin},refs)
      current=restored
      stage=3
      message('Verified byte for byte. Seven units, 58 saved sequences, seven working phrases, 32 FM programs, the working voice and Studio project match.','good')
    }else{
      stage=0
      archive=pin=baseline=trial=checkpoint=null
      message('Editing a restored copy. Save a fresh backup after making changes.')
    }
  })
  message('Seven units · 58 saved sequences · 32 FM programs. Start with the demo or add your own Studio project.')
  draw()
})()
