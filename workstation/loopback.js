// A bounded diagnostic on a private MessagePort or an explicitly selected pair.
// Never start transport on a cable. Playback routing and projects are left alone.
'use strict'
globalThis.MidiLoop = (() => {
  function probe(channel=1) {
    if(!Number.isInteger(channel)||channel<1||channel>16)throw Error('Choose a MIDI channel from 1 to 16.')
    const events=[], tx=new LiveMidi({})
    const routes=LiveMidi.defaultChannels()
    if(channel<=14)routes[channel-1]=1
    routes[0]=channel
    const output={id:'test',state:'connected',send(data,time){events.push({time,data})}}
    tx.access={inputs:new Map(),outputs:new Map([['test',output]])}
    tx.connect('','test','internal',true,false,routes)
    for(let j=0;j<16;j++){
      tx.hit(0,{note:48+j,velocity:30+j,gate:4+j%3,offset:0},{},j*80,8)
    }
    return events
  }

  const round=n=>Math.round(n*1000)/1000
  function summarize(samples){
    if(!samples.length)return null
    const sorted=[...samples].sort((a,b)=>a-b)
    const avg=samples.reduce((a,b)=>a+b,0)/samples.length
    return {min:round(sorted[0]),mean:round(avg),max:round(sorted.at(-1)),
      median:round((sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2),
      p95:round(sorted[Math.ceil(.95*sorted.length)-1]),
      jitter:round(Math.sqrt(samples.reduce((s,x)=>s+(x-avg)**2,0)/samples.length))}
  }
  function analyze(sent,received) {
    const key=data=>{
      const [cmd,n,v]=data
      if(data.length!==3)return ''
      if((cmd&240)===128||((cmd&240)===144&&!v))return [128|(cmd&15),n].join('/')
      return data.join('/')
    }
    const indexes=new Map(sent.map((e,i)=>[key(e.data),i]))
    const times=new Map(), delays=[],gates=[]
    let duplicate=0,foreign=0,reordered=0,last=-1
    for(const event of received){
      const i=indexes.get(key(event.data))
      if(i===undefined||!Number.isFinite(event.time)){foreign++;continue}
      if(times.has(i)){duplicate++;continue}
      if(i<last)reordered++
      last=Math.max(i,last)
      times.set(i,event.time)
    }
    for(const [i,e] of sent.entries()){
      if(!times.has(i))continue
      delays.push(times.get(i)-e.time)
      if(i%2===1&&times.has(i-1))
        gates.push(times.get(i)-times.get(i-1)-(e.time-sent[i-1].time))
    }
    const missing=sent.length-times.size
    return {sent:sent.length,matched:times.size,missing,duplicate,reordered,foreign,
      complete:!missing&&!duplicate&&!reordered&&!foreign,
      delayMs:summarize(delays),gateErrorMs:summarize(gates),
      firstToLastDeltaMs:delays.length>1?round(delays.at(-1)-delays[0]):null}
  }

  async function run({channel=1,input,output,signal,timeout=800}={}){
    const virtual=!!(input||output),events=probe(channel)
    if(virtual&&(!input||!output||input.state!=='connected'||output.state!=='connected'))
      throw Error('Select both ends of one dedicated virtual MIDI cable.')
    if(virtual&&(input.onmidimessage||[input,output].some(port=>port.connection&&port.connection!=='closed')))
      throw Error('Close other routes in Studio before testing this cable.')
    if(signal?.aborted)throw Error('Test cancelled.')
    const received=[],timers=[],wire=virtual?null:new MessageChannel()
    let start,active=false,overflow=false,sent=false
    const receive=e=>{
      if(!active)return
      if(received.length>=256){overflow=true;return}
      const arrival=virtual?e.timeStamp:performance.now()
      received.push({time:arrival-start,data:Array.from(e.data).slice(0,3)})
    }
    try{
      if(virtual){
        await input.open()
        if(signal?.aborted)throw Error('Test cancelled.')
        await output.open()
        input.addEventListener('midimessage',receive)
      }else wire.port2.onmessage=receive
      if(signal?.aborted)throw Error('Test cancelled.')
      start=performance.now()+50
      active=true
      await new Promise((resolve,reject)=>{
        const cancel=()=>reject(Error('Test cancelled.'))
        signal?.addEventListener('abort',cancel,{once:true})
        // A cable accepts scheduled timestamps up front. Local posts run on
        // this event loop, which may be stalled past the nominal last send.
        // Preserve the original time base for measuring that lateness.
        if(virtual)timers.push(setTimeout(resolve,50+events.at(-1).time+timeout))
        let pending=events.length
        for(const e of events){
          if(virtual){
            sent=true
            output.send(e.data,start+e.time)
          }else timers.push(setTimeout(()=>{
            wire.port1.postMessage(e.data)
            if(--pending===0)timers.push(setTimeout(resolve,timeout))
          },Math.max(0,start+e.time-performance.now())))
        }
      })
      if(virtual&&(input.state!=='connected'||output.state!=='connected'))
        throw Error('Cable disconnected during the test. Check the virtual endpoints.')
      if(overflow)throw Error('Excess return traffic. Check the cable for MIDI Thru or feedback.')
      sent=false
      return {format:'volca-revival/loopback-1',path:virtual?'selected-midi-ports':'local-message-channel',
        channel,...analyze(events,received)}
    }finally{
      active=false
      timers.forEach(clearTimeout)
      if(wire){wire.port1.close();wire.port2.close()}
      if(virtual){
        input.removeEventListener('midimessage',receive)
        if(sent){
          try{output.clear()}catch{}
          for(const e of events)if(e.data[0]<144)try{output.send(e.data)}catch{}
        }
        await Promise.allSettled([input.close(),output.close()])
      }
    }
  }
  return {probe,analyze,run}
})()
