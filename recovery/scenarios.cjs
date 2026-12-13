// Theoretical cases only. All recommendations concern stock devices.
const profiles = {
  bass: ['Bass', '1.02', 'analog', '64 stock CRCs',
    'The ordinary path rejected the return from Revival 1.03 to 1.02 in emulation. A second simulated path passed staging only.',
    'Preserve the three VCO sequences, slides, active steps and globals. Compare outgoing note releases against the MIDI OUT baseline.'],
  keys: ['Keys', '1.03', 'analog', '128 stock CRCs',
    'Use the Keys LED indications. Its updater and board differ from Bass.',
    'Preserve Flux timing, motion, chord voicings and delay settings. Compare all three voices.'],
  beats: ['Beats', '1.04', 'analog', '32 stock CRCs',
    'Stock documentation rules out repeating an already installed update. An isolated analog voice fault needs separate diagnosis.',
    'Record patterns, part levels and Stutter motion. Check analog and PCM voices separately.'],
  kick: ['Kick', '1.05', 'analog', '512 stereo pages',
    'Use the Kick release. Older ZIPs are historical evidence without proof of downgrade support.',
    'Preserve motion, accents, roll and slide settings. Compare pitch, decay, pattern playback and Touch FX.'],
  fm: ['FM · original', '1.07', 'original-fm', 'Two files · 1,024 pages',
    'Automatic shutdown after a successful first file is the expected midpoint. If the current phase is unknown, do not guess which file comes next.',
    'Programs and sequences are separate. Account for both, the panel and the MIDI OUT modification.'],
  monotribe: ['Monotribe', '2.11', 'monotribe', '32 stock CRCs · two regional packages',
    'Use the LED version family. The US M4A and Japanese WAV matched at the measured signal level. Each unit still needs its own identity and data.',
    'Leave A as the comparison unit. Keep separate records for B. Preserve synth and rhythm parts, ribbon response, sync and calibration.'],
  drum: ['Drum', '1.14', 'drum', '1,728 stereo pages',
    'Reception is only the first phase. The second set of LEDs represents programming and verification.',
    'Track main and panel versions, programs, kit assignments, motion and each percussion part.'],
  fm2: ['FM2', '1.12', 'fm2', '384 mono pages',
    'This generation uses one update file. A fitted MIDI OUT on an original FM does not make it an FM2.',
    'Preserve both program and sequence banks. Check voice allocation, transport and factory MIDI ports.'],
  sample: ['Sample · original / OK GO', '1.42', 'original-sample', '512 stereo pages',
    'Original Sample and OK GO use the same OS. USB Sample2 uses a different update mechanism.',
    'Keep personal audio, slot order, sequences, songs and the correct edition’s factory sound library separate.'],
  sample2: ['Sample2 · USB', '1.01', 'sample2', 'Matching Mac and Windows payload',
    'USB utility only. KORG warns against downgrading. Computer detection alone does not demonstrate recovery.',
    'Preserve source audio, slot mapping and patterns. Distinguish USB or driver problems from application loss.'],
  modular: ['Modular', '1.08', 'volca-modular', '96 stock CRCs',
    'Identify the LED phase correctly. External clock and CV calibration problems can mimic an OS fault.',
    'Preserve patch diagrams, sequences, scale settings, microtuning and CV calibration evidence.'],
  nubass: ['NuBass', '1.07', 'volca-nubass', '112 stock CRCs',
    'The 1.07 and 1.04 version-check instructions differ. Preserve the main and panel readings separately.',
    'Record sequences, accent, slide and motion. Compare pitch after tuning stabilizes.'],
  mix: ['Mix', '', 'volca-mix', 'No public system updater',
    'The sync connection sends clock out. There is no documented transfer route in the archive.',
    'Keep mixer settings and sync polarity and interval. Isolate power, individual channels, outputs and clock separately.']
}

const cases = {
  healthy: ['Recent firmware · unit works', 'Preserve the baseline',
    'Leave the installed system unchanged. A working instrument does not need a recovery transfer.'],
  error: ['Explicit transfer error', 'Check eligibility for a retry',
    'Record the error and last completed phase. Only the model’s documented stock procedure applies, and only if the installed version is eligible.'],
  pending: ['Write or verification unclear', 'Preserve power',
    'A pause does not establish a failure. Do not restart, interrupt playback or begin another update. Seek guidance if the final state is uncertain.'],
  older: ['Return to earlier firmware', 'Rollback unproven',
    'An archived file or matching checksum does not establish that the installed updater will accept it, program it and start successfully.'],
  updater: ['Normal boot fails · updater responds', 'Recovery depends on the receiver',
    'The updater responds, but the accepted versions and affected storage still matter. Confirm the exact release and phase before considering a supported repair.'],
  dark: ['No startup and no updater', 'Independent service needed',
    'Without a functioning receiver, sending another package cannot be relied on. No independent restoration path is proven for this board.'],
  data: ['Starts but saved work is missing', 'Treat as data loss',
    'Protect any remaining data. Check the owner’s backups. Neither a stock OS package nor a factory reset reconstructs personal work.']
}

function assess(model, symptom) {
  const [name, version, link, evidence, detail, preserve] = profiles[model]
  const [, decision, reason] = cases[symptom]
  if (symptom === 'data' && ['bass', 'keys', 'monotribe'].includes(model)) {
    const context = {
      bass: 'Check the memory number, VCO grouping and mutes. Incoming CC5, CC11 and CC49 may explain a change in slides, level or gate length.',
      keys: 'Check M1–M8, Flux, motion and incoming CC11. Preserve PEAK and TEMPO separately from knob motion.',
      monotribe: 'Check the recorded startup source for A and B separately. Hearing the demo alone cannot establish erasure. Check for a Linked Sequences handoff.'
    }
    return {
      name, decision: 'Check what was loaded',
      reason: 'Preserve the current performance before recalling, saving or restarting. Avoid a factory reset.',
      detail: context[model], preserve, link: 'recall', evidence
    }
  }
  const mix = model === 'mix' && !['healthy','data'].includes(symptom)
  return {
    name: version ? name + ' · stock reference ' + version : name,
    decision: mix ? 'No documented firmware route' : decision,
    reason: mix ? 'If another device is updating, protect its power and select that receiving model instead. For the Mix itself, use the service assessment.' : reason,
    link: symptom === 'dark' && ['bass', 'keys'].includes(model) ? 'independent' : link,
    evidence, detail, preserve
  }
}

module.exports = {profiles, cases, assess}
