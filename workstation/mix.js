// Shared real-time / offline stereo graph. No microphone or hardware access.
'use strict'
globalThis.StudioMix = class StudioMix {
  // Identical for every sample rate. Keep the 2,049 curve evaluations
  // outside the path between a cold Play and the first scheduled note.
  static driveShape=Float32Array.from({length:2049},(_,i)=>Math.tanh((i/1024-1)*3)*.64)
  constructor(ctx,p,offline=false,maxDelay=2){
    this.ctx=ctx
    this.offline=offline
    this.voices=new Voices(ctx)
    this.master=ctx.createGain()
    this.delay=ctx.createDelay(maxDelay)
    this.feedback=ctx.createGain()
    this.wet=ctx.createGain()
    this.saturate=ctx.createWaveShaper()
    this.drive=ctx.createGain()
    this.clean=ctx.createGain()
    this.sum=ctx.createGain()
    this.saturate.curve=StudioMix.driveShape
    this.sum.connect(this.clean).connect(this.master)
    this.sum.connect(this.saturate).connect(this.drive).connect(this.master)
    this.delay.connect(this.feedback).connect(this.delay)
    this.delay.connect(this.wet).connect(this.sum)
    this.parts=p.mix.map(()=>{
      const input=ctx.createGain(),pan=ctx.createStereoPanner(),send=ctx.createGain()
      input.connect(pan).connect(this.sum)
      pan.connect(send).connect(this.delay)
      return {input,pan,send}
    })
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-6;limiter.knee.value=3;limiter.ratio.value=12
    limiter.attack.value=.002;limiter.release.value=.16
    this.master.connect(limiter)
    this.output=limiter
    this.targets=new Map()
    this.update(p,true)
  }
  update(p,initial=false){
    const set=(a,x)=>{
      // One slider or incoming clock adjustment should not queue another
      // envelope on every bus. Delay time also follows the transport map.
      if(a!==this.delay.delayTime){
        if(!initial&&this.targets.get(a)===x)return
        this.targets.set(a,x)
      }
      if(initial)a.value=x
      else a.setTargetAtTime(x,this.ctx.currentTime,.008)
    }
    const d=p.fx.drive/100
    set(this.clean.gain,1-d);set(this.drive.gain,d)
    set(this.wet.gain,p.fx.delay/100)
    set(this.feedback.gain,p.fx.feedback*.007)
    set(this.delay.delayTime,Score.duration(p)*3)
    set(this.master.gain,p.master/100)
    this.parts.forEach(({input,pan,send},i)=>{
      set(input.gain,Score.audible(p,i)?p.mix[i].level/100:0)
      set(pan.pan,p.mix[i].pan/100)
      set(send.gain,p.mix[i].send/100)
    })
  }
  hit(p,i,event,start,mix,elapsed=t=>t*Score.duration(p)/24,origin,opening){
    const offset=elapsed(event.offset)
    return this.voices.hit(this.parts[i].input,start+offset,elapsed(event.offset+event.gate)-offset,event.note,
      event.velocity,Score.tracks[i].type,{...mix,cutoff:event.cutoff??mix.cutoff,slideFrom:event.slideFrom??undefined,origin,
        motion:event.motion?.map(point=>({...point,time:elapsed(event.offset+point.tick)-offset})),
        retune:event.retune?.map(r=>({time:elapsed(event.offset+r.tick)-offset,note:r.note})),
        opening:event.offset===0?opening:undefined})
  }
  static editWindow(score,parts,elapsed,remaining){
    return {score,elapsed,remaining,linked:score.linked,lengths:parts.map(l=>l.length),occupied:new Set()}
  }
  editQueued(p,frames,scene,i,n,add,origin,{replace=false,blocked=false,onRead,onFirst}={}){
    const lane=p.scenes[scene][i]
    if(SoloParts.enabled(p)&&SoloTransport.owns(p,i))return 'unchanged'
    if(n>=lane.length)return 'outside'
    if(replace&&(origin==null||!add||i!==3&&i<12))blocked=true
    // A tie or slide depends on an adjacent voice whose envelope may have
    // already been built. Let the normal scheduler handle those transitions.
    const cell=lane.steps[n],next=lane.steps[(n+1)%lane.length]
    if(add&&(cell.tie||next.tie||cell.slide||next.slide))blocked=true
    // A scene cut already scheduled on the mixer cannot trim a new voice.
    // Only insert in the final run of this scene, earliest due step first.
    let first=frames.length
    while(first&&frames[first-1].scene===scene)first--
    // Report the earliest pending occurrence. A later repetition in the same
    // queue may still accept an edit that missed the upcoming beat.
    let outcome,firstPending
    for(let k=0;k<frames.length;k++){
      const {scene:target,when,position,edit}=frames[k]
      if(target!==scene)continue
      const pos=Score.timeAt(p,i,position)
      if(pos===null||pos%lane.length!==n)continue
      if(add&&when<=this.ctx.currentTime)continue
      firstPending??=frames[k]
      if(k<first||blocked||!edit||edit.score!==p||edit.linked!==p.linked||edit.lengths[i]!==lane.length){
        outcome??='unchanged'
        continue
      }
      if(!add){edit.occupied.delete(i);continue}
      const occupied=edit.occupied.has(i)
      if((occupied&&!replace)||this.ctx.state!=='running'){outcome??='unchanged';continue}
      if(when<=this.ctx.currentTime+.006){outcome??='late';continue}
      const events=Score.playEvents(p,scene,i,pos,pos+edit.remaining)
      if(occupied){
        // An origin can recur several times in one queue. Only replace
        // this occurrence, including its offset chord or later roll hits.
        // A roll already underway keeps every pulse, even future ones.
        const until=frames[k+1]?.when??when+edit.elapsed(24)
        const now=this.ctx.currentTime
        if(when<=now+.006){outcome??='late';continue}
        for(const note of this.voices.live)
          if(note.origin===origin&&note.t>=when&&note.t<until)this.voices.discard(note,now)
        // A new Beats pass condition can deliberately leave this slot empty.
        edit.occupied.delete(i)
      }
      // A later repetition can take the edit even when the first one was
      // protected. Report only accepted reads, including a conditional rest.
      onRead?.(frames[k],events.length)
      if(!events.length){outcome??='rest';continue}
      // Each frame admits at most one batch per part. No transport advance,
      // automation, metronome tick, MIDI send or replay of the other parts.
      edit.occupied.add(i)
      const mix=Score.params(p,scene,i,pos)
      for(const event of events)this.hit(p,i,event,when,mix,edit.elapsed,origin)
      outcome??='queued'
    }
    if(add&&(outcome==='late'||outcome==='unchanged'))onFirst?.(firstPending)
    return outcome
  }
  static editFeedback(p,frames,shown,now,scene,i,n,outcome){
    return StudioMix.editDecision(p,frames,shown,now,scene,i,n,outcome).text
  }
  static editDecision(p,frames,shown,now,scene,i,n,outcome){
    // Paint can be one or more steps behind the audio clock. A step that
    // started before the click may still be waiting to move into shown.
    let head=shown
    for(const frame of frames){
      if(frame.when>now)break
      head=frame
    }
    // Playback can be in B while the grid still shows A, or a short A/B/A
    // chain can fit in one queue. Only include frames the scheduler has read.
    let route=head?Score.letters[head.scene]:''
    for(const frame of frames)if(frame.when>now)
      route=StudioEditHistory.transition(route,frame.scene)
    const away=route.length>1||route.length===1&&route!==Score.letters[scene]
    // Copy scalar coordinates only. Frames can reference a whole earlier score.
    const decision=(text,deferred=false,watch=false)=>({scene,part:i,step:n,text,deferred,
      bar:head?.bar??null,beat:head?.step??null,...(watch||deferred?{route}:{}),
      ...(watch?{awaiting:true}:{})})
    if(n>=p.scenes[scene][i].length)return decision('In pattern · outside loop')
    if(outcome==='off')return decision('In pattern · step off')
    if(outcome==='midi')return decision('In pattern · MIDI queue unchanged',true)
    if(outcome==='removed')return decision('Removed pending hits')
    if(outcome==='late')return decision('Next loop · too close to beat',true)
    if(outcome==='unchanged')return decision('Next loop · queued step unchanged',true)
    const pos=head?.scene===scene?Score.timeAt(p,i,head.position):null
    const passed=pos!==null&&n<=pos%p.scenes[scene][i].length
    if(outcome==='queued')return away?decision('Queued for scene return',true):
      passed?decision('Queued for next loop',true):decision('Queued')
    if(outcome==='rest')return decision('Queued rest · pass condition',away)
    if(away)return decision('Waiting for scene return',true)
    return passed?decision('Next loop · step passed',true):decision('In pattern · on next read',false,true)
  }
  static bars(p){return p.chaining?p.chain.length:1}
  // A shared transport from the beginning preserves independent loop phases,
  // conditional hits, and A/B handoffs when a range begins mid-arrangement.
  static timeline(p,from,to,map=Score.timeline(p,from,to)){
    const {steps}=map
    // Only a change of scene cuts previous voices. A repeated bar keeps ringing.
    let cut=null
    for(let i=steps.length-1;i>=0;i--){
      if(i+1<steps.length && steps[i+1].scene!==steps[i].scene)cut=i+1
      steps[i].cut=cut
    }
    return steps
  }

  // Render the attacks in just one block. Effects, compressor and master are
  // deliberately absent, so stereo tails from different blocks can be added.
  static async dryBlock(p,steps,tracks,begin,end,frame,rate,signal,secondsAt,solo=null,rack=null,bar=1){
    const pending=[]
    // Align the offline render quantum to the full song. A fresh context
    // otherwise samples filter automation at a different phase after a cut.
    const pad=frame(begin)%128
    const origin=frame(begin)-pad
    let length=0
    for(let j=begin;j<end;j++){
      const {scene,position,cut}=steps[j]
      for(const i of tracks){
        if(!Score.audible(p,i)||!p.mix[i].level||solo&&SoloTransport.owns(p,i))continue
        const n=Score.timeAt(p,i,position)
        if(n===null)continue
        const part=p.scenes[scene][i]
        const events=Score.playEvents(p,scene,i,n,n+steps.length-j,{chase:j===0})
        for(const e of events){
          const start=frame(j,e.offset)-origin
          const stop=cut===null?null:frame(cut)-origin
          // One second beyond the gate covers all existing voice envelopes,
          // including the pitched Kick. A long tie can span several blocks.
          const t=j*24+e.offset
          const gate=secondsAt(t+e.gate)-secondsAt(t)
          const last=start+Math.ceil((gate+1)*rate)
          length=Math.max(length,Math.min(last,stop??Infinity))
          const retune=e.retune?.map(r=>({time:secondsAt(t+r.tick)-secondsAt(t),note:r.note}))
          const motion=e.motion?.map(point=>({...point,time:secondsAt(t+point.tick)-secondsAt(t)}))
          pending.push({i,e,start,stop,gate,mix:Score.params(p,scene,i,n),retune,motion})
        }
      }
    }
    const layers=rack&&tracks.filter(i=>rack.buses.has(i)&&Score.audible(p,i)&&p.mix[i].level)
    if(layers?.length)length=Math.max(length,frame(end)-origin)
    if(solo)length=Math.max(length,frame(end)-origin+(end===steps.length?rate:0))
    if(!length)return null
    if(typeof OfflineAudioContext==='undefined')throw Error('Stem export needs offline Web Audio support.')
    const ctx=new OfflineAudioContext(2,length,rate)
    const voices=new Voices(ctx), inputs=new Map()
    for(const [k,{i,e,start,stop,gate,mix,retune,motion}] of pending.entries()){
      if(k && k%64===0){
        // Let transport timers and the Cancel control run during dense fills.
        await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
        if(signal?.aborted)throw new DOMException('Stem export cancelled.','AbortError')
      }
      if(!inputs.has(i)){
        const input=ctx.createGain(),pan=ctx.createStereoPanner()
        input.gain.value=mix.level/100
        pan.pan.value=mix.pan/100
        input.connect(pan).connect(ctx.destination)
        inputs.set(i,input)
      }
      // Keep floating division from rounding an exact attack up by one sample.
      voices.hit(inputs.get(i),Math.max(0,start-1e-5)/rate,gate,e.note,e.velocity,Score.tracks[i].type,
        {...mix,cutoff:e.cutoff??mix.cutoff,slideFrom:e.slideFrom??undefined,retune,motion})
      if(stop!==null && stop!==pending[k+1]?.stop)voices.stop(stop/rate)
    }
    if(solo){
      for(const i of tracks)if(SoloTransport.owns(p,i)&&Score.audible(p,i)&&p.mix[i].level){
        const input=ctx.createGain(),pan=ctx.createStereoPanner()
        input.gain.value=p.mix[i].level/100;pan.pan.value=p.mix[i].pan/100
        input.connect(pan).connect(ctx.destination);inputs.set(i,input)
      }
      for(let j=begin;j<end;j++){
        if(signal?.aborted)throw new DOMException('Stem export cancelled.','AbortError')
        if(j%8===0)await (globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0)))
        const base=secondsAt(j*24)
        solo.offline(ctx,p,steps[j],base-origin/rate,t=>secondsAt(j*24+t)-base,i=>inputs.get(i),j===steps.length-1)
      }
    }
    if(layers?.length){
      for(const i of layers)if(!inputs.has(i)){
        const input=ctx.createGain(),pan=ctx.createStereoPanner()
        input.gain.value=p.mix[i].level/100;pan.pan.value=p.mix[i].pan/100
        input.connect(pan).connect(ctx.destination);inputs.set(i,input)
      }
      rack.range(ctx,i=>inputs.get(i),bar,frame(begin)/rate,(frame(end)-frame(begin))/rate,pad/rate)
    }
    const audio=await ctx.startRendering()
    return {getChannelData:ch=>audio.getChannelData(ch).subarray(pad)}
  }
  // Render preceding bars through the same graph, then remove those frames.
  // Export duration, cues and beat grids remain local to the chosen range.
  static leadStart(from,leadIn=0){
    if(leadIn==='all')return 1
    if(![0,1,2,4].includes(leadIn))throw Error('Choose a supported lead-in.')
    return Math.max(1,from-leadIn)
  }
  static async render(p,group,from,to,{leadIn=0}={}){
    if(typeof OfflineAudioContext==='undefined')throw Error('WAV export needs offline Web Audio support.')
    const range=Score.timeline(p,from,to),start=StudioMix.leadStart(from,leadIn),rate=44100
    const map=start===from?range:Score.timeline(p,start,to)
    const {seconds:duration,steps,secondsAt,events}=map
    if(duration>120+1e-9)throw Error('Render up to 120 seconds including lead-in. Shorten the range or lead-in.')
    const skip=Math.round(secondsAt(map.bars[from-start].tick)*rate)
    const keep=Math.ceil((range.seconds+2)*rate)
    if(group!==-1&&!Score.groups[group])throw Error('Choose an instrument.')
    // Settle the dynamics compressor before the first attack. Trim the silent
    // lead from the returned PCM so time zero and the requested length stay put.
    const lead=128*128
    const ctx=new OfflineAudioContext(2,skip+keep+lead,rate)
    const graph=new StudioMix(ctx,p,true)
    graph.output.connect(ctx.destination)
    for(const e of events)if(e.us)
      graph.delay.delayTime.setValueAtTime(e.us*3/4000000,lead/rate+secondsAt(e.tick))
    if(p.rackClips){
      const rack=await RackClips.prepare(ctx,p,{group})
      rack.range(ctx,i=>graph.parts[i].input,start,0,duration,lead/rate)
    }
    let barScene,attacks=0
    for(const [j,c] of steps.entries()){
        const base=secondsAt(j*24),when=lead/rate+base
        const elapsed=t=>secondsAt(j*24+t)-base
        if(barScene!==undefined && barScene!==c.scene)graph.voices.stop(when)
        barScene=c.scene
        if(SoloParts.enabled(p)){
          SoloTransport.step(graph,p,c,when,elapsed,j===0,group,j===steps.length-1)
          if(j%8===7)await (globalThis.scheduler?.yield?.()??new Promise(r=>setTimeout(r,0)))
        }
        for(const [i,l] of p.scenes[c.scene].entries()){
          if(SoloParts.enabled(p)&&SoloTransport.owns(p,i))continue
          if((group!==-1&&Score.tracks[i].group!==group)||!Score.audible(p,i))continue
          const pos=Score.timeAt(p,i,c.position)
          if(pos===null)continue
          const m=Score.params(p,c.scene,i,pos)
          for(const hit of Score.playEvents(p,c.scene,i,pos,Infinity,{chase:j===0})){
            if(++attacks>16000)throw Error('Too many voices in one render. Use a shorter range.')
            graph.hit(p,i,hit,when,m,elapsed)
          }
        }
    }
    graph.voices.stop(lead/rate+duration)
    const buffer=await ctx.startRendering()
    const pcm=new Int16Array(keep*2)
    for(let ch=0;ch<2;ch++){
      const samples=buffer.getChannelData(ch).subarray(lead+skip)
      for(let i=0;i<samples.length;i++)pcm[i*2+ch]=Math.round(32767*Math.max(-1,Math.min(1,samples[i])))
    }
    return TakeRecorder.wav(rate,[pcm])
  }
}

