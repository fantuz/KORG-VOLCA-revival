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
      truncated:Math.max(0,project.chain.length-16)}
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

  function toStudio(data,source){
    const set=model.read(data), merge=source!=null
    const project=merge?score.clone(score.upgrade(source)):score.make()
    const counts={patterns:set.patterns.length,notes:0,hits:0,packed:0,droppedHits:0,expression:0,
      skippedUnits:0,linkChanges:0,flux:0,storedFlux:0,collisions:0,rounded:0,shifted:0,
      gates:0,retriggered:0}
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
        if((mode==='a'||mode==='b') && unit!==mode){counts.skippedUnits++;continue}
        for(const [i,part] of panel.parts.entries()){
          const row=project.scenes[index][first+i]
          writeRow(row,part,unit,pattern,counts)
          count(row,part,counts)
        }
      }
    }
    warnings.push('Studio uses its own sounds. Keep the simulator set for tone, modulation, drum controls, expression and Flux.')
    if(counts.linkChanges) warnings.push(`Studio uses one link mode (${project.linked?'alternating':'simultaneous'}). ${counts.linkChanges} patterns change timing.`)
    if(counts.skippedUnits) warnings.push(`${counts.skippedUnits} unselected units ${merge?'keep their original Studio parts':'are left blank'}.`)
    if(counts.packed) warnings.push(`${counts.packed} lanes reordered for skips or starting position.`)
    if(counts.expression) warnings.push(`${counts.expression} synth pads lose volume changes. Quiet pads may sound.`)
    if(counts.droppedHits) warnings.push(`${counts.droppedHits} drum half-step or roll hits omitted.`)
    if(counts.flux) warnings.push(`${counts.flux} Flux events replace synth pads. ${counts.shifted} shifted, ${counts.rounded} pitches rounded, ${counts.collisions} collisions omitted, ${counts.gates} gate adjustments, ${counts.retriggered} ties retriggered.`)
    if(counts.storedFlux) warnings.push(`${counts.storedFlux} disabled Flux events stay in the simulator set.`)
    return {project:score.validate(project),warnings,counts}
  }
  return {fromStudio,toStudio}
})()
if(typeof module==='object' && module.exports) module.exports=globalThis.TribeStudio
