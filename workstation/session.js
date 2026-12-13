// The stem session uses only fixed track labels and relative WAV filenames.
// An editable Studio project, title and private notes must never enter this ZIP.
'use strict'
globalThis.DawSession=(()=>{
  function files(p,from,to,m){
    const bars=p.chaining?p.chain.slice(from-1,to):Score.letters[p.scene]
    const lines=['<REAPER_PROJECT 0.1 "7.0" 0','  TEMPO '+p.bpm+' 4 4','  SAMPLERATE 44100 0 0']
    const cues=['source_bar,scene,seconds,sample']
    for(let i=0;i<bars.length;i++){
      const seconds=(i*240/p.bpm).toFixed(9)
      lines.push('  MARKER '+(i+1)+' '+seconds+' "Scene '+bars[i]+'" 0 0 1 B')
      cues.push([i+from,bars[i],seconds,Math.round(i*240*m.rate/p.bpm)].join(','))
    }
    for(const stem of m.stems){
      if(!/^\d\d-[A-Za-z0-9-]+\.wav$/.test(stem.file))throw Error('Invalid session path.')
      const label=stem.file.slice(3,-4).replaceAll('-',' ')
      lines.push('  <TRACK','    NAME "'+label+'"','    VOLPAN 1 0 -1 -1 1',
        '    <ITEM','      POSITION 0','      LENGTH '+m.seconds.toFixed(9),
        '      LOOP 0','      NAME "'+label+'"','      <SOURCE WAVE',
        '        FILE "'+stem.file+'"','      >','    >','  >')
    }
    const anon={...p,name:'Studio sequence',meta:{artist:'',notes:''}}
    return [
      {name:'sequence.mid',bytes:MidiFile.encode(anon,{embed:false,format:1,ppq:960,from,to})},
      {name:'session.rpp',bytes:lines.concat('>','').join('\n')},
      {name:'session.mmp',bytes:LmmsSession.project(m)},
      {name:'cues.csv',bytes:cues.join('\n')+'\n'},
      {name:'START-HERE.txt',bytes:[
        'Volca Revival Studio 0.9  /  '+p.bpm+' BPM  /  source bars '+from+' to '+to,
        'Extract the entire ZIP before opening a session. Keep the WAVs beside the project file.',
        'Open session.rpp in REAPER. For LMMS 1.2.2 run lmms session.mmp from this folder.',
        'Check the LMMS sample libraries for files with the same names before mixing.',
        'In another DAW import all WAVs on separate tracks at time zero, without stretching.',
        'Use sequence.mid on muted or separate instruments to avoid doubling the audio.',
        'The sequence has one tempo, 4/4 meter and no embedded Studio project.',
        'WAVs include a one-second release tail and omit master effects. See manifest.json for clipping.',
        'cues.csv numbers bars from the original arrangement. Sample positions start at zero.',
        'Keep your Studio project separately for the original settings and editable patterns.',''
      ].join('\n')}
    ]
  }
  return {files}
})()
