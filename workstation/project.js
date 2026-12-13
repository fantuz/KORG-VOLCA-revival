// Musical data and clock arithmetic. Shared by the browser and the offline tests.
'use strict'
globalThis.Score = (() => {
  const version = 'volca-revival/project-1'
  const groups = ['Volca Bass', 'Volca Keys', 'Monotribe A', 'Monotribe B']
  const types = ['bass','bass','bass','keys', ...Array(2).fill(['synth','kick','snare','hat']).flat()]
  const tracks = types.map((type,i) => ({
    group: i<3 ? 0 : i===3 ? 1 : i<8 ? 2 : 3,
    type, label: ['VCO 1','VCO 2','VCO 3','Chords','Synth','Kick','Snare','Hat'][i<8?i:i-4],
    drum: ['kick','snare','hat'].includes(type),
    pitch: [36,43,48,60,72,36,38,42,60,36,38,42][i],
    size: i<4?16:8
  }))
  const chords = {Single:[0], Minor:[0,3,7], Major:[0,4,7], Fifth:[0,7], Sus4:[0,5,7]}
  const letters = 'ABCD'
  const clone = x => JSON.parse(JSON.stringify(x))
  function note(n) {
    return n===null ? '–' : ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][n%12]+(Math.floor(n/12)-1)
  }
  function cell(i) {
    const type=types[i]
    if(type==='synth') return {note:null, gate:14, tie:false, half:null}
    if(type==='bass') return {note:null, gate:4, velocity:100, slide:false}
    if(type==='keys') return {note:null, gate:72, velocity:83, chord:'Minor', offset:0, cutoff:null}
    return {velocity:0}
  }
  function empty(i) {
    return {length:tracks[i].size,steps:Array.from({length:tracks[i].size},()=>cell(i))}
  }
  function active(step,i) {
    return tracks[i].drum ? step.velocity>0 : step.note!==null || (types[i]==='synth' && step.half!==null)
  }
  function make(demo=false) {
    const p={format:version,name:demo?'Night Transit':'Untitled',bpm:120,master:80,
      scene:0,chain:'AABC',chaining:false,
      mix:tracks.map((t,i)=>({level:demo?[80,53,47,68,54,92,70,60,44,70,43,56][i]:72,
        mute:false,solo:false,cutoff:[68,85,75,60,80,92,83,99,65,76,88,103][i],decay:58,color:44})),
      scenes:Array.from({length:4},()=>tracks.map((_,i)=>empty(i)))}
    if(!demo)return p
    p.scenes.forEach((parts,s)=>{
      const notes=(i,list)=>list.forEach(([at,n,options])=>Object.assign(parts[i].steps[at-1],{note:n},options))
      const line=(i,levels)=>{
        parts[i].length=levels.length
        levels.forEach((v,j)=>parts[i].steps[j].velocity=v)
      }
      const root=[36,32,34,36][s]
      notes(0,[[1,root,{gate:6,velocity:121}],[2,root+3,{slide:true,gate:3}],[4,root],
        [7,root+7],[9,root,{gate:5}],[11,root+3],[12,root+7],[15,root+10]])
      if(s!==3)notes(1,[[3,root+12],[6,root+7],[8,root+10],[14,root+7]])
      notes(2,[[1,root+12],[5,root+19],[10,root+15],[16,root+12]])
      notes(3,[[1,60,{offset:3,cutoff:35}],[5,63,{chord:'Major',cutoff:82,offset:2}],
        [9,56,{chord:'Major',cutoff:102,gate:80}],[13,58,{chord:'Sus4',cutoff:54,offset:4}]])
      parts[4].length=5
      notes(4,[[1,72,{gate:24}],[2,72,{gate:8,tie:true}],[3,null,{gate:9,half:67}],
        [4,70,{gate:8,half:75}],[5,null,{gate:12}]])
      line(5,s===3?[0,0,0,0,0,0,0,0]:[114,0,0,0,104,0,0,0])
      line(6,[0,0,0,0,106,0,0,35])
      line(7,[68,0,108,34,0,54,94,0])
      notes(8,s===2?[[2,63],[4,65],[6,67],[8,70]]:[[6,60,{gate:8}],[8,63,{gate:7}]])
      line(9,s===1?[0,0,0,84,0,0,80,0]:[0,0,0,0,0,0,72,0])
      line(10,s===2?[0,54,0,0,0,81,57,97]:[0,0,0,45,0,0,0,0])
      line(11,[68,0,108,34,0,54,94])
    })
    return p
  }

  // Reject partial, newer or wrongly typed projects before replacing a live score.
  function validate(p) {
    function check(ok) {if(!ok)throw new Error('Invalid or unsupported project. Your current project is unchanged.')}
    function shape(o,ref) {
      check(o && typeof o==='object' && !Array.isArray(o))
      check(Object.keys(o).length===Object.keys(ref).length && Object.keys(ref).every(k=>Object.hasOwn(o,k)))
    }
    function array(a,n) {check(Array.isArray(a)&&a.length===n)}
    function int(x,lo,hi) {check(Number.isInteger(x)&&x>=lo&&x<=hi)}
    function bool(x){check(typeof x==='boolean')}
    const ref=make()
    shape(p,ref)
    check(p.format===version && typeof p.name==='string' && p.name.trim() && p.name.length<=64 &&
      !/[\x00-\x1f\x7f]/.test(p.name))
    int(p.bpm,40,240);int(p.master,0,100);int(p.scene,0,3)
    check(typeof p.chain==='string' && /^[A-D]{1,32}$/.test(p.chain))
    bool(p.chaining)
    array(p.mix,12)
    for(const m of p.mix){
      shape(m,ref.mix[0]);bool(m.solo);bool(m.mute);int(m.level,0,100)
      for(const key of ['cutoff','decay','color'])int(m[key],0,127)
    }
    array(p.scenes,4)
    for(const scene of p.scenes){
      array(scene,12)
      for(const [i,part] of scene.entries()){
        shape(part,ref.scenes[0][i])
        int(part.length,1,tracks[i].size)
        array(part.steps,tracks[i].size)
        for(const s of part.steps){
          shape(s,cell(i))
          if(tracks[i].drum){int(s.velocity,0,127);continue}
          if(s.note!==null)int(s.note,0,127)
          if(i<4)int(s.velocity,1,127)
          if(i<3){int(s.gate,1,6);bool(s.slide)}
          else if(i===3){
            int(s.gate,1,96);int(s.offset,0,23)
            if(s.cutoff!==null)int(s.cutoff,0,127)
            check(typeof s.chord==='string' && Object.hasOwn(chords,s.chord))
            if(s.note!==null)check(s.note+chords[s.chord].at(-1)<=127)
          }else{
            int(s.gate,1,24);bool(s.tie)
            if(s.half!==null)int(s.half,0,127)
          }
        }
      }
    }
    return p
  }
  function pitches(s){return chords[s.chord].map(d=>s.note+d)}
  const at=(part,n)=>part.steps[n%part.length]
  // A tie can join an intermediate strike to the following downbeat.
  function synth(part,n,limit=Infinity) {
    const s=at(part,n), notes=[]
    function extend(pitch,gate) {
      let length=gate
      for(let k=n+1;gate===24 && k<limit && k%64!==0;k++){
        const next=at(part,k)
        if(!next.tie||next.note!==pitch)break
        gate=next.half===null?next.gate:Math.min(next.gate,12)
        length+=gate
      }
      return length
    }
    const previous=n>0?at(part,n-1):null
    const linked=s.tie && n%64!==0 && previous && (previous.half!==null ?
      previous.half===s.note && previous.gate>=12 : previous.note===s.note && previous.gate===24)
    if(!linked && s.note!==null){
      const gate=s.half===null?s.gate:Math.min(12,s.gate)
      notes.push({note:s.note,offset:0,gate:extend(s.note,gate),velocity:96})
    }
    if(s.half!==null){
      const gate=s.gate<12?s.gate:extend(s.half,24)-12
      notes.push({note:s.half,offset:12,gate,velocity:86})
    }
    return notes
  }
  function events(part,i,n,limit=Infinity) {
    const t=tracks[i],s=at(part,n)
    if(!active(s,i))return []
    if(t.type==='synth')return synth(part,n,limit)
    const base={velocity:s.velocity,offset:0}
    if(t.drum)return [{...base,note:t.pitch,gate:12}]
    if(i<3){
      const prev=n>0?at(part,n-1):null
      return [{...base,note:s.note,gate:s.gate*4,slideFrom:s.slide&&prev?.gate===6?prev.note:null}]
    }
    let gate=s.gate
    for(let k=1;k<=4;k++){
      const next=at(part,n+k)
      if(next.note!==null){gate=Math.min(gate,24*k+next.offset-s.offset);break}
    }
    return pitches(s).map(note=>({...base,note,gate,offset:s.offset,cutoff:s.cutoff}))
  }
  function audible(p,i){
    const m=p.mix[i]
    return !m.mute && (m.solo||!p.mix.some(x=>x.solo))
  }
  function cursor(p) {
    return {scene:p.chaining?letters.indexOf(p.chain[0]):p.scene,bar:0,step:0,position:0,index:0,queued:null}
  }
  function advance(c,p) {
    c.position++
    if(++c.step<16)return
    c.step=0;c.bar++
    let target=c.queued
    if(target===null && p.chaining){
      c.index=(c.index+1)%p.chain.length
      target=letters.indexOf(p.chain[c.index])
    }
    if(target!==null && target!==c.scene){c.position=0;c.scene=target}
    c.queued=null
  }
  return {version,groups,tracks,chords,letters,note,clone,cell,empty,active,make,validate,
    pitches,events,audible,cursor,advance}
})()
