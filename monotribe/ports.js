// Optional MIDI monitoring, sequencer and clock output. No MIDI thru.
'use strict'
globalThis.TribePorts=(()=>{
  const {device,inputTime,timeout}=globalThis.TribeClock??require('./clock.js')
  const drums=[['kick',36],['snare',38],['hat',42]]
  const controls=[1,7,11,74]
  const offsetMs=value=>Math.max(-50,Math.min(100,Math.round(Number(value)||0)))

  // Channel numbers here and in the controls are one-based. Channel ten is
  // reserved for Beats in Studio's default mapping.
  function routes(a,b,includeDrums) {
    const lanes=[]
    for(const unit of ['a','b']){
      const channel=unit==='a'?a:b
      if(channel)lanes.push({unit,part:'synth',channel})
      if(includeDrums)drums.forEach(([part,key],i)=>{
        lanes.push({unit,part,key,channel:(unit==='a'?6:11)+i})
      })
    }
    if(new Set(lanes.map(l=>l.channel)).size!==lanes.length)
      throw Error('Use a different channel for each synth and drum lane.')
    return lanes
  }

  function monitor(note,now,cc) {
    const held=new Map(), wheels=new Map()
    function release(channel){
      if(channel)wheels.delete(channel)
      else wheels.clear()
      for(const [key,e] of held)if(!channel||channel===e.channel){
        held.delete(key)
        note({...e,time:now(),velocity:0})
      }
    }
    function receive({data,timeStamp},lanes){
      if(data?.length===1&&data[0]===255)return release()
      if(data?.length!==3)return
      const [status,pitch,value]=data, channel=(status&15)+1, kind=status>>4
      if(!Number.isInteger(pitch)||pitch<0||pitch>127||!Number.isInteger(value)||value<0||value>127)return
      if(kind===11&&(pitch===120||pitch===123))return release(channel)
      const lane=lanes.find(l=>l.channel===channel)
      if(!lane)return
      const time=Number.isFinite(timeStamp)?timeStamp:now()
      if(lane.part==='synth'&&kind===11&&controls.includes(pitch)){
        cc?.({unit:lane.unit,cc:pitch,value,time})
        return
      }
      if(lane.part==='synth' && (kind===14||kind===11&&pitch===121)){
        const bend=kind===14?Math.round(((value*128+pitch)-8192)*200/8192):0
        wheels.set(channel,bend)
        for(const e of held.values())if(e.channel===channel)note({...e,bend,time,move:true})
        return
      }
      if(kind!==8&&kind!==9 || lane.key!==undefined&&lane.key!==pitch)return
      const key=128*channel+pitch, velocity=kind===9?value:0
      const e={...lane,pitch,velocity,time,bend:wheels.get(channel)||0}
      if(velocity)held.set(key,e)
      else if(!held.delete(key))return
      note(e)
    }
    return {receive,release}
  }

  // Compile once per performance, using the same 24 ticks per step as Flux.
  // A hardware receiver's bend range is left untouched. Assume +/-2 semitones
  // and re-anchor wider slides to the nearest key instead of sending RPNs.
  function sequence(frames,lanes,includeCC=false) {
    const first=frames[0].index, length=(frames.at(-1).index-first+1)*24
    const events=[]
    function emit(at,...data){
      const e={at,data}
      events.push(e)
      return e
    }
    for(const {unit,part,key,channel} of lanes){
      const ch=channel-1
      let off, center, wheel=8192
      for(const frame of frames){
        if(frame.unit!==unit)continue
        const start=(frame.index-first)*24
        if(part!=='synth'){
          for(const hit of frame.hits)if(hit.part===part){
            emit(start+hit.tick,144+ch,key,hit.level)
            emit(start+hit.tick+1,128+ch,key,0)
          }
          continue
        }
        if(includeCC)for(const {tick,cc,value} of frame.controls||[]){
          if(controls.includes(cc)&&Number.isInteger(value)&&value>=0&&value<=127&&
              Number.isInteger(tick)&&tick>=0&&tick<24)emit(start+tick,176+ch,cc,value)
        }
        if(!frame.volume)continue
        for(const {tick,pitch,gate,tie,flux} of frame.notes){
          const at=start+tick, end=at+gate
          // Each 32-position chain slot is an independently rendered clip.
          // A launch needs its own attack, even after the same tied pitch.
          if(tie&&at%(32*24)!==0&&off?.at===at&&Math.abs(pitch-off.data[1])<=2){
            off.at=end
            if(center)center.at=end
          }else{
            const anchor=Math.round(pitch)
            const velocity=Math.max(1,Math.round(frame.volume*(tick&&!flux?86:96)/127))
            emit(at,144+ch,anchor,velocity)
            off=emit(end,128+ch,anchor,0)
            center=null
            wheel=8192
          }
          const value=Math.min(16383,8192+Math.round((pitch-off.data[1])*4096))
          if(value!==wheel){
            emit(at,224+ch,value&127,value>>7)
            center??=emit(end,224+ch,0,64)
            wheel=value
          }
        }
      }
    }
    // At an equal timestamp release, apply automation, retune, then attack.
    const order={8:0,11:1,14:2,9:3}
    events.sort((a,b)=>a.at-b.at||order[a.data[0]>>4]-order[b.data[0]>>4])
    return {events,length}
  }

  const connected=port=>port&&port.state!=='disconnected'&&port.connection!=='closed'&&port.connection!=='pending'
  // Only an immutable, internally clocked replay knows the next slots and
  // deadlines. Keep the ordinary short queue for edits and incoming clock.
  const replayLeadMs=2250
  function player(port,{events,length},now,{clock=false,offset=0,resume=false,phase=0,replay,follower,overdub=false}={}) {
    const shift=offsetMs(offset)
    let cycle=0, next=0, previous, lastStamp=0, through, pending
    const cancellable=typeof port.clear==='function'
    const liveClock=clock&&!replay&&!follower
    // Only a locally clocked overdub with a cancellable output can
    // commit an extra 25 ms. Revisions still begin beyond the queue.
    const lookahead=replay&&cancellable?replayLeadMs:liveClock&&overdub&&cancellable?50:25
    const wakes=[],incidents=[]
    let lastWake,restarts=0,largestGap=0,coveredGaps=0
    const round=ms=>Math.round(ms*1000)/1000
    function history(){
      return liveClock?{leadMs:lookahead,restarts,maxGapMs:round(largestGap),coveredGaps,offsetMs:shift,bpm:tempo,
        incidents:incidents.map(row=>({...row,wakes:row.wakes.map(w=>({...w}))}))}:null
    }
    let launchIndex=0, finishTime, tail
    function nextJump(){
      const item=replay.launches[launchIndex++]
      jump=item?{at:item.at*24,rotation:(item.slot*32-item.at)*24}:null
    }
    // Pulses use transport time throughout. Only the event cursor moves.
    let rotation=phase*24, jump
    let nextPulse, started=false, anchor, tempo
    const releases=new Map(), wheels=new Set(), resets=new Set()
    // Even a live overdub can have an attack in flight at Stop. Retain
    // only gates ahead of the last wake, in send order.
    const gates=[], sounding=new Set()
    let guardAt
    // A cancellable output can own the clock-loss deadline while the page
    // is blocked. Only arm on an otherwise empty queue. Each new pulse can
    // then cancel just these emergency messages without resending a beat,
    // rolling back a CC, or racing an already scheduled attack.
    function guard(wall){
      if(!follower||!cancellable||lastStamp>=wall)return
      for(const [id,end] of releases)if(end===Infinity){
        guardAt=wall+timeout
        port.send([128+(id>>7),id&127,0],guardAt)
      }
      if(guardAt!==undefined)for(const ch of wheels)port.send([224+ch,0,64],guardAt)
    }
    function settle(time){
      let n=0
      for(const gate of gates){
        if(gate.at>time)break
        if(gate.on)sounding.add(gate.id)
        else sounding.delete(gate.id)
        n++
      }
      if(n)gates.splice(0,n)
    }
    function send(data,time){
      const [status,key]=data, ch=status&15, id=128*ch+key
      if(status>>4===8&&!releases.has(id))return
      if(status>>4===14&&key===0&&data[2]===64&&!wheels.has(ch))return
      lastStamp=Math.max(lastStamp,time)
      port.send(data,lastStamp)
      if(status>>4===8||status>>4===9)
        gates.push({id,at:lastStamp,on:status>>4===9})
      if(status>>4===9)releases.set(id,Infinity)
      if(status>>4===8)releases.set(id,lastStamp)
      if(status>>4===14){wheels.add(ch);resets.add(ch)}
    }
    function stop(detached=false){
      // A retained timed release can cut off the first note of a new
      // performance on the same output. Do not guess at hardware receipt.
      let until=Math.max(guardAt??0,lastStamp)
      // Clearing the queue can remove a pending note-off. Release every key
      // whose off might still be pending, including notes from the last loop.
      if(!detached&&connected(port)){
        const time=now()
        let cleared=false
        // A due watchdog or final batch has nothing behind it. Its Note
        // Off, neutral bend and Stop may still be on their way to the
        // receiver. Never cancel that batch or clear an already idle queue.
        const expired=time>=guardAt||time>=finishTime&&time>=lastStamp
        if(!expired&&previous!==undefined)try{port.clear();cleared=true}catch{}
        // An accepted clear is a request, not a receipt from a MIDI adapter.
        if(expired)until=0
        settle(time)
        if(expired)sounding.clear()
        if(started&&!(finishTime<=time))try{port.send([0xfc])}catch{}
        for(const [id,end] of releases)if((replay||follower)?sounding.has(id):end>=time){
          try{port.send([128+(id>>7),id&127,0])}catch{}
        }
        // An adapter without clear() can still have an irrevocable attack
        // waiting for positive trim. Do not leave that future key stranded.
        if(!cleared){
          // Earlier retriggers already have scheduled releases. Pair only
          // the last open attack for each key, even if two share a timestamp.
          const pending=new Map()
          for(const gate of gates)if(gate.on&&releases.get(gate.id)===Infinity)pending.set(gate.id,gate.at)
          for(const [id,at] of pending)try{port.send([128+(id>>7),id&127,0],at)}catch{}
        }
        // A future scene can already have queued a neutral bend. Clearing
        // that future must not strand the wheel of the still-playing slot.
        if(!expired)for(const ch of resets)try{
          port.send([224+ch,0,64])
          if(!cleared&&lastStamp>time)port.send([224+ch,0,64],lastStamp)
        }catch{}
      }
      releases.clear()
      gates.length=0
      sounding.clear()
      tail=null
      guardAt=undefined
      wheels.clear()
      resets.clear()
      previous=undefined
      finishTime=undefined
      started=false
      lastStamp=0
      return {id:port.id,until}
    }
    function seek(position,time,revise=false,launch=false,since=-Infinity){
      cycle=Math.floor((position+rotation)/length)*length-rotation
      next=0
      if(launch){
        // Do not chase settings or notes from skipped slots. Release held
        // keys and bends before the new clip's own CCs and attacks.
        for(const [id,end] of releases)if(end===Infinity)
          send([128+(id>>7),id&127,0],time)
        for(const ch of wheels)send([224+ch,0,64],time)
        wheels.clear()
        let hi=events.length
        while(next<hi){
          const mid=(next+hi)>>1
          if(cycle+events[mid].at<position)next=mid+1
          else hi=mid
        }
        // Note-offs and neutral bends at this tick belong to the preceding slot.
        while(next<events.length&&cycle+events[next].at===position&&events[next].data[0]>>4===8)next++
        return
      }
      // Chase a gate already open at a locate or after a stall. Never replay
      // the intervening attacks or the previous loop's ending note-offs.
      const notes=new Map(), bends=new Map(), settings=new Map()
      const key=data=>data[0]*128+data[1]
      // Preserve automation from the preceding turn if this turn has no
      // earlier value yet. A fresh start at zero does not inherit the tail.
      if(cycle)for(const {data,at} of events)
        if(data[0]>>4===11&&cycle-length+at>=since)settings.set(key(data),data)
      while(next<events.length&&cycle+events[next].at<position){
        const {data,at}=events[next++], kind=data[0]>>4, ch=data[0]&15
        if(cycle+at<since)continue
        if(kind===9)notes.set(ch,data)
        if(kind===8)notes.delete(ch)
        if(kind===14)bends.set(ch,data)
        if(kind===11)settings.set(key(data),data)
      }
      // A gate ending exactly at the locate point is already silent. Do not
      // briefly retrigger the old key before starting the next one.
      for(let i=next;i<events.length&&cycle+events[i].at===position;i++){
        const status=events[i].data[0]
        if(status>>4===8)notes.delete(status&15)
        if(status>>4===11)settings.delete(key(events[i].data))
      }
      // A revised backing track can keep its unchanged gates. Only release
      // keys whose replacement has no matching sustain across this tick.
      if(revise){
        for(const [id,end] of releases)if(end===Infinity&&notes.get(id>>7)?.[1]!==(id&127))
          send([128+(id>>7),id&127,0],time)
        for(const ch of wheels)if(!notes.has(ch)||!bends.has(ch))send([224+ch,0,64],time)
      }
      for(const data of settings.values())send(data,time)
      for(const [ch,data] of notes){
        if(bends.has(ch))send(bends.get(ch),time)
        if(releases.get(128*ch+data[1])!==Infinity)send(data,time)
      }
    }
    function advance(position,bpm,time=now(),endStep=Infinity){
      if(!connected(port))return
      if(replay)endStep=replay.steps
      if(!Number.isFinite(position)||position<0||!(bpm>=40&&bpm<=240)||!Number.isFinite(time))return
      const tick=position*24, ms=625/bpm, wall=now()
      settle(wall)
      if(guardAt!==undefined){
        // A pulse queued behind a long pause cannot revive a lost clock.
        if(wall>=guardAt)return false
        port.clear()
        guardAt=undefined
      }
      if(finishTime!==undefined){
        // During a final sustain a moving incoming tempo can invalidate
        // the predicted release. Never clear an earlier queued attack,
        // replay an already released note or react to ordinary jitter.
        if(!tail||wall>=finishTime||wall<tail.after)return
        const predicted=Math.max(wall,time+shift+(follower.steps-position)*24*ms)
        if(Math.abs(bpm-tail.bpm)<tail.bpm*.05||Math.abs(predicted-finishTime)<12)return
        port.clear()
        finishTime=predicted
        lastStamp=wall
        tail.bpm=bpm
        for(const data of tail.messages)send(data,finishTime)
        return
      }
      const observed=time+shift-tick*ms
      const sameClock=tempo===bpm&&Math.abs(observed-anchor)<10
      // AudioContext advances in blocks. Follow its slow drift without
      // imprinting each poll's block quantization on a steady clock.
      if(clock&&previous!==undefined&&tick>=previous&&bpm===tempo&&Math.abs(observed-anchor)<10)
        anchor+=(observed-anchor)/16
      else anchor=observed
      tempo=bpm
      const due=at=>anchor+at*ms
      const when=at=>Math.max(wall,due(at))
      // Never compress a backlog of missed clocks into a burst. After a
      // stall or locate, rejoin on a complete sixteenth (SPP resolution).
      // Positive trim leaves part of a live overdub in the device's future.
      // Preserve a full pending queue only when every unsent tick is still
      // ahead. Locates, pending revisions and tempo changes keep the rejoin.
      const covered=liveClock&&overdub&&cancellable&&shift>0&&sameClock&&started&&!pending&&
        tick-previous>24&&wall>=lastWake&&wall-lastWake<=lookahead+shift&&
        due(through)>=wall&&due(nextPulse)>=wall
      if(covered)coveredGaps++
      const exhausted=replay?tick>through:tick-previous>24&&!covered
      const reason=tick<previous?'locate':exhausted?'gap':
        started&&wall-due(nextPulse)>=4*ms?'late pulse':null
      if(liveClock){
        const gap=lastWake===undefined?null:wall-lastWake
        if(gap!==null&&gap>largestGap)largestGap=gap
        lastWake=wall
        if(wakes.length===4)wakes.shift()
        wakes.push({gapMs:gap===null?null:round(gap),
          pulseMarginMs:started?round(due(nextPulse)-wall):null,
          queuedMs:previous===undefined?0:round(Math.max(0,lastStamp-wall))})
        if(reason&&started){
          if(incidents.length===8)incidents.shift()
          const {pending:open,queued}=releaseCounts(wall)
          incidents.push({index:++restarts,reason,editWaiting:!!pending,open,queued,wakes:wakes.slice()})
          wakes.length=0
        }
      }
      if(reason)stop()
      function pulses(until){
        if(!clock)return
        while(nextPulse<=until){
          let stamp=when(nextPulse)
          if(!started){
            // MIDI 1.0 recommends at least 1 ms before the first F8.
            // Normally this fits inside the audio engine's 5 ms lead.
            if(nextPulse===0&&!resume)send([0xfa],Math.max(wall,stamp-1))
            else{
              // A long-running loop may exceed the 14-bit song pointer.
              const step=nextPulse/24
              const spp=step<=16383?step:step%(length/24)
              send([0xf2,spp&127,spp>>7],Math.max(wall,stamp-2))
              send([0xfb],Math.max(lastStamp+1,stamp-1))
            }
            stamp=Math.max(lastStamp+1,stamp)
            started=true
          }
          send([0xf8],stamp)
          nextPulse+=4 // 96 timeline ticks / 24 MIDI clocks per quarter
        }
      }
      // Negative compensation needs extra lead. A first internal launch
      // delays audio by that amount. External timestamps clamp to now.
      // A finite scene replay must never queue an attack or F8 beyond
      // its last tick, even with a negative MIDI output offset.
      const horizon=tick+Math.max(4,lookahead/ms)+Math.max(0,-shift/ms)
      let until=Math.min(endStep*24-1,horizon)
      // The launch belongs to the incoming boundary pulse. Even negative
      // trim must not send the next scene when that pulse never arrives.
      if(follower&&jump&&tick<jump.at)until=Math.min(until,jump.at-1)
      // A late pulse can skip the tiny follower window without invalidating
      // held gates. Chase the current sustain only if events were missed.
      // Clearing on every such gap would interrupt a healthy incoming clock.
      const missed=follower&&previous!==undefined&&tick>through&&
        (jump?.at<tick||events.length&&cycle+events[next].at<tick)
      if(previous===undefined||pending||missed){
        if(pending){
          events=pending.events
          length=pending.length
          pending=null
        }
        let at=tick,since
        if(previous===undefined){
          if(replay){
            // On a gap longer than the queue, rejoin the last landed
            // slot directly. Never play back the missed scene changes.
            launchIndex=0
            rotation=0
            nextJump()
            while(jump&&jump.at<at){rotation=jump.rotation;since=jump.at;nextJump()}
          }
          nextPulse=Math.ceil(tick/24)*24
          pulses(at)
        }else{
          // Switch a live edit just beyond what Web MIDI already owns.
          // Clearing that queue would also cancel the outgoing clock.
          at=Math.max(tick,Math.floor(through)+1)
          until=Math.max(until,at)
          pulses(at)
        }
        if(jump&&jump.at<=at){
          rotation=jump.rotation
          const onTime=jump.at===at
          const landed=jump.at
          if(replay)nextJump()
          else jump=null
          seek(at,when(at),previous!==undefined,onTime,landed)
        }else seek(at,when(at),previous!==undefined,false,since)
      }
      previous=tick
      through=until
      function schedule(limit){
        while(events.length){
          if(next===events.length){next=0;cycle+=length}
          const {at,data}=events[next], absolute=cycle+at
          if(absolute>limit)break
          pulses(absolute)
          send(data,when(absolute))
          next++
        }
      }
      while(jump&&jump.at<=until){
        schedule(jump.at-1)
        pulses(jump.at)
        rotation=jump.rotation
        seek(jump.at,when(jump.at),true,true)
        if(replay)nextJump()
        else jump=null
      }
      schedule(until)
      pulses(until)
      // A non-cancellable port cannot renew a watchdog. Once all events
      // preceding the next jump are committed and only one pulse remains,
      // give the old slot its normal release time. The next slot still
      // requires confirmation, including when output trim is negative.
      if(follower&&!cancellable&&jump&&tick<jump.at&&jump.at-tick<=4&&until>=jump.at-1){
        for(const [id,end] of releases)if(end===Infinity)
          send([128+(id>>7),id&127,0],when(jump.at))
        for(const ch of wheels)send([224+ch,0,64],when(jump.at))
        wheels.clear()
      }
      // A follower cannot anticipate the next incoming launch. It can
      // release the last held gate once no further event or jump is due.
      // Bound that prediction to the clock watchdog, even at low BPM.
      const remaining=endStep*24-tick
      const finalGate=follower&&position>=(follower.launches.at(-1)?.at??0)&&!jump&&
        remaining*ms<=timeout&&(!events.length||
          cycle+events[next].at>=endStep*24)
      if(replay&&horizon>=endStep*24-1||finalGate){
        // A held gate can extend beyond the final step. The end itself is
        // a release boundary, never a new attack or a seventh pulse.
        finishTime=when(endStep*24)
        if(finalGate&&cancellable)
          tail={after:lastStamp,bpm,messages:[]}
        function finish(data){
          tail?.messages.push(data)
          send(data,finishTime)
        }
        for(const [id,end] of releases)if(end===Infinity)
          finish([128+(id>>7),id&127,0])
        for(const ch of wheels)finish([224+ch,0,64])
        if(tail&&!tail.messages.length)tail=null
        if(started)send([0xfc],finishTime)
      }else guard(wall)
    }
    // A timed send is only a request. Snapshot both categories before
    // resetting the queue on a transport gap or disconnect.
    function releaseCounts(time=now()){
      let pending=0,queued=0
      for(const end of releases.values()){
        if(end===Infinity&&guardAt===undefined)pending++
        else if((end===Infinity?guardAt:end)>time)queued++
      }
      return {pending,queued}
    }
    // Inspect the outgoing schedule as it stood on the last input pulse.
    // An elapsed deadline says nothing about physical receipt.
    function lossReport(pulse){
      const time=now()
      if(!follower||!Number.isFinite(pulse)||pulse>time||previous===undefined)return null
      const {pending,queued}=releaseCounts(pulse)
      let deadline=guardAt??pulse
      for(const end of releases.values())if(Number.isFinite(end))deadline=Math.max(deadline,end)
      return {elapsedMs:round(time-pulse),cancellable,guarded:guardAt!==undefined,
        pending,queued,deadlineMs:queued?round(deadline-pulse):null}
    }
    return {advance,stop,clock,history,releaseCounts,lossReport,get finishing(){return finishTime>now()},revise(plan){pending=plan},
      get releaseState(){
        if(!follower&&!replay)return ''
        if(guardAt!==undefined)return 'guarded'
        const time=now()
        let queued=false
        for(const end of releases.values()){
          if(end===Infinity)return 'pending'
          if(end>time)queued=true
        }
        return queued?'queued':''
      },
      scene(step,phase){jump={at:step*24,rotation:phase*24}}}
  }

  // A device can reappear under another ID. Following a lost output apply
  // the last known deadline to any route, even if clear() returned normally.
  // This retains no device identity outside the current session.
  function restartGuard(now){
    const deadlines=new Map()
    let unknown=0
    function remaining(id){
      if(!id)return 0
      const time=now()
      for(const [key,until] of deadlines)if(until<=time)deadlines.delete(key)
      return Math.ceil(Math.max(unknown-time,(deadlines.get(id)??time)-time))
    }
    function remember(receipt,cancellation){
      if(!receipt)return
      const {id,until}=receipt
      if(!Number.isFinite(until)||until<=now())return
      if(cancellation!==undefined)unknown=Math.max(unknown,until)
      else if(id)deadlines.set(id,Math.max(deadlines.get(id)??0,until))
    }
    function lost(id){
      unknown=Math.max(unknown,deadlines.get(id)??0)
    }
    return {remaining,remember,lost}
  }

  const signed=ms=>(ms>0?'+':'')+ms+' ms'

  // Recheck the report's summary against recovery.monotribe_offset. The
  // capture origin, passage duration and route cannot be proven by a JSON file.
  function readReport(r,type='output'){
    const fail=reason=>{throw Error(reason)}
    if(r?.format!=='monotribe-offset/1'||r.physical_restore!=='unverified'||
       ![null,true].includes(r.synthetic)||!Array.isArray(r.reasons)||
       ![r.reference_port,r.observed_port].every(p=>p==='IN'||p==='OUT'))
      fail('Expected a monotribe-offset/1 timing report.')
    if(type==='input'&&r.synthetic!==true&&r.observed_port!=='IN')
      fail('Input calibration requires an IN observation. Check the capture direction.')
    if(r.same_timebase!==true)fail('Confirm a shared clock and time origin before comparing the logs.')
    if(r.reasons.length)fail('No correction. Check the comparison report for rejected or unstable captures.')
    const n=r.matched_events, median=r.median_us
    const mad=r.jitter_mad_us, p95=r.p95_abs_deviation_us, max=r.max_abs_deviation_us
    if(!Number.isSafeInteger(n)||n<16||n%2||n!==r.reference_events||n!==r.observed_events)
      fail('Expected at least eight matched note pairs.')
    if(![median,mad,p95,max,r.drift_us].every(Number.isFinite)||mad<0||mad>1000||
       mad>p95||p95>2000||p95>max||max>3000||r.outliers!==0||Math.abs(r.drift_us)>1500)
      fail('Timing variation exceeds the calibration limits or the statistics are incomplete.')
    const offset=-Math.sign(median)*Math.floor((Math.abs(median)+500)/1000)||0
    if(median< -100000||median>50000||offset!==r.suggested_offset_ms)
      fail('Correction is inconsistent with the median or outside the output range.')
    return {offset,synthetic:r.synthetic===true,summary:n+' events · Median '+(median/1000).toFixed(1)+
      ' ms · 95th percentile deviation '+(p95/1000).toFixed(1)+' ms · Offset '+signed(offset)}
  }

  const validAlias=name=>typeof name==='string'&&name.trim()===name&&name.length>0&&name.length<=32&&
    !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name)
  function profiles(rows){
    if(!Array.isArray(rows)||rows.length>32||!rows.every(row=>Array.isArray(row)&&row.length===2&&
       validAlias(row[0])&&Number.isInteger(row[1])&&offsetMs(row[1])===row[1])||
       new Map(rows).size!==rows.length)throw Error('Invalid calibration profiles')
    return new Map(rows)
  }

  function calibrate(browser,type,delay){
    const $=name=>browser.document.getElementById((type==='input'?'inputTrim':'trim')+name)
    const list=$('List'), alias=$('Alias'), save=$('Save')
    const verify=$('Verified'), apply=$('Apply'), file=$('File'), report=$('Report')
    const message=text=>{$('Message').textContent=text}
    const key='monotribe.'+type+'-offsets.v1', session=new Map()
    function change(value){
      delay.value=value
      delay.onchange()
    }
    let port=null, candidate=null, generation=0, saved=new Map(), storage
    function read(){return profiles(JSON.parse(storage.getItem(key)??'[]'))}
    try{storage=browser.localStorage;saved=read()}catch{
      storage=null
      message('Profiles unavailable. Offsets still work for this session.')
    }
    function paint(){
      $('State').textContent=port?signed(+delay.value):'Choose an '+type
      $('Use').disabled=!port||!list.value
      $('Delete').disabled=!list.value
      save.textContent=list.value&&list.value===alias.value.trim()?'Update profile':'Save profile'
      save.disabled=!storage||!port||!validAlias(alias.value.trim())
      $('Confirm').hidden=candidate===null||!port
      apply.disabled=candidate===null||!port||!verify.checked
    }
    function options(selected=''){
      list.replaceChildren(new browser.Option('Saved profiles',''),
        ...Array.from(saved,([name,ms])=>new browser.Option(name+' · '+signed(ms),name)))
      list.value=alias.value=selected
      paint()
    }
    function store(remove){
      const name=remove?list.value:alias.value.trim()
      if(!storage||!validAlias(name)||!remove&&!port)return
      if(!remove&&saved.has(name)&&list.value!==name)
        return message('Choose the existing profile before updating it.')
      if(!remove&&!saved.has(name)&&saved.size>=32)return message('Delete a profile to make room for another.')
      try{
        const latest=read()
        if(latest.get(name)!==saved.get(name)){
          saved=latest
          options()
          return message('Profiles changed in another tab. Review the list and try again.')
        }
        if(remove)latest.delete(name)
        else latest.set(name,offsetMs(delay.value))
        if(latest.size)storage.setItem(key,JSON.stringify([...latest]))
        else storage.removeItem(key)
        saved=latest
        options(remove?'':name)
        message(remove?'Deleted the saved profile. Current offset unchanged.':'Saved alias and offset in this browser.')
      }catch{message('Browser storage unavailable. The profile change was not saved.')}
    }
    list.onchange=()=>{alias.value=list.value;paint()}
    alias.oninput=paint
    save.onclick=()=>store(false)
    $('Delete').onclick=()=>store(true)
    $('Use').onclick=()=>{
      if(!port||!saved.has(list.value))return
      change(saved.get(list.value))
      message('Applied '+signed(+delay.value)+' to the selected '+type+'.')
    }
    function clearReport(){
      ++generation
      candidate=null
      verify.checked=false
      report.textContent='Use a monotribe-offset/1 report.'
      paint()
    }
    $('Review').onclick=()=>file.click()
    file.onchange=async()=>{
      const input=file.files[0]
      file.value=''
      if(!input)return
      clearReport()
      const ticket=generation
      if(input.size>16384){report.textContent='Expected a small timing report (up to 16 KiB).';return}
      let parsed
      try{parsed=JSON.parse(await input.text())}catch{
        if(ticket===generation)report.textContent='Could not read a UTF-8 JSON report.'
        return
      }
      if(ticket!==generation)return
      try{
        const review=readReport(parsed,type)
        report.textContent=(review.synthetic?'Synthetic example · Preview only. ':'')+review.summary
        if(!review.synthetic){
          candidate=review.offset
          apply.textContent='Apply '+signed(candidate)
        }
      }catch(error){report.textContent=error.message}
      paint()
    }
    verify.onchange=paint
    apply.onclick=()=>{
      if(!port||candidate===null||!verify.checked)return
      change(candidate)
      clearReport()
      report.textContent='Applied '+signed(+delay.value)+'. Check a second passage before saving a profile.'
    }
    function remember(){
      if(port)session.set(port,offsetMs(delay.value))
      verify.checked=false
      paint()
    }
    function select(next,lost=false){
      if(port===next)return
      if(lost)session.delete(port)
      if(port)clearReport()
      port=next
      delay.disabled=!port
      delay.value=session.get(port)??0
      verify.checked=false
      if(storage)message(port?'Use a saved profile or adjust the '+type+' offset above.':'Choose an '+type+' to apply a profile.')
      options()
    }
    options()
    return {remember,select,get value(){return session.get(port)??0},refresh(present){
      for(const p of session.keys())if(!present(p))session.delete(p)
    }}
  }

  function create({unlock,stop,note,cc,reset,external=()=>false},browser=globalThis) {
    const $=id=>browser.document.getElementById(id)
    const now=()=>browser.performance.now()
    const status=text=>{$('portState').textContent=text}
    const clock=$('outClock'), delay=$('outOffset'), inCC=$('inCC'), outCC=$('outCC')
    const local=$('localFollower'),risk=$('releaseRisk')
    const limited=()=>connected(out.link.port)&&typeof out.link.port.clear!=='function'
    clock.checked=inCC.checked=outCC.checked=false
    if(local)local.checked=false
    const trim=$('inOffset')
    const calibrated=e=>({...e,time:inputTime(e.time,now()),offset:incoming.calibration.value})
    const input=monitor(e=>note(calibrated(e)),now,e=>{if(inCC.checked)cc?.(calibrated(e))})
    const safety=restartGuard(now)
    let playback,lastClock,lastLoss
    const log=$('routeHistory'),changes=[]
    function routeEvent(text){
      changes.unshift(text)
      changes.length=Math.min(changes.length,8)
      if(log)log.textContent=changes.join('\n')
    }
    function canStart(localOnly=false){
      if(localOnly)return true
      const wait=safety.remaining(out.link.port?.id)
      if(!wait)return true
      const text='Previous MIDI queue still active. Wait '+wait+' ms, then start again.'
      routeEvent(text)
      status(text)
      return false
    }
    function clockSummary(){
      if(lastLoss){
        const r=lastLoss
        return 'Incoming clock lost · '+r.elapsedMs+' ms since last pulse was handled'+
          ' · '+(r.cancellable?'cancellation available':'no cancellation')+
          '\nAt last pulse · '+r.pending+' pending · '+r.queued+' queued '+(r.queued===1?'release':'releases')+
          (r.guarded?' · watchdog armed':'')+
          (r.deadlineMs===null?'':' · last deadline +'+r.deadlineMs+' ms')+
          '\nOutput schedule only. Check the receiver for held notes.'
      }
      const r=playback?.history()??lastClock
      if(!r)return 'No internal live clock measured. Enable Send clock and play first.'
      const lines=[r.leadMs+' ms queue target · longest callback gap '+r.maxGapMs+' ms · '+r.restarts+' resynchronizations',
        (r.bpm?r.bpm+' BPM · ':'')+'Output '+(r.offsetMs>0?'+':'')+r.offsetMs+' ms · '+r.coveredGaps+' gaps covered by queued output']
      for(const item of r.incidents)lines.push('#'+item.index+' · '+item.reason+
        (item.editWaiting?' · edit waiting':'')+' · releases pending '+item.open+' / queued '+item.queued+
        ' · gap / next pulse margin / queued (ms)\n'+
        item.wakes.map(w=>[w.gapMs??'–',w.pulseMarginMs??'–',w.queuedMs].join(' / ')).join(' → '))
      return lines.join('\n')
    }
    const inspect=$('readClockHistory')
    if(inspect)inspect.onclick=()=>$('clockHistory').textContent=clockSummary()
    function silence(detached=false,cancellation){
      if(playback?.clock)lastClock=playback.history()
      input.release()
      safety.remember(playback?.stop(detached),cancellation)
      playback=null
    }
    function clockChanged(){
      const follows=external(), available=connected(out.link.port)
      if(risk)risk.hidden=!(follows&&limited())
      clock.disabled=follows||!available
      if(clock.disabled){
        clock.checked=false
        if(playback?.clock)silence()
      }
      $('clockOutState').textContent=follows&&limited()&&local?.checked?
        'External clock · clock out blocked · scene replay uses local sound only.':follows?
        'Clock out blocked while following external clock. Use Internal to avoid feedback.':
        !available?'Select a MIDI output to send clock.':
        clock.checked?'Clock out armed · 24 PPQN · Start or Continue on Play.':'Clock out off.'
    }
    function bind(type,prefix,buttonId,selectId){
      const calibration=calibrate(browser,type,type==='input'?trim:delay)
      const button=$(buttonId), select=$(selectId), initial=button.textContent
      const a=$(prefix+'A'), b=$(prefix+'B'), kit=$(prefix+'Drums')
      for(const [field,channel] of [[a,5],[b,9]]){
        field.replaceChildren(...Array.from({length:17},(_,i)=>new browser.Option(i||'Off',i)))
        field.value=channel
      }
      let lanes=[], requesting=false, names=new Map()
      const jitter=type==='input'?TribeJitter.panel(browser):null
      function configure(){
        lanes=[]
        try{lanes=routes(+a.value,+b.value,kit.checked)}
        catch(error){status('MIDI '+type+' muted. '+error.message);return}
        status('MIDI '+type+' · '+lanes.length+' active lanes.')
      }
      configure()
      for(const field of [a,b,kit])field.onchange=()=>{
        stop()
        silence()
        if(type==='input')reset?.()
        configure()
        jitter?.select(connected(link.port),lanes)
      }
      const link=device(type,{
        ports(list){
          calibration.refresh(link.present)
          names=new Map(list.map(p=>[p.id,p.name]))
          const totals=new Map(), seen=new Map()
          for(const p of list)totals.set(p.name,(totals.get(p.name)||0)+1)
          select.replaceChildren(new browser.Option('No '+type,''),
            ...list.map(p=>{
              const n=(seen.get(p.name)||0)+1
              seen.set(p.name,n)
              return new browser.Option(p.name+(totals.get(p.name)>1?' ('+n+')':'')+(p.returned?' · reconnect':''),p.id)
            }))
          select.value=link.pending?.id||''
          select.disabled=!link.enabled
        },
        receive:type==='input'?e=>{
          if(jitter.active)jitter.receive(e,now())
          input.receive(e,lanes)
        }:null,
        detach(lost,port,queue){
          jitter?.select(false,[])
          const disconnected=lost&&type==='output'
          const risk=disconnected&&playback?.releaseCounts()
          if(disconnected){
            safety.lost(port.id)
            const warning=$('receiverWarning')
            if(warning)warning.hidden=false
          }
          silence(disconnected,queue)
          calibration.select(null,lost)
          if(type==='input'){
            inCC.checked=false
            reset?.()
          }else{
            outCC.checked=false
            clockChanged()
          }
          if(lost){
            stop('disconnect')
            const detail=risk?' '+risk.pending+' pending · '+risk.queued+' queued · queue cancellation '+queue+'.':''
            routeEvent('Lost '+type+'.'+detail+(disconnected?' Check the receiver for held notes.':''))
            status('MIDI '+type+' disconnected. Reconnect and select it again.'+
              (disconnected?' Releases unconfirmed.'+detail+' Check held notes before playing.':''))
          }
        }
      },browser)
      function close(){
        requesting=false
        link.close()
        button.textContent=initial
      }
      button.onclick=async()=>{
        if(requesting||link.enabled){
          stop()
          close()
          status('MIDI '+type+' closed.')
          return
        }
        requesting=true
        button.textContent='Cancel'
        try{
          if(type==='input')unlock()
          if(!await link.enable())return
          requesting=false
          button.textContent='Close note '+type
          status(select.options.length>1?'Choose a note '+type+'.':'No MIDI '+type+' available.')
        }catch(error){close();status(error.message)}
      }
      select.onchange=async()=>{
        const id=select.value, name=names.get(id)?.trim().toLowerCase()
        stop()
        silence()
        try{
          const other=(type==='input'?out:incoming).link.pending
          if(id&&other&&(id===other.id||name===other.name?.trim().toLowerCase())){
            await link.select('')
            status('Choose separate note input and output devices to avoid echoes.')
          }else{
            if(id&&type==='input')unlock()
            if(!await link.select(id))return
            if(!id)status('No note '+type+'.')
            else{
              configure()
              if(type==='output'&&changes.length){
                const wait=safety.remaining(id)
                routeEvent('Output selected manually · '+wait+' ms remaining on the previous queue.')
                status('Output selected. Receiver state unknown. Check held notes before playing. '+
                  (wait?'Wait '+wait+' ms. ':'')+'No automatic restart.')
              }
            }
          }
        }catch(error){status(error.message)}
        select.value=link.selected
        calibration.select(link.port)
        jitter?.select(connected(link.port),lanes)
        clockChanged()
      }
      return {link,close,calibration,get lanes(){return lanes}}
    }
    const incoming=bind('input','in','notesConnect','notesInput')
    const out=bind('output','out','outConnect','notesOutput')
    trim.onchange=()=>{
      trim.value=offsetMs(trim.value)
      incoming.calibration.remember()
    }
    status('No note devices selected.')
    clockChanged()
    for(const field of [clock,delay,inCC,outCC,local].filter(Boolean))field.onchange=()=>{
      stop()
      silence()
      delay.value=offsetMs(delay.value)
      if(field===delay)out.calibration.remember()
      if(field===inCC&&!inCC.checked)reset?.()
      clockChanged()
    }
    $('panic').onclick=()=>{
      stop()
      silence()
      const port=out.link.port
      if(connected(port))for(const {channel} of out.lanes){
        try{port.send([175+channel,123,0])}catch{}
      }
      status('Stopped. Local notes released.'+(connected(port)?' All Notes Off requested on routed channels.':''))
    }
    function preroll(){
      if(!connected(out.link.port)||external()||!clock.checked&&!out.lanes.length)return 0
      return Math.max(0,-offsetMs(delay.value))/1000
    }
    function start(frames,{resume=false,revise=false,phase=0,replay,follower,overdub=false}={}){
      clockChanged()
      const port=out.link.port, emitClock=clock.checked&&!clock.disabled
      const muteFollower=follower&&local?.checked&&limited()
      const plan=!muteFollower&&connected(port)&&frames.length&&(out.lanes.length||emitClock)?
        sequence(frames,out.lanes,outCC.checked):null
      if(revise&&playback&&playback.clock===emitClock&&plan){
        playback.revise(plan)
        return
      }
      playback?.stop()
      lastClock=null
      lastLoss=null
      if(inspect)$('clockHistory').textContent=''
      playback=plan?player(port,plan,now,{clock:emitClock,resume,offset:delay.value,phase,replay,follower,overdub}):null
    }
    function advance(position,bpm,time,endStep){
      if(playback&&!out.link.check())return
      if(playback?.clock&&external())clockChanged()
      try{return playback?.advance(position,bpm,time,endStep)}
      catch{
        silence()
        out.close()
        stop()
        status('MIDI output failed. Check your device and select it again.')
      }
    }
    function close(){
      silence()
      incoming.close()
      out.close()
      status('No note devices selected.')
    }
    return {start,advance,stop:silence,close,clockChanged,preroll,
      ready:(follower=false)=>canStart(follower&&local?.checked&&limited()),
      rememberLoss(pulse){
        lastLoss=playback?.lossReport(pulse)
        if(lastLoss&&inspect)$('clockHistory').textContent=clockSummary()
      },
      get finishing(){return playback?.finishing},
      get releaseState(){return playback?.releaseState??''},
      scene:(step,phase)=>playback?.scene(step,phase)}
  }
  return {create,routes,monitor,sequence,player,readReport,profiles,replayLeadMs,restartGuard}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.TribePorts
