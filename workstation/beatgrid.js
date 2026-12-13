// A timing-only companion to a selected WAV or an extracted DAW stem.
// See beatgrid.md for the deployed reader and its four-beat limitation.
'use strict'
globalThis.StudioBeatgrid=(()=>{
  function exportGrid(project,from,to,stems=false){
    const map=Score.timeline(project,from,to)
    const unsupported=map.bars.find(b=>b.meter!=='4/4')
    if(unsupported)throw Error('Bar '+unsupported.bar+' is in '+unsupported.meter+
      '. Choose only 4/4 bars for Beatgrid Studio or use Sequence only in MIDI to keep the meter changes.')
    if(!stems&&map.seconds>120+1e-9)throw Error('Quick WAVs support up to 120 seconds. Shorten the range or choose a DAW ZIP.')
    const beats=[],grid=[]
    for(const b of map.bars){
      for(let i=0;i<4;i++){
        const tick=b.tick+i*96
        // Beatgrid uses absolute microseconds and one-based beat positions.
        // Studio stores tempo as microseconds per quarter note.
        const us=Math.round(map.secondsAt(tick)*1e6)
        beats.push([us/1e6,i+1])
        grid.push({us,bar:i+1,bpm:Math.round(6e9/map.tempoAt(tick))})
      }
    }
    // Match the two renderers' frame rounding and tail lengths. Never put
    // another beat or a synthetic end marker into the release.
    const rate=44100
    const frames=stems?Math.round(map.seconds*rate)+rate:Math.ceil((map.seconds+2)*rate)
    return {model:'volca-revival-studio',duration:frames/rate,count:beats.length,
      first:0,last:beats.at(-1)[0],beats_per_bar:4,beats,grid:{count:grid.length,beats:grid}}
  }
  return Object.freeze({exportGrid})
})()
