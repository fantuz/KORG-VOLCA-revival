// One owner per master context. Never restart a clock or an external route on wake.
'use strict'
globalThis.StudioAudioHealth=class StudioAudioHealth {
  constructor(context,interrupt){
    this.context=context
    this.interrupt=interrupt
    this.cancel=new AbortController()
  }
  watch(now=performance.now()){
    if(this.timer)return
    if(this.context.state!=='running')throw Error('Audio did not start.')
    this.wall=now
    this.clock=this.context.currentTime
    this.lastUpdate=now
    this.epoch=Date.now()
    this.changed=()=>{
      if(this.context.state!=='running')this.interrupt('Audio was interrupted.')
    }
    this.context.addEventListener('statechange',this.changed)
    this.timer=setInterval(()=>this.check(),500)
  }
  check(now=performance.now(),epoch=Date.now()){
    if(this.cancel.signal.aborted)return false
    const clock=this.context.currentTime
    let reason
    if(this.context.state!=='running')reason='Audio was interrupted.'
    else if(now-this.lastUpdate>=5000||epoch-this.epoch>=5000)reason='Studio was inactive for several seconds.'
    else if(clock>this.clock){this.wall=now;this.clock=clock}
    else if(now-this.wall>=3000)reason='The audio clock stopped.'
    this.lastUpdate=now
    this.epoch=epoch
    if(reason){this.interrupt(reason);return false}
    return true
  }
  async wait(task,ms=5000){
    const signal=this.cancel.signal
    if(signal.aborted)throw Error('Audio was interrupted.')
    let timer,abort
    try{
      await Promise.race([task,new Promise((_,reject)=>{
        abort=()=>reject(Error('Audio was interrupted.'))
        signal.addEventListener('abort',abort,{once:true})
        timer=setTimeout(()=>reject(Error('Audio did not respond.')),ms)
      })])
      if(signal.aborted)throw Error('Audio was interrupted.')
    }finally{
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
    }
  }
  dispose(){
    this.cancel.abort()
    clearInterval(this.timer)
    if(this.changed)this.context.removeEventListener('statechange',this.changed)
  }
}
