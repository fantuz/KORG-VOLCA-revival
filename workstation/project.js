// Musical data and clock arithmetic. Shared by the browser and the offline tests.
'use strict'
// CLI readers need the same patch and audio validation as the browser bundle.
if(typeof document==='undefined'&&typeof require==='function'&&typeof module==='object'){
  require('./solo_parts.js')
  require('./fm_capture.js')
  require('./rack_tape.js')
  require('./rack_clips.js')
  require('./kick_capture.js')
  require('../keys/capture.js')
  require('../beats/capture.js')
  require('./samples.js')
  require('./synth.js')
  require('../monotribe/performance.js')
}
globalThis.Score = (() => {
  const version = 'volca-revival/project-2'
  const previous = 'volca-revival/project-1'
  const groups = ['Volca Bass', 'Volca Keys', 'Monotribe A', 'Monotribe B', 'Volca Beats', 'Volca Kick']
  const tribe = ['synth','kick','snare','hat']
  const beats = ['kick','snare','low_tom','high_tom','closed_hat','open_hat','clap','claves','agogo','crash']
  const types = ['bass','bass','bass','keys',...tribe,...tribe,...beats,'kick_bass']
  const labels = ['Synth','Kick','Snare','Hat']
  const names = ['VCO 1','VCO 2','VCO 3','Chords',...labels,...labels,
    'Kick','Snare','Low tom','High tom','Closed hat','Open hat','Clap','Claves','Agogo','Crash','Bass drum']
  // The ten drum pitches mirror beats.conditions.NOTES.
  const roots = [36,43,48,60,72,36,38,42,60,36,38,42,36,38,43,50,42,46,39,75,67,49,36]
  const tracks = types.map((type,i) => ({
    group: i<3 ? 0 : i===3 ? 1 : i<8 ? 2 : i<12 ? 3 : i<22 ? 4 : 5,
    type, label:names[i], drum:beats.includes(type)||type==='hat',
    pitch:roots[i], size:i>=4&&i<12 ? 8 : 16
  }))
  const chords = {Single:[0], Minor:[0,3,7], Major:[0,4,7], Fifth:[0,7], Sus4:[0,5,7]}
  const letters = 'ABCDEFGH'
  const conditions = ['always','odd','even','fourth']
  const rolls = [null,'2/1','3/1']
  const duration = p => 60/p.bpm/4
  const clone = x => JSON.parse(JSON.stringify(x))
  function note(n) {
    return n===null ? '–' : ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][n%12]+(Math.floor(n/12)-1)
  }
  function cell(i) {
    const type=types[i]
    if(type==='synth') return {note:null, gate:14, tie:false, half:null}
    if(type==='bass') return {note:null, gate:4, velocity:100, slide:false}
    if(type==='keys') return {note:null, gate:72, velocity:83, chord:'Minor', offset:0, cutoff:null}
    if(type==='kick_bass') return {note:null, velocity:100, gate:12, accent:false, condition:'always', roll:null}
    if(i>=12) return {velocity:0, condition:'always', stutter:0, depth:92}
    return {velocity:0}
  }
  function empty(i) {
    const length=tracks[i].size
    return {length,steps:Array.from({length},()=>cell(i)),locks:Array(length).fill(null)}
  }
  function active(step,i) {
    return tracks[i].drum ? step.velocity>0 : step.note!==null || (types[i]==='synth' && step.half!==null)
  }
  // A pulse at zero, then an even distribution of the remaining hits.
  // Only return velocities inside the loop. Locks and hidden cells stay in place.
  function rhythm(row,hits,shift,velocity,layer) {
    const n=row.length
    if(![hits,shift,velocity].every(Number.isInteger) || hits<1 || hits>n ||
      shift<0 || shift>=n || velocity<1 || velocity>127)throw RangeError('Invalid rhythm')
    return row.steps.slice(0,n).map((cell,i)=>{
      const pulse=(i+n-shift)*hits%n<hits
      if(pulse)return cell.velocity || velocity
      return layer?cell.velocity:0
    })
  }
  function make(demo=false) {
    const p={format:version,name:demo?'Night Transit':'Untitled',bpm:120,master:80,
      scene:0,chain:'AABC',chaining:false,
      meta:{artist:'',notes:''},linked:false,fx:{delay:0,feedback:30,drive:0},
      mix:tracks.map((t,i)=>({level:demo?[80,53,47,68,54,92,70,60,44,70,43,56,46,55,54,51,51,48,51,46,45,41,57][i]:72,
        mute:false,solo:false,cutoff:[68,85,75,60,80,92,83,99,65,76,88,103][i]??84,
        decay:58,color:44,pan:0,send:0})),
      scenes:Array.from({length:letters.length},()=>tracks.map((_,i)=>empty(i)))}
    if(!demo)return p
    p.scenes.forEach((parts,s)=>{
      const notes=(i,list)=>list.forEach(([at,n,options])=>Object.assign(parts[i].steps[at-1],{note:n},options))
      const line=(i,levels)=>{
        parts[i].length=levels.length
        levels.forEach((v,j)=>parts[i].steps[j].velocity=v)
      }
      const root=[36,32,34,36,39,29,31,36][s]
      const third=root+(s===4?4:3)
      notes(0,[[1,root,{gate:6,velocity:121}],[2,third,{slide:true,gate:3}],[4,root],
        [7,root+7],[9,root,{gate:5}],[11,third],[12,root+7],[15,root+10]])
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
      // E–H move from a brighter chord answer to a sparse break and a final fill.
      if(s>=4){
        const change=[
          [[63,'Major'],[68,'Major'],[60,'Minor'],[58,'Sus4']],
          [[65,'Minor'],[60,'Minor'],[56,'Major'],[63,'Major']],
          [[55,'Minor'],[58,'Major'],[62,'Fifth'],[55,'Sus4']],
          [[60,'Minor'],[63,'Major'],[65,'Minor'],[67,'Sus4']]
        ][s-4]
        change.forEach(([note,chord],k)=>Object.assign(parts[3].steps[k*4],{note,chord}))
        parts[0].locks[6]={cutoff:103,decay:35,color:84}
        parts[3].locks[8]={cutoff:27+s*7,decay:86,color:62}
        if(s===5)parts[1]=empty(1)
        if(s===6)parts[4].length=7
        if(s===7)parts[2].length=11
      }
      const hit=(i,steps,velocity,condition='always',stutter=0)=>{
        for(const step of steps) Object.assign(parts[i].steps[step-1],{velocity,condition,stutter})
      }
      hit(12,s===5?[1,11]:[1,9],82)
      hit(13,[5,13],s===6?109:73)
      hit(13,[16],99,'fourth',48)
      hit(14,s%2?[10,15]:[10],88,'even')
      hit(15,[12],79,s>=4?'always':'even')
      hit(16,[3,7,11,15],72)
      hit(16,[8],48,'even',96)
      hit(17,[11],78,'odd')
      hit(18,[13],97,'even')
      hit(19,s>=4?[2,7,10]:[4,12],58)
      hit(20,[6,14],s===7?78:53,'even')
      hit(21,[1],79,s===7?'always':'fourth')
      notes(22,[[1,root,{accent:true,gate:20}],[7,root+7,{gate:6}],[12,root,{gate:8}],
        [16,root+12,{roll:s%2?'2/1':'3/1',condition:s===7?'always':'fourth',gate:6}]])
    })
    return p
  }

  // Sound selection is separate from the lane's sequencing rules and MIDI assignment.
  const sounds=Object.freeze({fm:'FM Bell',fm2:'FM Electric',nubass:'NuBass',modular:'Modular',drum:'Drum Resonator'})
  const melodic=Object.freeze(['fm','fm2','nubass','modular']),percussion=Object.freeze(['drum'])
  const voices=i=>tracks[i].drum?percussion:melodic
  const sampleCount=score=>score.mix.filter(m=>m.sample).length
  function withoutSamples(score){
    // For export only. Do not edit or invalidate the draft or set snapshots.
    return {...score,mix:score.mix.map(({sample,...settings})=>settings)}
  }
  function snapshot(score){
    if(!sampleCount(score))return clone(score)
    // Strings are immutable. Keep audio out of the JSON copy on every edit.
    const copy=clone(withoutSamples(score))
    score.mix.forEach((m,i)=>{if(m.sample)copy.mix[i].sample={...m.sample}})
    return copy
  }
  function glass(){
    const p=make()
    Object.assign(p,{name:'Glass Arcade',bpm:112,chain:'ABACABAD',chaining:true,master:76})
    p.meta.notes='Solo VCO 1 for NuBass, VCO 2 for FM Bell or Keys for FM Electric. The Beats toms and hats use Drum Resonator.'
    Object.assign(p.fx,{delay:24,feedback:31,drive:7})
    function sound(i,voice,level,cutoff,decay,color,pan,send){
      Object.assign(p.mix[i],{voice,level,cutoff,decay,color,pan,send})
    }
    sound(0,'nubass',74,74,55,74,0,0)
    sound(1,'fm',47,98,69,68,26,47)
    sound(3,'fm2',61,84,63,44,-12,22)
    for(const i of [14,15,16,17])sound(i,'drum',i<16?45:35,86,i===17?73:39,74,i%2?38:-38,14)
    p.mix[12].level=70;p.mix[13].level=46
    for(const [bar,root] of [38,34,36,33].entries()){
      const lanes=p.scenes[bar]
      const put=(i,at,values)=>Object.assign(lanes[i].steps[at-1],values)
      const chord=bar===0?'Minor':'Major'
      for(const at of [1,4,7,9,12,15]){
        const pitch=root+(at===7?7:at===12?12:0)
        put(0,at,{note:pitch,gate:at===1?6:4,velocity:at===9?118:96})
      }
      lanes[0].locks[11]={cutoff:110,color:91,decay:43}
      for(const at of [1,10])put(3,at,{note:root+24,gate:at===1?42:30,chord,velocity:at===1?80:64})
      const melody=[[69,72,76,74],[65,69,72,69],[67,71,74,76],[64,69,73,76]][bar]
      for(const [n,at] of [3,6,11,14].entries())put(1,at,{note:melody[n],velocity:98-n*8,gate:5})
      for(const at of [1,5,9,13])put(12,at,{velocity:at===1?108:96})
      for(const at of [5,13])put(13,at,{velocity:85})
      for(const at of [3,7,11,15])put(16,at,{velocity:at===7?80:54})
      put(14,8,{velocity:68});put(15,bar%2?16:12,{velocity:73})
      if(bar)put(17,15,{velocity:61})
    }
    return validate(p)
  }

  // An original example. The kit is generated here and never reads a user's files.
  function prism(){
    const p=make()
    Object.assign(p,{name:'Prism Circuit',bpm:118,chain:'ABACABAD',chaining:true,master:76})
    p.meta.notes='Edit the Modular line on VCO 1, FM Bell on VCO 2 and FM Electric on Chords. Open Sample kit for three synthesized one-shots.'
    Object.assign(p.fx,{delay:26,feedback:27,drive:8})
    function instrument(i,voice,preset,level,pan,send){
      Object.assign(p.mix[i],{voice,patch:StudioSynth.make(voice,preset),level,pan,send,decay:72,cutoff:87})
    }
    instrument(0,'modular',2,71,0,5)
    instrument(1,'fm',0,57,25,43)
    instrument(3,'fm2',0,64,-15,18)
    for(const [i,ms] of [[12,340],[13,190],[16,100]]){
      const pcm=new Float32Array(Math.round(22.05*ms))
      let seed=3271,prev=0
      for(let n=0;n<pcm.length;n++){
        const t=n/22050
        seed=(Math.imul(1664525,seed)+1013904223)>>>0
        const noise=seed/2147483648-1,high=(noise-prev)*.5
        prev=noise
        const spin=2*Math.PI
        const signal=i===12?Math.sin(spin*(54*t+2.35*(1-Math.exp(-57*t))))*Math.exp(-14*t):
          i===13?(.52*noise+.38*Math.sin(spin*187*t))*Math.exp(-26*t):
          (.6*high+.13*Math.sin(spin*4923*t))*Math.exp(-51*t)
        pcm[n]=signal*Math.min(1,n/13,(pcm.length-n)/80)
      }
      p.mix[i].sample=StudioSamples.slice(pcm,0,pcm.length,i===16?68:88)
    }
    for(const [bar,root] of [38,34,36,41].entries()){
      const lanes=p.scenes[bar]
      const put=(i,step,values)=>Object.assign(lanes[i].steps[step-1],values)
      for(const at of [1,4,7,9,12,14])put(0,at,{note:root+12+(at===7?7:at===14?12:0),gate:6,velocity:at===1?120:90})
      lanes[0].locks[13]={cutoff:116,decay:63,color:89}
      const melody=[[69,72,76,74],[65,69,72,69],[67,71,74,76],[69,72,77,81]][bar]
      for(const [k,at] of [3,6,10,15].entries())put(1,at,{note:melody[k],gate:6,velocity:104-k*8})
      for(const at of [2,11])put(3,at,{note:root+24,chord:bar?'Major':'Minor',gate:43,velocity:79})
      for(const at of [1,7,9,bar===3?16:12])put(12,at,{velocity:at===1?118:97})
      for(const at of [5,13])put(13,at,{velocity:99})
      for(const at of [3,7,11,15])put(16,at,{velocity:at===11?99:68,stutter:at===15&&bar===2?96:0})
    }
    return validate(p)
  }

  // Validate the original shape before migration, including every shortened lane.
  // Optional continuous CC lanes. Keep validation self-contained for the
  // standalone recovery tool, which has no sequencer or MIDI module.
  const automation=Object.freeze({
    lanes:32,points:8192,end:256*32*24*1000,
    accepts:cc=>Number.isInteger(cc)&&cc>=1&&cc<120&&
      ![6,32,38,64,65,66,67,68,69,96,97,98,99,100,101].includes(cc)
  })
  const ref=make()
  function inspect(p,legacy) {
    function check(ok) {if(!ok)throw new Error('Invalid or unsupported project. Your current project is unchanged.')}
    function shape(o,ref) {
      check(o && typeof o==='object' && !Array.isArray(o))
      check(Object.keys(o).length===Object.keys(ref).length && Object.keys(ref).every(k=>Object.hasOwn(o,k)))
    }
    function array(a,n) {check(Array.isArray(a)&&a.length===n)}
    function int(x,lo,hi) {check(Number.isInteger(x)&&x>=lo&&x<=hi)}
    function bool(x){check(typeof x==='boolean')}
    const {meta,linked,fx,...oldProject}=ref
    const {pan,send,...oldMix}=ref.mix[0]
    const {locks,...oldPart}=ref.scenes[0][0]
    const timed=!legacy && p && Object.hasOwn(p,'timing')
    const automated=!legacy && p && Object.hasOwn(p,'automation')
    const flux=!legacy && p && Object.hasOwn(p,'monotribeFlux')
    const drums=!legacy && p && Object.hasOwn(p,'monotribeDrums')
    const original=!legacy && p && Object.hasOwn(p,'monotribeOriginal')
    const pair=!legacy&&p&&Object.hasOwn(p,'soloPair')
    const clips=!legacy&&p&&Object.hasOwn(p,'rackClips')
    const tape=!legacy&&p&&Object.hasOwn(p,'rackRecording')
    const kick=!legacy&&p&&Object.hasOwn(p,'kickSolo')
    const fm=!legacy&&p&&Object.hasOwn(p,'fmTakes')
    const bank=!legacy&&p&&Object.hasOwn(p,'soloBank')
    const placement=!legacy&&p&&Object.hasOwn(p,'soloPlacement')
    const curves=!legacy&&p&&Object.hasOwn(p,'soloCurves')
    const beatsTake=!legacy && p && Object.hasOwn(p,'beatsTake')
    const soloNative=!legacy && p && Object.hasOwn(p,'soloNative')
    const soloStatic=!legacy && p && Object.hasOwn(p,'soloStatic')
    const soloGrid=!legacy && p && Object.hasOwn(p,'soloGrid')
    const keysTake=!legacy && p && Object.hasOwn(p,'keysTake')
    const motion=!legacy && p && Object.hasOwn(p,'monotribeMotion')
    shape(p,legacy?oldProject:{...ref,...(timed?{timing:[]}:{}),...(automated?{automation:[]}:{}),
      ...(flux?{monotribeFlux:[]}:{}),...(drums?{monotribeDrums:[]}:{}),
      ...(clips?{rackClips:null}:{}),...(tape?{rackRecording:null}:{}),...(kick?{kickSolo:null}:{}),
      ...(fm?{fmTakes:null}:{}),...(bank?{soloBank:null}:{}),...(placement?{soloPlacement:null}:{}),...(pair?{soloPair:null}:{}),...(curves?{soloCurves:null}:{}),
      ...(soloNative?{soloNative:false}:{}),...(soloStatic?{soloStatic:false}:{}),
      ...(beatsTake?{beatsTake:null}:{}),...(soloGrid?{soloGrid:false}:{}),
      ...(keysTake?{keysTake:null}:{}),...(motion?{monotribeMotion:[]}:{}),...(original?{monotribeOriginal:null}:{})})
    check(!beatsTake||!keysTake||pair)
    if(soloNative)check((beatsTake||keysTake)&&p.soloNative===true)
    if(soloStatic)check((beatsTake||keysTake)&&p.soloStatic===true)
    if(soloGrid)check((beatsTake||keysTake)&&p.soloGrid===true)
    if(beatsTake){
      try{globalThis.BeatsCapture.validate(p.beatsTake)}catch{check(false)}
    }
    if(keysTake){
      try{globalThis.KeysCapture.validate(p.keysTake)}catch{check(false)}
    }
    try{
      if(clips)RackClips.validate(p.rackClips)
      if(tape)RackTape.validate(p.rackRecording)
      if(kick)KickCapture.validate(p.kickSolo)
    }catch{check(false)}
    if(fm){
      try{FMCapture.validateBank(p)}catch{check(false)}
    }
    if(pair||curves||placement||bank)SoloParts.validate(p,check)
    if(original){
      try{globalThis.TribePerformance.validate(p.monotribeOriginal)}
      catch{check(false)}
    }
    function synthPads(pads,physical=false){
      array(pads,8)
      const fields=physical?{...cell(4),active:false,volume:0}:cell(4)
      for(const pad of pads){
        shape(pad,fields)
        if(pad.note!==null)int(pad.note,0,127)
        if(pad.half!==null)int(pad.half,0,127)
        int(pad.gate,1,24)
        bool(pad.tie)
        if(physical){
          bool(pad.active)
          int(pad.volume,0,127)
        }
      }
    }
    // Studio edits its normal eight cells. Keep an independent snapshot of
    // that projection so Live can detect an edit before re-enabling a take.
    if(flux){
      const saved=p.monotribeFlux, seen=new Set()
      check(Array.isArray(saved)&&saved.length>0&&saved.length<=16)
      for(const take of saved){
        shape(take,{scene:0,unit:'',on:false,events:[],length:0,steps:[]})
        int(take.scene,0,7)
        check(take.unit==='a'||take.unit==='b')
        const id=take.scene+take.unit
        check(!seen.has(id))
        seen.add(id)
        bool(take.on)
        int(take.length,1,8)
        synthPads(take.steps)
        check(Array.isArray(take.events)&&take.events.length>0&&take.events.length<=192)
        let end=-1
        for(const event of take.events){
          shape(event,{at:0,pitch:0,gate:0,tie:false})
          int(event.at,Math.max(0,end),191)
          int(event.pitch,0,12700)
          int(event.gate,1,192-event.at)
          bool(event.tie)
          check(!event.tie||event.at===end)
          end=event.at+event.gate
        }
      }
    }
    if(drums){
      const saved=p.monotribeDrums, seen=new Set()
      check(Array.isArray(saved)&&saved.length>0&&saved.length<=48)
      for(const take of saved){
        shape(take,{scene:0,unit:'',part:'',rotation:0,pads:[]})
        int(take.scene,0,7)
        check(take.unit==='a'||take.unit==='b')
        check(['kick','snare','hat'].includes(take.part))
        const id=take.scene+take.unit+take.part
        check(!seen.has(id))
        seen.add(id)
        array(take.pads,8)
        for(const pad of take.pads){
          shape(pad,{active:false,level:0,half:0,roll:1})
          bool(pad.active)
          int(pad.level,0,127)
          int(pad.half,0,127)
          int(pad.roll,1,4)
        }
        int(take.rotation,0,take.pads.filter(s=>s.active).length-1)
      }
    }
    if(motion){
      const saved=p.monotribeMotion,seen=new Set()
      check(Array.isArray(saved)&&saved.length>0&&saved.length<=16)
      for(const take of saved){
        shape(take,{scene:0,unit:'',flux:false,length:0,steps:[],rotation:0,pads:[],points:[]})
        int(take.scene,0,7)
        check(take.unit==='a'||take.unit==='b')
        const id=take.scene+take.unit
        check(!seen.has(id))
        seen.add(id)
        bool(take.flux)
        int(take.length,1,8)
        synthPads(take.steps)
        synthPads(take.pads,true)
        int(take.rotation,0,take.pads.filter(s=>s.active).length-1)
        check(Array.isArray(take.points)&&take.points.length<=192*4)
        let last=-1
        for(const point of take.points){
          shape(point,{at:0,cc:0,value:0})
          int(point.at,0,191)
          check([1,7,11,74].includes(point.cc))
          int(point.value,0,127)
          const key=point.at*128+point.cc
          check(key>last)
          last=key
        }
      }
    }
    if(timed)checkTiming(p.timing,check)
    if(automated){
      check(Array.isArray(p.automation)&&p.automation.length<=automation.lanes)
      const seen=new Set()
      let count=0
      for(const lane of p.automation){
        shape(lane,{channel:0,cc:0,points:[]})
        int(lane.channel,1,14)
        const id=lane.channel*128+lane.cc
        check(automation.accepts(lane.cc)&&!seen.has(id))
        seen.add(id)
        check(Array.isArray(lane.points)&&lane.points.length>0)
        count+=lane.points.length
        check(count<=automation.points)
        let last=-1
        for(const point of lane.points){
          array(point,2)
          int(point[0],last+1,automation.end-1)
          int(point[1],0,127)
          last=point[0]
        }
      }
    }
    check(p.format===(legacy?previous:version) && typeof p.name==='string' && p.name.trim() && p.name.length<=64 &&
      !/[\x00-\x1f\x7f]/.test(p.name))
    const sceneCount=legacy?4:letters.length, partCount=legacy?12:tracks.length
    int(p.bpm,40,240);int(p.master,0,100);int(p.scene,0,sceneCount-1)
    check(typeof p.chain==='string' && (legacy?/^[A-D]{1,32}$/:/^[A-H]{1,256}$/).test(p.chain))
    bool(p.chaining)
    if(!legacy){
      bool(p.linked)
      shape(p.meta,meta);shape(p.fx,fx)
      check(typeof p.meta.artist==='string' && p.meta.artist.length<=96 && !/[\x00-\x1f\x7f]/.test(p.meta.artist))
      check(typeof p.meta.notes==='string' && p.meta.notes.length<=4096 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(p.meta.notes))
      for(const key of Object.keys(fx))int(p.fx[key],0,100)
    }
    array(p.mix,partCount)
    for(const [i,m] of p.mix.entries()){
      if(!legacy&&m&&Object.hasOwn(m,'sample')){
        shape(m,{...ref.mix[0],sample:null})
        check(i>=12&&i<22&&StudioSamples.validate(m.sample))
      }else if(!legacy&&m&&Object.hasOwn(m,'voice')){
        const patched=Object.hasOwn(m,'patch')
        shape(m,patched?{...ref.mix[0],voice:'',patch:null}:{...ref.mix[0],voice:''})
        check(voices(i).includes(m.voice))
        if(patched)check(StudioSynth.validate(m.voice,m.patch))
      }else shape(m,legacy?oldMix:ref.mix[0])
      bool(m.solo);bool(m.mute);int(m.level,0,100)
      if(!legacy){int(m.pan,-100,100);int(m.send,0,100)}
      for(const key of ['cutoff','decay','color'])int(m[key],0,127)
    }
    array(p.scenes,sceneCount)
    for(const scene of p.scenes){
      array(scene,partCount)
      for(const [i,part] of scene.entries()){
        shape(part,legacy?oldPart:ref.scenes[0][i])
        int(part.length,1,tracks[i].size)
        array(part.steps,tracks[i].size)
        if(!legacy){
          array(part.locks,tracks[i].size)
          for(const lock of part.locks){
            if(lock===null)continue
            shape(lock,{cutoff:0,color:0,decay:0})
            for(const key of ['cutoff','decay','color'])int(lock[key],0,127)
          }
        }
        for(const s of part.steps){
          shape(s,cell(i))
          if(i>=12)check(conditions.includes(s.condition))
          if(tracks[i].group===4){
            check([0,48,96].includes(s.stutter))
            int(s.depth,0,127)
          }
          if(tracks[i].drum){int(s.velocity,0,127);continue}
          if(s.note!==null)int(s.note,0,127)
          if(i<4||i===22)int(s.velocity,1,127)
          if(i<3){int(s.gate,1,6);bool(s.slide)}
          else if(i===3){
            int(s.gate,1,96);int(s.offset,0,23)
            if(s.cutoff!==null)int(s.cutoff,0,127)
            check(typeof s.chord==='string' && Object.hasOwn(chords,s.chord))
            if(s.note!==null)check(s.note+chords[s.chord].at(-1)<=127)
          }else if(i===22){
            int(s.gate,1,24);bool(s.accent);check(rolls.includes(s.roll))
          }else{
            int(s.gate,1,24);bool(s.tie)
            if(s.half!==null)int(s.half,0,127)
          }
        }
      }
    }
    return p
  }
  const validate=p=>inspect(p,false)
  function upgrade(p){
    if(p?.format!==previous)return validate(p)
    const old=clone(inspect(p,true))
    const next=make()
    for(const key of ['name','bpm','master','scene','chain','chaining'])next[key]=old[key]
    old.mix.forEach((mix,i)=>Object.assign(next.mix[i],mix))
    old.scenes.forEach((scene,j)=>scene.forEach((part,i)=>Object.assign(next.scenes[j][i],part)))
    return validate(next)
  }
  // Studio has two pitch slots per step with a shared gate. Pick the longest
  // gesture in each slot, then split longer holds into tied whole steps.
  function fluxGrid(events,counts={collisions:0,rounded:0,shifted:0,gates:0,retriggered:0}){
    const grid=Array(16).fill(null)
    for(const event of events){
      const i=Math.min(15,Math.round(event.at/12))
      if(grid[i]) counts.collisions++
      if(!grid[i] || event.gate>grid[i].gate) grid[i]=event
    }
    const notes=grid.flatMap((e,i)=>e?[{...e,start:i*12,note:Math.round(e.pitch/100)}]:[])
    const steps=empty(4).steps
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
  // Snapshots include hidden cells. Locks, mixer changes and object key
  // ordering do not change the musical grid.
  const sameSynth=(a,b)=>a.length===b.length && a.steps.every((s,j)=>{
    const e=b.steps[j]
    return s.note===e.note && s.gate===e.gate && s.tie===e.tie && s.half===e.half
  })
  function fluxMatches(row,take){
    return sameSynth(row,take) && (!take.on || sameSynth(row,{length:8,steps:fluxGrid(take.events)}))
  }
  function fluxTake(p,scene,i){
    if(!p.monotribeFlux || i!==4 && i!==8)return null
    const unit=i===4?'a':'b'
    const take=p.monotribeFlux.find(t=>t.scene===scene && t.unit===unit)
    return take?.on && fluxMatches(p.scenes[scene][i],take)?take:null
  }

  // Native rows put the active cycle first and keep unused cells in the tail.
  function drumPads({pads,rotation}){
    const active=pads.filter(s=>s.active)
    return [...active.slice(rotation),...active.slice(0,rotation),...pads.filter(s=>!s.active)]
  }
  // A Flux grid can have eight cells even if the original volume cycle is
  // shorter. Outside Flux, the packed synth pads must recreate the same grid.
  function motionTake(p,scene,i){
    if(!p.monotribeMotion || i!==4 && i!==8)return null
    const unit=i===4?'a':'b'
    const take=p.monotribeMotion.find(t=>t.scene===scene && t.unit===unit)
    if(!take || !sameSynth(p.scenes[scene][i],take) || take.flux!==!!fluxTake(p,scene,i))return null
    if(!take.flux && !sameSynth(take,{
      length:take.pads.filter(s=>s.active).length,steps:drumPads(take)
    }))return null
    return take
  }
  // Both the independent active-pad cycle and CC turn run on local time.
  // The last point on each lane wraps until its first point in the next turn.
  function motionAt(take,n,tick=0){
    const controls={}
    if(!take||n===null)return {volume:100,controls}
    const pads=take.pads.filter(s=>s.active), pos=n*24+tick
    const volume=pads[(take.rotation+Math.floor(pos/24))%pads.length].volume
    const at=pos%192
    for(const e of take.points)if(e.at<=at)controls[e.cc]=e.value
    for(let j=take.points.length-1;j>=0 && take.points[j].at>at;j--){
      const e=take.points[j]
      controls[e.cc]??=e.value
    }
    return {volume,controls}
  }
  function motionEvents(take,n,{chase=false}={}){
    if(!take||n===null)return []
    const start=n%8*24, events=[]
    for(const {at,cc,value} of take.points){
      if(at>=start+24)break
      if(at>=start)events.push({tick:at-start,cc,value})
    }
    if(chase||start===0){
      const {controls}=motionAt(take,n)
      for(const cc of [1,7,11,74])if(controls[cc]!==undefined&&!events.some(e=>e.tick===0&&e.cc===cc))
        events.push({tick:0,cc,value:controls[cc]})
      events.sort((a,b)=>a.tick-b.tick||a.cc-b.cc)
    }
    return events
  }
  function drumMatches(row,take){
    return drumPads(take).every((s,j)=>s.active===(j<row.length) && s.level===row.steps[j].velocity)
  }
  function drumTake(p,scene,i){
    if(!p.monotribeDrums || i<5 || i>11 || i===8)return null
    const unit=i<8?'a':'b',part=tracks[i].type
    const take=p.monotribeDrums.find(t=>t.scene===scene && t.unit===unit && t.part===part)
    return take && drumMatches(p.scenes[scene][i],take)?take:null
  }
  // n is a local position returned by timeAt. Null means use the ordinary
  // grid. A matched, silent pad yields an empty event list.
  function drumEvents(p,scene,i,n){
    if(n===null)return []
    const take=drumTake(p,scene,i)
    if(!take)return null
    const length=p.scenes[scene][i].length
    const pad=take.pads.filter(s=>s.active)[(take.rotation+n)%length]
    const gate=12/pad.roll, hits=[]
    for(let offset=0;offset<24;offset+=gate){
      const velocity=offset<12?pad.level:pad.half
      if(velocity)hits.push({note:tracks[i].pitch,velocity,offset,gate})
    }
    return hits
  }
  function timeAt(p,i,n){
    if(!p.linked||i<4||i>=12)return n
    const phase=n%16
    if((i<8)!==(phase<8))return null
    return Math.floor(n/16)*8+phase%8
  }
  // n is already a track-local position from timeAt, so a paused unit never drifts.
  function params(p,scene,i,n){
    const part=p.scenes[scene][i]
    const source=p.fmTakes&&i<3&&FMCapture.slot(p,scene,i)
    if(source){
      const {sample,...mix}=p.mix[i]
      return {...mix,voice:'fm',patch:source.take.patch,cutoff:106,decay:63,color:64,...part.locks[n%part.length]}
    }
    return {...p.mix[i],...part.locks[n%part.length]}
  }
  function pitches(s){return chords[s.chord].map(d=>s.note+d)}
  const at=(part,n)=>part.steps[n%part.length]
  // A tie can join an intermediate strike to the following downbeat.
  function synth(part,n,limit,period) {
    const s=at(part,n), notes=[]
    function extend(pitch,gate) {
      let length=gate
      for(let k=n+1;gate===24 && k<limit && k%period!==0;k++){
        const next=at(part,k)
        if(!next.tie||next.note!==pitch)break
        gate=next.half===null?next.gate:Math.min(next.gate,12)
        length+=gate
      }
      return length
    }
    const previous=n>0?at(part,n-1):null
    const linked=s.tie && n%period!==0 && previous && (previous.half!==null ?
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
  // Conditions count completed passes of this lane, independent of the bar.
  // Beats suppresses the entire hit. Volca Kick always preserves the main note.
  function pulses(t,s,pass,{recording=false,touchRoll=null}){
    const rule=s.condition
    const admit=recording || rule==='always' || (rule==='fourth' ? pass%4===0 : pass%2===(rule==='odd'?1:0))
    if(t.drum&&!admit)return []
    const roll=touchRoll??(admit?s.roll:null)
    const interval=t.drum ? (s.stutter===48?8:s.stutter===96?12:24) :
      (roll==='3/1'?8:roll==='2/1'?12:24)
    const note=t.drum?t.pitch:s.note
    const gate=Math.min(interval,t.drum?12:s.gate)
    const level=Math.min(127,s.velocity+(s.accent?20:0))
    const hits=[]
    for(let offset=0;offset<24;offset+=interval){
      if(offset&&t.drum&&!s.depth)break
      const gain=t.drum?(s.depth/127)**(offset/interval):1
      hits.push({note,gate,offset,velocity:Math.max(1,Math.round(level*gain))})
    }
    return hits
  }
  function events(part,i,n,limit=Infinity,options={}) {
    if(n===null||n>=limit)return []
    const t=tracks[i],s=at(part,n)
    if(!active(s,i))return []
    if(i>=12)return pulses(t,s,Math.floor(n/part.length)+1,options)
    if(t.type==='synth')return synth(part,n,limit,options.linked?8:64)
    const base={velocity:s.velocity,offset:0}
    if(t.drum)return [{...base,note:t.pitch,gate:12}]
    if(i<3){
      const prev=n>0?at(part,n-1):null
      return [{...base,note:s.note,gate:s.gate*4,slideFrom:s.slide&&prev?.gate===6?prev.note:null}]
    }
    let gate=Math.min(s.gate,(limit-n)*24-s.offset)
    for(let k=1;k<=4;k++){
      const next=at(part,n+k)
      if(next.note!==null){gate=Math.min(gate,24*k+next.offset-s.offset);break}
    }
    const cutoff=part.locks[n%part.length]?.cutoff??s.cutoff
    return pitches(s).map(note=>({...base,note,gate,offset:s.offset,cutoff}))
  }
  // A Flux turn is eight local positions, even when the other unit pauses it.
  // An audio tie retunes a single running oscillator. MIDI note routes have no
  // agreed bend range, so retrigger only when a tie crosses a semitone boundary.
  function ribbonEvents(take,n,limit,{chase=false,midi=false}){
    const begin=n%8*24, end=Math.min(192,begin+(limit-n)*24)
    const hits=[], source=take.events
    const key=e=>midi?Math.round(e.pitch/100):e.pitch/100
    const continues=(e,j)=>e.tie&&(!midi||key(e)===key(source[j-1]))
    for(let j=0;j<source.length;j++){
      const e=source[j]
      if(e.at>=begin+24||e.at>=end)break
      if(e.at+e.gate<=begin)continue
      // Cue inside a sustained phrase at the pitch sounding at that point.
      const at=Math.max(e.at,begin)
      if(!(chase&&at===begin)&&(e.at<begin||continues(e,j)))continue
      const hit={note:key(e),offset:at-begin,velocity:96}
      let stop=e.at+e.gate
      while(j+1<source.length && stop<end && continues(source[j+1],j+1)){
        const next=source[++j]
        if(!midi&&next.pitch!==source[j-1].pitch)
          (hit.retune??=[]).push({tick:next.at-at,note:key(next)})
        stop=next.at+next.gate
      }
      hit.gate=Math.min(end,stop)-at
      hits.push(hit)
    }
    return hits
  }
  // Two linked instruments answer one another. The pad projection is made
  // by the same code as the file bridge and can be edited like an import.
  function ribbonRelay(){
    const p=make()
    Object.assign(p,{name:'Ribbon Relay',bpm:120,chain:'ABA',chaining:true,linked:true,
      timing:[{bar:1,tick:0,meter:'8/4'}],monotribeFlux:[],monotribeDrums:[]})
    Object.assign(p.fx,{delay:22,feedback:34})
    p.meta.notes='Two linked Monotribes. Follow the traces below the pads. The snare and hat answer between steps.'
    for(const scene of [0,1])for(const unit of ['a','b']){
      const first=unit==='a'?4:8, row=p.scenes[scene][first]
      const base=(unit==='a'?3800:5000)+(scene?500:0)
      const phrase=unit==='a'?
        [[0,0,18],[18,58,4,1],[22,300,8,1],[36,0,9],[53,700,13],[68,1200,4],
          [73,1000,10],[96,0,29],[125,-48,4,1],[129,-500,11,1],[151,300,9],[168,-500,18]]:
        [[3,700,15],[18,743,7,1],[25,1000,11,1],[42,700,16],[62,300,6],[69,0,14],
          [101,1200,21],[122,1160,4,1],[126,1000,12,1],[151,700,6],[159,300,10],[181,0,8]]
      const events=phrase.map(([at,pitch,gate,tie])=>({at,pitch:pitch+base,gate,tie:!!tie}))
      row.steps=fluxGrid(events)
      p.monotribeMotion??=[]
      const levels=unit==='a'?[124,90,109,75,127,94,112,84]:[92,112,74,117,90,99,70,96]
      const pads=row.steps.map((s,j)=>({...s,active:true,volume:levels[j]}))
      const points=Array.from({length:24},(_,j)=>({at:j*8,
        cc:unit==='a'?74:1,value:unit==='a'?Math.round(68+40*Math.sin(j*Math.PI/12)):Math.round((scene?30:15)*(1-Math.cos(j*Math.PI/6)))}))
      p.monotribeMotion.push({scene,unit,length:8,steps:clone(row.steps),flux:true,rotation:0,pads,points})
      p.monotribeFlux.push({scene,unit,events,on:true,length:8,steps:clone(row.steps)})
      Object.assign(p.mix[first],{pan:first===4?-18:18,send:first===4?20:50,level:62,cutoff:first===4?55:78})
      for(const [index,part] of ['kick','snare','hat'].entries()){
        const track=first+1+index,lane=p.scenes[scene][track]
        const main=[[118,0,0,0,107,0,0,0],[0,0,0,0,104,0,0,0],[57,0,73,0,52,0,75,0]][index]
        const pads=main.map(level=>({active:true,level,half:0,roll:1}))
        if(part==='kick')pads[unit==='a'?6:3].half=78
        if(part==='snare')Object.assign(pads[7],{half:scene?55:32,roll:scene?3:1})
        if(part==='hat'){
          p.mix[track].level=45
          for(const j of [1,3,5,7])pads[j].half=j===7?55:38
          pads[unit==='a'?3:7].roll=scene?4:2
        }
        lane.steps=pads.map(pad=>({velocity:pad.level}))
        p.monotribeDrums.push({scene,unit,part,rotation:0,pads})
      }
    }
    return validate(p)
  }
  // One synth gate can span several pads or controller turns. Keep musical
  // times until the transport converts them with the song's actual tempo map.
  function envelope(take,n,hit){
    const {controls}=motionAt(take,n,hit.offset)
    const points=[], pads=take.pads.filter(s=>s.active)
    const start=n*24+hit.offset,end=start+hit.gate
    function push(at){
      const volume=pads[(take.rotation+Math.floor(at/24))%pads.length].volume
      const point={tick:at-start,level:volume/127*((controls[7]??127)/127)*((controls[11]??127)/127)}
      if(controls[74]!=null)point.cutoff=100*100**(controls[74]/127)
      if(controls[1]!=null)point.depth=controls[1]/127
      if(points.at(-1)?.tick===point.tick)points.pop()
      points.push(point)
    }
    push(start)
    for(let step=n;step*24<end;step++){
      if(step>n)push(step*24)
      for(const event of motionEvents(take,step)){
        const at=step*24+event.tick
        if(at<=start||at>=end)continue
        controls[event.cc]=event.value
        push(at)
      }
    }
    return points
  }
  // Keep explicit expression points intact. If the user has not written
  // CC11, send active pad changes as expression, including under a tied gate.
  function motionMidi(take,n,chase=false){
    if(!take||n===null)return []
    const events=motionEvents(take,n,{chase})
    if(!take.points.some(e=>e.cc===11)&&take.pads.some(s=>s.active&&s.volume!==100)){
      const level=motionAt(take,n).volume
      if(chase||n%8===0||level!==motionAt(take,n-1).volume)
        events.push({tick:0,cc:11,value:level})
    }
    return events
  }
  // Use the preserved material only while its own editable row still matches.
  // Bare events() remains available for the grid editor and legacy readers.
  function playEvents(p,scene,i,n,limit=Infinity,options={}){
    if(n===null||n>=limit)return []
    if(i===22&&p.kickSolo){
      const hits=KickCapture.events(p,scene,n,options.midi)
      if(hits)return hits
    }
    if(i<3&&p.fmTakes){
      const hits=FMCapture.events(p,scene,i,n,limit,options.chase)
      if(hits)return hits
    }
    if(i>=12&&i<22&&p.beatsTake){
      const hits=globalThis.BeatsCapture.events(p.soloBank?SoloParts.forScene(p,'beats',scene):p,scene,i,n)
      if(hits)return hits
    }
    if(i===3&&p.keysTake){
      const hits=globalThis.KeysCapture.events(p.soloBank?SoloParts.forScene(p,'keys',scene):p,n,limit,options.chase,scene)
      if(hits)return hits
    }
    if(i>=4&&i<12){
      if(i===4||i===8){
        const take=fluxTake(p,scene,i)
        const motion=motionTake(p,scene,i)
        const hits=take?ribbonEvents(take,n,limit,options):
          events(p.scenes[scene][i],i,n,limit,{linked:p.linked})
        // Metadata can exist only to retain hidden pads. Keep the old
        // voice unchanged unless the row has audible motion.
        if(!motion||!motion.points.length&&!motion.pads.some(s=>s.active&&s.volume!==100))return hits
        if(options.midi){
          // With explicit CC11 there is no spare expression lane. Carry
          // pad dynamics in attack velocity, leaving source CCs untouched.
          if(motion.points.some(e=>e.cc===11)||options.notesOnly){
            const volume=motionAt(motion,n).volume
            if(!volume)return []
            for(const hit of hits)hit.velocity=Math.max(1,Math.round(hit.velocity*volume/127))
          }
        }else for(const hit of hits)hit.motion=envelope(motion,n,hit)
        return hits
      }else{
        const hits=drumEvents(p,scene,i,n)
        if(hits)return hits
      }
    }
    return events(p.scenes[scene][i],i,n,limit,{...options,linked:p.linked})
  }
  function audible(p,i){
    const m=p.mix[i]
    return !m.mute && (m.solo||!p.mix.some(x=>x.solo))
  }
  function cursor(p) {
    return {scene:p.chaining?letters.indexOf(p.chain[0]):p.scene,bar:0,step:0,position:0,index:0,queued:null}
  }
  // Carry the accumulated position through repeated letters and linked turns.
  function cue(map,index,step){
    const bar=map.bars[index]
    if(!Number.isInteger(index)||!bar||!Number.isInteger(step)||step<0||step>=bar.steps)
      throw RangeError('Choose a step within the selected measure.')
    const {scene,position}=map.steps[bar.tick/24+step]
    return {scene,bar:bar.bar-1,step,position,index,queued:null}
  }
  function attacks(p,scene,position){
    const levels=groups.map(()=>0)
    for(const [i,row] of p.scenes[scene].entries()){
      if(!audible(p,i)||!p.mix[i].level)continue
      const n=timeAt(p,i,position),g=tracks[i].group
      for(const hit of playEvents(p,scene,i,n))
        levels[g]=Math.max(levels[g],hit.velocity)
    }
    return levels
  }
  // Use the median of recent quarter-note intervals to resist a stray tap.
  function tapTempo(previous,time){
    const interval=time-previous.at(-1)
    const taps=interval>0&&interval<=2000?[...previous.slice(-7),time]:[time]
    if(taps.length<3)return {taps,bpm:null}
    const gaps=taps.slice(1).map((t,i)=>t-taps[i]).sort((a,b)=>a-b)
    const k=gaps.length>>1
    const pulse=gaps.length%2?gaps[k]:(gaps[k-1]+gaps[k])/2
    const bpm=Math.round(60000/pulse)
    return {taps,bpm:bpm>=40&&bpm<=240?bpm:null}
  }
  function meterSteps(meter){
    if(typeof meter!=='string'||!/^(?:[1-9]|[12]\d|3[0-2])\/(?:2|4|8|16)$/.test(meter))return 0
    const [n,d]=meter.split('/').map(Number)
    return n*16/d<=32?n*16/d:0
  }
  // Changes belong to arrangement bars, never to the pattern occupying a bar.
  // Keep unused changes through chain edits so shortening a song is reversible.
  function checkTiming(rows,check){
    check(Array.isArray(rows)&&rows.length<=4096)
    let bar=0,tick=-1,span=384
    for(const row of rows){
      check(row&&typeof row==='object'&&!Array.isArray(row)&&
        Object.keys(row).every(k=>['bar','tick','meter','us'].includes(k)))
      check(Number.isInteger(row.bar)&&row.bar>=1&&row.bar<=256&&
        (row.bar>bar||row.bar===bar&&row.tick>tick))
      const tempo=Object.hasOwn(row,'us'),meter=Object.hasOwn(row,'meter')
      check(tempo||meter)
      if(tempo)check(Number.isInteger(row.us)&&row.us>=250000&&row.us<=1500000)
      if(meter){
        span=meterSteps(row.meter)*24
        check(row.tick===0&&span>0)
      }
      check(Number.isInteger(row.tick)&&row.tick>=0&&row.tick<span)
      bar=row.bar;tick=row.tick
    }
  }
  function barSteps(p,index){
    return meterSteps(p.timing?.findLast(r=>r.meter&&r.bar<=index+1)?.meter??'4/4')
  }
  function advance(c,p,length=barSteps(p,c.index)) {
    c.position++
    if(++c.step<length)return
    c.step=0;c.bar++
    let target=c.queued
    if(target===null && p.chaining){
      c.index=(c.index+1)%p.chain.length
      target=letters.indexOf(p.chain[c.index])
    }
    if(target!==null && target!==c.scene){c.position=0;c.scene=target}
    c.queued=null
  }
  // All times are measured from the selected downbeat. Integrate each tempo
  // segment once, without rounding to milliseconds, samples or MIDI clocks.
  function timeline(p,from=1,to=p.chaining?p.chain.length:1){
    validate(p)
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||
       to>(p.chaining?p.chain.length:1))throw Error('Choose a valid range within the arrangement.')
    const c=cursor(p),steps=[],bars=[],events=[],rows=p.timing??[]
    let meter='4/4',us=60000000/p.bpm,at=0,ticks=0
    for(let bar=1;bar<=to;bar++){
      const row=rows[at]?.bar===bar&&rows[at].tick===0?rows[at++]:null
      meter=row?.meter??meter
      us=row?.us??us
      const length=meterSteps(meter)
      if(bar>=from){
        bars.push({bar,tick:ticks,scene:c.scene,steps:length,meter,us})
        if(bar===from)events.push({tick:0,us,meter})
        else if(row){
          const change={tick:ticks}
          if(row.us)change.us=us
          if(row.meter)change.meter=meter
          events.push(change)
        }
      }
      while(rows[at]?.bar===bar){
        const r=rows[at++]
        us=r.us
        if(bar>=from)events.push({tick:ticks+r.tick,us})
      }
      for(let j=0;j<length;j++){
        if(bar>=from)steps.push({scene:c.scene,position:c.position})
        advance(c,p,length)
      }
      if(bar>=from)ticks+=length*24
    }
    const segments=[]
    for(const e of events){
      if(!e.us)continue
      const last=segments.at(-1)
      const elapsed=last?last.elapsed+(e.tick-last.tick)*last.us:0
      segments.push({tick:e.tick,us:e.us,elapsed})
    }
    function segment(value,key='tick'){
      let l=0,r=segments.length
      while(r-l>1){
        const mid=(l+r)>>1
        if(segments[mid][key]<=value)l=mid
        else r=mid
      }
      return segments[l]
    }
    function secondsAt(tick){
      const s=segment(tick)
      return (s.elapsed+(tick-s.tick)*s.us)/96000000
    }
    const seconds=secondsAt(ticks)
    const loopTime=t=>Math.floor(t/ticks)*seconds+secondsAt(t%ticks)
    function tickAt(time){
      const pass=Math.floor(time/seconds),unit=(time-pass*seconds)*96000000
      const s=segment(unit,'elapsed')
      return pass*ticks+s.tick+(unit-s.elapsed)/s.us
    }
    return {steps,bars,events,ticks,seconds,secondsAt,loopTime,tickAt,tempoAt:t=>segment(t).us}
  }
  return {version,groups,tracks,chords,letters,conditions,rolls,note,clone,cell,empty,active,rhythm,
    fluxGrid,fluxMatches,fluxTake,sameSynth,drumPads,drumMatches,drumTake,drumEvents,
    motionTake,motionAt,motionEvents,
    make,glass,prism,sounds,voices,sampleCount,withoutSamples,snapshot,validate,upgrade,duration,timeAt,params,pitches,events,audible,cursor,advance,cue,attacks,tapTempo,
    meterSteps,barSteps,timeline,automation,playEvents,ribbonRelay,motionMidi}
})()
