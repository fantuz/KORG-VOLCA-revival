// Native Studio projects. Convert data only, with no file, MIDI or audio access.
'use strict'
globalThis.TribeStudio=(()=>{
  if(typeof module==='object' && module.exports) require('../workstation/project.js')
  const score=globalThis.Score
  const panel=globalThis.TribePanel ?? require('./panel.js')
  const model=globalThis.TribePerformance ?? require('./performance.js')
  const units=[['a',4],['b',8]]
  const order=p=>[...p.chain].map(letter=>score.letters.indexOf(letter))
  const slots=s=>Number(s.note!==null)+Number(s.half!==null)
  const rowName=(scene,unit)=>'scene '+score.letters[scene]+' / unit '+unit.toUpperCase()
  const sameEvents=(a,b)=>a.length===b.length && a.every((e,i)=>
    ['at','pitch','gate','tie'].every(k=>e[k]===b[i][k]))
  const {sameSynth:sameRow,fluxMatches:matches,fluxGrid:ribbon}=score
  const losses=()=>({collisions:0,rounded:0,shifted:0,gates:0,retriggered:0})
  const local=(p,start)=>start/(p.mode==='link'?2:1)
  const activeCount=pads=>pads.filter(s=>s.active).length
  const extraHits=pads=>pads.reduce((n,s)=>s.active?
    n+(s.level?s.roll-1:0)+(s.half?s.roll:0):n,0)
  const drumCounts=()=>({drumRows:0,drumHits:0,staleDrums:0})
  const motionCounts=()=>({motionRows:0,motionPoints:0,volumePads:0,staleMotion:0})
  const synthIndex=t=>t.unit==='a'?4:8
  function addMotion(counts,t){
    counts.motionRows++
    counts.motionPoints+=t.points.length
    counts.volumePads+=t.pads.filter(s=>s.volume!==100).length
  }
  const drumName=t=>rowName(t.scene,t.unit)+' '+t.part
  const drumIndex=t=>(t.unit==='a'?4:8)+panel.parts.indexOf(t.part)

  // Recover a shared 32-step window when possible. Other Studio rows are
  // already packed from that window, so undo their rotation exactly once.
  function restorePads(project,patterns,counts,warnings){
    const stale=[],staleMotion=[],motions=[]
    for(const [scene,pattern] of patterns.entries()){
      const takes=[]
      for(const t of project.monotribeDrums??[]){
        if(t.scene!==scene)continue
        if(!score.drumMatches(project.scenes[scene][drumIndex(t)],t)){
          stale.push(drumName(t))
          continue
        }
        takes.push(t)
        counts.drumRows++
        counts.drumHits+=extraHits(t.pads)
      }
      for(const t of project.monotribeMotion??[]){
        if(t.scene!==scene)continue
        if(!score.motionTake(project,scene,synthIndex(t))){
          staleMotion.push(rowName(scene,t.unit))
          continue
        }
        takes.push({...t,part:'synth'})
        motions.push(t)
        addMotion(counts,t)
      }
      if(!takes.length)continue
      const p=pattern.panel
      // An eight-cell Flux grid can cover a shorter physical synth cycle.
      // Determine the loop period from the original pads before searching.
      for(const t of takes)p[t.unit][t.part]=score.clone(t.pads)
      const cycle=panel.cycle(p)
      let start=0
      while(start<cycle && !takes.every(t=>local(p,start)%activeCount(t.pads)===t.rotation))start+=32
      if(start>=cycle){
        // Studio can change the common link mode or shorten unrelated rows,
        // leaving no compatible window. Keep the audible order in this case.
        warnings.push('Scene '+score.letters[scene]+' has no common pad start. Kept playback order with packed pads.')
        for(const t of takes)p[t.unit][t.part]=score.clone(score.drumPads(t))
        continue
      }
      pattern.start=start
      if(start)for(const [unit] of units)for(const part of panel.parts){
        if(takes.some(t=>t.unit===unit&&t.part===part))continue
        const row=p[unit][part], n=activeCount(row), shift=local(p,start)%n
        p[unit][part]=row.map((s,j)=>j<n?row[(n+j-shift)%n]:s)
      }
    }
    counts.staleDrums=stale.length
    if(counts.drumRows)warnings.push(`Recovered ${counts.drumRows} drum rows with ${counts.drumHits} extra strikes per pass.`)
    if(stale.length)warnings.push('Kept the edited Studio grid for '+stale.join(', ')+'. Its earlier drum settings stay in the source project.')
    counts.staleMotion=staleMotion.length
    if(motions.length)warnings.push(`Recovered ${counts.motionRows} synth rows with ${counts.volumePads} volume changes and ${counts.motionPoints} simulator CC events.`)
    if(staleMotion.length)warnings.push('Kept the Studio synth grid for '+staleMotion.join(', ')+'. Earlier pad volumes and CC events remain inactive in the source project.')
    return motions
  }

  function restoreTakes(project,patterns,counts,warnings){
    const stale=[]
    for(const take of project.monotribeFlux??[]){
      const {scene,unit,events}=take
      const row=project.scenes[scene][unit==='a'?4:8]
      const current=matches(row,take)
      if(!current) stale.push(rowName(scene,unit))
      patterns[scene].flux[unit]={on:current && take.on,events:score.clone(events)}
      counts.takes++
      counts.preserved+=events.length
    }
    counts.stale=stale.length
    if(counts.takes) warnings.push(`Recovered ${counts.preserved} exact Flux events across ${counts.takes} takes. Switching Flux off plays the underlying synth pads.`)
    if(stale.length) warnings.push('Studio notes differ from the saved Flux projection in '+stale.join(', ')+'. Kept the Studio notes and loaded these takes switched off.')
  }
  // Count occupied slots over one pass of each active lane, before tie expansion.
  function count(row,part,counts){
    for(const cell of row.steps.slice(0,row.length)){
      if(part==='synth') counts.notes+=slots(cell)
      else if(cell.velocity) counts.hits++
    }
  }
  function fromStudio(data){
    const project=score.upgrade(data)
    const counts={patterns:project.scenes.length,notes:0,hits:0,otherCells:0,locks:0,
      muted:0,timing:project.timing?.length??0,automation:project.automation?.length??0,
      truncated:Math.max(0,project.chain.length-16),takes:0,preserved:0,stale:0,...drumCounts(),...motionCounts()}
    const warnings=['Simulator playback uses its own sounds and levels. Keep the Studio file for its mix, effects, metadata and other instruments.']
    if(project.monotribeOriginal)warnings.unshift('Open original Live set restores the stored performance, including hidden parts. Import both units uses the current Studio grids and takes instead.')
    const patterns=project.scenes.map(scene=>{
      const p={format:'monotribe-panel/1',mode:project.linked?'link':'both',bpm:project.bpm}
      for(const [index,row] of scene.entries()) if(index<4 || index>=12)
        counts.otherCells+=row.steps.filter(cell=>score.active(cell,index)).length
      for(const [unit,first] of units){
        p[unit]={tone:unit==='a'?{wave:'saw',cutoff:1800,env:'decay'}:{wave:'square',cutoff:1100,env:'gate'}}
        for(const [i,part] of panel.parts.entries()){
          const row=scene[first+i]
          count(row,part,counts)
          counts.locks+=row.locks.filter(Boolean).length
          p[unit][part]=row.steps.map((s,n)=>part==='synth'
            ?{active:n<row.length,...s,volume:100}
            :{active:n<row.length,level:s.velocity,half:0,roll:1})
        }
      }
      return model.read(p).patterns[0]
    })
    for(let i=4;i<12;i++) if(!score.audible(project,i)||!project.mix[i].level||!project.master) counts.muted++
    const motions=restorePads(project,patterns,counts,warnings)
    if(!counts.notes && !counts.hits && !counts.drumHits) warnings.push('All Monotribe lanes are empty. This import will play silence.')
    if(counts.muted) warnings.push(`${counts.muted} muted or silent Studio lanes can sound here.`)
    if(counts.otherCells) warnings.push(`${counts.otherCells} occupied cells on other instruments stay in Studio.`)
    if(counts.locks||counts.automation) warnings.push(`${counts.locks} Monotribe locks and ${counts.automation} automation lanes stay in Studio.`)
    if(counts.truncated) warnings.push(`Only the first 16 chain entries fit. ${counts.truncated} entries stay in Studio.`)
    if(counts.timing) warnings.push(`${counts.timing} timing changes stay in Studio. Playback uses ${project.bpm} BPM.`)
    if(project.chaining) warnings.push('Each chain entry restarts for 32 steps here. Studio uses its own bar lengths and continues repeated scenes.')
    restoreTakes(project,patterns,counts,warnings)
    let set=model.upgrade({format:'monotribe-set/1',patterns,selected:project.scene,
      chain:project.chaining,order:order(project).slice(0,16)})
    if(counts.motionPoints){
      set=model.modern(set)
      for(const t of motions)set.patterns[t.scene].automation[t.unit]=score.clone(t.points)
      model.validate(set)
    }
    return {set,warnings,counts}
  }

  function writeDrum(row,part,unit,pattern,scene,drums,counts,protectedRows){
    const pads=pattern.panel[unit][part], length=activeCount(pads)
    const rotation=local(pattern.panel,pattern.start)%length
    const entry={scene,unit,part,rotation,pads}
    const packed=score.drumPads(entry)
    const grid={length,steps:packed.map(s=>({velocity:s.level}))}
    const i=drums.findIndex(t=>t.scene===scene&&t.unit===unit&&t.part===part)
    const old=drums[i], reordered=packed.some((s,j)=>s!==pads[j])
    const detail=pads.some(s=>s.half||s.roll!==1)
    // The imported display may be packed because Studio changed the shared
    // link mode. Preserve the source layout when that display is untouched.
    if(old && !reordered && score.drumMatches(row,old) &&
      score.drumPads(old).every((s,j)=>['active','level','half','roll'].every(k=>s[k]===packed[j][k])))return
    if(old && !score.drumMatches(row,old)){
      if(score.drumMatches(row,entry) && !detail)return
      if(score.drumMatches(grid,old)){
        protectedRows.push(drumName(entry))
        return
      }
    }
    // A plain Studio row stays plain when a different lane's recovered
    // start necessitated rotating its display without changing its music.
    const carry=detail || reordered && (old || !score.drumMatches(row,entry) ||
      pads.some((s,j)=>s.active!==(j<length)))
    if(reordered)counts.packed++
    Object.assign(row,grid)
    if(carry){
      if(old)drums[i]=entry
      else drums.push(entry)
    }else if(old)drums.splice(i,1)
  }

  function writeSynthGrid(row,unit,pattern,counts){
    const pads=pattern.panel[unit].synth, active=pads.filter(s=>s.active)
    const start=local(pattern.panel,pattern.start)%active.length
    const flux=pattern.flux[unit]
    counts.expression+=active.filter(s=>s.volume!==100).length
    if(flux.on){
      counts.flux+=flux.events.length
      row.length=8
      row.steps=ribbon(flux.events,counts)
      return
    }
    counts.storedFlux+=flux.events.length
    // Pack skips into Studio's hidden tail. Preserve hidden cells and use
    // the selected 32-step window as the lane's first audible position.
    const packed=[...active.slice(start),...active.slice(0,start),...pads.filter(s=>!s.active)]
    if(packed.some((s,i)=>s!==pads[i])) counts.packed++
    row.length=active.length
    row.steps=packed.map(s=>({note:s.note,gate:s.gate,tie:s.tie,half:s.half}))
  }

  function writeMotion(row,before,pattern,scene,unit,context,index,stale){
    const {motions,merge}=context, old=motions[index]
    const pads=pattern.panel[unit].synth, length=activeCount(pads)
    const rotation=local(pattern.panel,pattern.start)%length
    const flux=pattern.flux[unit].on, points=pattern.automation?.[unit]??[]
    const packed=score.drumPads({pads,rotation})
    const changed=!sameRow(before,row)
    const detail=points.length || pads.some((s,j)=>s.volume!==100 || s.active!==(j<length)) ||
      !sameRow(row,{length,steps:packed})
    // Keep dormant source data through a no-op update, including layouts
    // that could only be shown as packed pads in the simulator.
    if(stale && !changed && !detail)return
    if(old && !stale && !changed && !rotation && !pads.some((s,j)=>s.active!==(j<length)) &&
      old.flux===flux && score.drumPads(old).every((s,j)=>s.volume===pads[j].volume &&
        ['active','note','gate','tie','half'].every(k=>s[k]===pads[j][k])) &&
      old.points.length===points.length && old.points.every((p,j)=>
        p.at===points[j].at && p.cc===points[j].cc && p.value===points[j].value))return
    if(!detail && !(rotation && (old||!merge||changed))){
      if(old)motions.splice(index,1)
      return
    }
    const entry={scene,unit,flux,length:row.length,steps:score.clone(row.steps),rotation,pads,points}
    if(old)motions[index]=entry
    else motions.push(entry)
  }

  function writeSynth(row,pattern,scene,unit,context,skip){
    const {takes,motions,project,counts,protectedRows}=context
    const flux=pattern.flux[unit], events=flux.events
    const i=takes.findIndex(t=>t.scene===scene && t.unit===unit)
    const m=motions.findIndex(t=>t.scene===scene && t.unit===unit)
    const motion=motions[m], staleMotion=motion && !score.motionTake(project,scene,synthIndex(motion))
    const old=takes[i], before={length:row.length,steps:row.steps}
    const stale=old && !matches(row,old) && sameEvents(old.events,events)
    // An earlier simulator set may be supplied alongside a newer Studio
    // source. An old recording must never flatten the newer notes.
    if(stale && flux.on){
      protectedRows.push(rowName(scene,unit))
      return
    }
    if(!skip) writeSynthGrid(row,unit,pattern,counts)
    if((stale && sameRow(row,old) && !sameRow(row,before)) ||
      (staleMotion && sameRow(row,motion) && (!sameRow(row,before)||flux.on!==!!score.fluxTake(project,scene,synthIndex(motion))))){
      Object.assign(row,before)
      protectedRows.push(rowName(scene,unit))
      return
    }
    if(!skip)writeMotion(row,before,pattern,scene,unit,context,m,staleMotion)
    if(stale && sameRow(row,before))return
    if(!events.length){
      if(old) takes.splice(i,1)
      return
    }
    if(skip && flux.on) counts.suppressed++
    const entry={scene,unit,on:flux.on && !skip,events,length:row.length,steps:score.clone(row.steps)}
    if(old) takes[i]=entry
    else takes.push(entry)
  }

  function toStudio(data,source,{preserveFlux=true,preserveDrums=preserveFlux,includeOriginal=false}={}){
    const set=model.read(data), merge=source!=null
    const project=merge?score.clone(score.upgrade(source)):score.make()
    const takes=project.monotribeFlux??[], motions=project.monotribeMotion??[], protectedRows=[]
    const drums=project.monotribeDrums??[], protectedDrums=[]
    const counts={patterns:set.patterns.length,notes:0,hits:0,packed:0,droppedHits:0,expression:0,
      skippedUnits:0,linkChanges:0,flux:0,storedFlux:0,...losses(),
      takes:0,preserved:0,suppressed:0,protected:0,automation:0,...drumCounts(),...motionCounts()}
    const context={takes,motions,project,merge,counts,protectedRows}
    const warnings=[]
    if(merge){
      warnings.push('Replaces Monotribe sequences by scene number. Keeps original Studio tempo, timing, scene order, link mode, locks by position, mix, samples, metadata and all other instruments.')
    }else{
      const first=set.chain?set.order[0]:set.selected
      Object.assign(project,{name:'Monotribe',scene:set.selected,chaining:set.chain,
        linked:set.patterns[first].panel.mode==='link',bpm:set.patterns[0].panel.bpm,
        chain:set.order.map(i=>score.letters[i]).join(''),timing:[{bar:1,tick:0,meter:'8/4'}]})
      warnings.push('New Monotribe-only project. One 8/4 bar per pattern. Consecutive repeats keep Studio lane positions.')
    }
    for(const [index,pattern] of set.patterns.entries()){
      const mode=pattern.panel.mode
      if((mode==='link')!==project.linked) counts.linkChanges++
      for(const [unit,first] of units){
        counts.automation+=pattern.automation?.[unit].length??0
        const skip=(mode==='a'||mode==='b') && unit!==mode
        if(skip){
          counts.skippedUnits++
          if(!merge) writeSynth(project.scenes[index][first],pattern,index,unit,context,true)
          continue
        }
        for(const [i,part] of panel.parts.entries()){
          const row=project.scenes[index][first+i]
          if(part==='synth') writeSynth(row,pattern,index,unit,context,false)
          else writeDrum(row,part,unit,pattern,index,drums,counts,protectedDrums)
          count(row,part,counts)
        }
      }
    }
    if(!preserveFlux)delete project.monotribeOriginal
    else if(!merge&&includeOriginal)project.monotribeOriginal=score.clone(set)
    if(project.monotribeOriginal)warnings.unshift(merge?
      'Keeps the earlier Live original unchanged. Use New Studio project to store this performance separately.':
      'Includes the complete Live original for audition and recovery, including both units, hidden pads, sounds and unused patterns. Studio tracks use the Studio mix.')
    else warnings.push('Studio uses its own sounds. Keep the simulator set for tone, modulation and individual drum controls.')
    if(counts.linkChanges) warnings.push(`Studio uses one link mode (${project.linked?'alternating':'simultaneous'}). ${counts.linkChanges} patterns change timing.`)
    if(counts.skippedUnits) warnings.push(`${counts.skippedUnits} unselected units ${merge?'keep their original Studio parts':'are left blank'}. Their simulator pad volumes and CC events stay in the set.`)
    if(counts.packed) warnings.push(`${counts.packed} lanes reordered for skips or starting position.`)
    if(!preserveFlux && counts.expression) warnings.push(`${counts.expression} synth pads lose volume changes. Quiet pads may sound.`)
    counts.protectedDrums=protectedDrums.length
    if(protectedDrums.length)warnings.push('Kept newer Studio drum edits in '+protectedDrums.join(', ')+'.')
    if(preserveDrums && drums.length){
      project.monotribeDrums=drums
      for(const t of drums){
        if(score.drumMatches(project.scenes[t.scene][drumIndex(t)],t)){
          counts.drumRows++
          counts.drumHits+=extraHits(t.pads)
        }else counts.staleDrums++
      }
      warnings.push(`Saved ${drums.length} drum rows with ${counts.drumHits} extra strikes per pass. Older Studio versions may reject this project.`)
      if(counts.staleDrums)warnings.push(`${counts.staleDrums} earlier drum rows remain inactive because the Studio grid changed.`)
    }else{
      delete project.monotribeDrums
      if(drums.length){
        for(const t of drums)if(score.drumMatches(project.scenes[t.scene][drumIndex(t)],t))
          counts.droppedHits+=extraHits(t.pads)
        warnings.push(`Compatibility export omits ${drums.length} drum rows of pad settings, including ${counts.droppedHits} half-step or roll strikes.`)
      }
    }
    if(counts.flux) warnings.push(`The Studio grid approximates ${counts.flux} Flux events. ${counts.shifted} shifted, ${counts.rounded} pitches rounded, ${counts.collisions} collisions omitted, ${counts.gates} gate adjustments, ${counts.retriggered} ties retriggered.`)
    counts.protected=protectedRows.length
    if(protectedRows.length) warnings.push('Kept the newer Studio synth edits in '+protectedRows.join(', ')+'. For the original take alone, create a new project.')
    if(preserveFlux && takes.length){
      project.monotribeFlux=takes
      counts.takes=takes.length
      counts.preserved=takes.reduce((n,t)=>n+t.events.length,0)
      warnings.push(`Saved ${counts.preserved} exact Flux events across ${counts.takes} takes for reopening in the simulator. Older Studio versions may reject this project.`)
      if(counts.suppressed) warnings.push(`${counts.suppressed} takes on unselected units were stored switched off.`)
    }else{
      delete project.monotribeFlux
      if(takes.length) warnings.push(`Compatibility export omits all ${takes.length} saved Flux takes, including disabled takes. Keep your original projects.`)
    }
    if(preserveFlux && motions.length){
      project.monotribeMotion=motions
      for(const t of motions){
        if(score.motionTake(project,t.scene,synthIndex(t)))addMotion(counts,t)
        else counts.staleMotion++
      }
      warnings.push(`Saved ${counts.motionRows} active synth rows with ${counts.volumePads} volume changes and ${counts.motionPoints} simulator CC events. Older Studio versions may reject this project.`)
      if(counts.staleMotion)warnings.push(`${counts.staleMotion} earlier synth rows remain inactive because the Studio grid or Flux state changed.`)
    }else{
      delete project.monotribeMotion
      if(motions.length)warnings.push(`Compatibility export omits original synth pad settings and ${motions.reduce((n,t)=>n+t.points.length,0)} simulator CC events.`)
    }
    return {project:score.validate(project),warnings,counts}
  }
  function ribbonDemo(){
    const p=score.ribbonRelay()
    const s=model.modern(fromStudio(p).set)
    s.patterns.length=2
    for(const [i,pat] of s.patterns.entries()){
      Object.assign(pat.analog.a,{lfo:'sine',depth:24,target:'filter',resonance:35,drive:22,drumModel:'analog'})
      Object.assign(pat.analog.b,{lfo:'triangle',target:'pitch',hold:48,drumModel:'analog',drumTune:i?2:0})
      Object.assign(pat.analog.b.drums.hat,{decay:72,level:75})
    }
    p.monotribeOriginal=model.validate(s)
    return score.validate(p)
  }
  return {fromStudio,toStudio,ribbonDemo}
})()
if(typeof module==='object' && module.exports) module.exports=globalThis.TribeStudio
