// Passive input monitor. Keep notes and controllers separate so clock ticks,
// note releases and dense sweeps cannot bury the last knob movement.
'use strict'
globalThis.MidiWatch=function(output,targets,channel,tribe=false){
  const names={rate:'LFO rate',depth:'LFO depth',filterLfo:'LFO cutoff',amount:'VCF EG',vcoEG:'VCO EG',
    glide:'Portamento',pitch1:'Pitch 1',pitch2:'Pitch 2',pitch3:'Pitch 3'}
  let note='',cc='',frame,clock=false
  function draw(){
    if(frame)return
    frame=requestAnimationFrame(()=>{
      frame=0
      output.textContent=[note,cc].filter(Boolean).join('  ·  ')||(clock?'Clock received. Move a knob.':'')
      output.hidden=!output.textContent
    })
  }
  return {
    reset(){note=cc='';clock=false;draw()},
    receive(data,ready=true,action){
      const [status,key,value]=data,ch=(status&15)+1,op=status&240
      if(status===248&&!clock){clock=true;draw();return}
      if(data.length!==3||![128,144,176].includes(op)||key>127||value>127)return
      const wrong=+channel.value&&ch!==+channel.value&&!(tribe&&ch===10&&op!==176)
      const suffix=wrong?' · different channel':!ready?' · audio paused':''
      const prefix='Ch '+ch+' · '
      if(op===176){
        const id=targets[key]
        const text=id?(names[id]||id[0].toUpperCase()+id.slice(1)):'unmapped'
        cc=prefix+'CC '+key+' = '+value+(suffix||' → '+(action||text))
      }else note=prefix+'Note '+key+(op===144&&value?' on':' off')+suffix
      draw()
    }
  }
}
