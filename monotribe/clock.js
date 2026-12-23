// External MIDI clock follower. Receiving timing never requires a MIDI output.
'use strict'
globalThis.TribeClock = (() => {
  const timeout = 250

  // Median slope over a short rolling history. The longer spans reduce
  // timestamp quantization. One jittery arrival affects only a few slopes.
  function estimate(times, previous) {
    // A browser may stamp a batch of pulses with one time. Preserve every
    // pulse for phase, and wait for time to advance before changing speed.
    if (times.at(-1)===times.at(-2)) return previous
    if (times.length<3) return null
    const periods=[]
    for (let i=1;i<times.length;i++)
      for (let j=0;j<i;j++) periods.push((times[i]-times[j])/(i-j))
    periods.sort((a,b)=>a-b)
    const mid=periods.length>>1
    const ms=periods.length%2 ? periods[mid] : (periods[mid-1]+periods[mid])/2
    if (!(ms>0)) return previous
    return Math.min(240,Math.max(40,Math.round(100*60000/(24*ms))/100))
  }

  function create({event,ports}, browser=globalThis) {
    let access=null, input=null, opening=null, version=0
    let running=false, pulse=0, bpm=null, watchdog=null
    let lastReceipt, lastStamp
    const times=[]
    const now=()=>browser.performance.now()
    function emit(type,time,tick=pulse) {
      event({type,time,bpm,position:tick/6})
    }
    function resetTempo() {
      times.length=0
      bpm=null
    }
    function halt(type,time=now()) {
      running=false
      browser.clearTimeout(watchdog)
      if (type==='loss') resetTempo()
      emit(type,time)
    }
    function pause() {
      if (running) halt('pause')
    }
    function watch(time) {
      lastStamp=time
      lastReceipt=now()
      browser.clearTimeout(watchdog)
      watchdog=browser.setTimeout(()=>halt('loss'),timeout)
    }
    function receive(message) {
      const {data,timeStamp}=message
      if (!data?.length) return
      const time=Number.isFinite(timeStamp) && timeStamp>=0 ? timeStamp : now()
      // A delayed task queue may deliver a new pulse before a due watchdog.
      if (running && (time-lastStamp>=timeout || now()-lastReceipt>=timeout))
        halt('loss')
      if (data.length===3 && data[0]===0xf2 && !running) {
        if ([data[1],data[2]].every(b=>Number.isInteger(b) && b>=0 && b<128)) {
          pulse=6*(data[1]+128*data[2])
          emit('locate',time)
        }
        return
      }
      if (data.length!==1) return
      switch (data[0]) {
        case 0xfa: // Start and Continue arm the *next* clock as the downbeat.
        case 0xfb:
          if (running) break
          if (data[0]===0xfa) pulse=0
          if (time-times.at(-1)>=timeout) resetTempo()
          running=true
          watch(time)
          emit(data[0]===0xfa?'start':'continue',time)
          break
        case 0xfc:
          if (running) halt('stop',time)
          break
        case 0xff:
          pulse=0
          resetTempo()
          halt('stop',time)
          break
        case 0xf8:
          // A sender may keep clocking while stopped. Follow tempo without
          // advancing song position or restarting after a lost clock.
          if (time-times.at(-1)>=timeout || time<times.at(-1)) resetTempo()
          times.push(time)
          if (times.length>13) times.shift()
          bpm=estimate(times,bpm)
          if (running) {
            watch(time)
            emit('tick',time,pulse++)
          }
          break
      }
    }

    function list() {
      const choices=[]
      if (access) for (const port of access.inputs.values()) {
        if (port.state!=='disconnected')
          choices.push({id:port.id,name:port.name||'Input '+(choices.length+1)})
      }
      ports(choices)
    }
    function release(port) {
      port.onmidimessage=null
      // A driver may already be gone. The listener is detached either way.
      try { port.close()?.catch(()=>{}) } catch {}
    }
    function detach(lost=false) {
      const port=input||opening
      input=opening=null
      if (port) release(port)
      if (lost) halt('disconnect')
      else pause()
      pulse=0
      resetTempo()
    }
    function present(port) {
      return port.state!=='disconnected' && access?.inputs.get(port.id)===port
    }
    function refresh() {
      const port=input||opening
      if (port && (!present(port) || input?.connection==='closed')) {
        ++version
        detach(true)
      }
      list()
    }
    async function enable() {
      if (access) {list();return true}
      if (!browser.navigator?.requestMIDIAccess)
        throw Error('Web MIDI is unavailable. Try Chrome or Edge over HTTPS.')
      const ticket=++version
      let grant
      try {
        grant=await browser.navigator.requestMIDIAccess({sysex:false,software:true})
      } catch {
        if (ticket!==version) return false
        throw Error('MIDI input permission is unavailable. Check browser permissions.')
      }
      if (ticket!==version) return false
      access=grant
      grant.onstatechange=()=>{if(access===grant) refresh()}
      list()
      return true
    }
    async function select(id) {
      const ticket=++version
      detach()
      if (id==='') return true
      const port=access?.inputs.get(id)
      if (!port || !present(port)) throw Error('Choose an available MIDI input.')
      opening=port
      try {
        await port.open()
      } catch {
        if (ticket!==version) return false
        detach()
        throw Error('Could not open this MIDI input.')
      }
      // Permission and port opening can outlive a cancelled selection.
      if (ticket!==version) {
        if (port!==input && port!==opening) release(port)
        return false
      }
      if (!present(port) || port.connection==='closed') {
        detach()
        throw Error('MIDI input disconnected. Please select it again.')
      }
      input=port
      opening=null
      port.onmidimessage=message=>{
        if (ticket!==version || input!==port) return
        if (!present(port) || port.connection==='closed') return refresh()
        receive(message)
      }
      return true
    }
    function close() {
      ++version
      if (access) access.onstatechange=null
      access=null
      detach()
      list()
    }
    return {
      enable,select,pause,close,
      get selected(){return input?.id||''},
      get enabled(){return !!access},
      get running(){return running}
    }
  }
  return {create}
})()
if (typeof module==='object' && module.exports) module.exports=globalThis.TribeClock
