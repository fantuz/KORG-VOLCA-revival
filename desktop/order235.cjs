'use strict'
// Each condition occurs in both version orders. The repeat job reverses
// both orders again. Distribute two-input controls throughout the run.
const trials=[
  'cold4','warm2','sparse4','warm4','cold2','cold4','warm4','cold2',
  'warm2','warm4','cold4','warm2','warm4','sparse4','warm2','cold4'
].map(x=>({warm:!x.startsWith('cold'),dense:!x.startsWith('sparse'),control:x.endsWith('2')}))

// Inject only in the paired minute studies. Keep full-run extrema and the
// endpoints, without writing one log line per scheduler callback.
function observe(){
  const round=x=>+x.toFixed(3)
  const polls=window.pollTrace={count:0,flat:0,late:0,first:[],last:[]}
  const original=StudioTiming.prototype.wake
  let start,last,origin,audio
  StudioTiming.prototype.wake=function(now,due,t,...args){
    const result=original.call(this,now,due,t,...args)
    if(!Number.isFinite(t))return result
    start??=now
    origin??=t
    const gap=now-(last??now),advance=1000*(t-(audio??t))
    const row={step:this.steps+1,ms:round(now-start),audioMs:round(1000*(t-origin)),
      gap:round(gap),advance:round(advance),difference:round(advance-gap),
      margin:due==null?null:round((due-t)*1000),depth:this.futureSteps.length}
    if(polls.count&&gap>0&&!advance)polls.flat++
    if(row.margin<0)polls.late++
    if(polls.count++<4)polls.first.push(row)
    if(polls.last.length===4)polls.last.shift()
    polls.last.push(row)
    if(!polls.slowest||row.gap>polls.slowest.gap)polls.slowest=row
    if(!polls.gain||row.difference>polls.gain.difference)polls.gain=row
    if(!polls.loss||row.difference<polls.loss.difference)polls.loss=row
    polls.scenes=this.sceneReads
    polls.deep=this.deepSceneReads||0
    last=now
    audio=t
    return result
  }
}
module.exports={trials,observe}
