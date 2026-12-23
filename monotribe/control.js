// One eight-position controller lane. The pointer, keyboard and incoming MIDI
// share the same tick grid. Only an accepted edit or a complete pass commits.
'use strict'
globalThis.TribeControl=(()=>{
  function create({state,next,position,start,commit,cancelRibbon}){
    const $=id=>document.getElementById(id)
    const svg=$('envelope'), lane=$('controller'), arm=$('ccArm')
    const tick=$('ccTick'), value=$('ccValue'), status=$('ccState')
    const seen={a:new Map(),b:new Map()}
    let recording=null, stroke=null
    const cc=()=>Number(lane.value)
    function saved(){
      const {pattern,unit}=state()
      return new Map((pattern.automation?.[unit]||[]).filter(e=>e.cc===cc()).map(e=>[e.at,e.value]))
    }
    function order(points){return [...points].sort((a,b)=>a[0]-b[0])}
    function at(points,t){
      const rows=order(points)
      return rows.findLast(p=>p[0]<=t)?.[1]??rows.at(-1)?.[1]??64
    }
    function paint(points,read=true){
      const t=Number(tick.value)
      if(read)value.value=at(points,t)
      for(const input of [tick,value]){
        $(input.id+'Out').textContent=input.value
        input.style.setProperty('--fill',100*input.value/input.max+'%')
      }
      const y=v=>146-142*v/127
      const line=points.size?'M0 '+y(at(points,0))+order(points).map(([n,v])=>'H'+n*5+'V'+y(v)).join('')+'H960':''
      $('ccLine').setAttribute('d',line)
      $('ccShade').setAttribute('d',line?line+'V150H0Z':'')
      $('ccMarker').setAttribute('d','M'+(t*5+2.5)+' 0v150')
      $('ccDelete').disabled=!!recording||!points.has(t)
      $('ccClear').disabled=!!recording||!points.size
      $('ccSummary').textContent='Unit '+state().unit.toUpperCase()+' · CC '+cc()+' · '+points.size+' points'
    }
    function display(){
      const active=!!recording
      arm.setAttribute('aria-pressed',String(active))
      arm.textContent=active?'Cancel':'Record CC'
      for(const id of ['ccTick','controller','ccSet'])$(id).disabled=active
      $('record').disabled=active||state().external
      $('dub').disabled=active
      if(!active)status.textContent='Draw a curve or set a point. Record CC captures one turn from Value or the selected MIDI controller.'
      paint(recording?.points||saved())
    }
    function cancel(){
      if(!recording&&!stroke)return
      recording=stroke=null
      display()
    }
    function sync(pos){
      if(!recording)return
      const r=recording
      r.turn??=next(pos)
      if(pos<r.turn){
        status.textContent='Armed · '+Math.ceil(r.turn-pos)+' steps until this unit plays.'
        return
      }
      if(pos>=r.turn+8){
        recording=null
        display()
        if(r.points.size){
          commit(cc(),r.points,true)
          status.textContent='Recorded '+r.points.size+' points. Undo restores the previous lane.'
        }else status.textContent='No values received. Original lane kept.'
        return
      }
      const t=Math.max(0,Math.floor((pos-r.turn)*24))
      if(Number(tick.value)!==t||!r.started){
        tick.value=t
        r.started=true
        paint(r.points,false)
        status.textContent='Recording '+(1+Math.floor(t/24))+' / 8 · Move Value or send CC '+cc()+'.'
      }
    }
    function write(v,event){
      const pos=position()
      if(!recording||pos===null||recording.turn===null)return
      if(pos<recording.turn||pos>=recording.turn+8)return
      let source=pos
      if(event){
        recording.offset??=event.offset
        source=position(event.time,recording.offset)
      }
      const t=Math.max(0,Math.min(191,Math.floor((source-recording.turn)*24+1e-8)))
      tick.value=t
      recording.points.set(t,v)
      paint(recording.points)
    }
    function incoming(e){
      seen[e.unit].set(e.cc,e.value)
      if(e.unit!==state().unit||e.cc!==cc())return
      value.value=e.value
      if(recording)write(e.value,e)
      else if(!stroke){
        paint(saved(),false)
        status.textContent='Input · CC '+e.cc+' = '+e.value+' · Set point to keep, or arm Record CC.'
      }
    }
    function monitor(unit){
      return Array.from(seen[unit],([cc,value])=>({cc,value}))
    }
    function reset(){seen.a.clear();seen.b.clear()}
    arm.onclick=()=>{
      if(recording){cancel();return}
      if(state().launching){status.textContent='Wait for the queued scene or cancel its launch first.';return}
      if(next(0)===null){status.textContent='Choose a pattern and unit in the active order.';return}
      cancelRibbon()
      const pos=position()
      recording={turn:pos===null?null:next(pos),points:new Map()}
      display()
      if(pos!==null)sync(pos)
      else if(state().external)status.textContent='Armed · Send Start or Continue and clock.'
      else{
        recording.turn=next(0)
        start(recording.turn)
      }
    }
    tick.oninput=()=>paint(saved())
    value.oninput=()=>{
      if(recording){paint(recording.points,false);write(+value.value)}
      else paint(saved(),false)
    }
    lane.onchange=()=>{tick.value=0;display()}
    $('ccSet').onclick=()=>commit(cc(),saved().set(+tick.value,+value.value))
    $('ccDelete').onclick=()=>{const p=saved();p.delete(+tick.value);commit(cc(),p)}
    $('ccClear').onclick=()=>commit(cc(),new Map())
    function draw(e){
      if(!stroke||stroke.id!==e.pointerId)return
      const box=svg.getBoundingClientRect()
      const t=Math.min(191,Math.max(0,Math.floor((e.clientX-box.left)*192/box.width)))
      const v=Math.min(127,Math.max(0,Math.round(127*(1-(e.clientY-box.top)/box.height))))
      const {last,previous,points}=stroke
      if(last!==undefined&&last!==t){
        const dir=Math.sign(t-last)
        for(let i=last+dir;i!==t;i+=dir)points.set(i,Math.round(previous+(v-previous)*(i-last)/(t-last)))
      }
      points.set(t,v)
      stroke.last=t
      stroke.previous=v
      tick.value=t
      paint(points)
    }
    svg.onpointerdown=e=>{
      if(recording||stroke||e.button!==0)return
      svg.setPointerCapture(e.pointerId)
      stroke={id:e.pointerId,points:saved()}
      draw(e)
    }
    svg.onpointermove=draw
    svg.onpointerup=e=>{
      if(!stroke||stroke.id!==e.pointerId)return
      draw(e)
      const result=stroke.points
      stroke=null
      commit(cc(),result)
    }
    svg.onlostpointercapture=svg.onpointercancel=e=>{if(stroke?.id===e.pointerId)cancel()}
    window.addEventListener('blur',cancel)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
    return {display,cancel,sync,incoming,monitor,reset,
      get recordingEnd(){return recording&&recording.turn!==null?recording.turn+8:0}}
  }
  return {create}
})()
