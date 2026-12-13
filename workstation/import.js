// Import editable scores into a fresh Studio project. Never resolve media names.
'use strict'
globalThis.importLibrary = function(draft) {
  const S = globalThis.Score
  const warnings = new Set()
  const warn = text => warnings.add(text)
  const object = v => v && typeof v==='object' && !Array.isArray(v)
  const id = v => typeof v==='string' && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(v)
  const label = v => typeof v==='string' && v.trim() && v.length<=512 && !/[\u0000-\u001f\u007f]/.test(v)
  function check(ok) {
    if(!ok)throw new Error('Invalid library draft. Check the original .revival.json with the librarian.')
  }
  function fields(obj, names){
    const keys=names.split(' ')
    check(object(obj) && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)))
  }
  function list(a,min,max){check(Array.isArray(a)&&a.length>=min&&a.length<=max)}
  function number(n,min,max){check(Number.isInteger(n)&&n>=min&&n<=max)}
  function positions(a,min,max){
    list(a,min,max)
    for(const n of a)number(n,1,max)
    check(new Set(a).size===a.length)
    return [...a].sort((a,b)=>a-b)
  }

  function bass(score){
    fields(score,'lanes muted')
    list(score.lanes,1,3)
    const muted=positions(score.muted,0,3)
    const lanes=score.lanes.map(lane=>{
      fields(lane,'active events')
      const active=positions(lane.active,1,16)
      const pads=active.concat(Array.from({length:16},(_,j)=>j+1).filter(n=>!active.includes(n)))
      if(active.some((n,j)=>n!==j+1))
        warn('Bass active pads were packed in playback order. Skipped pads follow them as hidden steps.')
      const part=S.empty(0)
      part.length=active.length
      list(lane.events,0,16)
      for(const e of lane.events){
        fields(e,'step pitch gate link velocity pad')
        number(e.step,1,16);number(e.pitch,0,127);number(e.gate,1,255);number(e.velocity,0,255)
        check(typeof e.link==='boolean' && [null,15,16].includes(e.pad))
        const cell=part.steps[pads.indexOf(e.step)]
        check(cell.note===null)
        // Resolve Groove at the printed pad before compacting sparse patterns.
        const pulse=[1,4,7,9,12,15].includes(e.step)
        let note=e.pitch+(e.pad===15&&pulse?7:e.pad===16&&e.step>=13?12:0)
        if(note>127)note-=12
        if(e.pad!==null)warn('Bass Groove pad shifts were written into the pitches.')
        let velocity=e.velocity
        if(!velocity||velocity>127){
          velocity=pulse?127:88
          warn('Bass velocities outside 1–127 use Groove accents.')
        }
        if(e.gate>6)warn('Bass gates above six clocks were shortened.')
        Object.assign(cell,{note,velocity,gate:Math.min(e.gate,6),slide:e.link})
      }
      return part
    })
    if(lanes.length!==3)warn('Grouped Bass lanes were copied to separate VCO rows.')
    const layout=lanes.length===1?[0,0,0]:lanes.length===2?[0,0,1]:[0,1,2]
    return {parts:layout.map(i=>S.clone(lanes[i])),muted}
  }

  function keys(score){
    fields(score,'steps divisor cutoff delay_time smooth events')
    const {steps,divisor}=score
    number(steps,1,16)
    check([1,2,4].includes(divisor)&&typeof score.smooth==='boolean')
    for(const values of [score.cutoff,score.delay_time]){
      if(values===null)continue
      list(values,steps,steps)
      for(const value of values)number(value,0,127)
    }
    list(score.events,0,24*steps)
    const seen=new Set()
    for(const e of score.events){
      check(object(e))
      number(e.tick,0,steps*24-1)
      check(!seen.has(e.tick));seen.add(e.tick)
      if(Object.hasOwn(e,'rest')){
        fields(e,'tick rest');check(e.rest===true)
        continue
      }
      fields(e,'tick pitches gate link velocity')
      number(e.gate,1,255);number(e.velocity,1,127)
      check(typeof e.link==='boolean')
      list(e.pitches,1,3)
      for(const [i,note] of e.pitches.entries()){
        number(note,0,127)
        check(!i||note>=e.pitches[i-1])
      }
    }
    const part=S.empty(3)
    part.length=steps*divisor
    if(part.length>16)return {skip:'divided Keys loop exceeds 16 Studio steps'}
    if(divisor!==1)warn('Keys tempo division was expanded into individual steps.')
    if(score.delay_time!==null)warn('Keys delay motion stays in the library.')
    if(score.smooth)warn('Keys cutoff is stepped in Studio. Smooth motion stays in the library.')
    if(score.cutoff)for(let i=0;i<part.length;i++)part.steps[i].cutoff=score.cutoff[Math.floor(i/divisor)]
    const events=[...score.events].sort((a,b)=>a.tick-b.tick)
    for(const [i,e] of events.entries()){
      if(e.rest){
        warn('Explicit Keys rests were converted into note endings.')
        continue
      }
      const note=e.pitches[0],tick=e.tick*divisor
      const chord=Object.keys(S.chords).find(key=>{
        const shape=S.chords[key]
        return shape.length===e.pitches.length&&shape.every((n,j)=>n+note===e.pitches[j])
      })
      if(!chord)return {skip:'unsupported Keys chord shape'}
      const cell=part.steps[Math.floor(tick/24)]
      if(cell.note!==null)return {skip:'multiple Keys attacks in one Studio step'}
      const next=events[i+1]?.tick??(events[0].tick+24*steps)
      const gate=divisor*Math.min(e.gate,next-e.tick)
      if(gate>96)warn('Keys gates above 96 ticks were shortened.')
      if(e.link)warn('Linked Keys chords retrigger in Studio.')
      Object.assign(cell,{note,chord,gate:Math.min(96,gate),offset:tick%24,velocity:e.velocity})
    }
    return {parts:[part]}
  }

  function drums(score){
    fields(score,'kick snare hat')
    const parts=['kick','snare','hat'].map((name,i)=>{
      const values=score[name],part=S.empty(5+i)
      list(values,1,8)
      part.length=values.length
      for(const [j,v] of values.entries()){
        number(v,0,127)
        part.steps[j].velocity=v
      }
      return part
    })
    return {parts}
  }

  if(draft?.format==='revival-library/2'){
    fields(draft,'format records studio')
    list(draft.records,0,0)
    fields(draft.studio,'id project')
    check(draft.studio.id==='web-studio')
    return {project:S.clone(S.validate(draft.studio.project)),warnings:[]}
  }

  const project=S.make(false)
  fields(draft,'format records')
  check(draft.format==='revival-library/1')
  list(draft.records,1,4096)
  const ids=new Set(), units=new Map(), rows=[]
  for(const row of draft.records){
    fields(row,'id unit model kind title missing media data')
    check(id(row.id)&&id(row.unit)&&!ids.has(row.id)&&label(row.model)&&label(row.title))
    check(!units.has(row.unit)||units.get(row.unit)===row.model)
    ids.add(row.id);units.set(row.unit,row.model)
    check(Array.isArray(row.missing)&&row.missing.every(label)&&object(row.media))
    if(Object.keys(row.media).length)warn('Media references stay in the library. No attachments were opened.')
    if(row.kind==='program'||row.kind==='performance'){
      warn('Program notes and performance records stay in the library.')
      continue
    }
    check(row.kind==='pattern')
    if(!['bass','keys','monotribe'].includes(row.model)){
      warn('Skipped '+row.id+' (unsupported instrument).')
      continue
    }
    fields(row.data,'slot score')
    const {slot,score}=row.data
    if(slot!=='working'&&slot!=='unknown'){
      if(row.model==='monotribe')check(slot==='saved')
      else number(slot,1,8)
    }
    if(row.missing.length||score===null||slot==='unknown'){
      warn('Skipped '+row.id+' (incomplete pattern).')
      continue
    }
    rows.push(row)
  }
  // Only a complete set of Studio exports has an agreed scene and tempo.
  const web=['web-bass','web-keys','web-tribe-a','web-tribe-b']
  function sketch(row){
    const index=web.indexOf(row.unit)
    if(index<0||row.model!==['bass','keys','monotribe','monotribe'][index])return null
    const match=/^Web sketch ([A-H]) · [^·]+ · (.+) \((\d{2,3}) BPM\)$/.exec(row.title)
    if(!match||row.id!==row.unit+'-'+match[1].toLowerCase()||row.data.slot!=='working')return null
    return {letter:match[1],name:match[2],bpm:Number(match[3])}
  }
  const tags=rows.map(sketch)
  const tag=tags[0]
  const webSet=tag&&tag.bpm>=40&&tag.bpm<=240&&tag.name.length<=64&&
    tags.every(t=>t&&t.name===tag.name&&t.bpm===tag.bpm)&&
    new Set(tags.map(t=>t.letter)).size*4===rows.length
  if(webSet){
    project.name=tag.name
    project.bpm=tag.bpm
  }else{
    project.name='Library sketches'
    warn('Patterns use Studio sounds and 120 BPM. Scenes follow record order per instrument.')
  }
  const tribes=[...new Set(rows.filter(row=>row.model==='monotribe').map(row=>row.unit))]
  const assigned=web.slice(2).map(unit=>tribes.includes(unit)?unit:null)
  for(const unit of tribes){
    if(assigned.includes(unit))continue
    const slot=assigned.indexOf(null)
    if(slot>=0)assigned[slot]=unit
  }
  const counts=new Map(), used=new Set()
  let muted
  for(const [j,row] of rows.entries()){
    const {model,unit}=row
    const first=model==='bass'?0:model==='keys'?3:assigned.indexOf(unit)===0?5:9
    if(model==='monotribe'&&!assigned.includes(unit)){
      warn('Skipped '+row.id+' (only two Monotribe units fit).')
      continue
    }
    const index=webSet?S.letters.indexOf(tags[j].letter):(counts.get(first)??0)
    if(index>=S.letters.length){
      warn('Skipped '+row.id+' (all eight scenes for this part are full).')
      continue
    }
    const convert=model==='bass'?bass:model==='keys'?keys:drums
    const item=convert(row.data.score)
    if(item.skip){warn('Skipped '+row.id+' ('+item.skip+').');continue}
    if(model==='bass'){
      if(muted&&muted.join()!==item.muted.join()){
        warn('Skipped '+row.id+' (Bass mutes differ across scenes and the mixer is shared).')
        continue
      }
      muted=item.muted
      muted.forEach(vco=>{project.mix[vco-1].mute=true})
    }
    item.parts.forEach((part,i)=>{project.scenes[index][first+i]=part})
    counts.set(first,index+1)
    used.add(index)
  }
  if(!used.size)throw new Error('No compatible complete patterns. '+[...warnings].join(' '))
  project.chain=[...used].sort((a,b)=>a-b).map(i=>S.letters[i]).join('')
  project.scene=S.letters.indexOf(project.chain[0])
  return {project:S.validate(project),warnings:[...warnings]}
}
