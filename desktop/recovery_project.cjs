// Run only the checkout's offline importer. Never run code in the snapshot.
'use strict'
const fs = require('node:fs')
require('../workstation/project.js')
require('../workstation/midi.js')

try {
  // inspect parses every track, verifies the Studio checksum and upgrades
  // the embedded score. Sequence-only MIDI must not pass via the fallback.
  if (!globalThis.MidiFile.inspect(fs.readFileSync(0)).embedded) throw Error()
  process.stdout.write('project-ok')
} catch {
  process.exitCode = 1
}
