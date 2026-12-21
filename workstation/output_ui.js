'use strict'
;(()=>{
  const label=h=>h.charAt(0).toUpperCase()+h.slice(1)
  const status=text=>{$('outputStatus').textContent=text}
  const active=()=>'Using '+label(StudioOutput.current)+'.'
  const clear=()=>{$('outputRows').replaceChildren();$('saveOutput').hidden=true;result=null}
  let job=null,result=null,changed=false
  function ready(){
    if(job)return false
    if(preparingTake){status('Finish or cancel recording preparation first.');return false}
    if(playing||write||globalThis.StudioAutomation?.armed||recordPending||recorder?.active||ports.input||ports.output||ports.buses.length||
      ports.opening||testController||$('grant').disabled||$('connect').disabled||$('restoreAudio').disabled||
      $('play').disabled||$('runTiming').disabled||!$('cancelScan').hidden){
      status('Stop playback and recording, turn off Overdub, finish other checks and disconnect MIDI first.')
      return false
    }
    return true
  }
  function render(report){
    for(const g of report.groups){
      const p=document.createElement('p'),name=document.createElement('b')
      name.textContent=label(g.hint)+' · '+g.speeds.map(v=>v.toFixed(1)+'%').join(' / ')
      const base=g.samples.map(r=>r.baseMs==null?'unknown':r.baseMs.toFixed(1)+' ms')
      p.append(name,document.createElement('br'),'Base latency · '+base.join(' / '))
      $('outputRows').append(p)
    }
    const pick=report.suggestion
    status((pick?'Within 3% twice. Try '+label(pick)+'.':'No buffer stayed within 3% twice. Check the system output and retry.')+' '+active())
    $('saveOutput').hidden=false
  }
  $('saveOutput').onclick=()=>{
    if(result)download('Studio-output.json',{format:result.format,rows:result.rows})
  }
  $('useOutput').onclick=()=>{
    if(!ready())return
    const value=$('outputHint').value
    if(StudioOutput.current===value){status(active());return}
    StudioOutput.apply(value)
    if(ctx){
      suspendStudio('Audio buffer changed.')
      $('io').close()
    }
    status(active()+' Run a one-minute rehearsal to check your choice.')
  }
  $('checkOutput').onclick=async()=>{
    if(!ready())return
    if(typeof AudioContext==='undefined'){status('Web Audio is unavailable.');return}
    changed=false
    job=new AbortController()
    const buttons=['play','grant','connect','probe','runTiming','checkSong','checkSet','checkOutput','useOutput','outputHint'].map($)
    const before=buttons.map(b=>b.disabled)
    for(const b of buttons)b.disabled=true
    const wasInert=$('ccEditor').inert
    $('ccEditor').inert=true
    StudioTimingCompare.busy(true)
    clear()
    $('stopOutput').hidden=false
    try{
      result=await StudioOutput.compare(job.signal,(hint,n)=>status('Checking '+label(hint)+' · '+n+' of 6'))
      render(result)
    }catch(e){if(!changed)status(e.message+' '+active())}
    finally{
      buttons.forEach((b,i)=>b.disabled=before[i])
      $('ccEditor').inert=wasInert
      StudioTimingCompare.busy(false)
      $('stopOutput').hidden=true
      job=null
    }
  }
  const cancel=()=>job?.abort()
  $('stopOutput').onclick=cancel
  $('io').addEventListener('close',cancel)
  window.addEventListener('pagehide',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  navigator.mediaDevices?.addEventListener?.('devicechange',()=>{
    changed=true
    cancel()
    clear()
    status('Devices changed. Compare buffers again. '+active())
  })
})()