// One bounded log per open score. Never retain a voice, a frame or a project.
globalThis.StudioEditHistory=class StudioEditHistory {
  constructor(){this.clear()}
  static transition(route,scene){
    const letter=Score.letters[scene]
    if(route.endsWith(letter))return route
    return (route.length<6?route:'…'+route.slice(-4))+letter
  }
  clear(){
    this.entries=[];this.serial=0;this.deferred=0
    this.pending=new Map()
    this.reads=new Map()
    this.dirty=this.promoted=false
  }
  // One reusable record per scene/part/cell. Step numbers are local to
  // the lane. A short loop can already have several future steps queued.
  static address(scene,i,n){return (scene*Score.tracks.length+i)*16+n}
  markRead(cursor,i,n,at,when){
    const key=StudioEditHistory.address(cursor.scene,i,n)
    let reading=this.reads.get(key)
    if(!reading){reading={};this.reads.set(key,reading)}
    reading.bar=cursor.bar;reading.step=cursor.step
    reading.at=at;reading.when=when
  }
  previous(scene,i,n,at){
    const r=this.reads.get(StudioEditHistory.address(scene,i,n))
    if(!r||at<r.at)return null
    const ms=dt=>Math.round(dt*10000)/10
    return {bar:r.bar,step:r.step,ageMs:ms(at-r.at),leadMs:ms(r.when-at)}
  }
  finish(entry,visit){
    this.pending.delete(entry)
    if(!entry.deferred)return
    entry.visit=visit
    this.dirty=true
  }
  end(reason){
    for(const entry of this.pending.keys())this.finish(entry,reason)
    this.reads.clear()
  }
  add({awaiting,...decision},action,cell,prepared){
    const entry={...decision,action,number:++this.serial}
    for(const prior of this.pending.keys()){
      if(prior.scene===entry.scene&&prior.part===entry.part&&prior.step===entry.step)
        this.finish(prior,'Edited again before read')
    }
    this.entries.unshift(entry)
    if(entry.deferred){
      this.deferred++
      entry.visit=prepared??'Waiting for read'
    }
    // An ordinary next-read edit can become deferred when a scene cuts
    // across a lane. Until then it stays out of the deferred filter.
    if(!prepared&&(entry.deferred||awaiting))
      this.pending.set(entry,JSON.stringify(cell))
    if(this.entries.length>32){
      const oldest=this.entries.pop()
      if(oldest.deferred)this.deferred--
      this.pending.delete(oldest)
    }
    return entry
  }
  enterScene(scene){
    for(const entry of this.pending.keys()){
      const route=StudioEditHistory.transition(entry.route??'',scene)
      if(route===entry.route)continue
      entry.route=route
      if(!entry.deferred&&entry.scene!==scene){
        entry.deferred=this.promoted=true
        entry.visit='Waiting for read'
        this.deferred++
      }
      if(entry.deferred)this.dirty=true
    }
  }
  // Use the scheduler's actual lane position and events. Do not predict
  // visits from song bars, replay attacks or ask a MIDI port what it sent.
  read(cursor,i,lane,n,attacks,at,when){
    if(Number.isFinite(at))this.markRead(cursor,i,n%lane.length,at,when)
    if(!this.pending.size)return
    for(const entry of this.pending.keys()){
      if(entry.scene!==cursor.scene||entry.part!==i||entry.step!==n%lane.length)continue
      if(!entry.deferred){this.pending.delete(entry);continue}
      const cell=lane.steps[entry.step]
      this.finish(entry,{bar:cursor.bar,step:cursor.step,attacks,
        active:Score.active(cell,i),changed:JSON.stringify(cell)!==this.pending.get(entry)})
    }
  }
}
