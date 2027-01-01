// A separate software transport for set-list rehearsal. It owns no MIDI
// devices, never writes the active draft and does not keep a recording.
'use strict'
globalThis.StudioShow=(()=>{
  const round=n=>Math.round(n*1000)/1000
  function plan(scores,passes=1,lengths){
    if(!Array.isArray(scores)||!scores.length||scores.length>32||![1,2].includes(passes))
      throw Error('Choose a set with 1–32 songs and one or two passes.')
    lengths??=[scores.length]
    if(!Array.isArray(lengths)||!lengths.length||lengths.length>4||
       !lengths.every(n=>Number.isInteger(n)&&n>0)||lengths.reduce((a,b)=>a+b,0)!==scores.length)
      throw Error('Choose up to four sets with 32 songs in total.')
    const positions=lengths.flatMap((n,i)=>Array.from({length:n},(_,j)=>({set:i+1,localSong:j+1})))
    const songs=scores.map((original,i)=>{
      const score=Score.clone(original),map=Score.timeline(score)
      const remaining=[]
      for(let k=map.steps.length-1;k>=0;k--)
        remaining[k]=map.steps[k].scene===map.steps[k+1]?.scene?remaining[k+1]+1:1
      return {score,map,remaining,...positions[i]}
    })
    const order=[],markers=[]
    let seconds=0
    for(let pass=1;pass<=passes;pass++)for(const [index,song] of songs.entries()){
      const item={...song,pass,song:index+1,start:seconds,cues:new Map()}
      for(const bar of song.map.bars){
        const marker={id:markers.length+1,pass,song:index+1,...positions[index],bar:bar.bar,scene:Score.letters[bar.scene],
          seconds:seconds+song.map.secondsAt(bar.tick)}
        markers.push(marker)
        item.cues.set(bar.tick,marker)
      }
      order.push(item)
      seconds+=song.map.seconds
    }
    return {order,markers,seconds,sets:lengths.length}
  }
  function countMarkers(expected,ids){
    const seen=new Set()
    let duplicates=0,unexpected=0
    for(const id of ids){
      if(!Number.isInteger(id)||id<1||id>expected)unexpected++
      else if(seen.has(id))duplicates++
      else seen.add(id)
    }
    return {missing:expected-seen.size,duplicates,unexpected,
      ordered:ids.length===expected&&ids.every((id,i)=>id===i+1)}
  }
  // The marker has its own mono input. The second input receives the mix
  // to keep the entire graph rendering, even with monitoring off.
  function processor(){
    class ShowMeter extends AudioWorkletProcessor{
      process([marker,mix]){
        const data=marker[0]
        if(data)for(let i=0;i<data.length;i++)if(data[i]>.0000001)
          this.port.postMessage([Math.round(data[i]*65536),currentFrame+i])
        if(!this.active&&mix[0]?.some(x=>Math.abs(x)>.000001)){
          this.active=true
          this.port.postMessage('signal')
        }
        return true
      }
    }
    registerProcessor('studio-show-meter',ShowMeter)
  }
  function markerPulse(ctx,id){
    // A source can acquire its audio data on assignment. Fill the sample
    // first so the worklet sees the same marker in Firefox and Chromium.
    const pulse=ctx.createBufferSource()
    const buffer=ctx.createBuffer(1,1,ctx.sampleRate)
    buffer.getChannelData(0)[0]=id/65536
    pulse.buffer=buffer
    return pulse
  }
  function session(scores,{passes=1,lengths,monitor=false,progress=()=>{},exercise=false,prepare=true}={}){
    const show=plan(scores,passes,lengths),ctx=new AudioContext({latencyHint:'interactive'})
    const master=ctx.createGain(),mix=ctx.createGain()
    master.gain.value=monitor ? .65 : 0
    mix.connect(master).connect(ctx.destination)
    const report={format:'studio-show/1',songs:scores.length,sets:show.sets,passes,seconds:round(show.seconds),
      prepared:prepare,boundaryEdits:0,boundaryPauses:[],openingSteps:0,
      rate:ctx.sampleRate,steps:0,changes:0,voices:0,lateVoices:0,controllers:0,edits:0,
      pauses:0,interruptions:0,maxGapMs:0,retimed:0,shiftMs:0,signal:false,markers:[],expected:show.markers.length}
    const received=[],sources=new Set()
    let stopped=false,paused=false,meter,started=false,origin,shift=0,prior,previousAudio,lastMovement
    let current,index=0,step=0,graph,bus,automation,ports,previousScene,finished=false
    let abort,startDeadline,expectedEdit
    const cancelled=new Promise(resolve=>{abort=resolve})
    const stop=()=>{
      if(stopped)return
      stopped=true
      clearTimeout(startDeadline)
      master.gain.value=0
      abort()
      meter?.port.close()
      ctx.close().catch(()=>{})
    }
    const pause=async()=>{
      if(stopped||paused||ctx.state!=='running')return
      paused=true
      try{await ctx.suspend();report.pauses++}
      catch(e){paused=false;throw e}
    }
    const resume=async()=>{
      if(stopped)return
      await ctx.resume()
      paused=false
      lastMovement=performance.now()
      prior=undefined
    }
    function launch(item,at){
      current=item
      graph=new StudioMix(ctx,item.score)
      bus=ctx.createGain()
      graph.output.connect(bus).connect(mix)
      const end=at+item.map.seconds
      if(exercise){
        // Replace the existing point on the incoming song. The sink must
        // observe the new value at exactly this downbeat, including a set join.
        CCAutomation.put(item.score,1,74,0,91)
        expectedEdit={at:at*1000,value:91}
      }
      bus.gain.setValueAtTime(1,at)
      // A local sink handles the exact Studio controller playback path.
      // Controller values and pitches are never copied into the report.
      ports={output:true,controls:true,cc:new Map(),channels:Array.from({length:14},(_,i)=>i+1),
        send(bytes,stamp){
          if(!(Number.isFinite(stamp)&&bytes[0]>>4===11))throw Error('Invalid show controller event.')
          if(expectedEdit&&bytes[0]===176&&bytes[1]===74&&bytes[2]===expectedEdit.value&&
             Math.abs(stamp-expectedEdit.at)<.001){
            expectedEdit=null
            report.boundaryEdits++
          }
          report.controllers++
          return true
        }}
      automation=new CCAutomation.Playback()
      previousScene=null
      progress({state:'queued',pass:item.pass,song:item.song,until:end})
    }
    function read(at){
      const {score:p,map,remaining,cues}=current
      const tick=step*24,c=map.steps[step],base=map.secondsAt(tick),elapsed=n=>map.secondsAt(tick+n)-base
      if(previousScene!==null&&previousScene!==c.scene){
        report.changes++;graph.voices.stop(at)
        if(exercise&&cues.has(tick)){
          CCAutomation.put(p,1,74,tick*1000,92)
          expectedEdit={at:at*1000,value:92}
        }
      }
      previousScene=c.scene
      if(cues.has(tick)){
        const mark=cues.get(tick)
        mark.frame=Math.round(at*ctx.sampleRate)
        const pulse=markerPulse(ctx,mark.id)
        pulse.connect(meter,0,0)
        sources.add(pulse)
        pulse.onended=()=>sources.delete(pulse)
        pulse.start(at)
      }
      graph.delay.delayTime.setValueAtTime(map.tempoAt(tick)*3/4000000,at)
      for(const e of map.events){
        if(e.tick>=tick+24)break
        if(e.us&&e.tick>tick)graph.delay.delayTime.setValueAtTime(e.us*3/4000000,at+elapsed(e.tick-tick))
      }
      // The load study edits a future controller point on its private score.
      if(exercise&&step===2){
        CCAutomation.put(p,1,74,96000,42+current.pass)
        report.edits++
      }
      automation.step(p,ports,tick,at*1000,elapsed,map.ticks,c)
      current.rack?.step(graph,tick,at,elapsed(24))
      if(SoloParts.enabled(p))SoloTransport.step(graph,p,c,at,elapsed,!step)
      if(expectedEdit)throw Error('Missing controller edit at transition.')
      for(let i=0;i<p.mix.length;i++){
        if(!Score.audible(p,i))continue
        const n=Score.timeAt(p,i,c.position)
        if(n===null)continue
        const events=Score.playEvents(p,c.scene,i,n,n+remaining[step],{chase:!step})
        if(!events.length)continue
        const mix=Score.params(p,c.scene,i,n)
        for(const event of events){
          if(!SoloParts.enabled(p)||!SoloTransport.owns(p,i))graph.hit(p,i,event,at,mix,elapsed)
          if(at+elapsed(event.offset)<ctx.currentTime)report.lateVoices++
          report.voices++
        }
      }
      report.steps++
      if(++step===map.steps.length){
        const end=at+elapsed(24)
        graph.voices.stop(end)
        bus.gain.setValueAtTime(0,end)
        // Retire old delays once the boundary has actually sounded.
        retiring.push({end,bus,graph})
        step=0;current=null;index++
        finished=index===show.order.length
      }
    }
    const retiring=[]
    async function run(){
      if(started)throw Error('Start a new rehearsal.')
      started=true
      try{
        if(!ctx.audioWorklet)throw Error('Use a browser with Web Audio worklets on HTTPS or a local file.')
        const url='data:text/javascript;charset=utf-8,'+encodeURIComponent('('+processor.toString()+')()')
        const timeout=new Promise((_,reject)=>{
          startDeadline=setTimeout(()=>reject(Error('Audio did not start. Check the output and try again.')),10000)
        })
        await Promise.race([Promise.all([ctx.resume(),ctx.audioWorklet.addModule(url)]),cancelled,timeout])
        if(scores.some(p=>SoloParts.enabled(p)))await Promise.race([SoloTransport.prepare(ctx),cancelled,timeout])
        clearTimeout(startDeadline)
        if(stopped)return null
        if(scores.some(p=>p.rackClips)){
          const ready=new Map(),budget={left:1120}
          for(const item of show.order)if(item.score.rackClips){
            if(!ready.has(item.score))ready.set(item.score,await RackClips.prepare(ctx,item.score,{budget,cancel:()=>stopped}))
            item.rack=ready.get(item.score)
          }
        }
        meter=new AudioWorkletNode(ctx,'studio-show-meter',{numberOfInputs:2,numberOfOutputs:1,outputChannelCount:[1]})
        mix.connect(meter,0,1)
        meter.connect(ctx.destination)
        meter.port.onmessage=({data})=>{
          if(stopped)return
          if(data==='signal'){report.signal=true;return}
          const [id,frame]=data,mark=show.markers[id-1]
          received.push(id)
          if(!mark)return
          const entry={id,pass:mark.pass,set:mark.set,song:mark.song,localSong:mark.localSong,bar:mark.bar,scene:mark.scene,
            intendedMs:round(mark.seconds*1000),actualMs:round((frame/ctx.sampleRate-origin)*1000),
            // Distinguish the rendered frame from time spent waiting for a main-thread callback.
            wallMs:round(performance.now()-start),audioMs:round((ctx.currentTime-audioStart)*1000),
            renderedMs:round((frame/ctx.sampleRate-audioStart)*1000),
            shiftMs:round((mark.frame/ctx.sampleRate-origin-mark.seconds)*1000),
            errorFrames:frame-mark.frame}
          report.markers.push(entry)
          progress({state:'playing',...entry,total:report.expected})
        }
        const start=performance.now(),audioStart=ctx.currentTime
        lastMovement=start
        origin=ctx.currentTime+.18
        let interrupted=false
        // Exercise only a private copy. Suspend just before a queued change
        // within a song and again at the first change of set.
        const nextScene=show.markers.find((m,i)=>i&&m.song===show.markers[i-1].song&&m.scene!==show.markers[i-1].scene)
        const joins=exercise===true?[nextScene,show.markers.find(m=>m.set===2)].filter(Boolean).sort((a,b)=>a.id-b.id):[]
        while(!stopped){
          const wall=performance.now(),audio=ctx.currentTime
          if(paused||ctx.state!=='running'){
            if(!interrupted&&!paused){report.interruptions++;progress({state:'interrupted'});interrupted=true}
            prior=undefined
            lastMovement=wall
          }else{
            interrupted=false
            if(audio!==previousAudio)lastMovement=wall
            if(wall-lastMovement>6000)throw Error('The audio clock stopped. Try the show again.')
            previousAudio=audio
            if(prior!==undefined)report.maxGapMs=Math.max(report.maxGapMs,round(wall-prior))
            prior=wall
            while(retiring[0]?.end<audio){
              const old=retiring.shift()
              old.graph.solo?.close()
              old.bus.disconnect()
              old.graph.output.disconnect()
              old.graph.feedback.disconnect()
            }
            // Prepare farther ahead throughout the immutable show. Live edits use a separate scheduler.
            // The first downbeat has the same 180 ms lead in both modes.
            const opening=prepare&&audio<origin+1
            for(let n=0;!finished&&n<(opening?24:8);n++){
              const item=show.order[index]
              let at=origin+shift+item.start+item.map.secondsAt(step*24)
              if(at>ctx.currentTime+(opening ? .95 : prepare ? .48 : .23))break
              if(at<ctx.currentTime){
                const delta=ctx.currentTime+.08-at
                at+=delta;shift+=delta;report.retimed++
              }
              if(!current)launch(item,at)
              read(at)
            }
            if(!report.openingSteps)report.openingSteps=report.steps
            if(joins[0]?.frame!==undefined&&audio>=joins[0].frame/ctx.sampleRate-.05){
              const target=joins.shift()
              await pause()
              const held=ctx.currentTime
              await new Promise(r=>setTimeout(r,160))
              if(stopped)return null
              report.pauseAdvanceMs=round((ctx.currentTime-held)*1000)
              report.boundaryPauses.push({marker:target.id,offsetMs:round((held-target.frame/ctx.sampleRate)*1000),
                advanceMs:report.pauseAdvanceMs})
              await resume()
            }
            if(finished&&audio>=origin+shift+show.seconds+.12)break
          }
          await new Promise(r=>setTimeout(r,12))
        }
        if(stopped)return null
        report.shiftMs=round(shift*1000)
        report.elapsedMs=round(performance.now()-start)
        report.audioElapsedMs=round((ctx.currentTime-audioStart)*1000)
        Object.assign(report,countMarkers(report.expected,received))
        report.maxErrorFrames=report.markers.reduce((m,x)=>Math.max(m,Math.abs(x.errorFrames)),0)
        return report
      }finally{stop()}
    }
    return {run,pause,resume,stop,get paused(){return paused},get state(){return ctx.state}}
  }
  function fixture(){
    const scores=[StudioBenchmark.denseFixture(true),StudioBenchmark.fixture(true),StudioBenchmark.denseFixture(true)]
    scores[1].chain='AABBAABB'
    scores[2].chain='BAABAABB'
    for(const [i,song] of scores.entries()){
      song.name='Rehearsal '+(i+1)
      song.chain=song.chain.repeat(2)
      const map=Score.timeline(song)
      for(const {tick} of map.bars){
        CCAutomation.put(song,1,74,tick*1000,28+i)
        CCAutomation.put(song,1,74,tick*1000+12500,72)
      }
    }
    return scores
  }
  async function study(){
    const set=[...fixture(),...fixture().reverse(),...fixture()],before=JSON.stringify(set)
    const r=await session(set,{lengths:[3,3,3],exercise:true}).run()
    if(!r.ordered||r.expected!==144||!r.signal||r.edits!==9||r.pauses!==2||r.controllers!==297||
       r.boundaryEdits!==r.changes+r.songs||r.boundaryPauses.some(x=>x.advanceMs!==0)||
       JSON.stringify(set)!==before)throw Error('Incomplete show rehearsal '+JSON.stringify(r))
    return r
  }
  return {plan,session,fixture,study,markerPulse,countMarkers}
})()
