// Send one packet per sixteenth. AudioWorklet and offline renders consume
// the same sample positions. Only preset data and events cross the port.
'use strict'
globalThis.SoloTransport=(()=>{
  const P=globalThis.SoloPlayback,K=globalThis.KeysVoice,B=globalThis.BeatsVoice
  const D=globalThis.KickVoice||require('../kick/voice')
  const cache=new WeakMap(),modules=new WeakMap()
  const owns=(p,i)=>i===22?!!p.kickSolo:i===3?!!p.keysTake&&SoloParts.route(p,'keys').native:
    i>=12&&i<=21&&!!p.beatsTake&&SoloParts.route(p,'beats').native
  // Take timestamps are microseconds. Cache only immutable source events.
  // At a seek chase state, never a prior drum transient or delay buffer.
  function index(p){
    const t=p.keysTake||p.beatsTake
    const edits=p.soloCurves?.[SoloParts.kind(p)]
    if(cache.get(t)?.edits===edits&&cache.has(t))return cache.get(t).steps
    const {events,frames,bars,patch}=P.plan(p,1e6,false,false,true)
    const steps=Array.from({length:bars*16},()=>({events:[]}))
    const held=new Map()
    let sound=patch,muted=Array(10).fill(false)
    for(const e of events){
      const pos=e.frame*steps.length/frames
      if(pos>=steps.length)continue
      steps[Math.floor(pos)].events.push({...e,tick:(pos%1)*24})
    }
    for(const s of steps){
      s.sound=sound;s.muted=muted
      s.held=Array.from(held.values())
      for(const e of s.events){
        if(e.control!==undefined)sound={...sound,[e.control]:e.value}
        else if(e.muted)muted=e.muted
        else if(e.off)held.delete(e.id)
        else if(e.note!==undefined)held.set(e.id,e)
      }
    }
    cache.set(t,{steps,edits})
    return steps
  }
  class Sequence{
    constructor(rate){this.rate=rate;this.next=0;this.pending=[]}
    step(p,{scene,position},when,elapsed,chase=false){
      if(p.soloBank)p=SoloParts.forScene(p,SoloParts.kind(p),scene)
      const keys=!!p.keysTake,t=p.keysTake||p.beatsTake,patch=t.patch||t.kit
      const bar=SoloParts.bar(p,keys?'keys':'beats',scene)
      const pos=(bar<0?scene+8:bar)*16+position%16,source=index(p)[pos]
      const detail=keys?!!KeysCapture.source(p,scene):false
      const lanes=keys?[]:B.notes.map((_,i)=>!!BeatsCapture.source(p,scene,12+i))
      const start=Math.round(when*this.rate),end=Math.round((when+elapsed(24))*this.rate)
      const edits=p.soloCurves?.[SoloParts.kind(p)]
      const reset=chase||this.edits!==edits||this.take!==t||this.pos+1!==pos||this.detail!==detail||
        this.freeze!==!!p.soloStatic
      const packet={start,end,events:[]},emit=(tick,e)=>{
        const at=Math.min(end-1,Math.max(start,Math.round((when+elapsed(tick))*this.rate)))
        packet.events.push({...e,frame:at})
      }
      const mask=e=>e.map((m,i)=>m&&lanes[i])
      if(reset){
        packet.reset=p.soloStatic?patch:source?.sound??patch
        this.pending=[]
        if(detail)for(const e of source.held)emit(0,e)
      }
      if(!keys&&(reset||lanes.some((x,i)=>x!==this.lanes?.[i])))
        emit(0,{muted:mask(source?.muted??Array(10).fill(false))})
      this.edits=edits;this.take=t;this.pos=pos;this.detail=detail;this.lanes=lanes;this.freeze=!!p.soloStatic
      for(const e of source?.events??[]){
        if(e.control!==undefined){if(!p.soloStatic)emit(e.tick,e)}
        else if(keys){if(detail)emit(e.tick,e)}
        else if(e.muted)emit(e.tick,{muted:mask(e.muted)})
        else if(lanes[e.pad])emit(e.tick,e)
      }
      // An edited row uses its own length, pass conditions and subdivisions.
      // Keys releases beyond the current packet follow future tempo changes.
      if(keys&&!detail){
        const off=(tick,id)=>{
          if(tick<24)emit(tick,{id,off:true})
          else this.pending.push({tick:tick-24,id})
        }
        for(const e of this.pending.splice(0))off(e.tick,e.id)
        for(const e of Score.events(p.scenes[scene][3],3,position)){
          const id=this.next++
          emit(e.offset,{id,note:e.note,velocity:e.velocity})
          off(e.offset+e.gate,id)
        }
      }else if(!keys){
        for(let i=0;i<10;i++)if(!lanes[i])
          for(const e of Score.events(p.scenes[scene][12+i],12+i,position))
            emit(e.offset,{pad:i,velocity:e.velocity})
      }
      packet.events.sort((a,b)=>a.frame-b.frame)
      return packet
    }
  }
  class KickPlayer{
    constructor(plan,V){this.engine=new V(plan.rate,plan.patch)}
    command(e){this.engine.command(e)}
  }
  class KickSequence{
    constructor(rate){this.rate=rate}
    step(p,{scene,position},when,elapsed,chase=false){
      const t=p.kickSolo,pos=position%t.steps
      const cell=scene===t.scene?KickCapture.plan(t).steps[pos]:null
      const start=Math.round(when*this.rate),end=Math.round((when+elapsed(24))*this.rate)
      const packet={start,end,events:[]}
      const emit=(tick,e)=>packet.events.push({...e,frame:Math.min(end-1,Math.max(start,Math.round((when+elapsed(tick))*this.rate)))})
      // Seek to the last patch, never re-trigger the previous transient.
      // On ordinary repeats change the controls without cutting the tail.
      if(chase||this.take!==t)packet.reset=cell?.patch??t.patch
      else if(scene!==this.scene||this.pos+1!==position||cell&&pos===0)emit(0,{patch:cell?.patch??t.patch})
      for(const e of cell?.moves??[])emit(e.offset,{patch:e.patch})
      for(const e of Score.playEvents(p,scene,22,position))emit(e.offset,{note:e.note,velocity:e.velocity})
      packet.events.sort((a,b)=>a.frame-b.frame)
      this.take=t;this.scene=scene;this.pos=position
      return packet
    }
  }
  class Kernel{
    constructor(rate,keys,Player,Voice){
      this.keys=keys;this.rate=rate;this.Player=Player;this.Voice=Voice
      this.queue=[];this.scratch=new Float32Array(128)
    }
    render(outputs,frame){
      const count=outputs[0].length
      for(const out of outputs)out.fill(0)
      let i=0
      while(i<count&&this.queue.length){
        const packet=this.queue[0],at=frame+i
        if(at<packet.start){i=Math.min(count,packet.start-frame);continue}
        if(packet.reset){
          this.player=new this.Player({keys:this.keys,rate:this.rate,patch:packet.reset,events:[],frames:0},this.Voice)
          packet.reset=null
        }
        const events=packet.events
        while(events.length&&events[0].frame<=at)this.player.command(events.shift())
        if(at>=packet.end){this.queue.shift();continue}
        const n=Math.min(128,count-i,(events[0]?.frame??packet.end)-at)
        const lanes=i===0&&n===count?outputs:outputs.map(x=>x.subarray(i,i+n))
        if(this.keys)this.player.engine.render(lanes[0])
        else this.player.engine.render(this.scratch.subarray(0,n),lanes)
        i+=n
        // The next dry stem block has a fresh OfflineAudioContext and its
        // frame counter starts over. Drop a completed packet immediately,
        // keeping only the instrument state across the cut.
        if(at+n===packet.end)this.queue.shift()
      }
    }
  }
  function code(){
    return 'const K='+K.Engine.toString()+';\n'+B.samples.toString()+'\nconst B='+B.Engine.toString()+
      ';\nconst D='+D.Engine.toString()+';\n'+KickPlayer.toString()+'\n'+P.Player.toString()+'\n'+Kernel.toString()+`
      class SoloSequence extends AudioWorkletProcessor{
        constructor(options){
          super()
          const keys=options.processorOptions.keys
          this.kernel=new Kernel(sampleRate,keys,keys==='kick'?KickPlayer:Player,keys==='kick'?D:keys?K:B)
          this.port.onmessage=e=>{
            if(!e.data)this.closed=true
            else this.kernel.queue.push(e.data)
          }
        }
        process(_,outputs){
          if(this.closed)return false
          this.kernel.render(outputs.map(x=>x[0]),currentFrame)
          return true
        }
      }
      registerProcessor('solo-sequence',SoloSequence)`
  }
  function prepare(ctx){
    if(!ctx.audioWorklet)throw Error('Solo transport requires AudioWorklet. Switch to Studio sound or use HTTPS.')
    if(!modules.has(ctx))modules.set(ctx,ctx.audioWorklet.addModule(
      'data:text/javascript;charset=utf-8,'+encodeURIComponent(code())).catch(err=>{modules.delete(ctx);throw err}))
    return modules.get(ctx)
  }
  class Track{
    constructor(rate,p,offline,k=SoloParts.kind(p)){
      this.kind=k
      if(k==='kick'){
        this.sequence=new KickSequence(rate);this.tracks=[22]
        if(offline)this.kernel=new Kernel(rate,true,KickPlayer,D.Engine)
        return
      }
      p=SoloParts.select(p,k)
      this.sequence=new Sequence(rate)
      const keys=!!p.keysTake
      this.tracks=keys?[3]:B.notes.map((_,i)=>12+i)
      if(offline)this.kernel=new Kernel(rate,keys,P.Player,keys?K.Engine:B.Engine)
    }
    live(graph,p,c,when,elapsed,chase){
      if(!this.node){
        const count=this.tracks.length
        this.node=new AudioWorkletNode(graph.ctx,'solo-sequence',{numberOfInputs:0,numberOfOutputs:count,
          outputChannelCount:Array(count).fill(1),processorOptions:{keys:this.kind==='kick'?'kick':!!p.keysTake}})
        this.tracks.forEach((i,n)=>this.node.connect(graph.parts[i].input,n))
      }
      this.node.port.postMessage(this.sequence.step(p,c,when,elapsed,chase))
    }
    close(){
      if(!this.node)return
      this.node.port.postMessage(null);this.node.port.close();this.node.disconnect();this.node=null
    }
    offline(ctx,p,c,when,elapsed,connect,tail=false){
      if(this.kind!=='kick')p=SoloParts.select(p,this.kind)
      const packet=this.sequence.step(p,c,when,elapsed)
      if(tail){
        if(this.kind==='keys')packet.events.push({frame:packet.end,release:true})
        packet.end+=ctx.sampleRate*(this.kind==='kick'?2:1)
      }
      this.kernel.queue.push(packet)
      const data=this.tracks.map(()=>new Float32Array(packet.end-packet.start))
      this.kernel.render(data,packet.start)
      this.tracks.forEach((i,n)=>{
        const target=connect(i)
        if(!target||!data[n].some(v=>v!==0))return
        const buffer=ctx.createBuffer(1,data[n].length,ctx.sampleRate)
        buffer.copyToChannel(data[n],0)
        const source=ctx.createBufferSource()
        source.buffer=buffer;source.connect(target);source.start(packet.start/ctx.sampleRate)
      })
    }
  }
  function step(graph,p,c,when,elapsed,chase=false,group=-1,tail=false){
    if(!SoloParts.enabled(p))return
    const bus=graph.solo??={
      tracks:new Map(),
      get node(){return this.tracks.values().next().value?.node},
      close(){for(const t of this.tracks.values())t.close();this.tracks.clear()}
    }
    for(const k of [...SoloParts.kinds,'kick']){
      if(!owns(p,k==='kick'?22:k==='keys'?3:12))continue
      if(group!==-1&&group!==(k==='kick'?5:k==='keys'?1:4))continue
      if(!bus.tracks.has(k))bus.tracks.set(k,new Track(graph.ctx.sampleRate,p,graph.offline,k))
      const track=bus.tracks.get(k)
      if(graph.offline)track.offline(graph.ctx,p,c,when,elapsed,i=>graph.parts[i].input,tail)
      else track.live(graph,k==='kick'?p:SoloParts.select(p,k),c,when,elapsed,chase)
    }
  }
  return {owns,KickSequence,Sequence,Kernel,Track,step,prepare,code}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloTransport
