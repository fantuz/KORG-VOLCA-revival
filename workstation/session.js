// The stem session uses only fixed track labels and relative WAV filenames.
// An editable Studio project, title and private notes must never enter this ZIP.
'use strict'
globalThis.DawSession=(()=>{
  function files(p,from,to,m){
    const bars=p.chaining?p.chain.slice(from-1,to):Score.letters[p.scene]
    const map=Score.timeline(p,from,to)
    const first=map.events[0],bpm=us=>Number((60000000/us).toFixed(10))
    const lines=['<REAPER_PROJECT 0.1 "7.0" 0','  TEMPO '+bpm(first.us)+' '+first.meter.replace('/',' '),
      '  SAMPLERATE 44100 1 0','  TIMELOCKMODE 0']
    if(map.events.length>1){
      lines.push('  <TEMPOENVEX','    ACT 1 -1','    DEFSHAPE 1 -1 -1')
      for(const e of map.events){
        const point='    PT '+map.secondsAt(e.tick).toFixed(12)+' '+bpm(map.tempoAt(e.tick))+' 1'
        if(!e.meter)lines.push(point)
        else{
          const [n,d]=e.meter.split('/').map(Number)
          lines.push(point+' '+(65536*d+n)+' 0 1 0')
        }
      }
      lines.push('  >')
    }
    const cues=['source_bar,scene,seconds,sample']
    for(let i=0;i<bars.length;i++){
      const start=map.secondsAt(map.bars[i].tick),seconds=start.toFixed(9)
      lines.push('  MARKER '+(i+1)+' '+seconds+' "Scene '+bars[i]+'" 0 0 1 B')
      cues.push([i+from,bars[i],seconds,Math.round(start*m.rate)].join(','))
    }
    for(const stem of m.stems){
      if(!/^\d\d-[A-Za-z0-9-]+\.wav$/.test(stem.file))throw Error('Invalid session path.')
      const label=stem.file.slice(3,-4).replaceAll('-',' ')
      lines.push('  <TRACK','    NAME "'+label+'"','    VOLPAN 1 0 -1 -1 1',
        '    <ITEM','      POSITION 0','      LENGTH '+m.seconds.toFixed(9),
        '      LOOP 0','      SOFFS 0','      PLAYRATE 1 1 0 -1 0 0.0025',
        '      NAME "'+label+'"','      <SOURCE WAVE',
        '        FILE "'+stem.file+'"','      >','    >','  >')
    }
    const anon={...p,name:'Studio sequence',meta:{artist:'',notes:''}}
    const lmms=44+4*m.frames<=300*1024*1024
    return [
      {name:'sequence.mid',bytes:MidiFile.encode(anon,{embed:false,format:1,ppq:960,from,to})},
      {name:'session.rpp',bytes:lines.concat('>','').join('\n')},
      ...(lmms?[{name:'session.mmp',bytes:LmmsSession.project(m)}]:[]),
      {name:'cues.csv',bytes:cues.join('\n')+'\n'},
      {name:'START-HERE.txt',bytes:[
        'Volca Revival Studio 1.0  /  starts at '+bpm(first.us)+' BPM in '+first.meter+'  /  source bars '+from+' to '+to,
        'Extract the entire ZIP before opening a session. Keep the WAVs beside the project file.',
        'Open session.rpp in REAPER.',
        lmms?'For LMMS 1.2.2 run lmms session.mmp from this folder. Check for library filename collisions.':
          'WAVs exceed the 300 MiB LMMS limit. Export fewer bars to include session.mmp.',
        'In another DAW import all WAVs on separate tracks at time zero, without stretching.',
        'Use sequence.mid on muted or separate instruments to avoid doubling the audio.',
        'sequence.mid and session.rpp include tempo and meter. manifest.json lists changes at 96 PPQ.',
        ...(lmms?['LMMS plays the aligned audio on a fixed 4/4 grid at '+m.bpm+' BPM. Keep stretching off.']:[]),
        'WAVs include a one-second release tail and omit master effects. See manifest.json for clipping.',
        'cues.csv numbers bars from the original arrangement. Sample positions start at zero.',
        'Keep your Studio project separately for the original settings and editable patterns.',''
      ].join('\n')}
    ]
  }
  return {files}
})()
