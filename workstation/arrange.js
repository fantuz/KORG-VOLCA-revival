// Stage edits locally. Only Apply changes the project, in one undo entry.
'use strict'
;(()=>{
  const dialog=$('song'),strip=$('mapStrip'),points=$('points')
  const [bar,tick,bpm,meter]=['editBar','editTick','editBpm','editMeter'].map($)
  const info=text=>$('mapStatus').textContent=text
  const rate=us=>Number((60000000/us).toFixed(5))
  const seconds=value=>(Math.round(value*100)/100).toFixed(2)+' s'
  const chain=()=>$('songText').value.toUpperCase().replace(/\s/g,'')
  let rows,map,dirty,taps=[],startStep=0
  const match=r=>r.bar===+bar.value&&r.tick===+tick.value
  const laneNames=['Bass','Keys','Tribe A','Tribe B','Beats','Kick']
  for(const [i,name] of laneNames.entries())add($('cueLabels'),'span','',name).style.color=colors[i]
  function chooseStep(step){
    const n=+bar.value,b=map?.bars[n-1]
    startStep=b&&step<b.steps?step:0
    $('cueTime').textContent=b?'Step '+(startStep+1)+' · '+seconds(map.secondsAt(b.tick+24*startStep)):''
    $('cuePlay').textContent='Apply & play from bar '+(b?n:'…')+(startStep?' · step '+(startStep+1):'')
    for(const [k,cell] of [...$('cueSteps').children].entries())pressed(cell,k===startStep)
  }
  function drawCue(active){
    const cells=$('cueSteps')
    cells.replaceChildren()
    $('cuePanel').hidden=!active
    if(!active)return chooseStep(0)
    for(let step=0;step<active.steps;step++){
      const {scene,position}=S.cue(map,active.bar-1,step)
      const levels=S.attacks(p,scene,position)
      const label=laneNames.filter((_,i)=>levels[i]).join(', ')||'no attack'
      const cell=button(cells,'','','Step '+(step+1)+' · '+label,()=>chooseStep(step))
      add(cell,'span','',step+1)
      levels.forEach((level,g)=>{
        const mark=add(cell,'i')
        if(level){
          mark.style.background=colors[g]
          mark.style.opacity=.5+level/254
        }
      })
    }
    chooseStep(startStep)
  }
  function select(n,at=0,step=0){
    startStep=step;taps=[]
    bar.value=n;tick.value=at
    const r=rows.find(match)
    bpm.value=r?.us?rate(r.us):''
    meter.value=r?.meter??''
    dirty=false
    info('')
    highlight()
    for(const list of [strip,points]){
      const current=list.querySelector('[aria-pressed=true]')
      if(current)current.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  }
  function highlight(){
    const n=+bar.value,t=+tick.value
    const active=map?.bars[n-1]
    const steps=active?.steps??S.barSteps({timing:rows},n-1)
    meter.disabled=t!==0
    $('pointHelp').textContent=steps+' steps · ticks 0–'+(steps*24-1)
    $('dropPoint').disabled=!rows.some(match)
    $('cuePlay').disabled=!active||playing||ports.mode!=='internal'
    drawCue(active)
    for(const [i,b] of [...strip.children].entries())pressed(b,i===n-1)
    for(const [i,b] of [...points.children].entries())pressed(b,match(rows[i]))
  }
  function draw(){
    const value=chain()
    map=/^[A-H]{1,256}$/.test(value)?S.timeline({...p,chain:value,chaining:true,timing:rows}):null
    $('setChain').disabled=!map
    $('bars').textContent=map?value.length+(value.length===1?' bar · ':' bars · ')+seconds(map.seconds):'Use 1–256 letters A–H.'
    const scroll=strip.scrollLeft
    strip.replaceChildren()
    for(const b of map?.bars??[]){
      const key=fmt(b.bar)+' · '+value[b.bar-1]
      const caption=b.meter+' · '+Number(rate(b.us).toFixed(2))
      const item=button(strip,'','','Bar '+key+' · '+caption+' BPM',()=>select(b.bar))
      add(item,'b','',key)
      add(item,'span','',caption)
      add(item,'small','',seconds(map.secondsAt(b.tick)))
    }
    strip.scrollLeft=scroll
    const layers=$('songLayers')
    layers.replaceChildren()
    layers.hidden=!map||!p.rackClips
    if(!layers.hidden){
      add(layers,'small','','RACK LAYERS · Select a start bar. Move or remove clips in MIDI Rack.')
      const lanes=RackClips.lanes(p,map)
      for(const [i,clip] of p.rackClips.entries()){
        const lane=lanes.find(l=>l.id===i)
        const parts=clip.take.tracks.map(r=>RackTape.names[r.slot]).join(' + ')
        const title='Bar '+clip.bar+' · '+parts
        const item=button(layers,'layerRow','',title,()=>select(clip.bar))
        add(item,'span','',title)
        item.disabled=!lane
        const line=add(item,'span','layerLine',lane?'':'Outside current range')
        if(lane){
          const marker=add(line,'span','','')
          marker.style.marginLeft=(lane.begin/map.ticks*100)+'%'
          marker.style.width=((lane.end-lane.begin)/map.ticks*100)+'%'
        }
      }
    }
    points.replaceChildren()
    for(const r of rows){
      const label=['Bar '+r.bar+(r.tick?' +'+r.tick:''),r.us?rate(r.us)+' BPM':'',r.meter,
        r.bar>value.length?'saved outside chain':''].filter(Boolean).join(' · ')
      button(points,'',label,'Edit '+label,()=>select(r.bar,r.tick))
    }
    highlight()
  }
  function edit(remove){
    if(!bar.reportValidity()||!tick.reportValidity()||(!remove&&!bpm.reportValidity()))return
    const next=rows.filter(r=>!match(r))
    const r={bar:+bar.value,tick:+tick.value}
    if(!remove){
      if(meter.value&&!meter.disabled){
        r.meter=meter.value.trim()
        if(!S.meterSteps(r.meter))return info('Use 1–32 sixteenth steps per bar with a denominator of 2, 4, 8 or 16.')
      }
      if(bpm.value)r.us=Math.round(60000000/+bpm.value)
      if(!r.meter&&!r.us)return info('Enter a tempo or meter, or use Remove.')
      next.push(r)
    }
    if(next.length>4096)return info('Remove a change before adding another. The limit is 4,096.')
    next.sort((a,b)=>a.bar-b.bar||a.tick-b.tick)
    let length=384
    for(const point of next){
      if(point.meter)length=S.meterSteps(point.meter)*24
      if(point.tick>=length)return info('Bar '+point.bar+' ends before tick '+point.tick+'. Move that tempo change first.')
    }
    rows=next
    draw();select(r.bar,r.tick,startStep)
  }
  function apply(play){
    if(!map||!dialog.open)return
    if(dirty)return info('Press Set change to keep the edited fields or select a bar to discard them.')
    if(recorder?.active||recordPending||playing&&play)return info('Stop the transport before applying changes.')
    if(play&&(!map.bars[+bar.value-1]||ports.mode!=='internal'))return info('Select a bar with internal clock enabled.')
    const newMap=JSON.stringify(p.timing??[])!==JSON.stringify(rows)
    if(clock&&(play||newMap||p.rackClips))halt(true)
    change(()=>{
      p.chain=chain();p.chaining=true
      if(newMap){
        if(rows.length)p.timing=rows
        else delete p.timing
      }
    })
    if(clock){clock.index=-1;clock.queued=null}
    dialog.close()
    if(play){
      clock=S.cue(map,+bar.value-1,startStep)
      lastScene=clock.scene
      $('play').click()
    }
  }
  $('arrange').onclick=$('timeBadge').onclick=()=>{
    rows=S.clone(p.timing??[])
    $('songText').value=p.chain
    draw();dialog.showModal();select(Math.max(1,(shown?.index??0)+1))
  }
  for(const letter of S.letters)button($('songButtons'),'',letter,'Append '+letter,()=>{
    $('songText').value+=letter
    draw()
  })
  $('songText').oninput=draw
  for(const input of [bar,tick])input.oninput=()=>{
    if(input===bar)startStep=0
    taps=[]
    if(bar.validity.valid&&tick.validity.valid){
      const r=rows.find(match)
      bpm.value=r?.us?rate(r.us):''
      meter.value=r?.meter??''
      dirty=false
    }
    highlight()
  }
  meter.oninput=bpm.oninput=()=>{dirty=true;taps=[];info('Press Set change to update the map.')}
  $('tapTempo').onclick=e=>{
    const result=S.tapTempo(taps,e.timeStamp)
    taps=result.taps
    if(!result.bpm)return info(taps.length<3?'Tap again on the next quarter note.':'Tap between 40 and 240 BPM.')
    bpm.value=result.bpm
    dirty=true
    info(result.bpm+' BPM · Press Set change to keep this tempo.')
  }
  $('putPoint').onclick=()=>edit(false)
  $('dropPoint').onclick=()=>edit(true)
  $('setChain').onclick=()=>apply(false)
  $('cuePlay').onclick=()=>apply(true)
})()
