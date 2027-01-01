// Audition the isolated take and grid through the original Solo engines. The
// worklet owns event deadlines. No MIDI routes, tempo map or transport changes.
'use strict'
globalThis.SoloPlayback=(()=>{
  const K=typeof module==='object'?require('../keys/voice'):globalThis.KeysVoice
  const B=typeof module==='object'?require('../beats/voice'):globalThis.BeatsVoice
  function controls(t){
    return t.controls||t.events?.filter(e=>e.id!==undefined)||[]
  }
  function plan(p,rate,grid=false,freeze=false,edited=false){
    const S=globalThis.Score,t=p.keysTake||p.beatsTake,keys=!!p.keysTake
    if(!t)throw Error('Open a Solo take first.')
    const movement=edited?SoloParts.events(p,keys?'keys':'beats'):t.events||t.controls||[]
    const bars=t.bars||1,events=[],bar=rate*240/t.bpm,frames=Math.round(bars*bar)
    let id=0
    function note(at,end,pitch,velocity){
      events.push({frame:at,id,note:pitch,velocity},{frame:Math.max(at+1,end),id:id++,off:true})
    }
    const frame=us=>Math.round(us*rate/1e6)
    if(grid){
      // Grid audition compares the first instance of each source bar.
      const map=SoloParts.mapping(p,keys?'keys':'beats')
      const projection=Array.from({length:bars},(_,i)=>map.indexOf(i))
      for(let s=0;s<bars;s++)if(projection[s]>=0)for(let i=keys?3:12;i<=(keys?3:21);i++){
        for(let n=0;n<16;n++)for(const e of S.events(p.scenes[projection[s]][i],i,n,16)){
          const tick=s*384+n*24+e.offset,at=Math.round(tick*bar/384)
          if(keys)note(at,Math.round((tick+e.gate)*bar/384),e.note,e.velocity)
          else events.push({frame:at,pad:i-12,velocity:e.velocity})
        }
      }
    }else if(keys){
      for(const e of t.notes)note(frame(e.at),frame(e.end),e.pitch/100,e.velocity)
    }else for(const e of movement){
      if(e.id!==undefined){
        if(!freeze)events.push({frame:frame(e.at),control:e.id,value:e.value})
        continue
      }
      const hit=e.mask===undefined?{pad:e.pad,velocity:e.velocity}:
        {muted:B.notes.map((_,i)=>!!(e.mask&(1<<i)))}
      events.push({frame:frame(e.at),...hit})
    }
    if(!freeze&&(keys||grid))for(const e of movement)if(e.id!==undefined)
      events.push({frame:frame(e.at),control:e.id,value:e.value})
    events.sort((a,b)=>a.frame-b.frame)
    return {keys,bars,events,frames,rate,patch:keys?t.patch:t.kit}
  }

  class Player{
    constructor(plan,Voice){
      this.plan=plan;this.engine=new Voice(plan.rate,plan.patch)
      this.frame=0;this.next=0;this.held=new Map()
      this.end=plan.frames+Math.round(plan.rate*1.5)
    }
    command(e){
      if(e.control!==undefined){
        const sound={...this.engine.p,[e.control]:e.value}
        return this.engine.command(this.plan.keys?{patch:sound}:{kit:sound})
      }
      if(!this.plan.keys)return this.engine.command(e)
      if(e.release)this.held.clear()
      else if(e.off)this.held.delete(e.id)
      else this.held.set(e.id,e)
      // Bring back a displaced, still held key on release.
      const notes=Array.from(this.held.values()).slice(-3)
      this.engine.command(notes.length?{notes,trigger:!e.off}:{off:true})
    }
    render(out){
      const events=this.plan.events
      let pos=0
      while(pos<out.length&&this.frame<this.end){
        while(this.next<events.length&&events[this.next].frame<=this.frame)this.command(events[this.next++])
        const stop=Math.min(this.frame+out.length-pos,events[this.next]?.frame??Infinity,this.end)
        const n=stop-this.frame
        this.engine.render(pos===0&&n===out.length?out:out.subarray(pos,pos+n))
        this.frame=stop;pos+=n
      }
      if(pos<out.length)out.fill(0,pos)
      const fade=.04*this.plan.rate
      if(this.end-this.frame<fade)for(let i=0;i<pos;i++)
        out[i]*=Math.min(1,(this.end-this.frame+pos-i)/fade)
      return this.frame<this.end
    }
  }
  function worklet(){
    return 'const Keys='+K.Engine.toString()+';\n'+B.samples.toString()+'\nconst Beats='+B.Engine.toString()+';\n'+Player.toString()+`
      class SoloAudition extends AudioWorkletProcessor{
        constructor(options){
          super()
          const plan=options.processorOptions
          this.loop=plan.loop
          this.start=()=>new Player(plan,plan.keys?Keys:Beats)
          this.player=this.start()
          this.port.onmessage=()=>{this.player=null}
        }
        process(_,outputs){
          if(!this.player)return false
          const out=outputs[0][0]
          if(this.loop){
            let i=0
            while(i<out.length){
              const n=Math.min(out.length-i,this.player.plan.frames-this.player.frame)
              this.player.render(out.subarray(i,i+n))
              i+=n
              if(this.player.frame>=this.player.plan.frames)this.player=this.start()
            }
            return true
          }
          if(this.player.render(out))return true
          this.port.postMessage('done')
          this.player=null
          return false
        }
      }
      registerProcessor('solo-audition',SoloAudition)`
  }
  function mode(p){
    const t=p.keysTake||p.beatsTake
    if(!t||p.soloGrid)return 'Grid'
    let detail=0,total=0
    for(let s=0;s<(t.bars||1);s++)for(let i=p.keysTake?3:12;i<=(p.keysTake?3:21);i++){
      total++
      if(p.keysTake?KeysCapture.source(p,s):BeatsCapture.source(p,s,i))detail++
    }
    return detail===total?'Take':detail?'Mixed':'Grid'
  }
  return {plan,Player,worklet,mode,controls}
})()
if(typeof module==='object'&&module.exports)module.exports=globalThis.SoloPlayback
