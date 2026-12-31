// External MIDI clock follower. Receiving timing never requires a MIDI output.
'use strict'
globalThis.TribeClock = (() => {
  const timeout = 250

  // Only capture reads these times. Never move a clock, monitor or send
  // because an incoming message has a calibration offset. A timestamp must
  // be on the page's monotonic clock and within the clock-loss window.
  function inputTime(stamp,received){
    return Number.isFinite(stamp)&&stamp>=0&&stamp<=received+1&&received-stamp<timeout?
      stamp:received
  }
  function inputStep(step,pulseStamp,bpm,time,offset){
    // Raw receipt can advance at most one external pulse. The signed edit
    // belongs to the recording and may cover more than one pulse.
    const rate=bpm/15000
    return step+Math.min(1/6,(time-pulseStamp)*rate)+offset*rate
  }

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

    const link=device('input',{ports,receive,detach(lost) {
      if (lost) halt('disconnect')
      else pause()
      pulse=0
      resetTempo()
    }},browser)
    return {
      enable:link.enable,select:link.select,pause,close:link.close,
      get selected(){return link.selected},
      get enabled(){return link.enabled},
      get running(){return running}
    }
  }

  // Clock and notes may refer to the same MIDIAccess or input. Don't replace
  // another subscriber, or close its port when leaving one mode.
  const owners=new WeakMap(), listeners=new WeakMap()
  function listen(target,type,fn) {
    if (target.addEventListener) {
      target.addEventListener(type,fn)
      return ()=>target.removeEventListener(type,fn)
    }
    // Minimal MIDI shims may only implement onstatechange/onmidimessage.
    const key='on'+type
    if (!listeners.has(target)) {
      const handlers=new Set()
      listeners.set(target,handlers)
      target[key]=message=>{for (const handler of handlers) handler(message)}
    }
    const handlers=listeners.get(target)
    handlers.add(fn)
    return ()=>{
      handlers.delete(fn)
      if (!handlers.size) {
        target[key]=null
        listeners.delete(target)
      }
    }
  }
  function device(type,{ports,receive,detach:notify},browser=globalThis) {
    let access=null, active=null, opening=null, version=0, unwatch, unsubscribe
    let lostRoute=null, unlisten
    const same=(p,saved)=>p.id===saved.id&&p.name===saved.name&&p.manufacturer===saved.manufacturer
    const available=p=>p.connection!=='closed'&&p.connection!=='pending'
    const collection=()=>type==='input'?access?.inputs:access?.outputs
    function list() {
      const choices=[]
      if (access) for (const port of collection().values()) {
        if (port.state!=='disconnected')
          choices.push({id:port.id,name:port.name||(type==='input'?'Input ':'Output ')+(choices.length+1)})
      }
      // Identity is a hint, never permission to open a new device.
      const candidate=lostRoute&&collection()?.get(lostRoute.id)
      if(candidate&&lostRoute.name&&same(candidate,lostRoute)&&
         choices.filter(p=>p.name===lostRoute.name).length===1){
        const choice=choices.find(p=>p.id===candidate.id)
        if(choice)choice.returned=true
      }
      ports(choices)
    }
    function release(port) {
      if (owners.has(port)) return
      if (type==='input' && !port.addEventListener) port.onmidimessage=null
      try { port.close()?.catch(()=>{}) } catch {}
    }
    function detach(lost=false) {
      const port=active||opening
      active=opening=null
      unlisten?.()
      unlisten=null
      unsubscribe?.()
      unsubscribe=null
      if (!port) return
      let queue
      if(lost){
        lostRoute={id:port.id,name:port.name,manufacturer:port.manufacturer}
        // Pending output can return with timed messages still waiting.
        if(type==='output'){
          queue='unavailable'
          try{
            if(typeof port.clear==='function'){port.clear();queue='requested'}
          }catch{queue='failed'}
        }
      }
      notify(lost,port,queue)
      const remaining=owners.get(port)-1
      if (remaining) owners.set(port,remaining)
      else {
        owners.delete(port)
        release(port)
      }
    }
    function present(port) {
      return port.state!=='disconnected' && collection()?.get(port.id)===port
    }
    function refresh() {
      const port=active||opening
      if (port && (!present(port) || active&&!available(active))) {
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
        throw Error('MIDI '+type+' permission is unavailable. Check browser permissions.')
      }
      if (ticket!==version) return false
      access=grant
      unwatch=listen(grant,'statechange',()=>{if(access===grant) refresh()})
      list()
      return true
    }
    async function select(id) {
      const ticket=++version
      detach()
      lostRoute=null
      if (id==='') return true
      const port=collection()?.get(id)
      if (!port || !present(port)) throw Error('Choose an available MIDI '+type+'.')
      opening=port
      if(port.addEventListener)unlisten=listen(port,'statechange',()=>{
        if(ticket===version)refresh()
      })
      owners.set(port,(owners.get(port)||0)+1)
      try {
        await port.open()
      } catch {
        if (ticket!==version) return false
        detach()
        throw Error('Could not open this MIDI '+type+'.')
      }
      // Permission and port opening can outlive a cancelled selection.
      if (ticket!==version) {
        release(port)
        return false
      }
      if (!present(port) || !available(port)) {
        detach(true)
        list()
        throw Error('MIDI '+type+' disconnected. Please select it again.')
      }
      active=port
      opening=null
      if (receive) unsubscribe=listen(port,'midimessage',message=>{
        if (ticket!==version || active!==port) return
        if (!present(port) || !available(port)) return refresh()
        receive(message)
      })
      return true
    }
    function close() {
      ++version
      unwatch?.()
      unwatch=null
      access=null
      lostRoute=null
      detach()
      list()
    }
    return {
      enable,select,close,present,
      check(){if(active&&(!present(active)||!available(active)))refresh();return !!active},
      get port(){return active},
      get pending(){return active||opening},
      get selected(){return active?.id||''},
      get enabled(){return !!access},
    }
  }
  return {create,device,inputTime,inputStep,timeout}
})()
if (typeof module==='object' && module.exports) module.exports=globalThis.TribeClock
