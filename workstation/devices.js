// Live note destinations only. No port access and no changes to stored scores or MIDI files.
'use strict'
globalThis.MidiDevices=(()=>{
  const all=Object.freeze(Score.tracks.map((_,i)=>i))
  const pitched=Object.freeze(all.filter(i=>!Score.tracks[i].drum))
  // A single melodic lane avoids sending the Keys chord stack to a mono synth.
  const mono=Object.freeze(pitched.filter(i=>Score.tracks[i].type!=='keys'))
  // In single-channel mode the pitch, rather than the channel, selects the part.
  // Drum single is a field-reported mapping. See devices.md for the sources.
  const kits={
    beats:[36,38,43,50,42,46,39,75,67,49],
    'drum-single':[60,62,64,65,67,69],
    'sample2-single':[48,49,50,51,52,53,54,55,56,57]
  }
  const profiles=Object.freeze([
    {id:'synth',label:'External instrument',tracks:all,defaultTrack:3,channel:true,transpose:true,velocity:true,
      hint:'Send one Studio part to the receiving channel. Drum lanes use their Studio MIDI pitch.'},
    {id:'bass',label:'Volca Bass',tracks:mono,defaultTrack:0,channel:true,transpose:true,velocity:true,
      hint:'Send one melodic line to Bass. Choosing a VCO selects the Studio source. The hardware oscillators share the receive channel.'},
    {id:'keys',label:'Volca Keys',tracks:pitched,defaultTrack:3,channel:true,transpose:true,velocity:true,
      hint:'Try Keys Chords with POLY on the receiver. The instrument has three voices.'},
    {id:'beats',label:'Volca Beats',tracks:null,channel:true,transpose:false,velocity:true,
      hint:'Send all ten Beats lanes to one channel using the original Beats note map, from kick to crash.'},
    {id:'kick',label:'Volca Kick',tracks:mono,defaultTrack:22,channel:true,transpose:true,velocity:true,
      hint:'Send one pitched line to Kick. Try the Kick Bass drum part and adjust the pitch on the instrument.'},
    {id:'nubass',label:'Volca NuBass',tracks:mono,defaultTrack:0,channel:true,transpose:true,velocity:true,
      hint:'Try Bass VCO 1 for a single-note line. Set the tube oscillator and filter on NuBass.'},
    {id:'fm',label:'Volca FM · original',tracks:pitched,defaultTrack:3,channel:true,transpose:true,velocity:false,
      hint:'Send one pitched part. Try Keys for chords. Set dynamics on the original FM.'},
    {id:'fm2',label:'Volca FM2',tracks:pitched,defaultTrack:3,channel:true,transpose:true,velocity:true,
      hint:'Send one pitched part with note velocity. Try Keys for chords.'},
    {id:'sample',label:'Volca Sample · original',tracks:null,channel:false,transpose:false,velocity:false,
      hint:'Beats lanes 1–10 trigger parts 1–10 on channels 1–10. Set levels on the Sample.'},
    {id:'sample2',label:'Volca Sample2 · multi',tracks:null,channel:false,transpose:false,velocity:false,
      hint:'Use multi-channel mode. Beats lanes 1–10 send note 48 on channels 1–10.'},
    {id:'sample2-single',label:'Volca Sample2 · single',tracks:null,channel:true,transpose:false,velocity:true,
      hint:'Use single-channel mode. Beats lanes 1–10 send notes 48–57 on your chosen channel.'},
    {id:'drum',label:'Volca Drum · split',tracks:null,channel:false,transpose:false,velocity:true,
      hint:'Use split channels. Kick, snare, low tom, high tom, closed and open hat use channels 1–6.'},
    {id:'drum-single',label:'Volca Drum · single (experimental)',tracks:null,channel:true,transpose:false,velocity:true,
      hint:'Select single-channel mode on Drum. Check parts 1–6 with notes 60, 62, 64, 65, 67 and 69. Experimental map from user reports.'}
  ].map(Object.freeze))

  function inRange(n,min,max){return Number.isInteger(n)&&n>=min&&n<=max}
  function prepare({id,track,channel=1,transpose=0,velocity=0}={}){
    const profile=profiles.find(p=>p.id===id)
    if(!profile)throw Error('Choose a MIDI output profile.')
    // Ignore disabled controls, including settings left by a previous profile.
    if(!profile.tracks)track=null
    else if(track===undefined)track=profile.defaultTrack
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
    const kit=kits[config.id]
    if(kit)return lane>=0&&lane<kit.length?[config.channel-1,kit[lane],velocity]:null
    if(lane<0||lane>=(config.id==='drum'?6:10))return null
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
        for(const event of Score.playEvents(project,scene,i,n,Infinity,{midi:true})){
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
