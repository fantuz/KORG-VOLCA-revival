// Transport timing uses the AudioContext clock. Web MIDI needs performance
// milliseconds. None of these measurements includes a cable or instrument.
'use strict'
globalThis.StudioTiming=class StudioTiming {
  constructor(){
    this.startedClocks=new WeakSet()
    this.bassClocks=new WeakSet()
    this.select('balanced')
  }
  select(mode){
    if(!['balanced','live','stage'].includes(mode))throw Error('Select Balanced, Live or Stage timing.')
    this.mode=mode
    this.startLead=null
    this.lastStartup=null
    // Stage trades responsiveness for a prepared arrangement. Even at 240 BPM
    // the fifth step is due 350 ms after a four-step initial scheduling pass.
    this.settings=Object.freeze({
      live:{warmup:.060,coldLead:.024,lead:.012,ahead:.036,poll:8},
      balanced:{warmup:.400,coldLead:.035,lead:.035,ahead:.075,poll:20},
      stage:{warmup:.400,coldLead:.100,lead:.100,ahead:.400,poll:20}
    }[mode])
    this.reset()
    this.begin()
  }
  reset(){
    this.openingStep=null
    this.steps=0
    this.late=0
    this.worstMs=0
    this.restarts=0
    this.voices=0
    this.lateVoices=0
    this.minMarginMs=null
    this.firstMarginMs=null
    this.delivery=[]
    this.resetGaps()
  }
  resetGaps(){
    this.gaps=[]
    this.previousWake=null
    this.wakeGapMs=null
    this.firstDue=null
    this.restartEvents=[]
    this.futureSteps=[]
    this.recentWakes=[]
    this.pollSamples=[]
    this.pollWindows={flat:null,advancing:null}
    this.pollAudio=null
    this.restartWakes=[]
    this.lateHistory=[]
    this.restCoverSteps=this.earlyChordSteps=0
    this.warningDepth=this.spareStep=false
    this.extraReads=this.sceneReads=this.liveSceneReads=this.deepSceneReads=this.sceneDeferrals=0
    this.openingReads=this.fourthReads=this.rollReads=this.liveEarlyReads=0
    this.liveCandidate=null
    this.liveReserve=null
    this.busyBatch=null
    this.lastDenseCost=null
    this.rollCandidate=false
    this.sceneCommit=false
    this.previewScene=this.sceneEntry=null
    this.sceneLead=false
    this.fillSteps=this.tailSteps=0
    this.tailUntil=null
    this.afterPair=this.fillPreview=false
    this.earlyScene=null
    this.earlyChord=false
    this.gridOffset=0
    this.maxGapMs=null
    this.longestWake=null
    this.wakeGuards=0
    this.pressureGuards=0
    this.denseGuards=0
    this.previewGuards=0
    this.burstGuards=0
    this.sustainedGuards=0
    this.batchReads=0
    this.rollPairGuards=0
    this.followGuards=0
    this.chordGuards=0
    this.setupGuards=0
    this.setupPreview=false
    this.setupSeconds=0
    this.setupStartedMs=null
    this.clockAnchor=null
    this.clockStart=null
    this.clockBalance=null
    this.clockRatio=null
    this.clockRun=0
    this.clockGuards=0
    this.clockPreview=false
    this.clockLossAt=this.clockCoverUntil=null
    this.clockCoverSteps=this.rollCoverSteps=0
    this.repeatGapAt=this.gapCoverUntil=this.fastLossUntil=null
    this.gapCoverSteps=this.extraRollSteps=this.fastLossSteps=0
  }
  local(ports,writing){
    return !writing&&(!ports||ports.mode==='internal'&&!ports.input&&!ports.output&&!ports.buses.length)
  }
  // The context may have been running for a while before Record finishes
  // arming. Its age alone cannot tell us if the transport has started yet.
  // Only an internal start passes a clock. Following MIDI leaves it unused.
  // The 2.7 Intel Mac trace spent 116.1 ms setting up its first chord.
  // Move 93 ms of Balanced pre-roll into the scheduling budget. Never
  // delay a live keyboard, external clock, overdub, or subsequent start.
  // Intel 2.14 ran out of the 24 ms Live lead before its first voice
  // was ready. Borrow 20 ms from the 60 ms wait only on dense local starts.
  // The first deadline stays at 84 ms of audio time on a new context.
  openingLead(){
    return this.mode==='live' ? .044 : .128
  }
  opening(ctx,score,next,ports=null,writing=false){
    return this.mode!=='stage'&&this.prepareChord(ctx,score,next,ports,writing)
  }
  // Stage can prepare disconnected nodes without borrowing startup time.
  prepareChord(ctx,score,next,ports=null,writing=false){
    if(!ctx||!score||!next||this.startedClocks.has(ctx)||
        !score.master||!this.local(ports,writing))return false
    let attacks=0
    for(const [i,part] of score.scenes[next.scene].entries()){
      if(!score.mix[i].level||!Score.audible(score,i))continue
      const n=Score.timeAt(score,i,next.position)
      if(n===null)continue
      attacks+=Score.playEvents(score,next.scene,i,n,n+1).length
      if(attacks>=8)return true
    }
    return false
  }
  warmup(ctx,...args){
    if(!this.opening(ctx,...args))return this.settings.warmup
    return this.mode==='live' ? .040 : .307
  }
  // The age of a newly created context can include a stalled or suspended
  // clock. Only shorten the wait after observing sustained forward progress.
  // Sample before Play awaits audio(). A new clock can be mature by the
  // time it finishes starting. A suspended or replaced clock must requalify.
  preopened(ctx){
    return this.mode==='live'&&ctx?.state==='running'&&ctx.currentTime>=this.settings.warmup ? ctx : null
  }
  // Use measurements taken during explicit warm-up, without delaying Play.
  // A stale reading or a slow callback must requalify from scratch.
  sampleWarm(job,owner,now){
    if(!job||job.owner!==owner||owner?.state!=='running')return
    const audio=owner.currentTime*1000,dt=now-job.wall
    if(dt>=0&&dt<8)return
    const advance=audio-job.audio
    job.good=dt>=8&&dt<=40&&advance>0&&Math.abs(dt-advance)<=8?(job.good||0)+1:0
    job.wall=now
    job.audio=audio
  }
  warmReady(job,owner,now){
    if(!job?.ready||job.owner!==owner||owner?.state!=='running'||!(job.good>=3))return false
    const dt=now-job.wall,advance=owner.currentTime*1000-job.audio
    return dt>=0&&dt<=36&&advance>=0&&Math.abs(dt-advance)<=8
  }
  // Spend the existing first wait on the six nodes of an isolated Bass
  // attack. The tag restricts their use to the first local sequenced step.
  bassStock(voices,ctx,score,next,ports=null,writing=false){
    if(!voices?.prepareBass||!ctx||!next||this.mode==='stage'||this.startedClocks.has(ctx)||
       !this.local(ports,writing)||ports?.notes||!score?.master||score.mix[0]?.voice)return
    let bass=false
    for(const [i,part] of score.scenes[next.scene].entries()){
      if(!score.mix[i].level||!Score.audible(score,i))continue
      const n=Score.timeAt(score,i,next.position)
      if(n===null)continue
      const events=Score.playEvents(score,next.scene,i,n,n+1)
      if(!events.length)continue
      if(i!==0||events.length!==1||events[0].offset!==0)return
      bass=true
    }
    if(bass)return {prepareOpening:()=>{
      voices.prepareBass()
      if(this.mode==='balanced')this.bassClocks.add(ctx)
    }}
  }
  // Start the existing poll first. A disconnected node reserve can use
  // that wait without postponing the next clock check by a full poll.
  startupPoll(voices,cue=null,delay=this.settings.poll){
    const waiting=new Promise(resolve=>{
      if(!cue){setTimeout(resolve,delay);return}
      const finish=()=>{
        clearTimeout(timer)
        cue.onended=null
        resolve()
      }
      const timer=setTimeout(finish,delay)
      cue.onended=finish
    })
    voices?.prepareOpening()
    return waiting
  }
  // Near the first local Live threshold, check a little sooner.
  // At most three shorter waits, even if the audio device stops advancing.
  recordPoll(ctx,remaining,target=.040){
    const age=ctx.currentTime
    return remaining>0&&this.mode==='live'&&ctx.state==='running'&&
      age>=(target===.060 ? .048 : .028)&&age<target ? 4 : this.settings.poll
  }
  // A single silent source wakes a cold local Play at its existing audio
  // threshold even if the normal timer is delayed. The gate still decides
  // whether to proceed. Never create a recorder worklet to play a song.
  playTarget(ctx,ports=null,writing=false,dense=false){
    return this.mode==='live'&&ctx?.state==='running'&&!this.startedClocks.has(ctx)&&
      this.local(ports,writing)&&!ports?.notes ? (dense ? .040 : .060) : null
  }
  startupGate(ctx,score,next,ports=null,writing=false,preview=null){
    const localLimit=this.mode==='balanced'&&this.startedClocks.has(ctx)&&this.local(ports,writing)
      ? 0 : preview&&preview===this.preopened(ctx) ? this.settings.warmup : this.warmup(ctx,score,next,ports,writing)
    const started=performance.now(),initial=ctx.currentTime
    const eligible=this.mode==='balanced'&&!this.startedClocks.has(ctx)&&
      this.local(ports,writing)&&initial<localLimit
    let maxPoll=0,maxFlat=0,changed=started
    this.gateTrace=null
    this.gateSamples=null
    // A positive reading either side of a long gap cannot show how the
    // clock behaved between callbacks. Keep the original span for old data.
    let sampled=0,run=0,unobserved=0,gaps=0,progress=0
    let last=initial,stamp=started,steady=0,first=initial>0?0:null,checks=0
    return (now=performance.now(),armed=writing,reserved=false)=>{
      const clock=ctx.currentTime,elapsed=now-stamp,advance=(clock-last)*1000
      if(clock>last&&first===null)first=now-started
      if(now>stamp){
        maxPoll=Math.max(maxPoll,elapsed)
        if(elapsed>16){unobserved+=elapsed;gaps++}
        run=elapsed<=16&&clock===last&&clock>0?run+elapsed:0
        sampled=Math.max(sampled,run)
        if(clock!==last)changed=now
        else if(clock>0)maxFlat=Math.max(maxFlat,now-changed)
        checks++
        if(ctx.state==='running'&&elapsed>=10&&elapsed<=40&&advance>0&&
            Math.abs(advance-elapsed)<=Math.max(6,elapsed*.35))steady++
        else steady=0
        progress=reserved&&!armed&&ctx.state==='running'&&elapsed>=6&&elapsed<=24&&
          advance>0&&Math.abs(advance-elapsed)<=6 ? progress+1 : 0
        last=clock
        stamp=now
      }
      // The user can still arm overdub while audio is preparing.
      const local=this.local(ports,armed)
      const limit=local?localLimit:this.settings.warmup
      const early=eligible&&local&&this.mode==='balanced'&&
        !this.startedClocks.has(ctx)&&clock>=.100&&steady>=3&&ctx.state==='running'
      // Only a newly opened, stocked local Play can use two short polls.
      // Keep all 44 ms of voice setup. Record and unobserved gaps wait.
      const prepared=reserved&&progress>=2&&clock>=.024&&clock<limit&&limit===.040&&
        this.playTarget(ctx,ports,armed,true)===limit&&this.opening(ctx,score,next,ports,armed)
      if(clock<limit&&!early&&!prepared)return null
      const ms=x=>Math.round(x*1000)/1000
      // Keep the portable timing report schema unchanged. This small
      // observation belongs to the local transport, not a device latency.
      this.gateSamples={sampledFlatMs:ms(sampled),longIntervals:gaps,longMs:ms(unobserved)}
      this.gateTrace={firstMs:first===null?null:ms(first),
        afterFirstMs:first===null?null:ms(Math.max(0,now-started-first)),
        maxPollMs:ms(maxPoll),flatMs:ms(maxFlat)}
      return {policy:prepared?'prepared':initial>=limit?'warm':clock<limit?'steady':eligible&&local?'fallback':'fixed',
        targetMs:ms(limit*1000),clockAgeMs:ms(clock*1000),waitMs:ms(now-started),
        firstProgressMs:first===null?null:ms(first),checks,steady:prepared?progress:steady}
    }
  }
  begin(ctx=null,score=null,next=null,ports=null,writing=false,preview=null,prepared=null,stable=false){
    this.origin=null
    this.recovery=null
    this.sinceRestart=0
    this.openingStep=null
    this.openingScene=null
    this.bassAtOpen=false
    this.guard=0
    this.pressure=0
    this.dense=0
    this.cancelRollPair()
    this.busyLive=false
    this.rollPreview=false
    this.burstUntil=null
    this.sustainedUntil=null
    this.busyBatch=null
    this.lastDenseCost=null
    this.sustained=false
    this.lastSlowWake=null
    this.stepVoices=0
    this.resetGaps()
    this.restScene=null
    this.restReads=0
    this.quickChord=false
    // Only a successful, explicit warm-up owns this handoff. Re-evaluate
    // the current opening after any edits, output changes or new MIDI route.
    const warmed=preview&&preview===this.preopened(ctx)
    this.openingWindow=(!warmed||prepared===ctx&&!ports?.notes)&&this.opening(ctx,score,next,ports,writing)
    if(!ctx)return this.settings.lead
    this.earlyScene=this.mode==='balanced'&&this.openingWindow&&!ports?.notes?next.scene:null
    this.startLead=this.openingWindow ? this.openingLead() : this.startedClocks.has(ctx)?this.settings.lead:this.settings.coldLead
    this.quickChord=!!(this.mode==='live'&&warmed&&this.openingWindow&&stable)
    if(this.quickChord)this.startLead=.036
    this.openingStep={step:this.steps+1,voices:0,late:0,minimumMs:null}
    this.openingScene=this.mode==='live'&&this.local(ports,writing)&&!ports?.notes?next?.scene:null
    // Reserve nodes during the initial wait in Balanced too. Its first
    // attack keeps the ordinary lead and never opts into Live restart rules.
    this.bassAtOpen=this.bassClocks.delete(ctx)&&this.mode==='balanced'&&
      this.local(ports,writing)&&!ports?.notes
    this.startedClocks.add(ctx)
    return this.startLead
  }
  get openingTag(){
    if((this.openingScene!=null||this.bassAtOpen)&&this.steps===this.openingStep?.step)return this.openingStep
  }
  // A severe stall can shift the opening attack onto the exact clock
  // reading used to cancel pending sources before the second step. Allow
  // only a single local voice, followed by a rest in that same scene.
  stopForRestart(voices,now,score,next,ports=null,writing=false){
    const first=this.openingStep
    if(!first||this.openingScene==null||this.steps!==first.step+1||first.voices!==1||!first.late)
      return voices.stop(now)
    const rest=this.local(ports,writing)&&!ports?.notes&&next?.step>0&&next.queued==null&&
      this.openingScene===next.scene&&score.scenes[next.scene].every((lane,i)=>{
        const n=Score.timeAt(score,i,next.position)
        return n===null||!Score.playEvents(score,next.scene,i,n,n+1).length
      })
    first.restart=voices.stop(now,first,rest?this.settings.lead:0)
  }
  // Keep the normal restart lead. Once local Live is under way, a single
  // stall need not leave the rest of the song one attack behind the grid.
  // Never stack corrections, or chase a long interruption or a second stall.
  restartAt(due,now,ports=null,writing=false){
    const next=now+this.settings.lead
    const shift=next-due
    const recover=this.mode==='live'&&this.local(ports,writing)&&!ports?.notes&&
      this.sinceRestart>16&&!this.recovery?.remaining&&shift>0&&shift<=.208
    this.sinceRestart=0
    this.warningDepth=this.spareStep=false
    this.restScene=null
    this.futureSteps.length=0
    this.futureSteps.push(next)
    if(this.restartWakes.length<8&&this.recentWakes.length)
      this.restartWakes.push(this.recentWakes.slice())
    this.cancelRollPair()
    this.recovery=recover?{shift,remaining:shift}:null
    // Use the sampled callback and audio clocks only. Keep the original
    // deadline even if another pause interrupts a previous correction.
    const ms=x=>Math.round(x*1e6)/1000
    const before=due-(this.firstDue??due)
    if(this.restartEvents.length===448)this.restartEvents.shift()
    this.restartEvents.push({step:this.steps,gapMs:this.wakeGapMs,
      originalMs:ms(before-this.gridOffset),dueMs:ms(before),lateMs:ms(now-due),
      shiftMs:ms(shift),queuedMs:ms(before+shift),recover})
    this.gridOffset+=shift
    return next
  }
  restartLog(withWakes=false){
    const log={events:this.restartEvents.slice(),endOffsetMs:Math.round(this.gridOffset*1e6)/1000}
    if(withWakes&&this.restartWakes.length)log.wakes=this.restartWakes.slice()
    return log
  }
  // Snapshot once per step so later queued edits use the same time map.
  // Reclaim 1/40 of the time above the 240 BPM floor (96 ticks/quarter).
  // The correction is additive over tempo changes and never exceeds the
  // original shift. Gates spanning several steps use the same calculation.
  stepTime(elapsed,ports=null,writing=false){
    const remaining=this.recovery?.remaining
    if(!remaining)return elapsed
    if(!this.local(ports,writing)||ports?.notes){
      this.recovery=null
      return elapsed
    }
    const reclaim=(ticks,duration)=>Math.min(remaining,Math.max(0,duration-ticks/384)/40)
    const correction=reclaim(24,elapsed(24))
    this.recovery.remaining-=correction
    this.gridOffset=Math.max(0,this.gridOffset-correction)
    return ticks=>{
      const duration=elapsed(ticks)
      return duration-reclaim(ticks,duration)
    }
  }
  // Keep the audio clock in charge. A slow JS wake is a reason to queue
  // further ahead before the next deadline, never to move the playhead.
  wake(now=performance.now(),due=null,audio=null,ports=null,writing=false){
    const previous=this.previousWake
    if(!Number.isFinite(now)||now<0)return
    this.restScene=null
    this.previousWake=now
    this.liveReserve=null
    this.wakeGapMs=previous===null?null:Math.round((now-previous)*1000)/1000
    const previousHorizon=this.horizon
    // Snapshot before reacting. The margin is to the next unread step.
    // Depth counts only earlier step starts still ahead on the audio clock.
    if(Number.isFinite(audio)&&Number.isFinite(due)){
      while(this.futureSteps.length&&this.futureSteps[0]<=audio)this.futureSteps.shift()
      if(this.recentWakes.length===4)this.recentWakes.shift()
      this.recentWakes.push({nextStep:this.steps+1,depth:this.futureSteps.length,
        windowMs:Math.round(1000*previousHorizon),marginMs:Math.round((due-audio)*1e6)/1000,
        gapMs:this.wakeGapMs})
    }
    // The 2.32 Intel trace showed a long delay while still ahead, then
    // one short wake. Allow just one additional in-scene step at that wake.
    const localDeep=this.mode==='balanced'&&this.sinceRestart>16&&
      Number.isFinite(audio)&&Number.isFinite(due)&&this.local(ports,writing)&&!ports?.notes
    this.spareStep=localDeep&&this.warningDepth&&this.wakeGapMs>0&&this.wakeGapMs<=48&&
      this.futureSteps.length>=3
    // A full queue can mask a warning. In the Intel 109 trace four
    // future steps survived a 76.7 ms callback gap before a much longer one.
    this.spareLimit=this.warningDepth
    this.warningDepth=false
    if(localDeep&&this.wakeGapMs<512){
      if(previousHorizon>=.400&&this.futureSteps.length>=2&&this.wakeGapMs>=200)this.warningDepth=.640
      else if(previousHorizon>=.208&&this.futureSteps.length>=4&&this.wakeGapMs>=75)this.warningDepth=.560
    }
    // When the audio clock has recently lost a full sixteenth, recurring
    // local gaps longer than a Balanced window warrant a longer reserve.
    // Cover rests too, otherwise a late silent step can move the next note.
    if(this.mode==='balanced'){
      const eligible=this.sinceRestart>16&&this.local(ports,writing)&&!ports?.notes&&
        Number.isFinite(due)&&Number.isFinite(audio)&&previous!==null&&now>=previous&&
        now-previous<1000&&this.clockAnchor&&audio>=this.clockAnchor.audio
      if(!eligible)this.repeatGapAt=this.gapCoverUntil=null
      else if(now-previous>=75){
        if(this.repeatGapAt!==null&&now-this.repeatGapAt<=16000&&
            this.clockLossAt!==null&&now-this.clockLossAt<=16000)this.gapCoverUntil=now+10000
        this.repeatGapAt=now
      }
      if(this.gapCoverUntil!==null&&now>=this.gapCoverUntil)this.gapCoverUntil=null
    }
    this.observePoll(audio,ports,writing)
    this.sampleClock(now,audio,ports,writing)
    if(this.tailUntil!==null&&now>=this.tailUntil)this.tailUntil=null
    if((this.afterPair||this.fillPreview)&&(!this.local(ports,writing)||ports?.notes))
      this.cancelRollPair()
    if(this.recovery?.remaining&&(!this.local(ports,writing)||ports?.notes))this.recovery=null
    if(this.earlyScene!=null&&(!this.local(ports,writing)||ports?.notes))this.cancelRollPair()
    if((this.pairStart||this.pairTail||this.followOpening)&&(!this.local(ports,writing)||ports?.notes))
      this.cancelRollPair()
    if(this.recentRoll&&(now>=this.recentRoll.until||!this.local(ports,writing)||ports?.notes)){
      this.recentRoll=null
      this.rollCover=this.extraRoll=false
    }
    if(!this.local(ports,writing)){
      this.busyLive=false
      this.setupPreview=false
    }
    if(this.sustainedUntil!==null&&(now>=this.sustainedUntil||!this.local(ports,writing))){
      this.sustainedUntil=null
      this.sustained=false
    }
    if(previous===null||now<=previous)return
    const gap=now-previous
    if(this.gaps.length===128)this.gaps.shift()
    this.gaps.push(gap)
    // Report the window in force *before* reacting to the delayed callback.
    // A gap in the recorder tail has no pending step and no deadline.
    if(gap>(this.maxGapMs??0)){
      this.maxGapMs=gap
      const pending=Number.isFinite(due)&&Number.isFinite(audio)
      this.longestWake={windowMs:Math.round(1000*previousHorizon),
        nextStep:pending?this.steps+1:null,
        marginMs:pending?Math.round((due-audio)*1e6)/1000:null}
    }
    if(this.burstUntil!==null&&now>=this.burstUntil)this.burstUntil=null
    if(this.mode==='live'&&gap>=24){
      if(!this.guard)this.wakeGuards++
      this.guard=Math.max(this.guard,8)
    }
    // A second long wake can exceed the 75 ms window in Live or Balanced.
    // Cover a short burst, then return to the previous policy.
    if(gap>=50&&this.mode!=='stage'){
      this.protect()
      // A single delayed wake with a pair already in the queue preceded
      // the Intel stall. Limit this reserve to the next 150 ms of wall
      // time and at most the first three steps following the pair.
      if(this.afterPair&&gap<1000)this.tailUntil=now+150
      const last=this.lastSlowWake
      // On a busy host even an on-time callback can run for 319 ms
      // inside a single roll. Give upcoming local chords one second
      // of extra protection after two slow wakes in half a second.
      if(this.mode==='balanced'&&last&&now-last.at<=500&&this.local(ports,writing))
        this.sustainedUntil=now+1000
      // A single wake beyond the normal roll window is already a severe
      // interruption in Live. Protect only busy local steps, including the
      // one previewed before this wake. Preserve the actual time of any miss.
      // A second substantial gap within half a second can exhaust a busy
      // step before either interval reaches 208 ms. Require a local warning
      // on both callbacks, never an earlier MIDI or recording interval.
      const repeated=last?.local&&gap>=96&&last.gap>=96&&now-last.at<=500
      if(this.mode==='live'&&this.steps&&(gap>=208||repeated)&&this.local(ports,writing)){
        this.sustainedUntil=now+1000
        this.sustained=this.busyLive
      }
      // A 112 ms queue leaves 16 ms or less after a 96 ms gap. If
      // substantial delays recur, cover one more interval between them.
      // Use elapsed time so tempo changes don't shorten the protection.
      if(last&&now-last.at<=1000&&Math.max(gap,last.gap)>=96){
        if(this.burstUntil===null)this.burstGuards++
        const interval=now-last.at
        this.burstUntil=Math.max(this.burstUntil??0,now+Math.min(1000,interval+this.settings.poll))
      }
      this.lastSlowWake={at:now,gap,local:this.local(ports,writing)}
    }
  }
  // Preserve the two polls on either side of the longest interval in
  // each class. Never bridge a route change, seek or clock discontinuity.
  observePoll(audio,ports,writing){
    const gap=this.wakeGapMs,before=this.pollAudio
    this.pollAudio=Number.isFinite(audio)&&audio>=0&&this.local(ports,writing)&&!ports?.notes?audio:null
    if(before===null||this.pollAudio===null||audio<before||!(gap>0)||gap>3000){
      this.pollSamples.length=0
      for(const w of [this.pollWindows.flat,this.pollWindows.advancing])if(w)w.complete=true
      return
    }
    const sample={gapMs:gap,audioMs:Math.round((audio-before)*1e6)/1000}
    for(const key of ['flat','advancing']){
      const w=this.pollWindows[key]
      if((key==='flat')===(before===audio)&&(!w||gap>w.peak.gapMs)){
        this.pollWindows[key]={before:this.pollSamples.slice(),peak:sample,after:[],complete:false}
      }else if(w&&!w.complete){
        w.after.push(sample)
        if(w.after.length===2)w.complete=true
      }
    }
    if(this.pollSamples.length===2)this.pollSamples.shift()
    this.pollSamples.push(sample)
  }
  // Compare clocks over whole seconds. A single long JS callback during which
  // the audio clock advances normally is already covered by the wake guards.
  sampleClock(now,audio,ports,writing){
    const a=this.clockAnchor
    if(this.clockCoverUntil!==null&&now>=this.clockCoverUntil)this.clockCoverUntil=this.fastLossUntil=null
    if(!Number.isFinite(audio)||audio<0||!this.local(ports,writing)){
      this.clockAnchor=this.clockRatio=null
      this.clockStart=this.clockBalance=null
      this.clockRun=0
      this.clockPreview=false
      this.clockLossAt=this.clockCoverUntil=this.fastLossUntil=null
      return
    }
    if(ports?.notes)this.clockLossAt=this.clockCoverUntil=this.fastLossUntil=null
    if(!a||audio<a.audio||now<a.now||now-a.now>3000){
      this.clockAnchor={now,audio}
      this.clockStart=this.clockAnchor
      this.clockBalance=null
      this.clockRatio=null
      this.clockRun=0
      this.clockPreview=false
      this.clockLossAt=this.clockCoverUntil=this.fastLossUntil=null
      return
    }
    if(now-a.now<1000)return
    const speed=(audio-a.audio)*1000/(now-a.now)
    // A short loss can be hidden by an ordinary latest interval. Compare
    // the endpoints of the uninterrupted run using the existing readings.
    const elapsedMs=now-this.clockStart.now
    this.clockBalance={elapsedMs,lagMs:elapsedMs-(audio-this.clockStart.audio)*1000}
    this.clockAnchor={now,audio}
    this.clockRatio=speed
    // A stopped clock belongs to the interruption handler.
    const direction=speed>0&&speed<.8?-1:speed>1.2?1:0
    this.clockRun=direction===Math.sign(this.clockRun)?this.clockRun+direction:direction
    if(Math.abs(this.clockRun)<2)this.clockPreview=false
    // A Mac can lose a sixteenth of audio at 120 BPM, then run at full
    // speed for several seconds. Keep short losses distinct from sustained
    // drift. A second loss within eight seconds covers local Balanced
    // attacks for two seconds, including isolated notes between rests.
    if(this.mode!=='balanced'||ports?.notes||this.sinceRestart<=16)return
    if(speed<=0||speed>1.2||Math.abs(this.clockRun)>=2){
      this.clockLossAt=this.clockCoverUntil=this.fastLossUntil=null
    }else if(now-a.now-(audio-a.audio)*1000>=125){
      if(this.clockLossAt!==null&&now-this.clockLossAt<=8000){
        this.clockCoverUntil=now+2000
        // Two consecutive large losses warrant room for another callback
        // beyond the 400 ms reserve. Slow drift has its own warning above.
        this.fastLossUntil=now-this.clockLossAt<=2500?this.clockCoverUntil:null
      }
      this.clockLossAt=now
    }
  }
  protect(){
    if(this.mode==='stage')return
    if(!this.pressure)this.pressureGuards++
    this.pressure=4
  }
  get p95GapMs(){
    const recent=this.gaps.slice().sort((x,y)=>x-y)
    return recent[Math.ceil(.95*recent.length)-1]??null
  }
  cancelRollPair(){
    this.liveCandidate=null
    this.liveReserve=null
    this.busyBatch=null
    this.lastDenseCost=null
    this.rollCandidate=false
    this.previewScene=this.sceneEntry=null
    this.sceneLead=false
    this.warningDepth=this.spareStep=false
    this.tailUntil=null
    this.afterPair=this.fillPreview=false
    this.earlyScene=null
    this.earlyChord=false
    this.pairTail=0
    this.pairStart=this.pairPreview=false
    this.followOpening=this.chordPreview=false
    this.recentRoll=null
    this.rollCover=this.extraRoll=false
    this.clockLossAt=this.clockCoverUntil=this.fastLossUntil=null
    this.repeatGapAt=this.gapCoverUntil=null
  }
  get preview(){return this.fillPreview||this.tailUntil!==null||this.earlyChord||this.rollPreview||this.sustained||this.clockPreview||this.setupPreview||this.pairPreview||this.chordPreview||this.rollCover||this.clockCoverUntil!==null||this.gapCoverUntil!==null}
  get horizon(){
    if(this.tailUntil!==null)return .512
    if(this.fastLossUntil!==null&&this.clockCoverUntil!==null)return .448
    if(this.extraRoll)return .432
    if(this.clockCoverUntil!==null||this.rollCover||this.gapCoverUntil!==null)return .400
    if(this.fillPreview||this.setupPreview||this.sustained||this.clockPreview&&this.mode==='balanced')return .400
    if(this.pairPreview)return .288
    if(this.openingWindow||this.preview||this.dense||this.burstUntil!==null)return .208
    if(this.pressure)return .112
    return this.guard||this.followOpening?Math.max(.075,this.settings.ahead):this.settings.ahead
  }
  // One silent step shifted an otherwise playable Intel phrase. After a
  // Live warning, look through a rest only when it is about to be read.
  // Recheck every lane here so a last-moment addition keeps its own lead.
  canRead(due,now,score,next,ports=null,writing=false,blocked=false,noRest=blocked){
    this.sceneCommit=false
    const window=this.horizon
    if(blocked||next?.queued!=null||next?.resumeBars?.length||next?.step===0||next?.position===0){
      this.liveCandidate=null
      this.warningDepth=this.spareStep=this.sceneLead=false
    }
    if(ports?.notes||!this.local(ports,writing))this.liveCandidate=null
    if(due<now+window)return true
    const safe=!blocked&&next?.queued==null&&!next?.resumeBars?.length&&next?.position>0&&
      next.step!==0&&this.local(ports,writing)&&!ports?.notes&&score?.master
    // On the Intel 2.42 trace, building a dense chord could itself consume
    // the entire 400 ms reserve. Read one further local group after a costly
    // batch, even if the callback interval is short. A route or scene change
    // cancels it. Do not carry this allowance across a restart or manual cue.
    const batch=this.busyBatch
    if(!safe)this.busyBatch=null
    if(safe&&batch&&this.mode==='balanced'&&batch.step===this.steps&&batch.score===score&&
        batch.scene===next.scene&&batch.position===next.position&&this.sinceRestart>16&&
        due<now+.640&&window>=.400){
      this.busyBatch=null;this.batchReads++
      return true
    }
    // One local chord only. A shallow start and a busy passage with
    // consecutive slow polls have different exposure to the next stall.
    const candidate=this.liveCandidate
    if(!safe)this.liveCandidate=this.liveReserve=null
    if(safe&&candidate&&this.mode==='live'&&candidate.scene===next.scene&&candidate.position===next.position&&
        candidate.step===this.steps&&candidate.score===score){
      const opening=this.steps===2&&this.sinceRestart===2&&next.position===2&&
        window===.075&&!this.futureSteps.length&&this.wakeGapMs>=20&&this.wakeGapMs<40&&due<now+.112
      const passage=this.sinceRestart>16&&candidate.audible>=8&&window===.208&&
        this.futureSteps.length>=2&&this.wakeGapMs>=28&&this.wakeGapMs<64&&
        this.recentWakes.at(-2)?.gapMs>=24&&due<now+.384
      // A 71 ms poll left 278 ms of lead in the Intel Live trace. The
      // next stall stranded two adjacent chords. Only cover the warning
      // step and up to two more dense groups within this same callback.
      const warning=this.sinceRestart>16&&this.futureSteps.length>=2&&window===.208&&
        this.wakeGapMs>=64&&this.wakeGapMs<112&&due<now+.320
      const carry=this.liveReserve
      const follow=carry&&carry.score===score&&carry.scene===next.scene&&
        carry.position+1===next.position&&candidate.audible>=8&&due<now+.560
      if(warning||follow){
        const left=carry?carry.left-1:2
        this.liveReserve=left?{score,scene:next.scene,position:next.position,left}:null
        this.liveCandidate=null
        this.liveEarlyReads++;return true
      }
      if(opening||passage){
        this.liveCandidate=null
        this.liveEarlyReads++
        return true
      }
    }
    // Cover one sparse opening step after consecutive delayed wakes.
    // Preserve the regular window for a calm start and for subsequent bars.
    if(safe&&this.mode==='balanced'&&window===.075&&this.steps===3&&this.sinceRestart===3&&
       next.position===3&&this.futureSteps.length===1&&this.wakeGapMs>=32&&
       this.recentWakes.at(-2)?.gapMs>=32&&due<now+.208&&!this.openingReads){
      this.openingReads++
      return true
    }
    // A deep queue at a busy roll can finish just outside 400 ms. Use
    // one extra poll of room only when that poll has already taken twice
    // its normal time. Recheck the cursor in case a launch replaced it.
    const roll=this.rollCandidate
    if(!safe)this.rollCandidate=false
    if(safe&&roll&&roll.scene===next.scene&&roll.position===next.position&&
       window===.400&&this.futureSteps.length>=3&&this.wakeGapMs>=40&&
       this.wakeGapMs<80&&due<now+.432){
      this.rollCandidate=false
      this.rollReads++
      return true
    }
    // During a sparse Balanced opening the scheduler can still be
    // settling when it reaches the second half of the first phrase.
    if(safe&&this.steps>=8&&this.steps<16&&this.sinceRestart===this.steps&&
       this.mode==='balanced'&&window===.075&&this.wakeGapMs>=16&&
       this.futureSteps.length===0&&due<now+.112)return true
    if(!safe)this.sceneLead=false
    // A busy fourth step after an automatic change can exhaust a 75 ms
    // window inside a single callback. Do not extend sparse steps or Live.
    if(safe&&this.sceneLead&&next.position===3&&next.scene===this.sceneEntry&&
       this.mode==='balanced'&&window===.075&&this.wakeGapMs>=16&&due<now+.144){
      this.sceneLead=false
      this.sceneCommit=true
      this.fourthReads++
      this.sceneReads++
      return true
    }
    const live=this.mode==='live'&&next?.position===2&&window>=.208
    const deep=this.mode==='balanced'&&next?.position===2&&window===.512&&
      this.futureSteps.length>=4&&this.wakeGapMs>=40&&this.wakeGapMs<112
    if(safe&&(live||this.mode==='balanced')&&this.sceneLead&&next.scene===this.sceneEntry&&
       next.position<=2&&due<now+(deep ? .640 : .288)){
      this.sceneLead=false
      this.sceneCommit=true
      if(live)this.liveSceneReads++
      if(deep)this.deepSceneReads++
      this.sceneReads++
      return true
    }
    if(this.spareStep&&window>=(this.spareLimit===.640 ? .400 : .208)&&due<now+this.spareLimit&&next?.position>0&&
       this.mode==='balanced'&&this.local(ports,writing)&&!ports?.notes&&score?.master){
      this.spareStep=false
      this.extraReads++
      return true
    }
    // A delayed callback before a rest can leave the following attack
    // stranded behind that rest. Use only this wake and this scene. Read
    // at most through one audible step, still within the four-step budget.
    if(this.mode==='balanced'&&this.restWarning!==false&&this.sinceRestart>16&&
       this.wakeGapMs>=50&&this.wakeGapMs<112&&window<=.112&&due<now+.400&&
       !blocked&&!noRest&&next?.position>0&&next.step!==0&&next.queued==null&&!next.resumeBars?.length&&
       this.local(ports,writing)&&!ports?.notes&&score?.master&&
       (this.restScene===null||this.restScene===next.scene)){
      if(this.restScene===null){
        for(let i=0;i<score.mix.length;i++){
          const n=Score.timeAt(score,i,next.position)
          if(n!==null&&Score.playEvents(score,next.scene,i,n,n+1).length)return false
        }
        this.restScene=next.scene
      }
      this.restReads++
      return true
    }
    if(noRest||!this.guard||this.mode!=='live'||window!==.075||due>=now+.112||blocked||
        !this.local(ports,writing)||ports?.notes||!next?.position||next.step===0||
        next.queued!=null||next.resumeBars?.length||this.recovery?.remaining)return false
    for(let i=0;i<score.mix.length;i++){
      const n=Score.timeAt(score,i,next.position)
      if(n!==null&&Score.playEvents(score,next.scene,i,n,n+1).length)return false
    }
    this.restCoverSteps++
    return true
  }
  // A late callback temporarily trades some edit responsiveness for extra
  // headroom. After 32 timely steps, automatically return to the selected mode.
  observeStep(when,now){
    if(this.tailUntil!==null)this.tailSteps++
    if(this.fillPreview&&this.horizon===.400)this.fillSteps++
    this.afterPair=this.fillPreview=false
    this.firstDue??=when
    if(when>now&&this.futureSteps.length<16)this.futureSteps.push(when)
    this.openingWindow=false
    this.sinceRestart++
    this.steps++
    if(this.earlyChord&&this.horizon===.208)this.earlyChordSteps++
    this.earlyChord=false
    if(this.clockCoverUntil!==null)this.clockCoverSteps++
    if(this.fastLossUntil!==null&&this.clockCoverUntil!==null)this.fastLossSteps++
    if(this.gapCoverUntil!==null)this.gapCoverSteps++
    if(this.extraRoll)this.extraRollSteps++
    if(this.rollCover)this.rollCoverSteps++
    this.rollCover=this.extraRoll=false
    if(this.recentRoll&&--this.recentRoll.steps===0)this.recentRoll=null
    if(this.pairPreview&&this.horizon===.288)this.rollPairGuards++
    if(this.followOpening&&this.horizon===.075)this.followGuards++
    if(this.chordPreview&&this.horizon===.208)this.chordGuards++
    this.pairTail=this.pairStart?5:Math.max(0,this.pairTail-1)
    this.pairStart=this.pairPreview=false
    this.followOpening=this.chordPreview=false
    if(this.setupPreview)this.setupGuards++
    this.setupPreview=false
    this.stepEntry=now
    this.setupSeconds=0
    this.setupStartedMs=this.mode==='balanced'?performance.now():null
    this.busyLive=false
    this.rollPreview=false
    if(this.clockPreview)this.clockGuards++
    this.clockPreview=false
    if(this.sustained)this.sustainedGuards++
    this.sustained=false
    this.stepVoices=0
    const lateMs=(now-when)*1000
    if(lateMs>0){
      this.late++
      this.worstMs=Math.max(this.worstMs,lateMs)
      if(this.mode!=='stage')this.guard=32
    }else{
      if(this.guard)this.guard--
      if(this.pressure)this.pressure--
      if(this.dense)this.dense--
    }
    // At 240 BPM the next sixteenth is only 62.5 ms away. Requeue one
    // step after a major stall instead of firing several missed steps at once.
    if(lateMs>60){
      this.restarts++
      this.origin=null
      return true
    }
    return false
  }
  // The first roll can exhaust its own setup margin before observeVoice
  // has a chance to react. Count the next local step once without queueing
  // any sounds. Actual scheduling still reads the current score and mixer.
  previewNext(score,next,ports=null,writing=false){
    this.liveCandidate=null
    this.busyBatch=null
    this.rollCandidate=false
    this.afterPair=this.fillPreview=false
    this.earlyChord=false
    this.pairStart=this.pairPreview=false
    this.followOpening=this.chordPreview=false
    this.rollCover=this.extraRoll=false
    this.busyLive=false
    this.rollPreview=false
    this.clockPreview=false
    this.sustained=false
    this.setupPreview=false
    this.sceneLead=false
    if(!this.steps||!next||!this.local(ports,writing)||!next.step&&next.queued!=null){
      this.cancelRollPair()
      return
    }
    const uneven=Math.abs(this.clockRun)>=2&&score.master>0&&this.mode!=='stage'
    const stressed=this.sustainedUntil!==null&&score.master>0
    const watch=this.mode==='live'&&score.master>0
    // Two back-to-back large steps can exhaust the 208 ms window even
    // without a slow wake to warn us. Only count further for a possible
    // pair. Never extend a pending manual launch, MIDI route or overdub.
    const paired=this.mode!=='stage'&&score.master>0&&!ports?.notes&&next.queued==null&&!next.resumeBars?.length
    if(!paired)this.cancelRollPair()
    const transition=paired&&this.sinceRestart>16&&this.denseReserve!==false
    const running=transition&&this.mode==='balanced'
    // Carry a short reserve into a busy automatic scene. Re-opening the
    // same scene, crossing a loop or requesting a launch cannot arm it.
    if(!transition||next.position>3||next.scene!==this.sceneEntry)this.sceneEntry=null
    if(next.position===0)this.sceneEntry=transition&&this.previewScene!=null&&
      this.previewScene!==next.scene?next.scene:null
    this.previewScene=transition?next.scene:null
    this.afterPair=running&&this.pairTail>=3
    if(!this.afterPair)this.tailUntil=null
    // A local roll following a busy chord can consume most of 208 ms
    // inside the step, even before the marker starts. Inspect at most
    // the first 16 audible hits. Don't extend intervening sparse steps.
    const fill=running&&this.stepVoices>=8&&this.horizon<.400
    // Step four of a cold Balanced opening had eight late backing voices
    // before any roll or repeat-stall warning. Keep the sparse intervening
    // steps editable. Never carry the opening reserve into another bar.
    if(this.earlyScene!=null&&(this.earlyScene!==next.scene||next.step===0||
        this.steps-this.openingStep.step>=4))this.earlyScene=null
    // In the Intel trace the expensive voice setup came back one short
    // pattern later, before a long wake could tell us about the overrun.
    // Two expensive local rolls in this short interval can leave a third
    // with over 400 ms of setup. Never extend intervening sparse steps.
    if(paired&&watch&&this.previousWake!==null&&this.stepVoices>=16&&this.setupSeconds>=.050)
      this.recentRoll={until:this.previousWake+1600,steps:8,again:!!this.recentRoll}
    const checkPair=paired&&this.stepVoices>=16
    const checkChord=this.pairTail>0&&this.pairTail<3&&!this.dense
    // A slow chord can consume another step's preparation budget inside
    // the same scheduler call, before wake() can observe any delay. Cover
    // one following chord, or one audible step after a full 75 ms setup.
    // Intel can spend >75 ms building a chord while the audio clock
    // advances much less. Only count this wall time between dense groups.
    // Two adjacent 40 ms groups can consume more of the same reserve
    // than one 75 ms setup. Never sum the two clocks for a single step.
    const setupMs=running&&this.stepVoices>=8?
      Math.max(1000*this.setupSeconds,this.setupStartedMs==null?0:performance.now()-this.setupStartedMs):0
    const pairCostly=setupMs>=40&&this.lastDenseCost?.step===this.steps-1&&
      this.lastDenseCost.score===score&&this.lastDenseCost.scene===next.scene
    this.lastDenseCost=setupMs>=40?{step:this.steps,score,scene:next.scene}:null
    const wallCostly=setupMs>=75||pairCostly
    const costly=this.mode!=='stage'&&score.master>0&&this.stepVoices>=8&&this.setupSeconds>=.024
    const checkRoll=running&&this.horizon===.400
    const checkAudible=checkRoll||this.sceneEntry!=null||fill||uneven||stressed||watch||costly||wallCostly||checkPair||checkChord||this.earlyScene!=null
    const ordinary=this.horizon<.208
    if(!ordinary&&!checkAudible)return
    const parts=score.scenes[next.scene]
    const solo=score.mix.some(m=>m.solo)
    let count=0,audible=0,early=0
    for(let i=0;i<parts.length;i++){
      const mix=score.mix[i]
      if(mix.mute||solo&&!mix.solo)continue
      const n=Score.timeAt(score,i,next.position)
      if(n===null)continue
      if(!(i>=4&&i<12&&(score.monotribeFlux||score.monotribeDrums))&&
          !Score.active(parts[i].steps[n%parts[i].length],i))continue
      // Gates beyond this step cannot add another onset on it.
      const events=Score.playEvents(score,next.scene,i,n,n+1)
      count+=events.length
      if(mix.level){
        audible+=events.length
        if(checkChord)for(const hit of events)if(hit.offset<12)early++
      }
      if((!ordinary||count>=16)&&(!checkAudible||audible>=(checkRoll||fill||checkPair||this.recentRoll?.again?16:8))&&
          (!checkChord||early>=9))break
    }
    this.sceneLead=this.sceneEntry!=null&&next.position>0&&audible>=6
    if(watch&&paired&&next.step!==0&&next.position&&audible>=6)
      this.liveCandidate={score,scene:next.scene,position:next.position,step:this.steps,audible}
    if(running&&wallCostly&&audible>=8&&next.position>0&&next.step!==0)
      this.busyBatch={score,scene:next.scene,position:next.position,step:this.steps}
    if(running&&audible>=16)this.rollCandidate={scene:next.scene,position:next.position}
    this.pairStart=checkPair&&audible>=16
    this.fillPreview=fill&&audible>=16
    // Live keeps its 288 ms preview for the pair and the next two steps.
    // After the usual three-step guard, the 2.21 misses at 89, 187 and 277
    // had nine attacks in the first half of the step. Only those clusters
    // keep 208 ms on the fourth and fifth steps after a pair.
    this.pairPreview=watch&&(this.pairStart||this.pairTail>3&&audible>0)
    this.chordPreview=checkChord&&early>=9
    // A 42 ms wake can exhaust the usual 36 ms before the warning fires.
    // Give just the next audible step in the same scene the 75 ms minimum.
    this.followOpening=watch&&paired&&this.openingScene===next.scene&&
      this.openingStep?.step===this.steps&&(this.quickChord||this.startLead===this.openingLead())&&audible>0
    this.busyLive=watch&&audible>=8
    this.sustained=stressed&&audible>=8
    this.setupPreview=!this.sustained&&(costly&&(audible>=8||audible>0&&this.setupSeconds>=.075)||wallCostly&&!!this.busyBatch)
    this.earlyChord=this.earlyScene!=null&&ordinary&&audible>=8&&count<16
    this.rollPreview=ordinary&&count>=16&&!this.setupPreview
    this.clockPreview=uneven&&audible>=8&&!this.sustained&&!this.setupPreview&&
      (this.mode==='balanced'||ordinary&&!this.rollPreview)
    this.rollCover=!!this.recentRoll&&this.busyLive&&this.horizon>=.208&&this.horizon<.4
    this.extraRoll=!!this.recentRoll?.again&&audible>=16&&this.horizon>=.208
    if(this.rollPreview&&!this.sustained)this.previewGuards++
  }
  // A step can be on time even if building a voice runs past its start.
  // Read the audio clock after the voice call, using the event's own offset.
  observeVoice(when,now){
    if(!Number.isFinite(when)||!Number.isFinite(now))return
    if(this.restScene!==null)this.restScene=-1
    const margin=(when-now)*1000
    if(this.stepEntry!=null)this.setupSeconds=Math.max(this.setupSeconds,now-this.stepEntry)
    const first=this.openingStep
    if(first&&this.steps===first.step){
      first.voices++
      first.firstMs??=margin
      first.lastMs=margin
      if(margin<0)first.late++
      first.minimumMs=Math.min(first.minimumMs??margin,margin)
    }
    this.voices++
    // Protect the next three steps after a large chord or simultaneous rolls.
    // A 176 ms stall can arrive without warning while these voices are playing.
    // Keep the first note, sparse passages and Stage on their usual settings.
    if(++this.stepVoices===16&&this.mode!=='stage'){
      if(!this.dense)this.denseGuards++
      this.dense=3
    }
    // A chord or a retrigger can use up the budget without a slow timer.
    if(margin<6)this.protect()
    if(margin<0){
      this.lateVoices++
      // A backing chord can miss its deadline while every marker is on
      // time. Group by step and retain no pitches, events or device data.
      const entry=this.lateHistory.at(-1)
      const ms=Math.round(margin*1000)/1000
      if(entry?.step===this.steps){
        entry.voices++
        entry.minimumMs=Math.min(entry.minimumMs,ms)
      }else if(this.lateHistory.length<8){
        this.lateHistory.push({step:this.steps,voices:1,minimumMs:ms,wakes:this.recentWakes.slice()})
      }
    }
    this.firstMarginMs??=margin
    this.minMarginMs=Math.min(this.minMarginMs??margin,margin)
  }
  // Sample one origin per step for transport, all MIDI clock pulses, notes
  // and tone CCs together. Slew small corrections to avoid injecting audio
  // quantum jitter into every step. Re-anchor after suspension or clock jumps.
  stamp(when,now,ms=performance.now()){
    const origin=ms-now*1000
    const delta=origin-this.origin
    if(this.origin===null||Math.abs(delta)>30)this.origin=origin
    else this.origin+=Math.max(-.25,Math.min(.25,delta/8))
    return Math.max(ms,this.origin+when*1000)
  }
  observeInput(time,now=performance.now()){
    const age=now-time
    if(!Number.isFinite(time)||time<0||age<0||age>10000)return
    if(this.delivery.length===128)this.delivery.shift()
    this.delivery.push(age)
  }
  report(ctx){
    const ms=seconds=>Number.isFinite(seconds)&&seconds>=0?(1000*seconds).toFixed(1)+' ms':'n/a'
    const label=this.mode[0].toUpperCase()+this.mode.slice(1)
    const rows=[label+' · '+Math.round(this.horizon*1000)+' ms lookahead'+(this.horizon>this.settings.ahead?' (temporary)':'')]
    if(ctx)rows.push(ctx.sampleRate+' Hz','Browser base '+ms(ctx.baseLatency),'Output estimate '+ms(ctx.outputLatency))
    else rows.push('Start playback for audio estimates')
    if(this.startLead!==null)rows.push(ms(this.startLead)+' start lead')
    if(this.quickChord)rows.push('Prepared chord · steady audio clock')
    if(this.liveEarlyReads)rows.push('Live · '+this.liveEarlyReads+' chords read early after delays')
    if(this.openingReads||this.rollReads||this.fourthReads)rows.push('Early reads · opening '+this.openingReads+
      ' · fourth scene step '+this.fourthReads+' · dense roll '+this.rollReads)
    if(this.sceneReads)rows.push(this.sceneReads+' busy steps protected after scene changes · '+this.sceneDeferrals+' edits deferred on those steps')
    if(this.extraReads)rows.push(this.extraReads+' extra steps after long callbacks')
    if(this.lastStartup)rows.push('Clock wait '+this.lastStartup.waitMs+' ms ('+this.lastStartup.policy+')')
    if(this.steps)rows.push(this.late+'/'+this.steps+' late steps'+(this.late?' · worst '+this.worstMs.toFixed(1)+' ms':''),
      this.restarts+' re-timings')
    const e=this.restartEvents.at(-1)
    if(e)rows.push('Last restart at step '+e.step+(e.gapMs==null?'':' · wake gap '+e.gapMs+' ms')+
      ' · '+e.lateMs+' ms late · shifted '+e.shiftMs+' ms · queue now '+ms(this.gridOffset)+' behind original grid')
    const wake=this.restartWakes[this.restartEvents.length-1]?.at(-1)
    if(wake)rows.push('At wake · '+wake.depth+' future steps · '+wake.windowMs+' ms lookahead · '+wake.marginMs+' ms to step '+wake.nextStep)
    if(this.recovery)rows.push('Live restart shift '+ms(this.recovery.shift)+
      ' · '+ms(this.recovery.remaining)+' left to recover in the queue')
    if(this.restReads)rows.push('Early steps after a rest warning · '+this.restReads)
    if(this.voices)rows.push(this.lateVoices+'/'+this.voices+' late voice setups',
      'Minimum margin '+this.minMarginMs.toFixed(1)+' ms')
    const miss=this.lateHistory[0]
    if(miss)rows.push('First late voices at step '+miss.step+' · '+miss.voices+' late · '+miss.minimumMs+' ms minimum margin')
    if(this.earlyChordSteps)rows.push(this.earlyChordSteps+' opening chords protected at 208 ms')
    if(this.restCoverSteps)rows.push(this.restCoverSteps+' rests read early after a Live warning')
    if(this.fillSteps)rows.push(this.fillSteps+' dense fills with 400 ms lookahead')
    if(this.tailSteps)rows.push(this.tailSteps+' steps after paired rolls with 512 ms lookahead')
    const opening=this.openingStep
    if(opening?.voices)rows.push('Opening step',opening.late+'/'+opening.voices+' late',
      'minimum '+opening.minimumMs.toFixed(1)+' ms')
    if(opening?.voices>1)rows.push('Setup margins · first '+opening.firstMs.toFixed(1)+
      ' ms · last '+opening.lastMs.toFixed(1)+' ms')
    const restart=opening?.restart
    if(restart)rows.push('Opening restart · source '+restart.startMs+' ms · stop '+restart.stopMs+
      ' ms on audio clock · '+restart.action)
    if(this.gaps.length){
      rows.push('Timer gap p95 '+this.p95GapMs.toFixed(1)+' ms · max '+this.maxGapMs.toFixed(1)+' ms')
      if(this.mode!=='stage')rows.push(this.wakeGuards+' Live extensions')
    }
    if(this.pressureGuards)rows.push(this.pressureGuards+' extensions to 112 ms')
    if(this.denseGuards)rows.push(this.denseGuards+' dense extensions to 208 ms')
    if(this.previewGuards)rows.push(this.previewGuards+' early roll extensions to 208 ms')
    if(this.rollPairGuards)rows.push(this.rollPairGuards+' steps protected after paired rolls up to 288 ms')
    if(this.chordGuards)rows.push(this.chordGuards+' busy chords protected after paired rolls at 208 ms')
    if(this.followGuards)rows.push(this.followGuards+' steps protected after dense starts at 75 ms')
    if(this.burstGuards)rows.push(this.burstGuards+' repeated-gap extensions to 208 ms')
    if(this.batchReads)rows.push(this.batchReads+' early reads after expensive local groups')
    if(this.sustainedGuards)rows.push(this.sustainedGuards+' busy steps protected up to 400 ms')
    if(this.setupGuards)rows.push(this.setupGuards+' steps protected after slow voice setup')
    if(this.rollCoverSteps)rows.push(this.rollCoverSteps+' busy steps protected after costly rolls')
    if(this.clockCoverSteps)rows.push(this.clockCoverSteps+' steps protected after repeated audio clock losses')
    if(this.gapCoverSteps)rows.push(this.gapCoverSteps+' steps protected after repeated timer delays')
    if(this.fastLossSteps)rows.push(this.fastLossSteps+' steps with 448 ms clock protection')
    if(this.extraRollSteps)rows.push(this.extraRollSteps+' rolls with 432 ms protection')
    if(this.clockRatio!==null)rows.push('Audio clock '+(100*this.clockRatio).toFixed(1)+'% of elapsed time'+
      (Math.abs(this.clockRun)>=2?' · Persistent clock drift. Check the output device.':''))
    if(this.clockBalance){
      const {lagMs,elapsedMs}=this.clockBalance
      rows.push('Audio clock '+Math.abs(lagMs).toFixed(1)+' ms '+(lagMs<0?'ahead of':'behind')+
        ' wall time over '+(elapsedMs/1000).toFixed(1)+' s'+
        (Math.abs(lagMs)>=125?' · Check Audio buffer while stopped.':''))
    }
    for(const key of ['flat','advancing']){
      const w=this.pollWindows[key]
      if(w&&w.peak.gapMs>=24){
        const pair=s=>s.gapMs.toFixed(1)+'/'+s.audioMs.toFixed(1)
        rows.push('Longest '+key+' poll · elapsed/audio ms · '+
          [...w.before.map(pair),'['+pair(w.peak)+']',...w.after.map(pair)].join(' → '))
      }
    }
    if(this.clockGuards)rows.push(this.clockGuards+' busy steps protected during clock drift')
    if(this.longestWake?.nextStep!=null)
      rows.push('After longest gap · '+this.longestWake.marginMs.toFixed(1)+' ms to next step')
    if(this.delivery.length){
      const a=[...this.delivery].sort((x,y)=>x-y)
      rows.push('MIDI note to handler p95 '+a[Math.ceil(a.length*.95)-1].toFixed(1)+' ms ('+a.length+')')
    }
    return rows.join(' · ')
  }
}
