// One uninterrupted, private score on the same mixer and scheduler as the timing pair.
// No project or device identifiers enter the saved report.
'use strict'
globalThis.StudioLongRehearsal=(()=>{
  const format='studio-rehearsal/1',limit=128,bytes=128*1024
  const modes=['balanced','live','stage']
  const sources=['ordinary','roll','probe']
  const traces=['aligned','offset','unmatched','missing','extra','reference','frame-loss','unknown']
  const ms=seconds=>Math.round(seconds*1000*1000)/1000
  const total=b=>b.ordinary+b.roll+b.probe
  const sum=(blocks,key)=>blocks.reduce((n,b)=>n+b[key],0)
  const complete=r=>r.trace==='aligned'&&r.maxResidualMs!=null&&
    (r.workload==='reference'||r.blocks.every(b=>b.signal))
  const expected=(cycles,workload)=>({steps:56*cycles,voices:(workload==='reference'?20:688)*cycles,
    loadVoices:workload==='reference'?0:668*cycles,probes:20*cycles})
  // Preserve capture validity separately. A perfect WAV can play at half speed.
  function clockState(r){
    if(!r.playbackMs)return 'unknown'
    const diff=r.playbackMs-r.audioClockMs
    if(Math.abs(diff)>1000)return diff>0?'slow':'fast'
    return r.clocks?.some(c=>Math.abs(c.playbackMs-c.audioClockMs)>125)?'uneven':'steady'
  }
  // A fresh AudioContext may already have a positive currentTime even
  // when its clock is now stuck. Check advances since resume in the usual
  // warmup polls. Nothing is recorded or scheduled until both gates pass.
  function restartGate(ctx,started){
    let last=ctx.currentTime,since=last,advances=0
    return (stamp,warmed=true)=>{
      const clock=ctx.currentTime
      if(ctx.state!=='running'||clock<last){
        since=clock
        advances=0
      }else if(clock>last)advances++
      last=clock
      const playbackMs=ms((stamp-started)/1000),audioClockMs=ms(clock-since)
      const ready=warmed&&advances>=2&&audioClockMs>=12
      if(!ready&&playbackMs>=10000)
        throw Error('Audio clock stopped during restart. No new take. Check the output and try again.')
      return {ready,advances,playbackMs,audioClockMs}
    }
  }
  function restartText(r){
    return 'Before recording, the reopened clock advanced '+r.audioClockMs.toFixed(1)+
      ' ms in '+r.playbackMs.toFixed(1)+' ms across '+r.advances+' advances.'
  }
  // Only a private Mac rehearsal retry needs the observed release interval.
  // Keep the preceding clock readings and capture deadline separate.
  function retryDelay(platform=globalThis.navigator?.platform){
    return /^Mac/i.test(platform)?1500:0
  }
  async function waitForRetry(deadline,signal,onRetry){
    const active=globalThis.navigator?.userActivation?.isActive
    const remaining=()=>Math.ceil(deadline-performance.now())
    if(signal?.aborted)throw Error('Timing check cancelled.')
    if(remaining()<=0)return
    onRetry?.(remaining())
    await new Promise((resolve,reject)=>{
      let timer
      const cancel=()=>{
        clearTimeout(timer)
        reject(Error('Timing check cancelled.'))
      }
      function checkTime(){
        const delay=remaining()
        if(delay>0)timer=setTimeout(checkTime,delay)
        else{
          signal?.removeEventListener('abort',cancel)
          resolve()
        }
      }
      if(signal?.aborted)return cancel()
      signal?.addEventListener('abort',cancel,{once:true})
      checkTime()
    })
    if(signal?.aborted)throw Error('Timing check cancelled.')
    if(globalThis.document?.hidden||active&&!globalThis.navigator?.userActivation?.isActive)
      throw Error('Audio released. Bring Studio to the foreground and press Run 60 s again.')
    onRetry?.(0)
  }
  // Studio 2.25 · scheduling stalls
  // A missed voice on a step entered after a long callback gap is a
  // different observation from two seconds of slow audio-clock progress.
  const stallThreshold=125
  const stepGrid=[0,137.5,287.5,437.5,587.5,737.5,875,1000,1125,1250,1375,1500,1625,1750]
  const gridMs=step=>Math.floor((step-1)/14)*1875+stepGrid[(step-1)%14]
  // Older takes retain the first 128 misses. Do not reconstruct later
  // deadlines or the next step's headroom from a block minimum.
  function schedulingStall(r){
    if(r.stall)return r.stall
    const e=r.late?.find(v=>v.wakeMs>=stallThreshold)
    if(!e)return null
    const missed=r.late.filter(v=>v.step===e.step&&v.wakeMs===e.wakeMs)
    const at=missed.find(v=>!v.offsetTicks)
    return {step:e.step,wakeMs:e.wakeMs,entryMs:e.stepMs,late:missed.length,
      marginMs:Math.min(...missed.map(v=>v.marginMs)),
      phaseMs:at?Math.round((at.dueMs-gridMs(e.step))*1000)/1000:null,next:null}
  }
  function reviewStall(r,validate){
    if(!Object.hasOwn(r??{},'stall'))return validate(r)
    const {stall:s,...base}=r
    validate(base)
    const fields=['step','entryMs','marginMs','phaseMs']
    const valid=e=>count(e.step,448)&&e.step>0&&number(e.entryMs)&&number(e.marginMs)&&
      number(e.phaseMs)&&e.phaseMs>=0
    check(r.cycles===8&&r.before20&&exact(s,[...fields,'wakeMs','late','next'])&&valid(s)&&
      number(s.wakeMs)&&s.wakeMs>=stallThreshold&&
      s.wakeMs<=Math.max(...r.clocks.map(c=>c.maxGapMs),r.tail?.maxGapMs??0)&&
      count(s.late,r.workload==='reference'?1:64)&&s.late>0&&s.marginMs<=0)
    const sounding=n=>r.workload==='dense'||[0,2,5,8,11].includes((n-1)%14)
    check(sounding(s.step))
    let next=s.step+1
    while(next<=448&&!sounding(next))next++
    if(s.next!==null)check(exact(s.next,fields)&&valid(s.next)&&s.next.step===next)
    if(r.format===partialFormat)return r
    check(!!s.next===(next<=448))
    const first=schedulingStall(base)
    const listed=r.late.filter(e=>e.step===s.step)
    const truncated=r.late.length<r.lateVoices&&s.step>=r.late.at(-1).step
    if(first)check(first.step===s.step&&first.wakeMs===s.wakeMs&&first.entryMs===s.entryMs)
    else check(truncated)
    check(listed.every(v=>v.wakeMs===s.wakeMs&&v.stepMs===s.entryMs&&v.marginMs>=s.marginMs))
    check(truncated?s.late>=listed.length:s.late===listed.length&&s.marginMs===first.marginMs)
    const block=r.blocks[Math.floor((s.step-1)/56)]
    check(s.late<=total(block)&&s.marginMs>=block.minMarginMs)
    for(const e of s.next?[s,s.next]:[s]){
      const b=r.blocks[Math.floor((e.step-1)/56)]
      check(e.marginMs>=b.minMarginMs&&(r.restarts||e.phaseMs===0))
      const missed=r.late.filter(v=>v.step===e.step)
      for(const voice of missed)check(voice.stepMs===e.entryMs&&voice.marginMs>=e.marginMs&&
        (voice.offsetTicks||Math.abs(voice.dueMs-gridMs(e.step)-e.phaseMs)<.002))
      if(r.late.length===r.lateVoices||e.step<r.late.at(-1).step)
        check(missed.length?e.marginMs===Math.min(...missed.map(v=>v.marginMs)):e.marginMs>=0)
    }
    return r
  }
  // For the dense minute, record existing audio-clock readings after
  // each voice and around the marker. Only the meter needs extra reads.
  // Allocate all storage once and materialise the selected rows after
  // capture. There are 5,344 backing hits in the fixed 32-bar score.
  function setupTrace(){
    const table=()=>new Float64Array(448)
    const entry=table(),before=table(),after=table(),attack=table(),ready=table()
    const voices=new Float64Array(5344),offsets=new Uint16Array(449)
    attack.fill(-1)
    const wall=table()
    let start=0,hits=0,peak=0,wallStart,slowest=0
    return {
      begin(i,now,margin,stamp){
        wallStart=stamp
        start=now
        entry[i]=margin
      },
      voice(i,probe,clock){
        if(probe===null)voices[hits++]=clock-start
        else{
          attack[i]=probe-start
          ready[i]=clock-start
        }
      },
      meterIn(i,clock){before[i]=clock-start},
      meterOut(i,clock){after[i]=clock-start},
      end(i,stamp){
        if(wallStart!==undefined){
          wall[i]=Math.round((stamp-wallStart)*1000)/1000
          if(wall[i]>wall[slowest])slowest=i
        }
        offsets[i+1]=hits
        if(Math.max(after[i],ready[i])>Math.max(after[peak],ready[peak]))peak=i
      },
      finish(timing){
        const late=timing.lateHistory[0]?.step
        const selected=new Set([94,95,146,peak+1])
        if(late)selected.add(late)
        const extra=wallStart===undefined?{}:{wallPeak:slowest+1,batchReads:timing.batchReads}
        if(extra.wallPeak)extra.opening=true
        if(extra.wallPeak)for(const step of [1,6,7,265,266,267,268,269,307,extra.wallPeak])selected.add(step)
        const rows=Array.from(selected).sort((a,b)=>a-b).map(step=>{
          const i=step-1
          return {step,...(extra.wallPeak?{wallMs:wall[i]}:{}),entryMs:entry[i],voiceMs:Array.from(voices.subarray(offsets[i],offsets[i+1]),ms),
            meterInMs:ms(before[i]),meterOutMs:ms(after[i]),
            probeInMs:attack[i]<0?null:ms(attack[i]),probeOutMs:attack[i]<0?null:ms(ready[i])}
        })
        return {...extra,fillSteps:timing.fillSteps,tailSteps:timing.tailSteps,peakStep:peak+1,rows}
      }
    }
  }
  const endMs=row=>row.probeOutMs??row.meterOutMs
  // A short overrun can delay a chord without triggering a restart.
  // Keep the preceding queue readings with the first eight affected steps.
  function review225(r){
    if(!Object.hasOwn(r??{},'lateWakes'))return reviewSetup(r)
    const {lateWakes,...base}=r
    reviewSetup(base)
    const steps=[...new Set(r.late.map(e=>e.step))].slice(0,8)
    check(Array.isArray(lateWakes)&&lateWakes.length===steps.length&&steps.length>0)
    for(const [i,item] of lateWakes.entries()){
      const step=steps[i],notes=r.late.filter(e=>e.step===step)
      check(exact(item,['step','wakes'])&&item.step===step&&Array.isArray(item.wakes)&&
        item.wakes.length>=1&&item.wakes.length<=4)
      let last=0
      for(const w of item.wakes){
        check(exact(w,['nextStep','depth','windowMs','marginMs','gapMs'])&&
          count(w.nextStep,step)&&w.nextStep>=Math.max(1,last)&&(!last||w.nextStep-last<=4)&&
          count(w.depth,Math.min(16,w.nextStep-1))&&number(w.marginMs)&&
          [36,75,112,208,288,400,432,448,512].includes(w.windowMs)&&
          (w.windowMs!==432||r.mode==='live')&&(w.windowMs<448||r.mode==='balanced')&&
          (w.gapMs===null?w.nextStep===1:number(w.gapMs)&&w.gapMs>=0&&w.gapMs<=r.maxGapMs))
        last=w.nextStep
      }
      const entry=item.wakes.at(-1)
      check(step-last<4&&notes.every(e=>e.wakeMs===entry.gapMs))
      if(last===step)check(notes.every(e=>Math.abs(e.stepMs-entry.marginMs)<.002))
    }
    return r
  }
  function reviewSetup(r){
    if(!Object.hasOwn(r??{},'setup'))return reviewStall(r,review224)
    const {setup:s,...base}=r
    reviewStall(base,review224)
    const wall=Object.hasOwn(s??{},'wallPeak'),opening=wall&&s.opening===true
    check(r.cycles===8&&r.workload==='dense'&&r.clocks&&
      exact(s,['fillSteps','tailSteps','peakStep','rows',...(wall?['wallPeak','batchReads']:[]),...(opening?['opening']:[])])&&count(s.peakStep,448)&&s.peakStep>0&&
      count(s.fillSteps,448)&&count(s.tailSteps,448-s.fillSteps)&&
      (r.mode==='balanced'||!s.fillSteps&&!s.tailSteps)&&Array.isArray(s.rows))
    const expected=new Set([94,95,146,s.peakStep])
    if(opening)for(const step of [1,6,7])expected.add(step)
    if(r.late.length)expected.add(r.late[0].step)
    if(wall){
      check(count(s.wallPeak,448)&&s.wallPeak>0&&count(s.batchReads,448)&&(!s.batchReads||r.mode==='balanced'))
      for(const step of [265,266,267,268,269,307,s.wallPeak])expected.add(step)
    }
    check(s.rows.length===expected.size)
    let previous=0
    for(const row of s.rows){
      if(wall)check(number(row.wallMs)&&row.wallMs>=0&&row.wallMs<=r.playbackMs+.002)
      check(exact(row,['step',...(wall?['wallMs']:[]),'entryMs','voiceMs','meterInMs','meterOutMs','probeInMs','probeOutMs'])&&
        expected.delete(row.step)&&row.step>previous&&number(row.entryMs)&&Array.isArray(row.voiceMs))
      previous=row.step
      const index=(row.step-1)%14
      check(row.voiceMs.length===[12,3,7,9,9,20,23,12,3,7,10,9,20,23][index])
      const times=[...row.voiceMs,row.meterInMs,row.meterOutMs]
      if([0,2,5,8,11].includes(index))times.push(row.probeInMs,row.probeOutMs)
      else check(row.probeInMs===null&&row.probeOutMs===null)
      check(times.every((n,i)=>number(n)&&n>=(i?times[i-1]:0)&&n<=r.audioClockMs+.002))
      for(const miss of r.late)if(miss.step===row.step){
        const at=miss.source==='probe'?row.probeOutMs:row.voiceMs[miss.voice-1]
        check(miss.stepMs===row.entryMs&&number(at))
        // Entry precedes any rescheduling. Only compare on-grid hits
        // when their effective deadline was not shifted on this step.
        if(!miss.offsetTicks&&!r.restarts)
          check(Math.abs(row.entryMs-at-miss.marginMs)<.002)
      }
    }
    if(wall)check(s.rows.find(row=>row.step===s.wallPeak).wallMs===Math.max(...s.rows.map(row=>row.wallMs)))
    check(endMs(s.rows.find(row=>row.step===s.peakStep))===Math.max(...s.rows.map(endMs)))
    return r
  }
  const partial225=r=>reviewStall(r,partial224)
  // Rehearsal capture
  function stallText(r){
    const s=schedulingStall(r)
    if(!s)return ''
    const detail=e=>'entry '+e.entryMs+' ms · least margin '+e.marginMs+' ms'+
      (e.phaseMs===null?'':' · grid offset '+e.phaseMs+' ms')
    const cut=!r.stall&&r.late.length<r.lateVoices&&r.late.at(-1).step===s.step
    return 'Scheduling stall · bar '+Math.ceil(s.step/14)+', step '+s.step+' · '+s.wakeMs+
      ' ms wake gap · '+(cut?'at least ':'')+s.late+(s.late===1?' late voice':' late voices')+' · '+detail(s)+
      (s.next?' · Next sounding step '+s.next.step+' · '+detail(s.next):'')
  }
  function addStallColumns(rows,r){
    if(!r.stall)return
    const s=r.stall,n=s.next
    rows[0].push('stallStep','stallWakeMs','stallLateVoices','stallEntryMs','stallMarginMs','stallGridOffsetMs',
      'followingStep','followingEntryMs','followingMarginMs','followingGridOffsetMs')
    for(const row of rows.slice(1))
      row.push(s.step,s.wakeMs,s.late,s.entryMs,s.marginMs,s.phaseMs,n?.step,n?.entryMs,n?.marginMs,n?.phaseMs)
  }
  function session(mode,cycles,progress,workload='dense',onClock){
    // The shorter option exercises the full path in tests, without advertising
    // eight disconnected runs as one long performance.
    if(!modes.includes(mode)||![1,8].includes(cycles)||!['dense','reference'].includes(workload))
      throw Error('Choose a valid mode, load and rehearsal length.')
    const counts=expected(cycles,workload)
    const blocks=Array.from({length:cycles},()=>({
      ordinary:0,roll:0,probe:0,minMarginMs:Infinity,signal:false,restarts:0,peakMs:null
    }))
    const late=[]
    let stall,notifyStall=false,entered,queued
    const capturedStall=()=>stall?{stall:{...stall,next:stall.next&&{...stall.next}}}:{}
    function observeDeadline(step,wakeMs,entryMs,marginMs){
      if(!stall){
        stall={step,wakeMs,entryMs,late:0,marginMs,phaseMs:0,next:null}
        notifyStall=true
      }
      if(step!==stall.step&&!stall.next){
        stall.next={step,entryMs,marginMs,phaseMs:0}
        notifyStall=true
      }
      const row=step===stall.step?stall:stall.next
      row.marginMs=Math.min(row.marginMs,marginMs)
      if(row===stall)stall.late++
      // Probes run after step(), load voices just before it.
      if(entered===step)row.phaseMs=queued-gridMs(step)
    }
    let blockStart,anchor,previous
    const boundaries=[],clocks=[],before20=[],after20=[]
    let lastReading,series
    function readClock(clock,stamp){
      if(!lastReading||stamp-lastReading.stamp<1000||series.length>=150)return
      series.push([ms((stamp-lastReading.stamp)/1000),ms(clock-lastReading.clock)])
      lastReading={clock,stamp}
    }
    const copy=pairs=>pairs.map(pair=>pair.slice())
    const clockTrace=()=>series?{before20:copy(before20),...(series===after20?{after20:copy(after20)}:{})}:{}
    const sample=()=>({maxGapMs:0,visible:true,focused:true})
    let blockClock=sample()
    function closeBlock(clock,stamp){
      clocks.push({...blockClock,playbackMs:ms((stamp-anchor.stamp)/1000),audioClockMs:ms(clock-anchor.clock)})
      anchor={clock,stamp}
      if(clocks.length===5){
        // Start a separate series at the observed boundary, as in 2.23.
        // A short remainder belongs only to the preceding block totals.
        series=after20
        lastReading=anchor
      }
      blockClock=sample()
    }
    let lastClock=-1,lastAdvance,elapsed,observed,buffer,lastUi=-Infinity
    function snapshot(reason){
      if(!anchor||previous==null)return null
      const tail=clocks.length===cycles?null:{...blockClock,
        playbackMs:ms(((previous??anchor.stamp)-anchor.stamp)/1000),audioClockMs:ms(observed-anchor.clock)}
      return {format:partialFormat,reason,mode,workload,cycles,buffer,clocks:clocks.map(c=>({...c})),tail,...clockTrace(),...capturedStall()}
    }
    return {
      snapshot,
      arm(clock,stamp,hint='interactive'){
        anchor={clock,stamp}
        if(cycles===8){series=before20;lastReading=anchor}
        buffer=hint
        observed=clock
      },
      observeClock(clock,stamp,visible=true,focused=true){
        if(clock>lastClock){lastClock=clock;lastAdvance=stamp}
        const stalled=stamp-lastAdvance>=10000
        if(!anchor){
          if(stalled)throw Error('Audio clock stopped advancing for 10 s. Keep Studio in the foreground and try again.')
          return
        }
        observed=clock
        if(previous!=null)blockClock.maxGapMs=Math.max(blockClock.maxGapMs,Math.round((stamp-previous)*1000)/1000)
        previous=stamp
        blockClock.visible&&=visible
        blockClock.focused&&=focused
        // Cut on the first observed audio time past the actual downbeat,
        // never on the scheduler's lookahead or an assumed wall-clock beat.
        const n=clocks.length
        readClock(clock,stamp)
        while(clock>=boundaries[clocks.length+1])closeBlock(clock,stamp)
        if(stalled)throw Error('Audio clock stopped advancing for 10 s. Keep Studio in the foreground and try again.')
        if(onClock&&(notifyStall||n!==clocks.length||stamp-lastUi>=1000)){
          notifyStall=false
          lastUi=stamp
          onClock(snapshot('running'))
        }
      },
      elapsed(start,stop,a,b){
        elapsed={playbackMs:ms((stop-start)/1000),audioClockMs:ms(b-a)}
        if(anchor){
          readClock(b,stop)
          closeBlock(b,stop)
          Object.assign(elapsed,{clocks,workload,...clockTrace()})
        }
      },
      cycles,origin:null,
      repeat(song){
        const bars=song.chain.length
        const timing=Array.from({length:cycles},(_,i)=>
          song.timing.map(t=>({...t,bar:t.bar+bars*i}))).flat()
        return {...song,chain:song.chain.repeat(cycles),timing}
      },
      voice(index,voice,source,track,hit,due,ready,start,stepMs,wakeMs){
        const block=blocks[Math.floor(index/56)]
        const margin=ms(due-ready)
        block.minMarginMs=Math.min(block.minMarginMs,margin)
        // Read the existing timestamps only. Capture the first affected step
        // and the next sounding step, even beyond the late-detail limit.
        if(cycles===8&&anchor&&(stall?index+1===stall.step&&ready>due||
          index+1>stall.step&&(!stall.next||index+1===stall.next.step):
          ready>due&&wakeMs>=stallThreshold))
          observeDeadline(index+1,wakeMs,stepMs,margin)
        if(ready<=due)return
        block[source]++
        if(late.length<limit)late.push({step:index+1,voice,source,track:track+1,
          note:hit.note,offsetTicks:hit.offset,dueMs:ms(due-this.origin),readyMs:ms(ready-this.origin),
          marginMs:ms(due-ready),shiftMs:start==null?null:ms(start-due),stepMs,wakeMs})
      },
      step(index,restarted,samples,when,now,rate){
        const block=blocks[Math.floor(index/56)]
        if(restarted)block.restarts++
        if(cycles===8&&anchor){
          entered=index+1
          queued=ms(when-this.origin)
          const row=stall?.step===entered?stall:stall?.next
          if(row?.step===entered)row.phaseMs=queued-gridMs(entered)
        }
        // The meter looks backwards while the scheduler looks ahead. Require
        // its entire window to be past the first bar of this actual block,
        // allowing for a restart and the preceding mixer's release tail.
        if(index%56===0)boundaries[index/56]=blockStart=when
        if(samples&&!block.signal&&now-samples.length/rate>=blockStart+1.875)
          block.signal=samples.some(x=>x!==0)
        if(index%14===0)progress?.(index/14+1,4*cycles)
      },
      finish(m,r){
        if(m.voices!==counts.voices||m.loadVoices!==counts.loadVoices||m.steps!==counts.steps||
          m.lateVoices!==blocks.reduce((n,b)=>n+total(b),0)||m.restarts!==sum(blocks,'restarts'))
          throw Error('Incomplete scheduling trace. Run the rehearsal again.')
        const trace=r.traceCheck.state
        const peak=r.maxResidualMs??null
        if(trace==='aligned'&&peak!=null){
          for(const [i,b] of blocks.entries())b.peakMs=cycles===1?peak:r.blockPeaksMs[i]
        }
        const report={format,mode,cycles,...(buffer?{buffer}:{}),...counts,rate:r.rate,attacks:r.attacks,
          referenceAttacks:r.referenceAttacks,trace,maxResidualMs:peak,
          lateSteps:m.late,lateVoices:m.lateVoices,restarts:m.restarts,
          maxGapMs:m.maxGapMs,sustainedGuards:m.sustainedGuards,
          minMarginMs:m.minMarginMs,blocks,late,...elapsed,...capturedStall()}
        if(trace==='unmatched'&&r.unmatchedMarkers?.length)
          report.firstUnmatched=r.unmatchedMarkers[0]
        report.status=complete(report)?'ok':'incomplete'
        if(r.continuity&&report.clocks){
          const {frames,wavFrames,jumps}=r.continuity
          report.recorder={frames,wavFrames,jumps}
        }
        if(m.restartLog)report.restartLog=m.restartLog
        if(m.lateWakes?.length)report.lateWakes=m.lateWakes.filter(row=>late.some(e=>e.step===row.step))
          .map(({step,wakes})=>({step,wakes:wakes.map(w=>({...w}))}))
        if(m.setup)report.setup=m.setup
        return review225(report)
      }
    }
  }

  // The file contains numbers and fixed enums only. Validate all cells used
  // for display and CSV, including totals when the detail list is truncated.
  const number=x=>Number.isFinite(x)&&Math.abs(x)<1e7
  const count=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max
  const exact=(o,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&
    fields.length===Object.keys(o).length&&fields.every(k=>Object.hasOwn(o,k))
  function check(ok){
    if(!ok)throw Error('Choose a valid Studio rehearsal JSON file.')
  }
  // Never count a block as complete on lookahead alone. Only the last observed
  // quantum belongs in an interrupted run. WAV alignment is unavailable.
  const partialFormat='studio-clock-partial/1'
  function reviewPartial(r){
    check(exact(r,['format','reason','mode','workload','cycles','buffer','clocks','tail']))
    check(r.format===partialFormat&&['cancelled','timeout','stopped','interrupted'].includes(r.reason))
    check(modes.includes(r.mode)&&['dense','reference'].includes(r.workload)&&[1,8].includes(r.cycles))
    check(['interactive','balanced','playback'].includes(r.buffer))
    check(Array.isArray(r.clocks)&&r.clocks.length<=r.cycles)
    check((r.tail===null)===(r.clocks.length===r.cycles))
    for(const c of r.tail?[...r.clocks,r.tail]:r.clocks){
      check(exact(c,['playbackMs','audioClockMs','maxGapMs','visible','focused'])&&
        number(c.playbackMs)&&c.playbackMs>=0&&number(c.audioClockMs)&&c.audioClockMs>=0&&
        number(c.maxGapMs)&&c.maxGapMs>=0&&c.maxGapMs<=c.playbackMs+.002&&
        typeof c.visible==='boolean'&&typeof c.focused==='boolean')
    }
    return r
  }
  function clockText(r){
    const blocks=r.tail?[...r.clocks,r.tail]:r.clocks
    const real=sum(blocks,'playbackMs'),audio=sum(blocks,'audioClockMs')
    return (audio/1000).toFixed(1)+' s audio / '+(real/1000).toFixed(1)+' s elapsed'+
      (real>=1000?' · '+(100*audio/real).toFixed(1)+'%':'')+
      ' · '+r.clocks.length+'/'+r.cycles+' blocks complete'
  }

  function liveClockText(r){
    const overall=clockText(r)
    const block=r.tail
    if(!slowClock(r))return overall
    return overall+' · Current block '+(100*block.audioClockMs/block.playbackMs).toFixed(1)+
      '% · '+block.maxGapMs+' ms longest wake gap'
  }
  function slowClock(r){
    const block=r.tail
    return !!block&&block.playbackMs>=1000&&block.playbackMs-block.audioClockMs>125
  }

  // Studio 2.24 starts a separate interval series at recorder arm.
  // Keep the legacy reader intact for older reports and worksheets.
  function reviewEarly(r,validate){
    if(!Object.hasOwn(r??{},'before20'))return validate(r)
    const {before20,...base}=r
    validate(base)
    check(base.cycles===8&&base.clocks&&Array.isArray(before20)&&before20.length<=150)
    check((base.clocks.length>=5)===Object.hasOwn(base,'after20'))
    const blocks=base.clocks.slice(0,5)
    if(blocks.length<5&&base.tail)blocks.push(base.tail)
    const tolerance=.001*(before20.length+blocks.length)
    let wall=0,audio=0
    for(const pair of before20){
      check(Array.isArray(pair)&&pair.length===2&&number(pair[0])&&pair[0]>=1000&&number(pair[1])&&pair[1]>=0)
      wall+=pair[0]
      audio+=pair[1]
      // A reading on one side of a block boundary cannot report audio
      // from the opposite side. Allow for independent rounding of sums.
      let elapsed=0,progress=0
      for(const block of blocks){
        elapsed+=block.playbackMs
        progress+=block.audioClockMs
        if(wall<elapsed-tolerance)check(audio<=progress+tolerance)
        if(wall>elapsed+tolerance)check(audio>=progress-tolerance)
      }
    }
    const remainder=sum(blocks,'playbackMs')-wall
    check(remainder>=-tolerance&&remainder<=1000+tolerance&&audio<=sum(blocks,'audioClockMs')+tolerance)
    return r
  }
  const review224=r=>reviewEarly(r,review223)
  const partial224=r=>reviewEarly(r,extendedReviewPartial)
  const earlySlowdown=r=>lateSlowdown({after20:r.before20})
  function earlyClockText(r){
    if(!r.before20)return ''
    const slow=earlySlowdown(r)
    if(!slow)return r.before20.length<2?'Fewer than two clock readings in bars 1–20.':
      'No sustained slowdown observed in bars 1–20.'
    return 'First sustained slowdown in bars 1–20 · '+(slow.fromMs/1000).toFixed(2)+'–'+(slow.toMs/1000).toFixed(2)+
      ' s from start · '+slow.speed.toFixed(1)+'% of elapsed time.'
  }

  // Clock readings after bar 20 use disjoint intervals on the two clocks.
  // Round in microseconds so rounding cannot change a threshold decision.
  function lateSlowdown(r){
    let offset=0,prior=0,prevAudio=0
    for(const [wall,audio] of r.after20??[]){
      const elapsed=Math.round(wall*1000),progress=Math.round(audio*1000)
      const slow=100*progress<95*elapsed
      if(slow&&prior&&elapsed+prior-progress-prevAudio>125000)
        return {fromMs:(offset-prior)/1000,toMs:(offset+elapsed)/1000,audioMs:(prevAudio+progress)/1000,
          speed:100*(prevAudio+progress)/(elapsed+prior)}
      offset+=elapsed
      prior=slow?elapsed:0
      prevAudio=progress
    }
    return null
  }
  function reviewAfter20(r,validate){
    const {after20,...base}=r
    validate(base)
    check(base.cycles===8&&base.clocks?.length>=5&&Array.isArray(after20)&&after20.length<=150)
    const blocks=base.clocks.slice(5)
    if(base.tail)blocks.push(base.tail)
    let wall=0,audio=0
    for(const pair of after20){
      check(Array.isArray(pair)&&pair.length===2&&number(pair[0])&&pair[0]>=1000&&number(pair[1])&&pair[1]>=0)
      wall+=pair[0]
      audio+=pair[1]
    }
    // Each duration is rounded to the nearest microsecond independently.
    const tolerance=.001*(after20.length+blocks.length)
    const remainder=sum(blocks,'playbackMs')-wall
    check(remainder>=-tolerance&&remainder<=1000+tolerance&&audio<=sum(blocks,'audioClockMs')+tolerance)
    return r
  }
  function extendedReviewPartial(r){
    if(Object.hasOwn(r??{},'after20'))return reviewAfter20(r,extendedReviewPartial)
    if(r?.reason!=='snapshot')return reviewPartial(r)
    reviewPartial({...r,reason:'interrupted'})
    check(r.tail&&sum(r.clocks,'playbackMs')+r.tail.playbackMs>=1000)
    return r
  }
  function lateClockText(r){
    if(!r.after20)return ''
    const slow=lateSlowdown(r)
    if(!slow)return r.after20.length<2?'Fewer than two clock readings after bar 20.':
      'No sustained slowdown observed after bar 20.'
    return 'First sustained slowdown · '+(slow.fromMs/1000).toFixed(2)+'–'+(slow.toMs/1000).toFixed(2)+
      ' s after bar 20 · '+slow.speed.toFixed(1)+'% of elapsed time.'
  }

  function review(r){
    const elapsed=r&&Object.hasOwn(r,'playbackMs')
    const sampled=r&&Object.hasOwn(r,'clocks')
    if(elapsed)check(number(r.playbackMs)&&r.playbackMs>0&&number(r.audioClockMs)&&r.audioClockMs>0)
    check(exact(r,['format','mode','cycles','steps','voices','loadVoices','probes','rate','attacks',
      'referenceAttacks','trace','maxResidualMs','lateSteps','lateVoices','restarts','maxGapMs',
      'sustainedGuards','minMarginMs','blocks','late','status',...(elapsed?['playbackMs','audioClockMs']:[]),
      ...(Object.hasOwn(r,'buffer')?['buffer']:[]),...(sampled?['clocks','workload']:[]),...(Object.hasOwn(r,'firstUnmatched')?['firstUnmatched']:[])]))
    if(Object.hasOwn(r,'firstUnmatched'))
      check(r.trace==='unmatched'&&count(r.firstUnmatched,r.probes)&&r.firstUnmatched>=1)
    if(Object.hasOwn(r,'buffer'))check(['interactive','balanced','playback'].includes(r.buffer))
    check(r.format===format&&modes.includes(r.mode)&&[1,8].includes(r.cycles))
    if(sampled){
      check(elapsed&&['dense','reference'].includes(r.workload)&&Array.isArray(r.clocks)&&r.clocks.length===r.cycles)
      for(const c of r.clocks)
        check(exact(c,['playbackMs','audioClockMs','maxGapMs','visible','focused'])&&
          number(c.playbackMs)&&c.playbackMs>=0&&number(c.audioClockMs)&&c.audioClockMs>=0&&
          number(c.maxGapMs)&&c.maxGapMs>=0&&c.maxGapMs<=c.playbackMs+.002&&
          typeof c.visible==='boolean'&&typeof c.focused==='boolean')
      for(const k of ['playbackMs','audioClockMs'])check(Math.abs(sum(r.clocks,k)-r[k])<.005)
      check(Math.max(...r.clocks.map(c=>c.maxGapMs))===r.maxGapMs)
    }
    const counts=expected(r.cycles,r.workload)
    for(const [k,n] of Object.entries(counts))check(r[k]===n)
    check(traces.includes(r.trace)&&count(r.rate,768000)&&r.rate>=8000&&
      count(r.attacks,1024)&&count(r.referenceAttacks,1024)&&count(r.lateSteps,r.steps)&&
      count(r.restarts,r.lateSteps)&&count(r.lateVoices,r.voices)&&count(r.sustainedGuards,r.steps)&&
      number(r.maxGapMs)&&r.maxGapMs>=0&&number(r.minMarginMs)&&
      (r.maxResidualMs===null||number(r.maxResidualMs)&&r.maxResidualMs>=0))
    check(r.attacks!==r.probes?r.trace===(r.attacks<r.probes?'missing':'extra'):
      r.referenceAttacks!==r.probes?r.trace==='reference':!['missing','extra','reference'].includes(r.trace))
    check(!['missing','extra','reference','frame-loss'].includes(r.trace)||r.maxResidualMs===null)
    check(Array.isArray(r.blocks)&&r.blocks.length===r.cycles&&
      Array.isArray(r.late)&&r.late.length===Math.min(limit,r.lateVoices))
    const aligned=r.trace==='aligned'&&r.maxResidualMs!=null
    for(const b of r.blocks){
      if(r.workload==='reference')check(b?.ordinary===0&&b.roll===0&&b.signal===false)
      check(exact(b,['ordinary','roll','probe','minMarginMs','signal','restarts','peakMs'])&&
        count(b.ordinary,324)&&count(b.roll,344)&&count(b.probe,20)&&count(b.restarts,56)&&
        typeof b.signal==='boolean'&&number(b.minMarginMs)&&
        (total(b)?b.minMarginMs<=0:b.minMarginMs>=0)&&
        (aligned?number(b.peakMs)&&b.peakMs>=0:b.peakMs===null))
    }
    if(aligned)check(Math.max(...r.blocks.map(b=>b.peakMs))===r.maxResidualMs)
    check(r.status===(complete(r)?'ok':'incomplete')&&r.restarts===sum(r.blocks,'restarts')&&
      r.minMarginMs===Math.min(...r.blocks.map(b=>b.minMarginMs))&&
      r.lateVoices===r.blocks.reduce((n,b)=>n+total(b),0))
    const remaining=r.blocks.map(b=>({...b}))
    let prev=0
    for(const e of r.late){
      check(exact(e,['step','voice','source','track','note','offsetTicks','dueMs','readyMs','marginMs','shiftMs','stepMs','wakeMs'])&&
        count(e.step,r.steps)&&e.step>0&&count(e.voice,64)&&e.voice>0&&
        e.step*100+e.voice>prev&&sources.includes(e.source)&&
        count(e.track,23)&&e.track>0&&count(e.note,127)&&count(e.offsetTicks,23)&&
        number(e.dueMs)&&e.dueMs>=0&&number(e.readyMs)&&e.readyMs>=e.dueMs&&
        number(e.marginMs)&&Math.abs(e.dueMs-e.readyMs-e.marginMs)<=.002&&e.marginMs<=0&&
        number(e.stepMs)&&(e.wakeMs===null||number(e.wakeMs)&&e.wakeMs>=0)&&
        (e.shiftMs===null||number(e.shiftMs)))
      const index=Math.floor((e.step-1)/56)
      check(e.marginMs>=r.blocks[index].minMarginMs&&--remaining[index][e.source]>=0)
      if(e.source==='probe')check(e.track===1&&StudioBenchmark.markerSteps(true).includes((e.step-1)%56+1))
      else check((e.source==='roll')===((e.step-1)%7>=5))
      prev=e.step*100+e.voice
    }
    return r
  }
  function parse(text){
    check(typeof text==='string'&&text.length<=captureBytes)
    const receipt=JSON.parse(text)
    check(text.length<=bytes||receipt?.restartLog||receipt?.lateWakes)
    return review225(receipt)
  }
  // Keep the historical validation shared with the archived worksheets.
  // New completed captures may also report whole-take recorder counts.
  function reviewCapture(r){
    if(!r||!Object.hasOwn(r,'recorder'))return review(r)
    const {recorder:c,...base}=r
    review(base)
    check(base.clocks&&exact(c,['frames','wavFrames','jumps'])&&
      count(c.frames,base.rate*600)&&count(c.wavFrames,base.rate*600)&&c.wavFrames>=r.attacks&&
      count(c.jumps,c.frames))
    if(!['missing','extra','reference'].includes(base.trace))
      check((c.frames!==c.wavFrames)===(base.trace==='frame-loss'))
    return r
  }

  // Two fixed four-bar observations span 15 seconds of score time. Take
  // ratios of totals. A partial tail never completes a missing observation.
  function interval(clocks){
    const playbackMs=sum(clocks,'playbackMs'),audioClockMs=sum(clocks,'audioClockMs')
    return {playbackMs,audioClockMs,speed:playbackMs?100*audioClockMs/playbackMs:null,
      maxGapMs:Math.max(...clocks.map(c=>c.maxGapMs)),visible:clocks.every(c=>c.visible),
      focused:clocks.every(c=>c.focused)}
  }
  function clockWindows(r){
    if(!r.clocks||r.cycles!==8)return null
    const first=r.clocks.length>=2?interval(r.clocks.slice(0,2)):null
    const last=r.clocks.length===8?interval(r.clocks.slice(6,8)):null
    const middle=[2,4].map(i=>r.clocks.length>=i+2?interval(r.clocks.slice(i,i+2)):null)
    // Rank complete blocks by audio progress. A tail and a zero-duration
    // observation do not compete. Prefer the first block when speeds tie.
    let slowest=null
    r.clocks.forEach((c,i)=>{
      const block=interval([c])
      if(block.speed!==null&&(!slowest||block.speed<slowest.speed))
        slowest={...block,firstBar:i*4+1,lastBar:i*4+4}
    })
    return {first,last,middle,slowest,change:first?.speed!=null&&last?.speed!=null?last.speed-first.speed:null}
  }
  function windowText(r){
    const w=clockWindows(r)
    if(!w)return ''
    const describe=c=>!c?'unavailable':(c.speed===null?'speed unavailable':c.speed.toFixed(2)+'%')+
      ' · '+(c.audioClockMs/1000).toFixed(2)+' s audio in '+(c.playbackMs/1000).toFixed(2)+
      ' s elapsed · '+c.maxGapMs+' ms longest wake gap'+(!c.visible?' · hidden':!c.focused?' · lost focus':'')
    return 'First 15 s (bars 1–8) · '+describe(w.first)+'\nLast 15 s (bars 25–32) · '+describe(w.last)+
      (w.change===null?'':'\nChange · '+(Math.round(w.change*100)/100).toFixed(2)+' percentage points')+
      '\nBars 9–16 · '+describe(w.middle[0])+'\nBars 17–24 · '+describe(w.middle[1])+
      (w.slowest?'\nSlowest completed block · bars '+w.slowest.firstBar+'–'+w.slowest.lastBar+' · '+describe(w.slowest):'')
  }
  function clockCsv(receipt,includeMiddle=true){
    const r=receipt?.format===partialFormat?partial225(receipt):review225(receipt)
    check(r.clocks)
    const rows=[['row','firstBar','lastBar','available','mode','workload','status','trace','rate',
      'elapsedMs','audioMs','speedPercent','maxWakeGapMs','visible','focused',
      'takeWorkletJumps','takeRecorderFrames','takeWavFrames','takeRestarts']]
    const put=(kind,first,last,c)=>rows.push([kind,first,last,!!c,r.mode,r.workload,r.status??r.reason,
      r.trace,r.rate,c?ms(c.playbackMs/1000):null,c?ms(c.audioClockMs/1000):null,
      c?.speed==null?null:Math.round(c.speed*1000)/1000,c?.maxGapMs,c?.visible,c?.focused,
      r.recorder?.jumps,r.recorder?.frames,r.recorder?.wavFrames,r.restarts])
    const w=clockWindows(r)
    if(w){
      put('first',1,8,w.first)
      put('last',25,32,w.last)
      if(includeMiddle){
        put('middle',9,16,w.middle[0])
        put('middle',17,24,w.middle[1])
      }
    }
    r.clocks.forEach((c,i)=>put('block',i*4+1,i*4+4,interval([c])))
    if(r.tail)put('tail',r.clocks.length*4+1,null,interval([r.tail]))
    addStallColumns(rows,r)
    return rows.map(row=>row.map(v=>'"'+String(v??'')+'"').join(',')).join('\r\n')+'\r\n'
  }
  // The clock can return to its usual rate without recovering lost time.
  // Use cumulative microseconds so equality at 125 ms is stable. A tail
  // describes a point inside a block and never becomes a completed bar.
  function clockRecovery(r){
    if(!r.clocks)return null
    let us=0,peak=0,first=null,caughtUp=null,episodes=0,behind=false
    const samples=[...r.clocks,...(r.tail?[r.tail]:[])]
    const points=samples.map((c,i)=>{
      us+=Math.round(c.playbackMs*1000)-Math.round(c.audioClockMs*1000)
      peak=Math.max(peak,us)
      const point={firstBar:4*i+1,lastBar:i<r.clocks.length?4*i+4:null,lagMs:us/1000}
      if(us>125000&&!behind){first??=point;episodes++}
      if(us<=125000&&behind)caughtUp=point
      behind=us>125000
      return point
    })
    return {points,first,caughtUp,episodes,behind,peakMs:peak/1000,finalMs:us/1000}
  }
  function recoveryText(r){
    const t=clockRecovery(r)
    if(!t?.points.length)return ''
    const at=p=>p.lastBar?'after bar '+p.lastBar:'in partial block from bar '+p.firstBar
    const delta=Math.abs(t.finalMs).toFixed(1)+' ms '+(t.finalMs>=0?'behind':'ahead')
    const state=t.behind?'still behind':t.caughtUp?'caught up '+at(t.caughtUp):''
    return (t.first?'First over 125 ms behind '+at(t.first)+' · peak '+t.peakMs.toFixed(1)+' ms · '+
      state+' · '+t.episodes+' delay'+(t.episodes===1?'':'s'):'No cumulative delay over 125 ms')+
      ' · '+(r.reason?'at interruption':'at end')+' '+delta
  }
  const trackName=e=>{
    const track=Score.tracks[e.track-1]
    return Score.groups[track.group]+' '+track.label
  }
  // A complete record with a restart on every step and all 128 late
  // details can exceed the original 128 KiB when exported with indentation.
  const captureBytes=2*bytes
  function review223(r){
    if(Object.hasOwn(r??{},'after20'))return reviewAfter20(r,review223)
    if(!Object.hasOwn(r??{},'restartLog'))return reviewCapture(r)
    const {restartLog:log,...base}=r
    reviewCapture(base)
    const history=Object.hasOwn(log??{},'wakes')
    check(exact(log,['events','endOffsetMs',...(history?['wakes']:[])])&&number(log.endOffsetMs)&&log.endOffsetMs>=0&&
      Array.isArray(log.events)&&log.events.length===r.restarts)
    // A wake can schedule up to four steps. It can restart during the
    // second, third or fourth setup, after the sampled margin has elapsed.
    if(history){
      check(Array.isArray(log.wakes)&&log.wakes.length===Math.min(r.restarts,8))
      for(const [i,rows] of log.wakes.entries()){
        const e=log.events[i]
        check(Array.isArray(rows)&&rows.length>0&&rows.length<=4)
        let prior=0
        for(const w of rows){
          check(exact(w,['nextStep','depth','windowMs','marginMs','gapMs'])&&
            count(w.nextStep,e?.step)&&w.nextStep>=Math.max(1,prior)&&(!prior||w.nextStep-prior<=4)&&
            count(w.depth,Math.min(16,w.nextStep-1))&&number(w.marginMs)&&
            [36,75,112,208,288,400,432,448,512].includes(w.windowMs)&&
            (w.windowMs!==432||r.mode==='live')&&(w.windowMs<448||r.mode==='balanced')&&
            (w.gapMs===null?w.nextStep===1:number(w.gapMs)&&w.gapMs>=0&&w.gapMs<=r.maxGapMs))
          prior=w.nextStep
        }
        const entry=rows.at(-1)
        check(e.step-entry.nextStep<4&&entry.gapMs===e.gapMs)
        if(e.step===entry.nextStep)check(Math.abs(entry.marginMs+e.lateMs)<.002)
      }
    }
    // Fixed rehearsal score in 7/8. The tempo changes halfway through
    // steps 1 and 6. Keep the original grid independent of the measurements.
    const ticks=[0,137.5,287.5,437.5,587.5,737.5,875,1000,1125,1250,1375,1500,1625,1750]
    const grid=i=>Math.floor(i/14)*1875+ticks[i%14]
    const lead={live:12,balanced:35,stage:100}[r.mode]
    const left=r.blocks.map(b=>b.restarts)
    let previous=0,lastStep=0,offset=0,repay=0
    // A restart cancels any unclaimed recovery. The elapsed queue position
    // still includes that amount, even after a later correction finishes.
    function advance(i){
      const budget=(grid(i)-grid(previous)-(i-previous)*62.5)/40
      const pending=repay>0&&repay>=budget-.001
      const saved=Math.min(repay,budget)
      repay-=saved
      offset-=saved
      return pending
    }
    for(const e of log.events){
      check(exact(e,['step','gapMs','originalMs','dueMs','lateMs','shiftMs','queuedMs','recover'])&&
        count(e.step,r.steps)&&e.step>lastStep&&--left[Math.floor((e.step-1)/56)]>=0&&
        (e.gapMs===null||number(e.gapMs)&&e.gapMs>=0&&e.gapMs<=r.maxGapMs)&&
        [e.originalMs,e.dueMs,e.lateMs,e.shiftMs,e.queuedMs].every(number)&&
        e.lateMs>=60&&typeof e.recover==='boolean')
      const i=e.step-1
      const pending=advance(i)
      check(e.originalMs===grid(i)&&Math.abs(e.dueMs-grid(i)-offset)<.003&&
        Math.abs(e.shiftMs-e.lateMs-lead)<.002&&Math.abs(e.queuedMs-e.dueMs-e.shiftMs)<.002)
      const eligible=r.mode==='live'&&e.step-lastStep>16
      check(e.recover?eligible&&e.shiftMs<=208&&repay<.002:!eligible||e.shiftMs>=208||pending)
      offset=e.queuedMs-e.originalMs
      repay=e.recover?e.shiftMs:0
      previous=i
      lastStep=e.step
    }
    advance(r.steps)
    check(Math.abs(log.endOffsetMs-offset)<.003)
    return r
  }
  function csv(receipt){
    const r=review225(receipt)
    const rows=[['row','mode','rate','status','trace','block','lateOrdinary','lateRoll','lateProbe',
      'restarts','signal','minMarginMs','peakDeviationMs','step','voice','source','track','part',
      'note','offsetTicks','dueMs','readyMs','marginMs','shiftMs','stepMs','wakeMs']]
    r.blocks.forEach((b,i)=>rows.push(['block',r.mode,r.rate,r.status,r.trace,i+1,b.ordinary,b.roll,
      b.probe,b.restarts,b.signal,b.minMarginMs,b.peakMs,...Array(13)]))
    for(const e of r.late)rows.push(['late',r.mode,r.rate,r.status,r.trace,Math.ceil(e.step/56),
      ...Array(7),e.step,e.voice,e.source,e.track,trackName(e),e.note,e.offsetTicks,e.dueMs,
      e.readyMs,e.marginMs,e.shiftMs,e.stepMs,e.wakeMs])
    if(r.restartLog||r.lateWakes){
      rows[0].push('originalMs','lateMs','queuedMs','recover','endOffsetMs')
      for(const row of rows.slice(1))row.push(...Array(5))
      for(const e of r.restartLog?.events??[])rows.push(['restart',r.mode,r.rate,r.status,r.trace,
        Math.ceil(e.step/56),...Array(7),e.step,...Array(6),e.dueMs,null,null,e.shiftMs,null,
        e.gapMs,e.originalMs,e.lateMs,e.queuedMs,e.recover,r.restartLog.endOffsetMs])
      if(r.restartLog?.wakes||r.lateWakes){
        rows[0].push('wakeIndex','nextStep','queuedSteps','windowMs','unreadMarginMs')
        for(const row of rows.slice(1))row.push(...Array(5))
        const histories=(r.restartLog?.wakes??[]).map((wakes,i)=>({step:r.restartLog.events[i].step,wakes,type:'wake'}))
        for(const {step,wakes,type} of [...histories,...(r.lateWakes??[])]){
          for(const [index,w] of wakes.entries())rows.push([type??'late-wake',r.mode,r.rate,r.status,r.trace,
            Math.ceil(step/56),...Array(7),step,...Array(11),w.gapMs,...Array(5),
            index+1,w.nextStep,w.depth,w.windowMs,w.marginMs])
        }
      }
    }
    rows[0].push('playbackMs','audioClockMs')
    for(const row of rows.slice(1))row.push(r.playbackMs,r.audioClockMs)
    if(r.clocks){
      rows[0].push('workload','clockState','blockElapsedMs','blockAudioMs','blockWakeGapMs','visible','focused')
      for(const row of rows.slice(1)){
        const c=r.clocks[row[5]-1]
        row.push(r.workload,clockState(r),c.playbackMs,c.audioClockMs,c.maxGapMs,c.visible,c.focused)
      }
    }
    addStallColumns(rows,r)
    if(r.setup){
      const base=rows[0].length
      rows[0].push('setupEntryMs','sinceEntryMs','intervalMs')
      for(const row of rows.slice(1))row.push(...Array(3))
      for(const detail of r.setup.rows){
        let last=0
        function point(source,at,voice){
          const row=['setup',r.mode,r.rate,r.status,r.trace,Math.ceil(detail.step/56),
            ...Array(7),detail.step,voice,source]
          row.push(...Array(base-row.length))
          row.push(detail.entryMs,at,ms((at-last)/1000))
          rows.push(row)
          last=at
        }
        detail.voiceMs.forEach((at,i)=>point('backing',at,i+1))
        point('meter-in',detail.meterInMs)
        point('meter-out',detail.meterOutMs)
        if(detail.probeInMs!==null){
          point('probe-in',detail.probeInMs)
          point('probe-out',detail.probeOutMs,detail.voiceMs.length+1)
        }
      }
    }
    return rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
  }

  // Keep just the displayed metrics. Reversing the buffer order for the
  // second duration must not discard either of the two shorter trials.
  function bufferComparison(){
    const sessions=new Map()
    return r=>{
      const key=[r.mode,r.workload,r.rate].join('/')
      if(!sessions.has(key))sessions.set(key,new Map())
      const series=sessions.get(key)
      const gap=Math.round((r.playbackMs-r.audioClockMs)*10)/10
      const stats=r.buffer+' · wall minus audio '+gap+' ms · '+r.lateVoices+' late voices · '+
        r.restarts+' restarts · '+r.attacks+'/'+(r.cycles*20)+' probes'
      const id=r.cycles+'/'+r.buffer
      series.delete(id)
      const previous=[...series.values()].reverse().find(x=>x.cycles===r.cycles)
      series.set(id,{cycles:r.cycles,buffer:r.buffer,gap,stats})
      let text=previous?'Previous '+previous.stats+' / Current '+stats+'. Test live response before changing Output.':
        'Repeat with a different test buffer to compare. Your output setting stays unchanged.'
      const pairs=[]
      for(const quick of series.values()){
        if(quick.cycles!==1)continue
        const full=series.get('8/'+quick.buffer)
        if(full)pairs.push(quick.buffer+' '+quick.gap+' / '+full.gap+' ms')
      }
      if(pairs.length)text+=' Wall minus audio over 7.5 s / 60 s · '+pairs.join(' · ')+'. Check the full run for stalls.'
      return text
    }
  }

  function mount(root){
    const panel=document.createElement('details')
    panel.className='benchPanel'
    panel.id='tcLong'
    panel.innerHTML=`
      <summary>Clock rehearsal · 7.5 s or one minute</summary>
      <fieldset id="tcLongControls">
        <p>Check 4 or 32 continuous bars in 7/8 with 20 or 160 timing probes. Compare 23 parts with probes alone. Silent, local and independent of your project. Keep Studio in the foreground.</p>
        <div class="actions">
          <label>Mode <select id="tcLongMode">
            <option value="balanced">Balanced</option>
            <option value="live">Live</option>
            <option value="stage">Stage</option>
          </select></label>
          <label>Load <select id="tcLongLoad">
            <option value="dense">23 parts</option>
            <option value="reference">Probes only</option>
          </select></label>
          <label>Test buffer <select id="tcLongBuffer">
            <option value="">Current output</option><option value="interactive">Interactive</option>
            <option value="balanced">Balanced</option><option value="playback">Playback</option>
          </select></label>
          <label>Duration <select id="tcLongCycles">
            <option value="8">60 s · 32 bars</option><option value="1">7.5 s · 4 bars</option>
          </select></label>
          <button id="tcLongRun">Run 60 s</button>
          <button id="tcLongCancel" hidden>Cancel rehearsal</button>
          <button id="tcLongSnapshot" hidden>Save clock snapshot</button>
          <button id="tcLongOpen">Open rehearsal JSON</button>
          <input type="file" id="tcLongFile" accept=".json,application/json" hidden>
        </div>
        <progress id="tcLongProgress" aria-label="Bars scheduled" max="32" value="0" hidden></progress>
        <output id="tcLongStatus" role="status"></output>
        <p id="tcLongRestart" hidden></p>
        <p id="tcLongNow" hidden></p>
        <section id="tcLongPartial" hidden>
          <p id="tcLongPartialText" class="tcWarning"></p>
          <p id="tcLongPartialWindows"></p>
          <details><summary>Block times</summary><ol id="tcLongBlocks"></ol></details>
          <div class="actions">
            <button id="tcLongPartialSave">Save partial JSON</button>
            <button id="tcLongPartialCsv">Export partial clock CSV</button>
          </div>
        </section>
        <div id="tcLongDetail" hidden>
          <p id="tcLongResult"></p>
          <p id="tcLongCompare" hidden></p>
          <p id="tcLongSetup" hidden></p>
          <details id="tcLongShifts" hidden>
            <summary id="tcLongShiftTitle"></summary>
            <p>Times start at the original first step. Wake gap uses elapsed time. Deadlines use audio time. The final offset is the time still added to the score after any corrections.</p>
            <ol id="tcLongShiftList"></ol>
          </details>
          <div id="tcLongClocks" hidden>
            <p id="tcLongWindows"></p>
            <p id="tcLongRecorder"></p>
            <table aria-label="Clock progress per four bars">
              <thead><tr><th scope="col">Bars</th><th scope="col">Elapsed s</th><th scope="col">Audio s</th><th scope="col">Wake ms</th><th scope="col">Window</th></tr></thead>
              <tbody id="tcLongClockRows"></tbody>
            </table>
            <p>Speed compares audio progress with elapsed time. Wake measures the longest gap between scheduler calls. Worklet jumps count changes in the recorder’s clock position. Highlighted rows differ by over 125 ms between clocks.</p>
          </div>
          <table aria-label="Timing per four bars">
            <thead><tr><th scope="col">Bars</th><th scope="col">Late parts</th><th scope="col">Late rolls</th><th scope="col">Late probes</th><th scope="col">Margin ms</th><th scope="col">Peak ms</th></tr></thead>
            <tbody id="tcLongRows"></tbody>
          </table>
          <p>Negative margins mean a voice was ready late. Peak is the largest probe deviation after one offset correction for the whole take.</p>
          <div id="tcLongEvents" hidden>
            <label><span id="tcLongCount"></span> <select id="tcLongEvent"></select></label>
            <output id="tcLongVoice"></output>
          </div>
          <div class="actions">
            <button id="tcLongSave">Save rehearsal JSON</button>
            <button id="tcLongCsv">Export rehearsal CSV</button>
            <button id="tcLongClockCsv" data-windows="4">Export clock CSV</button>
          </div>
        </div>
      </fieldset>`
    root.prepend(panel)
    const el=name=>$('tcLong'+name)
    const status=value=>{el('Status').textContent=value}
    const level=el('Progress')
    let current,partial,job,latest,revision=0
    function windows(name,r){
      const out=el(name)
      out.style.whiteSpace='pre-line'
      const summary=windowText(r)
      const timing=r.reason==='snapshot'?recoveryText(r).replace('at interruption','at snapshot'):recoveryText(r)
      out.textContent=summary?[stallText(r),summary,timing,earlyClockText(r),lateClockText(r)].filter(Boolean).join('\n'):''
      out.classList.toggle('tcWarning',!!(schedulingStall(r)||earlySlowdown(r)||lateSlowdown(r)))
      out.hidden=!out.textContent
    }
    function showPartial(r){
      partial=r
      el('Partial').hidden=!r
      if(!r)return
      windows('PartialWindows',r)
      el('PartialText').textContent='Partial · '+r.reason+' · '+r.mode+' · '+
        (r.workload==='dense'?'23 parts':'probes only')+' · '+r.buffer+' · '+clockText(r)+
        '. No verified recording.'+(current?' The previous report below is separate.':'')
      el('Blocks').replaceChildren()
      for(const c of r.tail?[...r.clocks,r.tail]:r.clocks){
        const li=document.createElement('li')
        li.textContent=(c===r.tail?'Partial · ':'')+(c.audioClockMs/1000).toFixed(2)+' s audio / '+
          (c.playbackMs/1000).toFixed(2)+' s elapsed · '+c.maxGapMs+' ms longest gap'+
          (c.visible?'':' · hidden')+(c.focused?'':' · lost focus')
        el('Blocks').append(li)
      }
    }
    el('PartialSave').onclick=()=>{if(partial)download('Studio-partial-clock.json',partial)}
    el('Snapshot').onclick=()=>{
      if(!job||job.signal.aborted||!latest)return
      const data=partial225({...latest,reason:'snapshot'})
      download('Studio-clock-snapshot.json',data)
      status('Clock snapshot requested. The rehearsal continues.')
    }
    const saveClock=(name,r)=>download(name,new Blob([clockCsv(r)],{type:'text/csv;charset=utf-8'}))
    el('PartialCsv').onclick=()=>{if(partial)saveClock('Studio-partial-clock.csv',partial)}
    el('ClockCsv').onclick=()=>{if(current?.clocks)saveClock('Studio-rehearsal-clock.csv',current)}
    function detail(){
      const e=current.late[el('Event').selectedIndex]
      el('Voice').textContent=e?'Step '+e.step+' · voice '+e.voice+' · '+trackName(e)+' · note '+e.note+
        ' · due '+e.dueMs+' ms · ready '+e.readyMs+' ms · margin '+e.marginMs+' ms'+
        (e.shiftMs!=null?' · start shift '+e.shiftMs+' ms':'')+
        (e.wakeMs!=null?' · wake gap '+e.wakeMs+' ms':''):''
    }
    const rememberBuffer=bufferComparison()
    el('Cycles').onchange=()=>el('Run').textContent='Run '+(+el('Cycles').value*7.5)+' s'
    function compareBuffer(r){
      const line=el('Compare')
      line.textContent=rememberBuffer(r)
      line.hidden=false
    }
    function render(r){
      el('Compare').hidden=true
      current=r
      showPartial(null)
      el('Detail').hidden=false
      const incomplete=r.status!=='ok'
      const warning={slow:'audio clock ran slowly',fast:'audio clock ran fast',uneven:'uneven audio clock'}[clockState(r)]
      const reference=r.workload==='reference'
      const alignment=r.trace==='offset'||r.trace==='unmatched'
      el('Result').classList.toggle('tcWarning',!!warning||incomplete||r.lateVoices>0||r.restarts>0)
      el('Result').textContent=(incomplete?'Incomplete':'Captured')+' · '+r.mode+' · '+r.cycles*7.5+' s · '+
        r.rate+' Hz · '+r.attacks+'/'+r.probes+' probes · '+r.trace+
        (r.firstUnmatched?' · First unmatched marker '+r.firstUnmatched+
          ' (block '+Math.ceil(r.firstUnmatched/20)+')':'')+
        (alignment?' · Check marker alignment despite the full count. Block deviations withheld.':'')+
        (r.trace==='aligned'&&r.maxResidualMs==null?' · reference drift':'')+
        (reference?' · probes only':r.blocks.some(b=>!b.signal)?' · missing load signal':' · 23 parts')+
        ' · '+r.lateVoices+'/'+r.voices+' late voices · '+r.lateSteps+' late steps · '+
        r.restarts+' restarts · '+r.maxGapMs+' ms longest wake gap'+
        (r.playbackMs?' · '+(r.playbackMs/1000).toFixed(2)+' s elapsed for '+(r.audioClockMs/1000).toFixed(2)+' s of audio':'')+
        (warning?' · '+warning:'')
      el('Setup').hidden=!r.setup
      if(r.setup){
        const s=r.setup,row=s.rows.find(x=>x.step===s.peakStep)
        el('Setup').textContent='Longest measured setup at step '+row.step+' · '+endMs(row)+
          ' ms of audio time · '+row.voiceMs.length+' backing voices · meter '+
          (row.meterOutMs-row.meterInMs).toFixed(3)+' ms. See the rehearsal CSV for each interval.'
      }
      const log=r.restartLog
      el('Shifts').hidden=!r.restarts&&!r.lateWakes
      el('ShiftTitle').textContent=log?'Restart timing · final offset '+log.endOffsetMs+' ms':
        r.restarts?'Restart steps unavailable in this report':'Late steps · no restart'
      el('ShiftList').replaceChildren()
      for(const {step,wakes} of r.lateWakes??[]){
        add(el('ShiftList'),'li','','Step '+step+' · callback gaps (ms) '+
          wakes.map(w=>w.gapMs??'–').join(' → ')+' · queued steps '+
          wakes.map(w=>w.depth).join(' → ')+' · next deadline '+wakes.at(-1).marginMs+' ms')
      }
      for(const [i,e] of (log?.events??[]).entries()){
        const w=log.wakes?.[i]?.at(-1)
        add(el('ShiftList'),'li','',
          'Step '+e.step+' · bar '+Math.ceil(e.step/14)+(e.gapMs==null?'':' · wake gap '+e.gapMs+' ms')+
          ' · original '+e.originalMs+' ms · due '+e.dueMs+' ms · '+e.lateMs+' ms late · shifted '+
          e.shiftMs+' ms to '+e.queuedMs+' ms · '+(e.recover?'correction started':'no correction')+
          (w?' · at wake '+w.depth+' future steps · '+w.windowMs+' ms lookahead · '+w.marginMs+' ms to step '+w.nextStep:''))
      }
      el('Clocks').hidden=!r.clocks
      el('ClockCsv').hidden=!r.clocks
      windows('Windows',r)
      const c=r.recorder
      el('Recorder').textContent=c?c.jumps+' worklet clock jumps across the take · '+
        (c.wavFrames===c.frames?'WAV frame count matches recorder':'WAV frame difference '+(c.wavFrames-c.frames)):
        'Recorder frame counts unavailable in this report.'
      el('ClockRows').replaceChildren()
      r.clocks?.forEach((c,i)=>{
        const row=add(el('ClockRows'),'tr')
        row.classList.toggle('tcWarning',Math.abs(c.playbackMs-c.audioClockMs)>125)
        add(row,'th','',4*i+1+'–'+(4*i+4)).scope='row'
        for(const value of [(c.playbackMs/1000).toFixed(3),(c.audioClockMs/1000).toFixed(3),
          c.maxGapMs,!c.visible?'Hidden':c.focused?'Focused':'Blurred'])add(row,'td','',value)
      })
      el('Rows').replaceChildren()
      r.blocks.forEach((b,i)=>{
        const row=add(el('Rows'),'tr')
        add(row,'th','',4*i+1+'–'+(4*i+4)).scope='row'
        for(const value of [b.ordinary,b.roll,b.probe,b.minMarginMs,b.peakMs])
          add(row,'td','',value??'—')
      })
      el('Events').hidden=!r.late.length
      el('Count').textContent=r.late.length<r.lateVoices?'First '+limit+' of '+r.lateVoices+' late voices':'Late voices'
      el('Event').replaceChildren()
      for(const e of r.late)el('Event').add(new Option('Step '+e.step+' · '+e.source+' '+e.voice+' · '+trackName(e)))
      detail()
    }
    el('Event').onchange=detail
    el('Save').onclick=()=>download('Studio-rehearsal.json',current)
    el('Csv').onclick=()=>download('Studio-rehearsal.csv',new Blob([csv(current)],{type:'text/csv;charset=utf-8'}))
    el('Open').onclick=()=>el('File').click()
    el('File').onchange=async()=>{
      const file=el('File').files[0]
      el('File').value=''
      if(!file||job)return
      const id=++revision
      try{
        check(file.size<=captureBytes)
        const raw=await file.text()
        if(id!==revision)return
        const input=JSON.parse(raw)
        if(input?.format===partialFormat){
          check(file.size<=bytes)
          showPartial(partial225(input))
          status('Opened partial clock readings.')
        }else{
          render(parse(raw))
          status('Opened rehearsal report.')
        }
        el('Restart').hidden=true
      }catch{
        if(id===revision)status('Cannot open this file. Choose a Studio rehearsal JSON up to 128 KiB or 256 KiB with restart details.')
      }
    }
    const cancel=()=>{
      if(!job||job.signal.aborted)return
      status('Cancelling rehearsal and releasing its audio…')
      job.abort()
    }
    el('Cancel').onclick=cancel
    $('io').addEventListener('close',cancel)
    window.addEventListener('pagehide',cancel)
    el('Run').onclick=async()=>{
      if(job)return
      if(playing||recordPending||preparingTake||recorder?.active||ports.input||ports.output||ports.buses.length||
        ports.opening||testController||$('play').disabled||$('runTiming').disabled||!$('cancelScan').hidden){
        status('Stop playback and recording, finish other checks and disconnect MIDI first.')
        return
      }
      revision++
      job=new AbortController()
      const locks=['grant','connect','probe','runTiming','checkSong','checkSet','tcControls',
        'tcLongMode','tcLongLoad','tcLongBuffer','tcLongCycles','tcLongRun','tcLongOpen'].map($)
      const before=locks.map(x=>x.disabled)
      for(const x of locks)x.disabled=true
      level.value=0
      el('Partial').hidden=el('Now').hidden=el('Restart').hidden=true
      level.hidden=el('Cancel').hidden=false
      el('Detail').hidden=true
      const running='Running silently. Keep Studio in the foreground…'
      status(running)
      try{
        const report=await StudioBenchmark.rehearse({signal:job.signal,cycles:+el('Cycles').value,mode:el('Mode').value,workload:el('Load').value,buffer:el('Buffer').value||undefined,
          onRetry:ms=>status(ms?'Waiting '+(Math.ceil(ms/100)/10).toFixed(1)+' s before reopening Mac audio. You can cancel.':running),
          onProgress:(bar,count)=>{level.max=count;level.value=bar},
          onRestart:r=>{
            el('Restart').textContent=restartText(r)
            el('Restart').hidden=false
          },
          onClock:r=>{
            const slow=slowClock(r),sustained=earlySlowdown(r)||lateSlowdown(r),stall=stallText(r),now=el('Now')
            if(r.tail&&sum(r.clocks,'playbackMs')+r.tail.playbackMs>=1000){
              latest=r
              el('Snapshot').hidden=false
            }
            now.hidden=false
            now.classList.toggle('tcWarning',slow||!!sustained||!!stall)
            now.textContent=[liveClockText(r),stall,earlyClockText(r),lateClockText(r),slow||sustained||stall?
              'Save a snapshot and check the output before playing live.':''].filter(Boolean).join(' · ')
          },
          onPartial:r=>showPartial(r)})
        if(!job.signal.aborted){render(report);compareBuffer(report);status('')}
      }catch(e){status(e.message)}
      finally{
        if(job.signal.aborted)status('Rehearsal cancelled.')
        job=null
        latest=null
        el('Snapshot').hidden=true
        locks.forEach((x,i)=>x.disabled=before[i])
        el('Now').hidden=true
        el('Partial').hidden=!partial
        level.hidden=el('Cancel').hidden=true
        el('Detail').hidden=!current
      }
    }
    return {busy(value){
      if(value)revision++
      el('Controls').disabled=value
    }}
  }
  return Object.freeze({format,session,setupTrace,parse,review:review225,reviewPartial:partial225,schedulingStall,stallText,csv,mount,bufferComparison,clockState,clockWindows,clockCsv,liveClockText,clockRecovery,recoveryText,restartGate,restartText,retryDelay,waitForRetry,slowClock,earlySlowdown,lateSlowdown})
})()
