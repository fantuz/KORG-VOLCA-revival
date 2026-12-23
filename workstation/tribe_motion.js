// A local Monotribe turn is independent of the arrangement automation editor.
'use strict'
;(()=>{
  const dialog=$('tribeMotion'),bank=$('motionUnit'),plot=$('motionPlot')
  const tick=$('motionTick'),value=$('motionValue'),cc=()=>+$('motionCC').value
  let stroke,edits=0
  const busy=()=>playing||recordPending||recorder?.active
  const unit=()=>+bank.value===4?'a':'b'
  function read(){
    const i=+bank.value,row=p.scenes[scene][i]
    const original=p.monotribeMotion?.find(t=>t.scene===scene&&t.unit===unit())
    if(original)return S.motionTake(p,scene,i)
    return {scene,unit:unit(),length:row.length,steps:S.clone(row.steps),rotation:0,
      flux:!!S.fluxTake(p,scene,i),points:[],
      pads:row.steps.map((s,n)=>({...s,active:n<row.length,volume:100}))}
  }
  function lane(){
    return new Map((read()?.points??[]).filter(e=>e.cc===cc()).map(e=>[e.at,e.value]))
  }
  function paint(map=lane()){
    const points=[...map].sort((a,b)=>a[0]-b[0]),x=+tick.value
    const last=points.at(-1)?.[1]??64
    value.value=points.findLast(([t])=>t<=x)?.[1]??last
    const y=v=>148-144*v/127
    const line=points.length?'M0 '+y(last)+points.map(([t,v])=>'H'+t*5+'V'+y(v)).join('')+'H960':''
    $('motionCurve').setAttribute('d',line)
    $('motionFill').setAttribute('d',line?line+'V152H0Z':'')
    $('motionCursor').setAttribute('d','M'+(5*x+2.5)+' 0v152')
    $('motionCount').textContent=map.size+(map.size===1?' point':' points')
    $('motionDelete').disabled=!map.has(x)
    $('motionClear').disabled=!map.size
  }
  function edit(fn){
    const before=read()
    if(!before||busy())return display()
    const next=S.clone(before)
    fn(next)
    if(JSON.stringify(next)===JSON.stringify(before))return display()
    change(()=>{
      const takes=p.monotribeMotion??=[]
      const j=takes.findIndex(t=>t.scene===scene&&t.unit===unit())
      if(j<0)takes.push(next)
      else takes[j]=next
    })
    edits++
    display()
  }
  function commit(points){
    edit(t=>{
      t.points=t.points.filter(e=>e.cc!==cc())
      for(const [at,v] of points)t.points.push({at,value:v,cc:cc()})
      t.points.sort((a,b)=>a.at-b.at||a.cc-b.cc)
    })
  }
  const levels=Array.from({length:8},(_,j)=>{
    const label=add($('motionLevels'),'label'),text=add(label,'span'),slider=add(label,'input')
    slider.type='range'
    slider.min=0
    slider.max=127
    slider.setAttribute('aria-label','Volume pad '+(j+1))
    slider.oninput=()=>text.textContent='Pad '+(j+1)+' · '+slider.value
    slider.onchange=()=>edit(t=>t.pads[j].volume=+slider.value)
    return {label,text,slider}
  })
  function display(){
    const take=read()
    stroke=null
    $('motionScene').textContent='Scene '+S.letters[scene]
    $('motionEdit').disabled=!take||busy()
    $('motionUndo').disabled=!edits||!undo.length||busy()
    $('motionState').textContent=busy()?'Stop playback before editing.':!take?
      'This grid changed. Undo the row edit in Studio to use the saved motion.':
      (take.flux?'Flux':'Grid')+' · '+take.pads.filter(s=>s.active).length+' active pads · '+take.points.length+' controller points'
    levels.forEach(({label,text,slider},j)=>{
      const pad=take?.pads[j]
      label.classList.toggle('missed',!pad?.active)
      slider.value=pad?.volume??0
      slider.oninput()
      if(pad&&!pad.active)text.textContent+=' · off'
    })
    paint()
  }
  $('openMotion').onclick=()=>{
    bank.value=part>=8&&part<=11?'8':'4'
    tick.value=0
    edits=0
    display()
    dialog.showModal()
  }
  $('motionUndo').onclick=()=>{
    if(!edits||busy())return
    historyMove(undo,redo)
    edits--
    display()
  }
  bank.onchange=$('motionCC').onchange=display
  tick.oninput=()=>{if(tick.validity.valid&&tick.value!=='')paint()}
  $('motionSet').onclick=()=>{
    if([tick,value].every(e=>e.value!==''&&e.reportValidity()))commit(lane().set(+tick.value,+value.value))
  }
  $('motionDelete').onclick=()=>{const map=lane();map.delete(+tick.value);commit(map)}
  $('motionClear').onclick=()=>commit(new Map())
  function draw(e){
    if(!stroke||stroke.id!==e.pointerId)return
    const r=plot.getBoundingClientRect()
    const at=Math.max(0,Math.min(191,Math.floor((e.clientX-r.left)*192/r.width)))
    const v=Math.max(0,Math.min(127,Math.round(127*(1-(e.clientY-r.top)/r.height))))
    const {points,previous,prior}=stroke
    if(previous!=null&&previous!==at){
      const dir=Math.sign(at-previous)
      for(let n=previous+dir;n!==at;n+=dir)
        points.set(n,Math.round(prior+(v-prior)*(n-previous)/(at-previous)))
    }
    points.set(at,v)
    stroke.previous=at
    stroke.prior=v
    tick.value=at
    paint(points)
  }
  plot.onpointerdown=e=>{
    if(e.button!==0||stroke||$('motionEdit').disabled)return
    plot.setPointerCapture(e.pointerId)
    stroke={id:e.pointerId,points:lane()}
    draw(e)
  }
  plot.onpointermove=draw
  plot.onpointerup=e=>{
    if(stroke?.id!==e.pointerId)return
    draw(e)
    commit(stroke.points)
  }
  plot.onpointercancel=plot.onlostpointercapture=e=>{if(e.pointerId===stroke?.id)display()}
  dialog.onclose=()=>{stroke=null}
})()
