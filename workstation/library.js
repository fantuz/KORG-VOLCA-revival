// Studio snapshots and the four editable sketches for the original 0.5 librarian.
'use strict'
globalThis.exportLibrary = function(project) {
  // A single authoritative project avoids conflicting copies of the same music.
  // Hardware records stay in their own libraries and never travel with this file.
  const S = globalThis.Score
  return {format:'revival-library/2', records:[],
    studio:{id:'web-studio',project:S.clone(S.validate(project))}}
}

globalThis.exportScene = function(project, sceneIndex) {
  const S = globalThis.Score
  S.validate(project)
  if (!Number.isInteger(sceneIndex) || sceneIndex < 0 || sceneIndex >= project.scenes.length)
    throw new RangeError('Select a scene from A to H')

  const parts = project.scenes[sceneIndex]
  const letter = S.letters[sceneIndex]
  const name = project.name.replace(/[\p{C}\p{Z}]+/gu, ' ').trim() || 'Untitled'
  function pattern(unit, model, label, score) {
    return {
      id:unit + '-' + letter.toLowerCase(), unit, model, kind:'pattern',
      title:`Web sketch ${letter} · ${label} · ${name} (${project.bpm} BPM)`,
      data:{slot:'working', score}, media:{}, missing:[]
    }
  }

  // Bass stores the original pad numbers and gates in MIDI clocks. A shortened
  // lane hides later notes without discarding them. Mutes belong to the mixer.
  const lanes = parts.slice(0, 3).map(part => ({
    active:Array.from({length:part.length}, (_, i) => i + 1),
    events:part.steps.flatMap((s, i) => s.note === null ? [] : [{
      step:i+1, pitch:s.note, gate:s.gate, link:s.slide, velocity:s.velocity, pad:null
    }])
  }))

  // Keys uses 24 ticks per step. Follow the workstation's gate clipping at
  // the next chord, including a late attack just before the loop repeats.
  const keys = parts[3]
  const loop = keys.steps.slice(0, keys.length)
  const flux = {
    steps:keys.length, divisor:1, delay_time:null, smooth:false,
    cutoff:loop.map((s,i) => keys.locks[i]?.cutoff ?? s.cutoff ?? project.mix[3].cutoff),
    events:loop.flatMap((_, i) => {
      const hits = S.events(keys, 3, i)
      if (!hits.length) return []
      const {offset, gate, velocity} = hits[0]
      return [{tick:24*i+offset, pitches:hits.map(hit => hit.note), gate, velocity, link:false}]
    })
  }

  function drums(first) {
    return Object.fromEntries(parts.slice(first, first+3).map((part, i) => [
      S.tracks[first+i].type, part.steps.slice(0, part.length).map(s => s.velocity)
    ]))
  }
  return {format:'revival-library/1', records:[
    pattern('web-bass', 'bass', 'Volca Bass', {lanes, muted:[]}),
    pattern('web-keys', 'keys', 'Volca Keys', flux),
    pattern('web-tribe-a', 'monotribe', 'Monotribe A drums', drums(5)),
    pattern('web-tribe-b', 'monotribe', 'Monotribe B drums', drums(9))
  ]}
}
