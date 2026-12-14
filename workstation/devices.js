// Live note destinations only. No port access and no changes to stored scores or MIDI files.
'use strict'
globalThis.MidiDevices=(()=>{
  const all=Object.freeze(Score.tracks.map((_,i)=>i))
  const pitched=Object.freeze(all.filter(i=>!Score.tracks[i].drum))
  const profiles=Object.freeze([
    {id:'synth',label:'External instrument',tracks:all,channel:true,transpose:true,velocity:true,
      hint:'Send one Studio part to the receiving channel. Drum lanes use their Studio MIDI pitch.'},
    {id:'fm',label:'Volca FM · original',tracks:pitched,channel:true,transpose:true,velocity:false,
      hint:'Send one pitched part. Try Keys for chords. Set dynamics on the original FM.'},
    {id:'fm2',label:'Volca FM2',tracks:pitched,channel:true,transpose:true,velocity:true,
      hint:'Send one pitched part with note velocity. Try Keys for chords.'},
    {id:'sample',label:'Volca Sample · original',tracks:null,channel:false,transpose:false,velocity:false,
      hint:'Beats lanes 1–10 trigger parts 1–10 on channels 1–10. Set levels on the Sample.'},
    {id:'sample2',label:'Volca Sample2 · multi',tracks:null,channel:false,transpose:false,velocity:false,
      hint:'Use multi-channel mode. Beats lanes 1–10 send note 48 on channels 1–10.'},
    {id:'sample2-single',label:'Volca Sample2 · single',tracks:null,channel:true,transpose:false,velocity:true,
      hint:'Use single-channel mode. Beats lanes 1–10 send notes 48–57 on your chosen channel.'},
    {id:'drum',label:'Volca Drum · split',tracks:null,channel:false,transpose:false,velocity:true,
      hint:'Use split channels. Kick, snare, low tom, high tom, closed and open hat use channels 1–6.'}
  ].map(Object.freeze))

  function inRange(n,min,max){return Number.isInteger(n)&&n>=min&&n<=max}
  function prepare({id,track=3,channel=1,transpose=0,velocity=0}={}){
    const profile=profiles.find(p=>p.id===id)
    if(!profile)throw Error('Choose a MIDI output profile.')
    // Ignore disabled controls, including settings left by a previous profile.
    if(!profile.tracks)track=null
    else if(!profile.tracks.includes(track))throw Error('Choose a source part for this instrument.')
    if(!profile.channel)channel=null
    else if(!inRange(channel,1,16))throw Error('Choose MIDI output channel 1–16.')
    if(!profile.transpose)transpose=0
    else if(!inRange(transpose,-24,24))throw Error('Transpose by −24 to +24 semitones.')
    if(!profile.velocity)velocity=0
    else if(!inRange(velocity,0,127))throw Error('Use 0 for the original velocity or 1–127 for fixed velocity.')
    return Object.freeze({id,track,channel,transpose,velocity})
  }

  // Input is a prepared profile and an existing Score event. Wire channels start at zero.
  function route(config,i,event){
    if(!inRange(i,0,all.length-1)||!inRange(event.velocity,1,127))return null
    const velocity=config.velocity||event.velocity
    if(config.track!==null){
      if(config.track!==i)return null
      const track=Score.tracks[i],source=track.drum?track.pitch:event.note
      if(!inRange(source,0,127))return null
      const note=source+config.transpose
      // Dropping an out-of-range note avoids merging different pitches at the endpoints.
      return inRange(note,0,127)?[config.channel-1,note,velocity]:null
    }
    const lane=i-12 // Beats kick through crash, in the order shown in the editor.
    if(lane<0||lane>=(config.id==='drum'?6:10))return null
    if(config.id==='sample2-single')return [config.channel-1,48+lane,velocity]
    return [lane,48,velocity]
  }

  // A fixed 16-step window includes both halves of a linked Monotribe pair.
  // Expand actual attacks so chords, stutters, conditional hits and ties count correctly.
  function preview(config,project,scene=project.scene){
    const channels=new Set()
    let notes=0,low=128,high=-1,filtered=0,muted=0,dropped=0
    for(const [i,row] of project.scenes[scene].entries()){
      const audible=Score.audible(project,i)
      let excluded=false,silent=false
      for(let step=0;step<16;step++){
        const n=Score.timeAt(project,i,step)
        if(n===null)continue
        for(const event of Score.events(row,i,n,Infinity,{linked:project.linked})){
          const target=route(config,i,event)
          if(!target&&config.track!==i){excluded=true;continue}
          if(!audible){silent=true;continue}
          if(!target){dropped++;continue}
          const [channel,note]=target
          channels.add(channel+1)
          low=Math.min(low,note);high=Math.max(high,note)
          notes++
        }
      }
      if(excluded)filtered++
      if(silent)muted++
    }
    const quantity=(n,label)=>n+' '+label+(n===1?'':'s')
    const parts=[Score.letters[scene],'16 steps',quantity(notes,'note')]
    if(notes){
      parts[2]+=' → Ch '+[...channels].join(', ')
      parts.push(low===high?'Pitch '+low:'Pitch '+low+'–'+high)
    }
    if(muted)parts.push(quantity(muted,'muted part'))
    if(filtered)parts.push(quantity(filtered,'filtered part'))
    if(dropped)parts.push(dropped+' out of range')
    return parts.join(' · ')
  }

  return Object.freeze({profiles,prepare,route,preview})
})()
