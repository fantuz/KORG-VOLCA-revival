'use strict'
// Each condition occurs in both version orders. The repeat job reverses
// both orders again. Distribute two-input controls throughout the run.
const trials=[
  'cold4','warm2','sparse4','warm4','cold2','cold4','warm4','cold2',
  'warm2','warm4','cold4','warm2','warm4','sparse4','warm2','cold4'
].map(x=>({warm:!x.startsWith('cold'),dense:!x.startsWith('sparse'),control:x.endsWith('2')}))

// Inject only in the paired minute studies. Keep full-run extrema and the
// endpoints, without writing one log line per scheduler callback.
function observe(live=false){
  // Instrument both releases from the driver. Time spent in hit() and
  // progress of the block clock are different quantities during a pause.
  const hit=StudioMix.prototype.hit
  const costs={count:0,totalMs:0,slowest:null,mostAudio:null,late:[],targets:{}}
  let step=0,voice=0,woke=0
  const observeStep=StudioTiming.prototype.observeStep
  StudioTiming.prototype.observeStep=function(...args){
    const result=observeStep.apply(this,args)
    step=this.steps
    voice=0
    return result
  }
  StudioMix.prototype.hit=function(...args){
    const wall=performance.now(),before=this.ctx.currentTime
    const value=hit.apply(this,args)
    const audio=this.ctx.currentTime,end=performance.now()
    const span=end-wall,advance=(audio-before)*1000
    costs.count++
    costs.totalMs+=span
    voice++
    const margin=(args[3]+args[5](args[2].offset)-audio)*1000
    const target=live?step===3||step===47||step===53:step===4||step===228||step===322
    if(target||margin<0||!costs.slowest||span>costs.slowest.wallMs||advance>costs.mostAudio.audioMs){
      const row={step,voice,part:args[1],sinceWakeMs:round(wall-woke),
        wallMs:round(span),audioMs:round(advance),marginMs:Number.isFinite(margin)?round(margin):null}
      if(target)(costs.targets[step]??=[]).push(row)
      if(margin<0&&costs.late.length<16)costs.late.push(row)
      if(!costs.slowest||span>costs.slowest.wallMs)costs.slowest=row
      if(!costs.mostAudio||advance>costs.mostAudio.audioMs)costs.mostAudio=row
    }
    return value
  }
  const round=x=>+x.toFixed(3)
  const polls=window.pollTrace={costs,count:0,flat:0,late:0,first:[],last:[]}
  const original=StudioTiming.prototype.wake
  let start,last,origin,audio
  StudioTiming.prototype.wake=function(now,due,t,...args){
    const result=original.call(this,now,due,t,...args)
    if(!Number.isFinite(t))return result
    woke=now
    start??=now
    origin??=t
    const gap=now-(last??now),advance=1000*(t-(audio??t))
    const row={step:this.steps+1,ms:round(now-start),audioMs:round(1000*(t-origin)),
      gap:round(gap),advance:round(advance),difference:round(advance-gap),
      margin:due==null?null:round((due-t)*1000),depth:this.futureSteps.length}
    if(polls.count&&gap>0&&!advance)polls.flat++
    if(row.margin<0)polls.late++
    if(polls.count++<4)polls.first.push(row)
    if(live){
      polls.liveEarly=this.liveEarlyReads||0
      for(const key of ['flatPeak','movingPeak']){
        const w=polls[key]
        if(gap>0&&advance>=0&&(key==='flatPeak')===(advance===0)&&(!w||gap>w.peak.gap))
          polls[key]={before:polls.last.slice(-2),peak:row,after:[]}
        else if(w&&w.after.length<2)w.after.push(row)
      }
    }
    if(polls.last.length===4)polls.last.shift()
    polls.last.push(row)
    if(!polls.slowest||row.gap>polls.slowest.gap)polls.slowest=row
    if(!polls.gain||row.difference>polls.gain.difference)polls.gain=row
    if(!polls.loss||row.difference<polls.loss.difference)polls.loss=row
    polls.early=[this.openingReads||0,this.fourthReads||0,this.rollReads||0]
    polls.scenes=this.sceneReads
    polls.deep=this.deepSceneReads||0
    last=now
    audio=t
    return result
  }
}
module.exports={trials,observe}
