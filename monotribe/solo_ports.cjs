// Browser-only fixture. Synthetic ports and silent worklet output.
'use strict'
module.exports=()=>{
      const access=new EventTarget()
      access.inputs=new Map()
      window.connect=id=>{
        const port=Object.assign(new EventTarget(),{id,name:'Test input',state:'connected',connection:'closed',
          async open(){this.connection='open'},async close(){this.connection='closed'}})
        access.inputs.set(id,port)
        access.dispatchEvent(new Event('statechange'))
        window.receive=(...data)=>port.dispatchEvent(Object.assign(new Event('midimessage'),{data}))
      }
      const old=[]
      window.stale=()=>old.forEach(send=>send(144,72,125))
      window.disconnect=()=>{old.push(receive);access.inputs.clear();access.dispatchEvent(new Event('statechange'))}
      connect('a')
      window.grants=0
      Object.defineProperty(navigator,'requestMIDIAccess',{value:async opts=>{
        if(opts.sysex!==false)throw Error('Unexpected request')
        grants++;return access
      }})
      // Measure actual worklet output before the muted destination.
      window.peak=0
      const read=AnalyserNode.prototype.getFloatTimeDomainData
      AnalyserNode.prototype.getFloatTimeDomainData=function(data){
        read.call(this,data)
        window.peak=Math.max(peak,...data.map(Math.abs))
      }
      const connectNode=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(dest,...args){
        if(dest===this.context.destination&&this.context instanceof AudioContext){
          window.testContext=this.context
          const mute=this.context.createGain()
          mute.gain.value=0
          connectNode.call(mute,dest)
          return connectNode.call(this,mute,...args)
        }
        return connectNode.call(this,dest,...args)
      }
    }
