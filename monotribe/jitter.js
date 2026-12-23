// Passive timing on one selected MIDI note input. The hot path stores only
// event times and dispatch ages. Analysis and painting run outside the callback.
'use strict'
globalThis.TribeJitter=(()=>{
  const {inputTime}=globalThis.TribeClock??require('./clock.js')
  const ordered=list=>list.slice().sort((a,b)=>a-b)
  function median(list){
    const sorted=ordered(list), i=list.length>>1
    return list.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2
  }
  const p95=list=>ordered(list)[Math.ceil(list.length*.95)-1]
  const round=n=>Math.round(n*1000)/1000
  function spread(values){
    const center=median(values), deviations=values.map(v=>Math.abs(v-center))
    return {medianMs:round(center),madMs:round(median(deviations)),
      p95DeviationMs:round(p95(deviations)),peakDeviationMs:round(Math.max(...deviations))}
  }

  function capture(mode,channel){
    if(!['clock','notes','paired'].includes(mode)||mode!=='clock'&&
        (!Number.isInteger(channel)||channel<1||channel>16))throw Error('Select a timing source.')
    const pulses=[],notes=[],ages=[]
    const primary=mode==='notes'?notes:pulses, limit=mode==='notes'?32:192
    let waiting=mode==='paired',end=null,fallbacks=0
    function receive({data,timeStamp},received){
      if(end||!data?.length||!Number.isFinite(received)||received<0)return
      const status=data[0]
      if(data.length===1&&(status===0xfa||status===0xfb)){
        if(notes.length||pulses.length)end='restart'
        waiting=false
        return
      }
      if(waiting)return
      if(data.length===1&&(status===0xfc||status===0xff)){
        end='stop'
        return
      }
      let target
      if(mode!=='notes'&&data.length===1&&status===0xf8)target=pulses
      else if(mode!=='clock'&&data.length===3&&status===0x90+(channel-1)&&
          Number.isInteger(data[1])&&data[1]>=0&&data[1]<128&&
          Number.isInteger(data[2])&&data[2]>0&&data[2]<128)target=notes
      else return
      if(target===notes&&notes.length===32){end='extra-note';return}
      const time=inputTime(timeStamp,received)
      if(time!==timeStamp)fallbacks++
      else ages.push(Math.max(0,received-time))
      target.push(time)
      if(primary.length===limit)end='complete'
    }
    function finish(reason='manual'){
      end??=reason
      if(primary.length<2)return null
      const intervals=primary.slice(1).map((time,i)=>time-primary[i])
      const medianMs=median(intervals)
      const span=primary.at(-1)-primary[0], clocks=mode!=='notes'
      const broken=intervals.some(v=>v<=0)
      const report={
        format:'monotribe-jitter/1',example:false,mode,end,
        clocks:pulses.length,notes:notes.length,fallbacks,
        tempoBpm:!broken&&span>0?round((clocks?2500:15000)*intervals.length/span):null,
        spacing:spread(intervals),
        shortIntervals:intervals.filter(x=>x<=0||x<medianMs*.5).length,
        longIntervals:intervals.filter(x=>x>medianMs*1.5).length,
        dispatch:ages.length?{medianMs:round(median(ages)),p95Ms:round(p95(ages)),peakMs:round(Math.max(...ages))}:null,
        phase:null,relativeTrimMs:null
      }
      // Start/Continue aligns pulse zero with the first programmed note.
      // A missing or extra note can shift all subsequent pairs. Never match
      // arbitrary playing to its nearest pulse and call that a correction.
      if(mode==='paired'&&end==='complete'&&notes.length===32){
        const phase=notes.map((t,i)=>t-pulses[i*6])
        const drift=median(phase.slice(16))-median(phase.slice(0,16))
        const s=report.phase={...spread(phase),driftMs:round(drift)}
        const shift=-Math.sign(s.medianMs)*Math.round(Math.abs(s.medianMs))||0
        const stable=x=>x.madMs<=1&&x.p95DeviationMs<=2&&x.peakDeviationMs<=3
        if(!fallbacks&&!report.shortIntervals&&!report.longIntervals&&
            report.tempoBpm>=40&&report.tempoBpm<=240&&stable(s)&&stable(report.spacing)&&
            Math.abs(drift)<=1.5&&phase.every(x=>Math.abs(x)<medianMs*3)&&
            shift>=-50&&shift<=100)report.relativeTrimMs=shift
      }
      return {report,deviations:intervals.map(x=>x-medianMs)}
    }
    return {receive,finish,limit,get count(){return primary.length},get waiting(){return waiting},get end(){return end}}
  }

  function example(){
    const sample=capture('paired',5)
    const feed=(time,age,...data)=>sample.receive({data,timeStamp:time},time+age)
    feed(999,0,0xfa)
    for(let i=0;i<192;i++){
      const t=1000+i*2500/120+Math.sin(i*.42)*.45
      feed(t,i%16===1?6:1,0xf8)
      if(i%6===0)feed(t+4+(i%12 ? .125 : -.125),1,0x94,60,85)
    }
    const result=sample.finish()
    result.report.example=true
    return result
  }

  function panel(browser){
    const $=name=>browser.document.getElementById('jitter'+name)
    const mode=$('Mode'),unit=$('Unit'),start=$('Start'),demo=$('Demo')
    const save=$('Save'),clear=$('Clear'),progress=$('Progress'),state=$('State')
    let connected=false,lanes=[],session=null,report=null,timer
    const channel=()=>lanes.find(l=>l.unit===unit.value&&l.part==='synth')?.channel
    const ms=v=>v==null?'—':v.toFixed(2)+' ms'
    function controls(){
      const busy=!!session
      start.disabled=!connected||mode.value!=='clock'&&!channel()
      start.textContent=busy?'Finish':'Measure'
      demo.disabled=mode.disabled=unit.disabled=busy
      clear.disabled=!(busy||report)
      save.disabled=!report
      progress.hidden=!busy
      $('Result').hidden=!report
    }
    function reset(){
      browser.clearInterval(timer)
      report=session=null
      $('Bars').removeAttribute('d')
      unit.hidden=mode.value==='clock'
      $('Instructions').textContent={
        clock:'Measure 192 MIDI clocks at a constant tempo. Start and Stop messages are optional.',
        notes:'Program 32 straight sixteenth notes on the chosen synth channel. Disable swing and humanization.',
        paired:'Press Measure, then send Start or Continue, clock and 32 straight sixteenth notes on this input. Line up the first note with the first clock.'
      }[mode.value]
      state.textContent=!connected?'Choose a note input above or try the example.':
        !unit.hidden&&!channel()?'Enable the selected synth channel above.':'Ready to listen.'
      controls()
    }
    function show(result){
      const r=report=result.report,s=r.spacing
      const counts=[r.clocks&&r.clocks+' clocks',r.notes&&r.notes+' notes',r.tempoBpm&&r.tempoBpm+' BPM']
      state.textContent=(r.example?'Synthetic example · ':r.end!=='complete'?'Partial · ':'')+counts.filter(Boolean).join(' · ')
      $('Period').textContent=ms(s.medianMs)
      $('Spread').textContent=ms(s.p95DeviationMs)
      $('Peak').textContent=ms(s.peakDeviationMs)
      $('Dispatch').textContent=ms(r.dispatch?.p95Ms)
      const step=768/result.deviations.length, range=Math.max(.25,s.peakDeviationMs),scale=40/range
      $('Bars').setAttribute('stroke-width',Math.min(12,step*.7))
      $('Bars').setAttribute('d',result.deviations.map((d,i)=>'M'+round((i+.5)*step)+' 44V'+round(44-d*scale)).join(''))
      $('Caption').textContent=(r.mode==='notes'?'Note':'Clock')+' intervals from left to right · ±'+ms(range)+' · Longer above the line, shorter below. Jitter shows absolute deviation from the median. Dispatch measures browser delay.'
      const advice=[]
      if(r.fallbacks)advice.push(r.fallbacks+' unusable timestamps. Receipt time substituted.')
      if(r.shortIntervals||r.longIntervals)advice.push(r.shortIntervals+' short and '+r.longIntervals+' long intervals. Check for batches, gaps or tempo changes.')
      if(r.end==='extra-note')advice.push('Extra note. Send one note per sixteenth.')
      if(r.phase){
        const lag=r.phase.medianMs
        advice.push('Notes minus clock · '+ms(lag)+' median · '+ms(r.phase.p95DeviationMs)+' p95 deviation · '+ms(r.phase.driftMs)+' drift.')
      }
      if(r.relativeTrimMs!==null){
        const trim=r.relativeTrimMs
        advice.push((r.example?'Example only. ':'')+'Relative input offset to check · '+(trim>0?'+':'')+trim+' ms. Assumes programmed notes exactly on the clock. This cannot measure one-way hardware latency. No offset applied.')
      }else if(r.mode==='paired')advice.push('No offset estimate. Repeat with a complete, steady passage.')
      else advice.push('Spacing alone cannot determine an input offset.')
      $('Advice').textContent=advice.join(' ')
      controls()
    }
    function finish(reason){
      browser.clearInterval(timer)
      const result=session.finish(reason)
      session=null
      if(result)show(result)
      else{
        state.textContent='Too few events. Check the input, timing source and channel.'
        controls()
      }
    }
    start.onclick=()=>{
      if(session)return finish('manual')
      if(start.disabled)return
      reset()
      session=capture(mode.value,channel())
      progress.max=session.limit
      progress.value=0
      controls()
      const deadline=browser.performance.now()+30000
      state.textContent=session.waiting?'Waiting for Start or Continue.':'Listening…'
      timer=browser.setInterval(()=>{
        if(session.end||browser.performance.now()>=deadline)return finish('timeout')
        if(!session.waiting&&progress.value!==session.count){
          progress.value=session.count
          state.textContent='Listening · '+session.count+' / '+session.limit
        }
      },250)
    }
    demo.onclick=()=>{
      mode.value='paired'
      reset()
      show(example())
    }
    unit.onchange=mode.onchange=clear.onclick=reset
    save.onclick=()=>{
      if(!report)return
      const link=browser.document.createElement('a')
      link.href=browser.URL.createObjectURL(new browser.Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}))
      link.download='Monotribe-input-jitter.json'
      link.click()
      browser.setTimeout(()=>browser.URL.revokeObjectURL(link.href),30000)
    }
    reset()
    return {get active(){return !!session},receive:(event,now)=>session.receive(event,now),
      select(available,routes){connected=available;lanes=routes;reset()}}
  }
  return {capture,example,panel}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribeJitter
