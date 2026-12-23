// Audition the independent source without changing Studio playback, routes or drafts.
'use strict'
;(()=>{
  const dialog=$('tribeOriginal'),menu=$('originalOrder'),player=$('originalAudio')
  const status=$('originalStatus'),wav=$('originalWav'),voices=$('originalVoices')
  const busy=()=>playing||recordPending||recorder?.active
  let job,origin,url,file,timeout
  function cancel(){
    clearTimeout(timeout)
    job?.terminate()
    job=null
    player.pause()
    player.removeAttribute('src')
    player.load()
    if(url)URL.revokeObjectURL(url)
    file=url=null
    wav.disabled=true
  }
  function release(){
    cancel()
    origin=null
  }
  function show(){
    cancel()
    const index=menu.value===''?null:Number(menu.value)
    const setup=TribePerformance.sourcePlan(origin,index)
    const keys=[...new Set(setup.plan.order)]
    const row=origin.patterns[keys[0]]
    voices.replaceChildren()
    for(const u of ['a','b']){
      const tone=row.panel[u].tone,mod=row.analog[u]
      const line=add(voices,'div')
      add(line,'b',null,u.toUpperCase()+' · '+tone.wave+' / '+tone.env)
      add(line,'span',null,tone.cutoff+' Hz · '+(mod.lfo??'hold')+' LFO')
      add(line,'span',null,(mod.drumModel??'classic')+' drums')
    }
    status.textContent='Rendering locally…'
    function failed(){
      cancel()
      status.textContent='Preview unavailable. Save the Live set to hear it in MONOTRIBE Live.'
    }
    try{
      const worker=job=TribeAudio.worker()
      timeout=setTimeout(()=>{if(job===worker)failed()},30000)
      worker.onerror=e=>{e.preventDefault();if(job===worker)failed()}
      worker.onmessageerror=()=>{if(job===worker)failed()}
      worker.onmessage=({data})=>{
        if(job!==worker||!dialog.open||origin!==p.monotribeOriginal)return
        clearTimeout(timeout)
        worker.terminate()
        job=null
        try{
          file=new Blob([TribeAudio.wav(data.samples,setup.rate)],{type:'audio/wav'})
          player.src=url=URL.createObjectURL(file)
          player.preload='metadata'
          wav.disabled=false
          status.textContent=(data.samples.length/setup.rate).toFixed(2)+' s · 44.1 kHz mono · '+(keys.length>1?'Showing opening voices':'Ready')
        }catch{failed()}
      }
      worker.postMessage(setup)
    }catch{failed()}
  }
  $('openOriginal').onclick=()=>{
    if(busy())return message('Stop playback and recording to preview the original.')
    if(!p.monotribeOriginal)return
    origin=p.monotribeOriginal
    const s=origin
    $('originalInfo').textContent=s.patterns.length+' pattern'+(s.patterns.length===1?'':'s')+' · '+s.patterns[0].panel.bpm+' BPM · '+
      (s.chain?'Chain '+s.order.map(k=>k+1).join(' → '):'Selected pattern '+(s.selected+1))
    menu.replaceChildren(new Option('Saved performance',''))
    s.patterns.forEach((pat,k)=>menu.add(new Option('Pattern '+(k+1)+' · '+pat.panel.mode,k)))
    dialog.showModal()
    show()
  }
  menu.onchange=show
  wav.onclick=()=>{if(file)download('Monotribe-original'+(menu.value?'-'+(+menu.value+1):'')+'.wav',file)}
  $('originalSave').onclick=()=>{if(origin)download('Monotribe-original.json',origin)}
  $('originalRemove').onclick=()=>{
    if(busy()||!origin||origin!==p.monotribeOriginal)return
    if(!confirm('Remove the complete Live original from this project? Studio tracks and takes stay intact. Undo can restore the original.'))return
    dialog.close()
    change(()=>{delete p.monotribeOriginal})
    showRack()
    message('Live original removed. Save a new project to share this version.')
  }
  dialog.onclose=release
  addEventListener('pagehide',()=>{if(dialog.open){release();dialog.close()}})
})()
