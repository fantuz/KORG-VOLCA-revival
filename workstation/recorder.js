// Capture the post-master bus. No microphone, network or MIDI permission.
'use strict'
globalThis.TakeRecorder = (() => {
  // Loaded as a separate worklet from this local source. Flush in 16 KiB chunks.
  function install() {
    class Writer extends AudioWorkletProcessor {
      constructor() {
        super()
        this.remaining=0
        this.port.onmessage=({data})=>{
          if(data==='record'||data==='timing'||data==='onset'){
            this.remaining=sampleRate*600
            this.waiting=data!=='record'
            this.index=0
            this.chunk=new Int16Array(8192)
            this.clock={firstFrame:null,frames:0,emptyFrames:0,jumps:0,jumpFrames:0,driftFrames:0}
            // For silent probes only. Each pair identifies the first WAV
            // sample after a jump and its reported audio-clock frame.
            if(data==='timing')this.clock.frameChanges=[]
            this.nextFrame=null
          }else if(data==='discard'){
            // End an abandoned timing tap without flushing a partial WAV.
            this.discarded=true
            this.remaining=0
            this.chunk=null
          }else if(this.remaining)this.finish()
        }
      }
      flush(){
        const bytes=this.chunk.buffer
        this.port.postMessage({bytes,size:this.index},[bytes])
        this.chunk=new Int16Array(8192)
        this.index=0
      }
      finish(){
        if(this.index)this.flush()
        this.remaining=0
        this.port.postMessage({finished:true,continuity:this.clock})
      }
      process([input],outputs){
        if(this.discarded)return false
        if(this.remaining){
          // Some engines expose zero input channels between voices. Count
          // that quantum as silence so rests keep their duration in the WAV.
          const l=input[0],r=input[1]||l
          // A timing tap has no output channels. During rests use the
          // context's quantum size, or the original Web Audio 128 frames.
          const frames=l?.length??outputs[0]?.[0]?.length??globalThis.renderQuantumSize??128
          // Count the worklet's actual frames independently of the WAV
          // chunks. A silent quantum is valid. A clock jump is different.
          const count=Math.min(frames,this.remaining),clock=this.clock
          if(typeof currentFrame==='number'){
            clock.firstFrame??=currentFrame
            if(this.nextFrame!==null&&currentFrame!==this.nextFrame){
              clock.jumps++
              clock.jumpFrames+=Math.abs(currentFrame-this.nextFrame)
              clock.driftFrames+=currentFrame-this.nextFrame
              if(clock.frameChanges?.length<512)clock.frameChanges.push([clock.frames,currentFrame])
            }
            this.nextFrame=currentFrame+count
          }
          clock.frames+=count
          if(!l)clock.emptyFrames+=count
          for(let i=0;i<count;i++){
            this.chunk[this.index++]=l?Math.round(Math.min(1,Math.max(-1,l[i]))*32767):0
            this.chunk[this.index++]=r?Math.round(Math.min(1,Math.max(-1,r[i]))*32767):0
            // Match the WAV detector on the exact stereo PCM written, once per take.
            if(this.waiting&&(Math.abs(this.chunk[this.index-2])>=66||Math.abs(this.chunk[this.index-1])>=66)){
              this.waiting=false
              this.port.postMessage({onset:clock.frames-count+i,frame:typeof currentFrame==='number'?currentFrame+i:null})
            }
            if(this.index===this.chunk.length)this.flush()
            if(!--this.remaining){this.finish();break}
          }
        }
        return true
      }
    }
    registerProcessor('set-writer',Writer)
  }
  function wav(rate,chunks) {
    const n=chunks.reduce((a,c)=>a+c.byteLength,0)
    const header=new DataView(new ArrayBuffer(44))
    function text(at,value){for(let i=0;i<value.length;i++)header.setUint8(at+i,value.charCodeAt(i))}
    function u32(at,x){header.setUint32(at,x,true)}
    function u16(at,x){header.setUint16(at,x,true)}
    text(0,'RIFF');u32(4,n+36);text(8,'WAVEfmt ');u32(16,16)
    u16(20,1);u16(22,2);u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16)
    text(36,'data');u32(40,n)
    return new Blob([header,...chunks],{type:'audio/wav'})
  }
  return class TakeRecorder {
    static wav(rate,chunks){return wav(rate,chunks)}
    // A nonzero first frame is signal evidence, but cannot date the attack.
    // Keep raw observations in saved timing records for older readers.
    static openingEvidence(signal,rate){
      if(!signal)return {state:'quiet',ms:null}
      const ms=TakeRecorder.firstMs(signal,rate)
      if(!Number.isSafeInteger(signal.sample)||signal.sample<128)
        return {state:'unobserved',ms:null}
      return Number.isFinite(ms)&&signal.armMs>=0?{state:'observed',ms}:{state:'unavailable',ms:null}
    }
    static firstMs(signal,rate){
      if(!signal||!Number.isSafeInteger(signal.frame)||signal.frame<signal.armFrame||!(rate>0))return null
      return Math.round((signal.armMs+1000*(signal.frame-signal.armFrame)/rate)*1000)/1000
    }
    constructor(ctx,bus,finish) {
      this.ctx=ctx
      this.bus=bus
      this.finish=finish
    }
    // One zero sample ends at the existing opening threshold. Its ended
    // event is a wake-up hint only. The transport always reads the clock.
    openingCue(target){
      const ctx=this.ctx
      if(!Number.isFinite(target)||target<=ctx.currentTime)return null
      let source
      try{
        source=ctx.createBufferSource()
        source.buffer=ctx.createBuffer(1,1,ctx.sampleRate)
        source.connect(this.bus)
        source.start(target)
        return source
      }catch{
        source?.disconnect()
        return null
      }
    }
    // Load the processor during an existing warm-up. No input is connected
    // or recorded until start(). A cancelled warm-up can leave a pending load.
    prepare(){
      if(!this.ctx.audioWorklet)throw Error('Recording requires Web Audio worklets. Open in a current browser on localhost or HTTPS.')
      if(!this.module){
        const url='data:text/javascript;charset=utf-8,'+encodeURIComponent('('+install.toString()+')()')
        this.module=this.ctx.audioWorklet.addModule(url)
        this.module.catch(()=>{this.module=null})
      }
      return this.module
    }
    async start({timing=false,actionAt=null,cancelled=null}={}){
      if(!this.node)await this.prepare()
      if(this.abandoned)throw Error("Audio was interrupted.")
      // Stop can arrive during the module load. Keep the prepared module
      // for a retry, but don't connect a writer or start a cancelled take.
      if(cancelled?.())return
      if(!this.node){
        // The timing recorder consumes the meter directly. Connecting
        // another silent destination can let the browser change clocks
        // after prolonged silence. The ordinary set recorder is unchanged.
        const node=this.node=new AudioWorkletNode(this.ctx,'set-writer',{
          channelCount:2,channelCountMode:'explicit',numberOfOutputs:timing?0:1
        })
        node.port.onmessage=({data})=>{
          if(data.onset!=null){
            if(this.anchor&&!this.firstSignal){
              const {actionAt,armed,frame}=this.anchor
              const ms=v=>Math.round(v*1000)/1000
              // One audio-clock anchor tied to the UI clock. Delivery includes
              // message dispatch and any time the main thread was occupied.
              this.firstSignal={sample:data.onset,frame:data.frame,armFrame:frame,
                armMs:ms(armed-actionAt),deliveryMs:ms(performance.now()-actionAt)}
            }
          }else if(data.finished){
            const take=wav(this.ctx.sampleRate,this.chunks)
            this.continuity=data.continuity
            this.chunks=[]
            this.active=false
            this.finish(take)
          }else this.chunks.push(new Int16Array(data.bytes,0,data.size))
        }
        this.bus.connect(node)
        if(!timing)node.connect(this.ctx.destination)
      }
      this.chunks=[]
      this.continuity=null
      this.active=true
      this.firstSignal=null
      this.began=this.ctx.currentTime
      this.anchor=Number.isFinite(actionAt)?{actionAt,armed:performance.now(),
        frame:Math.round(this.began*this.ctx.sampleRate)}:null
      this.node.port.postMessage(timing?'timing':this.anchor?'onset':'record')
    }
    interrupt(){
      // A suspended worklet may never answer stop. Keep complete chunks
      // already delivered to this page, and refuse late messages.
      this.abandoned=true
      if(this.node)this.node.port.onmessage=null
      const partial=this.active&&this.chunks?.length?wav(this.ctx.sampleRate,this.chunks):null
      this.active=false
      this.chunks=[]
      return partial
    }
    // The timing probe owns this private recorder and will never reuse it.
    // A user take instead uses interrupt() to preserve complete PCM chunks.
    discardProbe(){
      this.abandoned=true
      this.active=false
      this.chunks=[]
      const node=this.node
      if(!node)return
      this.node=null
      node.port.onmessage=null
      node.port.postMessage('discard')
      node.port.close()
      this.bus.disconnect(node)
    }
    stop(){
      if(this.active)this.node.port.postMessage('stop')
    }
  }
})()
