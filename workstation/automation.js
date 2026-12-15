// Absolute arrangement time, in thousandths of a 96 PPQ tick.
// No port discovery, DOM or wall-clock reads in the data model.
'use strict'
globalThis.CCAutomation=(()=>{
  function find(p,channel,cc){
    return p.automation?.find(l=>l.channel===channel&&l.cc===cc)
  }
  function lower(points,t){
    let lo=0,hi=points.length
    while(lo<hi){
      const mid=(lo+hi)>>>1
      if(points[mid][0]<t)lo=mid+1
      else hi=mid
    }
    return lo
  }
  function count(p){
    return (p.automation??[]).reduce((n,l)=>n+l.points.length,0)
  }
  function put(p,channel,cc,t,value,previous,before){
    const limits=Score.automation
    if(!Number.isInteger(channel)||channel<1||channel>14||!limits.accepts(cc)||
        !Number.isInteger(t)||t<0||t>=limits.end||!Number.isInteger(value)||value<0||value>127)
      throw Error('Check the channel, controller, tick and value.')
    let lane=find(p,channel,cc)
    if(!lane&&p.automation?.length>=limits.lanes)throw Error('All 32 lanes are in use.')
    const points=lane?.points??[],index=lower(points,t)
    const old=previous==null?-1:lower(points,previous)
    if(old>=0&&points[old]?.[0]!==previous)throw Error('Select a point again.')
    const replace=points[index]?.[0]===t
    if(!replace&&old<0&&count(p)>=limits.points)throw Error('The project has reached 8,192 points.')
    if(replace&&old>=0&&old!==index)throw Error('A point already exists at this tick.')
    if(replace&&points[index][1]===value)return
    before?.()
    if(!lane)(p.automation??=[]).push({channel,cc,points})
    if(old>=0&&!replace)points.splice(old,1)
    points.splice(lower(points,t),replace?1:0,[t,value])
  }
  function remove(p,channel,cc,t){
    const lane=find(p,channel,cc)
    if(!lane)return
    if(t!=null){
      const i=lower(lane.points,t)
      if(lane.points[i]?.[0]!==t)return
      lane.points.splice(i,1)
      if(lane.points.length)return
    }
    p.automation.splice(p.automation.indexOf(lane),1)
    if(!p.automation.length)delete p.automation
  }

  // The sequencer may be several steps ahead of the performer. Match the
  // original MIDI timestamp to its scheduled step, including loop boundaries.
  // Invert the exact within-step tempo map instead of using the latest BPM.
  class Capture {
    frames=[]
    step(tick,stamp,elapsed){
      this.frames.push({tick,stamp,elapsed})
      if(this.frames.length>32)this.frames.shift()
    }
    position(time){
      if(!Number.isFinite(time))return null
      const frame=this.frames.findLast(f=>f.stamp<=time)
      if(!frame)return null
      const {tick,stamp,elapsed}=frame
      const seconds=(time-stamp)/1000
      if(seconds>=elapsed(24))return null
      let lo=0,hi=23999
      while(lo<hi){
        const mid=(lo+hi)>>>1
        if(elapsed((mid+.5)/1000)<=seconds)lo=mid+1
        else hi=mid
      }
      return tick*1000+lo
    }
  }

  // Schedule only the current sixteenth. On a seek or loop jump, chase the
  // preceding value once. Port.clear() in LiveMidi drains pending CCs too.
  class Playback {
    active=new Set()
    owns(wire,cc){return this.active.has((wire-1)*128+cc)}
    step(p,ports,tick,stamp,elapsed,ticks){
      if(!ports.controls||!ports.output||ports.device)return
      const previous=this.active
      this.active=new Set()
      const start=tick*1000,end=start+24000
      for(const {channel,cc,points} of MidiFile.audibleLanes(p,ticks)){
        const ch=ports.channels[channel-1]-1,id=ch*128+cc
        this.active.add(id)
        let i=lower(points,start)
        if(i&&points[i]?.[0]!==start&&(!previous.has(id)||this.next!==tick))i--
        for(;i<points.length&&points[i][0]<end;i++){
          const [at,value]=points[i]
          const t=stamp+elapsed(Math.max(0,at-start)/1000)*1000
          if(!ports.send([0xb0|ch,cc,value],t))return
          ports.cc.set(id,value)
        }
      }
      this.next=tick+24
    }
  }
  return {find,lower,count,put,remove,Capture,Playback}
})()
