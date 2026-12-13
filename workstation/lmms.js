// Standalone LMMS 1.2.2 song for Studio's dry stereo stems. See lmms.md.
'use strict'
globalThis.LmmsSession=(()=>{
  function project(m){
    if(m?.format!=='volca-revival/stems-1'||!['parts','groups'].includes(m.mode)||
       !Number.isInteger(m.bpm)||m.bpm<40||m.bpm>240||
       m.rate!==44100||m.channels!==2||m.bits!==16||m.tailFrames!==m.rate||
       !Number.isSafeInteger(m.frames)||m.frames<=m.tailFrames||44+4*m.frames>300*1024*1024||
       !Array.isArray(m.stems)||!m.stems.length)
      throw Error('Invalid LMMS stem manifest.')

    // LMMS 1.2.2 uses 192 ticks per 4/4 bar. Round up because a short
    // sampletco cuts off the audio, while a long one stops at the WAV end.
    const ticks=Math.ceil(m.frames*m.bpm*48/(60*m.rate))
    const seen=new Set()
    const lines=[
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<lmms-project version="1.0" type="song" creator="Volca Revival Studio" creatorversion="1.2.2">',
      '  <head bpm="'+m.bpm+'" timesig_numerator="4" timesig_denominator="4" mastervol="100" masterpitch="0"/>',
      '  <song>',
      '    <trackcontainer type="song">'
    ]
    for(const stem of m.stems){
      const file=stem?.file
      if(typeof file!=='string'||!/^\d\d-[A-Za-z0-9-]+\.wav$/.test(file)||seen.has(file.toLowerCase()))
        throw Error('Expected unique sibling WAV filenames for LMMS.')
      seen.add(file.toLowerCase())
      // Only these restricted filenames and validated numbers enter the XML.
      const label=file.slice(3,-4).replaceAll('-',' ')
      lines.push('      <track type="2" name="'+label+'" muted="0" solo="0">',
        '        <sampletrack vol="100" pan="0"/>',
        '        <sampletco pos="0" len="'+ticks+'" muted="0" sample_rate="'+m.rate+'" '+
          'src="'+file+'"/>',
        '      </track>')
    }
    return lines.concat('    </trackcontainer>','  </song>','</lmms-project>','').join('\n')
  }
  return Object.freeze({project})
})()
