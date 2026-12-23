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
  const sameRow=(a,b)=>a.length===b.length && a.steps.every((s,i)=>
    ['note','half','gate','tie'].every(k=>s[k]===b.steps[i][k]))
  const losses=()=>({collisions:0,rounded:0,shifted:0,gates:0,retriggered:0})
  // Studio owns the audible grid. Compare field values, including hidden
  // cells. Metadata order, mix and lock changes cannot invalidate a take.
  function matches(row,take){
    return sameRow(row,take) && (!take.on ||
      sameRow(row,{length:8,steps:ribbon(take.events,losses())}))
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
    if(counts.takes) warnings.push(`Recovered ${counts.preserved} exact Flux events across ${counts.takes} takes. Switching Flux off plays the Studio grid.`)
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
      truncated:Math.max(0,project.chain.length-16),takes:0,preserved:0,stale:0}
    const warnings=['Simulator playback uses its own sounds and levels. Keep the Studio file for its mix, effects, metadata and other instruments.']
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
    if(!counts.notes && !counts.hits) warnings.push('All Monotribe lanes are empty. This import will play silence.')
    if(counts.muted) warnings.push(`${counts.muted} muted or silent Studio lanes can sound here.`)
    if(counts.otherCells) warnings.push(`${counts.otherCells} occupied cells on other instruments stay in Studio.`)
    if(counts.locks||counts.automation) warnings.push(`${counts.locks} Monotribe locks and ${counts.automation} automation lanes stay in Studio.`)
    if(counts.truncated) warnings.push(`Only the first 16 chain entries fit. ${counts.truncated} entries stay in Studio.`)
    if(counts.timing) warnings.push(`${counts.timing} timing changes stay in Studio. Playback uses ${project.bpm} BPM.`)
    if(project.chaining) warnings.push('Each chain entry restarts for 32 steps here. Studio uses its own bar lengths and continues repeated scenes.')
    restoreTakes(project,patterns,counts,warnings)
    const set=model.upgrade({format:'monotribe-set/1',patterns,selected:project.scene,
      chain:project.chaining,order:order(project).slice(0,16)})
    return {set,warnings,counts}
  }

  // Studio has two pitch slots per step with a shared gate. Pick the longest
  // gesture in each slot, then split longer holds into tied whole steps.
  function ribbon(events,counts){
    const grid=Array(16).fill(null)
    for(const event of events){
      const i=Math.min(15,Math.round(event.at/12))
      if(grid[i]) counts.collisions++
      if(!grid[i] || event.gate>grid[i].gate) grid[i]=event
    }
    const notes=grid.flatMap((e,i)=>e?[{...e,start:i*12,note:Math.round(e.pitch/100)}]:[])
    const steps=score.empty(4).steps
    let previous
    for(const [i,e] of notes.entries()){
      if(e.pitch!==e.note*100) counts.rounded++
      if(e.start!==e.at) counts.shifted++
      const end=Math.min(e.start+e.gate,notes[i+1]?.start??192)
      if(end-e.start!==e.gate) counts.gates++
      const tie=e.tie && previous?.end===e.start && previous.note===e.note && e.start%24===0
      if(e.tie && !tie) counts.retriggered++
      for(let at=e.start;at<end;){
        const s=steps[Math.floor(at/24)], next=Math.min(end,at+24-at%24)
        let gate=next-at
        if(at%24){
          s.half=e.note
          if(s.note!==null && s.gate!==gate){
            counts.gates++
            gate=Math.max(gate,s.gate)
          }
        }else{
          s.note=e.note
          s.tie=at>e.start || tie
        }
        s.gate=gate
        at=next
      }
      previous={end,note:e.note}
    }
    return steps
  }

  function writeRow(row,part,unit,pattern,counts){
    const pads=pattern.panel[unit][part], active=pads.filter(s=>s.active)
    const start=pattern.start/(pattern.panel.mode==='link'?2:1)%active.length
    const flux=pattern.flux[unit]
    if(part==='synth'){
      counts.expression+=active.filter(s=>s.volume!==100).length
      if(flux.on){
        counts.flux+=flux.events.length
        row.length=8
        row.steps=ribbon(flux.events,counts)
        return
      }
      counts.storedFlux+=flux.events.length
    }else for(const s of active){
      if(s.level) counts.droppedHits+=s.roll-1
      if(s.half) counts.droppedHits+=s.roll
    }
    // Pack skips into Studio's hidden tail. Preserve hidden cells and use
    // the selected 32-step window as the lane's first audible position.
    const packed=[...active.slice(start),...active.slice(0,start),...pads.filter(s=>!s.active)]
    if(packed.some((s,i)=>s!==pads[i])) counts.packed++
    row.length=active.length
    row.steps=packed.map(s=>part==='synth'?
      {note:s.note,gate:s.gate,tie:s.tie,half:s.half}:{velocity:s.level})
  }

  function writeSynth(row,pattern,scene,unit,takes,counts,protectedRows,skip){
    const flux=pattern.flux[unit], events=flux.events
    const i=takes.findIndex(t=>t.scene===scene && t.unit===unit)
    const old=takes[i], before={length:row.length,steps:row.steps}
    const stale=old && !matches(row,old) && sameEvents(old.events,events)
    // An earlier simulator set may be supplied alongside a newer Studio
    // source. An old recording must never flatten the newer notes.
    if(stale && flux.on){
      protectedRows.push(rowName(scene,unit))
      return
    }
    if(!skip) writeRow(row,'synth',unit,pattern,counts)
    if(stale){
      if(sameRow(row,before)) return
      if(sameRow(row,old)){
        Object.assign(row,before)
        protectedRows.push(rowName(scene,unit))
        return
      }
    }
    if(!events.length){
      if(old) takes.splice(i,1)
      return
    }
    if(skip && flux.on) counts.suppressed++
    const entry={scene,unit,on:flux.on && !skip,events,length:row.length,steps:score.clone(row.steps)}
    if(old) takes[i]=entry
    else takes.push(entry)
  }

  function toStudio(data,source,{preserveFlux=true}={}){
    const set=model.read(data), merge=source!=null
    const project=merge?score.clone(score.upgrade(source)):score.make()
    const takes=project.monotribeFlux??[], protectedRows=[]
    const counts={patterns:set.patterns.length,notes:0,hits:0,packed:0,droppedHits:0,expression:0,
      skippedUnits:0,linkChanges:0,flux:0,storedFlux:0,...losses(),
      takes:0,preserved:0,suppressed:0,protected:0,automation:0}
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
          if(!merge) writeSynth(project.scenes[index][first],pattern,index,unit,takes,counts,protectedRows,true)
          continue
        }
        for(const [i,part] of panel.parts.entries()){
          const row=project.scenes[index][first+i]
          if(part==='synth') writeSynth(row,pattern,index,unit,takes,counts,protectedRows,false)
          else writeRow(row,part,unit,pattern,counts)
          count(row,part,counts)
        }
      }
    }
    warnings.push('Studio uses its own sounds. Keep the simulator set for the original synth pads, tone, modulation, drum controls and expression.')
    if(set.format==='monotribe-set/3') warnings.push('Individual drum settings stay in the simulator. Studio does not apply the '+counts.automation+' simulator CC events.')
    if(counts.linkChanges) warnings.push(`Studio uses one link mode (${project.linked?'alternating':'simultaneous'}). ${counts.linkChanges} patterns change timing.`)
    if(counts.skippedUnits) warnings.push(`${counts.skippedUnits} unselected units ${merge?'keep their original Studio parts':'are left blank'}.`)
    if(counts.packed) warnings.push(`${counts.packed} lanes reordered for skips or starting position.`)
    if(counts.expression) warnings.push(`${counts.expression} synth pads lose volume changes. Quiet pads may sound.`)
    if(counts.droppedHits) warnings.push(`${counts.droppedHits} drum half-step or roll hits omitted.`)
    if(counts.flux) warnings.push(`Studio playback approximates ${counts.flux} Flux events. ${counts.shifted} shifted, ${counts.rounded} pitches rounded, ${counts.collisions} collisions omitted, ${counts.gates} gate adjustments, ${counts.retriggered} ties retriggered.`)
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
    return {project:score.validate(project),warnings,counts}
  }
  return {fromStudio,toStudio}
})()
if(typeof module==='object' && module.exports) module.exports=globalThis.TribeStudio
