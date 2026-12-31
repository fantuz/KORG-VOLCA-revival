'use strict'
// Loaded inside the measurement worklet. No PCM leaves the processor.
// Count absent inputs separately from present blocks below threshold.
module.exports=function signal235(){
  class Signal extends AudioWorkletProcessor{
    constructor(options){
      super()
      this.reportFirst=options?.processorOptions?.reportFirst
      this.stages=Array.from({length:4},()=>({frame:null,missing:0,quiet:0,afterDryMissing:0,afterDryQuiet:0}))
      this.first=null
      this.deltas={blocks:0,count:0,afterDry:0,max:0,first:[]}
    }
    process(inputs,outputs){
      const stages=this.stages,afterDry=stages[1].frame!==null
      if(this.origin===undefined){
        this.origin=currentFrame
        if(this.reportFirst)this.port.postMessage({firstBlockFrame:currentFrame})
      }
      const size=outputs[0][0].length,d=this.deltas
      d.blocks++
      if(this.next!==undefined&&currentFrame!==this.next){
        const frames=currentFrame-this.next
        d.count++
        if(afterDry)d.afterDry++
        d.max=Math.max(d.max,Math.abs(frames))
        if(d.first.length<8)d.first.push({frame:currentFrame,frames,afterDry})
      }
      this.next=currentFrame+size
      if(inputs.length===2)stages.length=2
      for(let n=0;n<stages.length;n++){
        const input=inputs[n],r=stages[n]
        if(r.frame!==null)continue
        if(!input?.[0]?.length){
          r.missing++
          if(afterDry)r.afterDryMissing++
          continue
        }
        for(let i=0;i<input[0].length;i++){
          if(input.some(channel=>Math.abs(Math.round(channel[i]*32767))>=66)){
            r.frame=currentFrame+i
            this.first??=currentFrame
            break
          }
        }
        if(r.frame===null){
          r.quiet++
          if(afterDry)r.afterDryQuiet++
        }
      }
      // Receipt time must refer to the audible output. The side meter
      // might still be silent or disconnected, so send the breakdown later.
      if(!this.sent&&stages[0].frame!==null){
        this.sent=true
        this.port.postMessage({frame:stages[0].frame,dryFrame:stages[1].frame,
          silent:stages[0].frame-this.origin})
      }
      if(stages.every(r=>r.frame!==null)||this.first!==null&&currentFrame-this.first>=sampleRate){
        const [output,master,compressor,meter]=stages
        this.port.postMessage({paths:{output,master,compressor,meter},origin:this.origin,deltas:d})
        return false
      }
      return true
    }
  }
  registerProcessor('signal-231',Signal)
}
