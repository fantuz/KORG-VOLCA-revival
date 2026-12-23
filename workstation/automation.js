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

  // Original volca MIDI implementation charts (linked in automation.md).
  // A chart is a list of possible destinations, never an automatic rewrite.
  const targets=Object.freeze({
    bass:Object.freeze({
      5:'Slide time',11:'Expression',40:'Octave',41:'LFO rate',42:'LFO intensity',
      43:'VCO 1 pitch',44:'VCO 2 pitch',45:'VCO 3 pitch',46:'Envelope attack',
      47:'Envelope decay / release',48:'Filter envelope depth',49:'Gate time'
    }),
    keys:Object.freeze({
      5:'Portamento',11:'Expression',40:'Voice',41:'Octave',42:'Detune',
      43:'VCO envelope depth',44:'Cutoff',45:'Filter envelope depth',46:'LFO rate',
      47:'LFO pitch depth',48:'LFO filter depth',49:'Envelope attack',
      50:'Envelope decay / release',51:'Envelope sustain',52:'Delay time',53:'Delay feedback'
    })
  })

  // Preview presets describe Studio channels and chart entries only. Never
  // serialize a route, arming state, input, port label or project with them.
  function checkSource(channel,cc){
    if(!Number.isInteger(channel)||channel<1||channel>14||!Score.automation.accepts(cc))
      throw Error('Check the Studio channel and controller.')
  }
  const presets=(()=>{
    const key='volca-revival-cc-previews-v1',format='studio-cc-previews/1',limit=32
    function validate(row){
      if(!row||Object.keys(row).length!==5)throw Error('Invalid preview preset fields.')
      const {name,channel,cc,profile,target}=row
      if(typeof name!=='string'||!name.trim()||name.length>40||name.trim()!==name||/[\x00-\x1f\x7f]/.test(name))
        throw Error('Use a preset name of 1–40 characters.')
      checkSource(channel,cc)
      if(!Object.hasOwn(targets,profile)||typeof profile!=='string'||!Number.isInteger(target)||!Object.hasOwn(targets[profile],target))
        throw Error('Choose an instrument and preview CC from its chart.')
      return {name,channel,cc,profile,target}
    }
    function decode(raw){
      if(raw===null)return []
      if(typeof raw!=='string'||raw.length>32768)throw Error('Choose a small Studio preview file.')
      const data=JSON.parse(raw)
      if(!data||data.format!==format||Object.keys(data).length!==2||!Array.isArray(data.presets))
        throw Error('Choose a Studio preview preset file.')
      const rows=data.presets.map(validate)
      if(rows.length>limit||new Set(rows.map(r=>r.name)).size!==rows.length)
        throw Error('Use up to 32 distinct preset names.')
      return rows
    }
    function update(storage,raw,rows){
      const next=JSON.stringify({format,presets:rows})
      decode(next)
      if(storage.getItem(key)!==raw)throw Error('The preset list changed in another tab. Check it again.')
      storage.setItem(key,next)
      return next
    }
    function merge(saved,imported){
      const out=new Map(saved.map(row=>[row.name,row]))
      let added=0
      for(const row of imported){
        if(out.has(row.name))continue
        out.set(row.name,row)
        added++
      }
      if(out.size>limit)throw Error('Too many presets. Free space first. No presets were imported.')
      return {rows:[...out.values()],added,skipped:imported.length-added}
    }
    return {key,format,validate,decode,update,merge}
  })()

  // CC values hold until the next message. At each input tick, a valid
  // subsequence can either keep holding its last value or send this point.
  // Paths with the same held value have identical future options. Retain
  // the cheapest one per value (fewest points, then least error × time).
  // Work is bounded by 128 states per point, even on a full project.
  function thinPoints(points,limit){
    if(points.length<3)return points
    const active=new Int32Array(128).fill(-1),area=new Float64Array(128)
    const cost=new Uint16Array(points.length),previous=new Uint16Array(points.length)
    active[points[0][1]]=0
    cost[0]=1
    for(let i=1;i<points.length;i++){
      const [time,value]=points[i],duration=(points[i+1]?.[0]??time)-time
      let best=-1,error=0
      for(let held=0;held<128;held++){
        const last=active[held]
        if(last<0)continue
        // Sending at this tick is always allowed. Only the option to
        // skip it must satisfy the error bound until the next input.
        if(best<0||cost[last]<cost[best]||cost[last]===cost[best]&&area[held]<error){
          best=last
          error=area[held]
        }
        const delta=Math.abs(held-value)
        if(delta>limit)active[held]=-1
        else area[held]+=delta*duration
      }
      previous[i]=best
      cost[i]=cost[best]+1
      const last=active[value]
      if(last<0||cost[i]<cost[last]||cost[i]===cost[last]&&error<area[value]){
        active[value]=i
        area[value]=error
      }
    }
    // Always send the final message, including a repeated value.
    const keep=[]
    for(let i=points.length-1;i>0;i=previous[i])keep.push(points[i])
    keep.push(points[0])
    return keep.reverse()
  }

  function reduceLane({channel,cc,points},start,end,limit){
    if(!Number.isInteger(limit)||limit<0||limit>127)
      throw Error('Choose a whole number from 0 to 127 for the maximum error.')
    const i=lower(points,start),j=lower(points,end)
    const kept=thinPoints(points.slice(i,j),limit)
    let peak=0,worst=null,k=0
    for(let n=i;n<j;n++){
      const [t,value]=points[n]
      if(t===kept[k+1]?.[0])k++
      const held=kept[k][1],error=Math.abs(value-held)
      if(error>peak){peak=error;worst={tick:t/1000,value,held}}
    }
    const lane={channel,cc,points:points.slice(0,i).concat(kept,points.slice(j))}
    return {lane,peak,worst,before:j-i,after:kept.length,removed:j-i-kept.length}
  }
  // Keep one detached copy for the whole edit. Each lane holds its own
  // values and endpoints, even when several controllers share a channel.
  function thinLanes(song,map,startTick,endTick,limit,selection){
    const [start,end]=interval(map,startTick,endTick)
    if(!Array.isArray(selection)||!selection.length||selection.length>Score.automation.lanes)
      throw Error('Choose saved controller lanes.')
    const automation=Score.clone(song.automation??[]),rows=[],seen=new Set()
    let before=0,removed=0,peak=0
    for(const {channel,cc} of selection){
      checkSource(channel,cc)
      const i=automation.findIndex(l=>l.channel===channel&&l.cc===cc)
      if(i<0||seen.has(i))throw Error('Choose distinct saved controller lanes.')
      seen.add(i)
      const {lane,...stats}=reduceLane(automation[i],start,end,limit)
      automation[i]=lane
      rows.push({channel,cc,...stats})
      before+=stats.before
      removed+=stats.removed
      peak=Math.max(peak,stats.peak)
    }
    return {rows,automation:removed?automation:null,startTick,endTick,limit,peak,before,after:before-removed,removed}
  }

  // Two isolated, single-lane scratch scores reuse normal point editing.
  // A commit always targets the original lane and rechecks its live budget.
  class TakePair {
    constructor(song,channel,cc){
      checkSource(channel,cc)
      this.song=song
      this.channel=channel
      this.cc=cc
      this.original=JSON.stringify(find(song,channel,cc)?.points??[])
      const scratch=()=>this.original==='[]'?{}:{automation:[{channel,cc,points:JSON.parse(this.original)}]}
      this.takes={A:scratch(),B:scratch()}
      this.side='B'
    }
    get current(){return this.takes[this.side]}
    lane(side=this.side){return find(this.takes[side],this.channel,this.cc)}
    compare(a=this.lane('A')?.points??[],b=this.lane('B')?.points??[]){
      const diff={onlyA:0,onlyB:0,changed:0,first:null}
      let i=0,j=0
      while(i<a.length||j<b.length){
        const left=a[i]?.[0]??Infinity,right=b[j]?.[0]??Infinity
        if(left<right){diff.onlyA++;i++}
        else if(right<left){diff.onlyB++;j++}
        else if(a[i++][1]!==b[j++][1])diff.changed++
        else continue
        diff.first??=Math.min(left,right)/1000
      }
      return diff
    }
    plan(song){return this.#plan(song,this.lane())}
    #plan(song,lane){
      const {channel,cc}=this,existing=find(song,channel,cc)
      if(this.song!==song||JSON.stringify(existing?.points??[])!==this.original)
        throw Error('The destination changed. Discard the comparison and start again.')
      if(!lane)throw Error('Add a point before keeping this take.')
      if(!existing&&song.automation?.length>=Score.automation.lanes)
        throw Error('All 32 lanes are in use.')
      if(count(song)-(existing?.points.length??0)+lane.points.length>Score.automation.points)
        throw Error('This take would exceed 8,192 project points.')
      if(JSON.stringify(lane.points)===this.original)return null
      const out=[...(song.automation??[])]
      out[existing?out.indexOf(existing):out.length]=lane
      return Score.clone(out)
    }
    // Thin the saved lane in the selected view. Preserve points outside
    // it, including those beyond the current arrangement.
    thin(song,map,startTick,endTick,limit){
      const [start,end]=interval(map,startTick,endTick)
      const plan=reduceLane({channel:this.channel,cc:this.cc,points:JSON.parse(this.original)},start,end,limit)
      return {...plan,automation:this.#plan(song,plan.lane),startTick,endTick,limit}
    }
    // Preview a splice without changing either scratch score or the song.
    // Points at the right edge always belong to the outside lane.
    merge(song,map,startTick,endTick,base='other'){
      if(base!=='other'&&base!=='original')throw Error('Choose a lane for the rest of the song.')
      const [start,end]=interval(map,startTick,endTick)
      const {channel,cc,side}=this,other=side==='A'?'B':'A'
      const outside=base==='original'?JSON.parse(this.original):this.lane(other)?.points??[]
      const source=this.lane()?.points??[]
      const a=lower(outside,start),b=lower(outside,end)
      const i=lower(source,start),j=lower(source,end)
      if(!j)throw Error('Take '+side+' has no value before the end tick.')
      const points=outside.slice(0,a)
      const entering=source[i]?.[0]===start?null:source[i-1]?.[1]??null
      // No message means the controller keeps its most recent setting.
      // Only emit an extra edge when the outgoing value would be wrong.
      const carry=entering!==points.at(-1)?.[1]?entering:null
      if(carry!==null)points.push([start,carry])
      for(let k=i;k<j;k++)points.push(source[k])
      const returning=outside[b]?.[0]===end||end===map.ticks*1000?null:outside[b-1]?.[1]??null
      const restore=returning!==points.at(-1)?.[1]?returning:null
      if(restore!==null)points.push([end,restore])
      const noReturn=!b&&outside[b]?.[0]!==end&&end<map.ticks*1000
      const lane=Score.clone({channel,cc,points:points.concat(outside.slice(b))})
      const delta=this.compare(outside,lane.points)
      return {lane,automation:this.#plan(song,lane),outside:Score.clone(outside),
        inside:side,base:base==='other'?other:'original',startTick,endTick,carry,restore,noReturn,
        firstValue:i===0&&source[0][0]>start?source[0][0]/1000:null,
        added:delta.onlyB,removed:delta.onlyA,changed:delta.changed}
    }
  }

  // An input-only pass. First matching event starts a single, non-looping
  // window. A cancelled arm with no events must leave the scratch score intact.
  class TakeCapture {
    constructor(pair,map,startTick,endTick,armedAt){
      this.pair=pair
      this.song=pair.current
      this.map=map
      this.left=startTick*1000
      this.right=endTick*1000
      this.base=map.secondsAt(startTick)
      this.duration=(map.secondsAt(endTick)-this.base)*1000
      this.armedAt=armedAt
    }
    receive(time,value){
      if(!Number.isFinite(time)||time<this.armedAt||time<this.start||!Number.isInteger(value)||value<0||value>127)return
      const {song,map,left,right,pair:{channel,cc}}=this
      if(this.start==null){
        this.start=time
        const lane=find(song,channel,cc)
        if(lane)lane.points.splice(lower(lane.points,left),lower(lane.points,right)-lower(lane.points,left))
      }
      const elapsed=time-this.start
      if(elapsed>=this.duration)return
      const t=Math.round(map.tickAt(this.base+elapsed/1000)*1000)
      if(t<left||t>=right)return
      put(song,channel,cc,t,value)
      return t
    }
  }

  function interval(map,startTick,endTick){
    const units=t=>Math.round(t*1000),start=units(startTick),end=units(endTick)
    if(!Number.isFinite(startTick)||!Number.isFinite(endTick)||startTick!==start/1000||
        endTick!==end/1000||start<0||end<=start||end>map.ticks*1000)
      throw Error('Choose increasing ticks within 0–'+map.ticks+' with up to three decimals.')
    return [start,end]
  }
  function range(lane,map,startTick,endTick){
    const [start,end]=interval(map,startTick,endTick)
    const points=lane?.points??[],first=lower(points,start),last=lower(points,end)
    const chase=first>0&&points[first]?.[0]!==start
    if(!last)throw Error('Choose a lane with a value before the end tick.')
    const origin=map.secondsAt(startTick),events=[]
    for(let i=first-(chase?1:0);i<last;i++){
      const [at,value]=points[i],tick=Math.max(at,start)/1000
      events.push({tick,value,ms:(map.secondsAt(tick)-origin)*1000})
    }
    return {channel:lane.channel,startTick,endTick,chase,events,duration:(map.secondsAt(endTick)-origin)*1000}
  }

  // One shot. Freeze the applied port and physical channel on arm, then
  // recheck them on every pump. Keep the normal panic/clear path informed.
  class Audition {
    static ready(ports){
      return !!(ports.controls&&ports.output&&ports.output.state!=='disconnected'&&
        typeof ports.output.clear==='function'&&!ports.device&&!ports.opening&&
        ports.mode!=='follow'&&!ports.started&&!ports.sent.size)
    }
    constructor(ports,clip,profile,number){
      if(!Number.isInteger(number)||!Object.hasOwn(targets,profile)||!Object.hasOwn(targets[profile],number))
        throw Error('Choose a controller from the instrument chart.')
      if(!Audition.ready(ports))throw Error('Apply a Studio CC output with playback stopped.')
      this.ports=ports
      this.output=ports.output
      this.revision=ports.revision
      this.wire=ports.channels[clip.channel-1]
      this.clip=clip
      this.number=number
      this.index=0
    }
    pump(elapsed,origin){
      const {ports,clip,wire,number}=this
      if(this.stopped)return false
      if(!Audition.ready(ports)||this.revision!==ports.revision||this.output!==ports.output||
          wire!==ports.channels[clip.channel-1]){
        this.stop()
        throw Error('Output changed. Check the route and arm again.')
      }
      if(elapsed>=clip.duration){this.stop(true);return false}
      const events=clip.events
      // If the UI stalls, resume at the held value without dumping a backlog.
      while(events[this.index+1]?.ms<=elapsed)this.index++
      while(events[this.index]?.ms<=elapsed+50){
        const {ms,value}=events[this.index++]
        if(!ports.send([0xb0|(wire-1),number,value],origin+ms)){
          this.stopped=true
          throw Error('MIDI send failed. Check the receiver.')
        }
        ports.cc.set((wire-1)*128+number,value)
      }
      return true
    }
    stop(finished=false){
      if(this.stopped)return
      this.stopped=true
      if(!this.index||this.ports.output!==this.output||this.ports.revision!==this.revision)return
      // Do not drain any other bus or generate note releases on a CC preview.
      if(!finished){
        try{this.output.clear()}
        catch{this.ports.stats.errors++;return false}
      }
      this.ports.cc.delete((this.wire-1)*128+this.number)
    }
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

  function importChoices(source){
    return source.lanes.map(l=>({channel:l.channel<=14?l.channel:0,action:'skip'}))
  }

  // The same calculation powers preview and commit. A rejected selection
  // never exposes a partial edit. Each MIDI track has its own source row.
  function planImport(p,source,choices,{at=0,ticks=Score.timeline(p).ticks}={}){
    if(choices.length!==source.lanes.length||!Number.isInteger(at)||at<0||at>=ticks)
      throw Error('Choose a start position inside the current song.')
    const start=at*1000,limit=Score.automation
    const out=Score.clone(p.automation??[]),targets=new Map()
    const result={added:0,changed:0,removed:0,outside:0,selected:0,rows:[],error:'',automation:null}
    source.lanes.forEach((lane,i)=>{
      const {channel,action}=choices[i],{cc,points}=lane
      if(!Number.isInteger(channel)||channel<0||channel>14||!['skip','keep','merge','replace'].includes(action))
        throw Error('Check destination and import mode.')
      const prior=find(p,channel,cc)?.points??[]
      const row={existing:prior.length,added:0,conflicts:0,changed:0,removed:0,outside:0,error:lane.blocked}
      result.rows.push(row)
      if(!row.error&&points.at(-1)[0]+start>=limit.end)row.error='Too late for this project. Choose an earlier bar.'
      if(!channel&&!row.error)row.error='Choose a Studio channel.'
      if(action!=='skip')result.selected++
      if(row.error)return
      row.outside=points.length-lower(points,ticks*1000-start)
      for(const [t,v] of points){
        const when=start+t,old=prior[lower(prior,when)]
        if(old?.[0]!==when)row.added++
        else if(old[1]!==v){
          row.conflicts++
          row.example??={tick:when/1000,current:old[1],file:v}
        }
      }
      if(action==='skip')return
      const key=channel*128+cc
      if(targets.has(key)){
        row.error=targets.get(key).error='Two tracks target this lane. Skip one or remap it.'
        return
      }
      targets.set(key,row)
      row.changed=action==='keep'?0:row.conflicts
      row.removed=action==='replace'?prior.length-(points.length-row.added):0
      for(const k of ['added','changed','removed','outside'])result[k]+=row[k]
      if(!row.added&&!row.changed&&!row.removed)return
      const values=new Map(action==='replace'?[]:prior)
      for(const [t,v] of points){
        if(action!=='keep'||!values.has(t+start))values.set(t+start,v)
      }
      const merged=[...values].sort((a,b)=>a[0]-b[0])
      const target=out.find(l=>l.channel===channel&&l.cc===cc)
      if(target)target.points=merged
      else out.push({channel,cc,points:merged})
    })
    const invalid=result.rows.findIndex((row,i)=>row.error&&choices[i].action!=='skip')
    result.lanes=out.length
    result.points=count({automation:out})
    if(invalid>=0)result.error='Row '+(invalid+1)+' · '+result.rows[invalid].error
    else if(out.length>limit.lanes||result.points>limit.points)
      result.error='The project can hold 32 lanes and 8,192 points. Choose fewer lanes.'
    else if(!result.selected)result.error='Select a lane to import.'
    else if(!result.added&&!result.changed&&!result.removed)result.error='No changes to apply.'
    else result.automation=out
    return result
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
    step(p,ports,tick,stamp,elapsed,ticks,cursor){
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
      if(cursor&&p.monotribeMotion){
        this.native??=new Map()
        for(const i of [4,8]){
          if(!Score.audible(p,i))continue
          const n=Score.timeAt(p,i,cursor.position)
          if(n===null)continue
          const take=Score.motionTake(p,cursor.scene,i)
          const ch=ports.channels[i]-1,old=this.native.get(i)
          const chase=old!==take||this.next!==tick||!cursor.position
          const events=Score.motionMidi(take,n,chase)
          const owned=new Set(this.active)
          if(old&&old!==take){
            const keep=new Set(events.map(e=>e.cc))
            for(const e of Score.motionMidi(old,0,true)){
              if(e.tick||keep.has(e.cc)||![1,11].includes(e.cc))continue
              events.unshift({cc:e.cc,tick:0,value:e.cc===1?0:127})
            }
          }
          this.native.set(i,take)
          for(const cc of [1,7,11,74]){
            if(take?.points.some(e=>e.cc===cc))this.active.add(ch*128+cc)
          }
          for(const {tick:at,cc,value} of events){
            const id=ch*128+cc
            if(owned.has(id))continue
            if(!ports.send([0xb0|ch,cc,value],stamp+elapsed(at)*1000))return
            ports.cc.set(id,value)
          }
        }
      }
      this.next=tick+24
    }
  }
  return {find,lower,count,targets,presets,TakePair,TakeCapture,thinLanes,range,Audition,put,remove,importChoices,planImport,Capture,Playback}
})()
