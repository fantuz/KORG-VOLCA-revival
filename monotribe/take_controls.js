// Use the audio clock for the clicks. The event recorder uses performance.now().
'use strict'
globalThis.SoloRecord=({create,ready,reset,update,name,describe})=>{
  const $=id=>document.getElementById(id),button=$('recordTake'),info=$('takeInfo')
  let last,timer,clicks=[],start=null,attempt=0
  const inputs=['takeBpm','takeBars','countIn']
  const recorder=create(t=>{
    clearInterval(timer)
    for(const tone of clicks)tone.stop()
    clicks=[]
    if(t)last=t
    const points=t?.controls?.length??t?.events?.filter(e=>e.id!==undefined).length
    info.textContent=t?describe(t)+(points?' '+points+' control changes.':'')+(t.trimmed?' Input trimmed.':'')+(t.expression?' Some gestures omitted.':'')+
      ' Save take, then choose Open in Studio.':'Capture cancelled. No new notes.'
    refresh()
  })
  function refresh(){
    const armed=recorder.armed
    button.textContent=armed?'■ Stop':+$('takeBars').value===1?'● Capture bar':'● Capture take'
    button.setAttribute('aria-pressed',String(armed))
    for(const id of inputs)$(id).disabled=armed
    $('saveTake').disabled=armed||!last
    update?.(armed)
  }
  function hint(){
    refresh()
    info.textContent=$('countIn').checked?'Four clicks, then record from beat one. Rests are kept.':
      'First note starts recording in 4/4. Open the saved take in Studio.'
  }
  $('takeBars').onchange=$('countIn').onchange=hint
  function count(ctx,bpm){
    const first=ctx.currentTime+.06,beat=60/bpm
    for(let i=0;i<4;i++){
      const at=first+i*beat,tone=ctx.createOscillator(),gain=ctx.createGain()
      tone.frequency.value=i?750:1050
      gain.gain.setValueAtTime(.075,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.045)
      tone.connect(gain).connect(ctx.destination)
      tone.onended=()=>{tone.disconnect();gain.disconnect()}
      tone.start(at);tone.stop(at+.05);clicks.push(tone)
    }
    return performance.now()+1000*(first+4*beat-ctx.currentTime)
  }
  button.onclick=async()=>{
    if(recorder.armed)return recorder.stop()
    const bpm=+$('takeBpm').value,bars=+$('takeBars').value,lead=$('countIn').checked
    if(!Number.isInteger(bpm)||bpm<40||bpm>240){info.textContent='Choose 40 to 240 BPM.';return}
    if(last&&!confirm('Record over the last take? Save it first to keep a copy.'))return
    const ticket=++attempt
    button.disabled=true
    try{
      const ctx=await ready()
      if(!ctx||ctx.state!=='running'||ticket!==attempt)return
      reset()
      start=lead?count(ctx,bpm):null
      recorder.arm(bpm,bars,start);refresh()
      info.textContent=lead?'Count in · 4':'Ready · Play the first note to start.'
      timer=setInterval(()=>{
        const r=recorder.poll()
        if(!r)return
        if(start!==null&&performance.now()<start)
          info.textContent='Count in · '+Math.min(4,Math.ceil((start-performance.now())*bpm/60000))
        else if(start!==null||r.count)
          info.textContent='Recording · Bar '+(1+Math.floor((r.beat-1)/4))+' / '+bars+
            ' · Beat '+(1+(r.beat-1)%4)+' · '+r.count+(r.count===1?' note':' notes')
      },35)
    }finally{button.disabled=false}
  }
  $('saveTake').onclick=()=>{
    if(!last)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(last)],{type:'application/json'}))
    a.download=name+'-Solo.take.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  for(const event of ['pagehide','blur'])window.addEventListener(event,()=>{++attempt;recorder.stop()})
  hint()
  return recorder
}
