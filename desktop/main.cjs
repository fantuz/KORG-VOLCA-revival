'use strict'
const { app, BrowserWindow, session } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')

const page = pathToFileURL(join(__dirname, 'studio.html')).href + '?desktop-preview'
const smoke = process.argv.includes('--studio-smoke')
if (smoke) {
  app.setPath('userData', mkdtempSync(join(tmpdir(), 'studio-smoke-')))
  app.commandLine.appendSwitch('mute-audio')
}
app.setName('Volca Revival Studio')
app.enableSandbox()
let window
function openStudio() {
  window = new BrowserWindow({
    show: !smoke, width: 1320, height: 940, minWidth: 760, minHeight: 590,
    backgroundColor: '#191c22', autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: !smoke,
      webSecurity: true, webviewTag: false, devTools: false, navigateOnDragDrop: false }
  })
  const web = window.webContents
  web.setWindowOpenHandler(() => ({ action: 'deny' }))
  web.on('will-navigate', event => event.preventDefault())
  web.on('will-attach-webview', event => event.preventDefault())
  window.on('closed', () => { window = null })
  return window.loadURL(page)
}
app.whenReady().then(async () => {
  const local = session.defaultSession
  // The page only requests MIDI from its explicit Enable button. No SysEx or device discovery in CI.
  const allow = (web, permission) => !smoke && permission === 'midi' &&
    web === window?.webContents && web.getURL() === page
  local.setPermissionCheckHandler(allow)
  local.setPermissionRequestHandler((web, permission, callback) => callback(allow(web, permission)))
  local.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url
    callback({cancel: url !== page && !url.startsWith('blob:') && !url.startsWith('data:')})
  })
  await openStudio()
  if (!smoke) return
  if (await window.webContents.executeJavaScript("!document.getElementById('edition').textContent.includes('Desktop 1.3 Preview 1')"))
    throw Error('Missing desktop preview label')
  const result = await window.webContents.executeJavaScript(`(async () => {
    if (typeof require !== 'undefined' || typeof process !== 'undefined' ||
        !isSecureContext || lines.length !== 23 || ports.access) throw Error('Invalid startup')
    const project = Score.make(true)
    project.chaining = true
    project.timing = [{bar:1,tick:0,meter:'3/4'},{bar:1,tick:12,us:600000},{bar:2,tick:0,meter:'7/8'}]
    const file = MidiFile.encode(project, {embed:true})
    const copy = MidiFile.decode(file)
    if (!copy.embedded || JSON.stringify(copy.project) !== JSON.stringify(project))
      throw Error('Project MIDI round trip failed')
    const wav = await StudioMix.render(copy.project, -1, 1, 1)
    const bytes = new Uint8Array(await wav.arrayBuffer())
    if (String.fromCharCode(...bytes.slice(0,4)) !== 'RIFF' || !bytes.slice(44).some(Boolean))
      throw Error('Silent or invalid WAV')
    const sequence = MidiFile.inspect(MidiFile.encode(project, {embed:false,format:0,ppq:960}))
    if (sequence.format !== 0 || sequence.ppq !== 960 || !sequence.notes || sequence.embedded ||
        sequence.tempos[1]?.tick !== 120 || sequence.meters[1]?.meter !== '7/8' ||
        sequence.meters[1].tick !== 2880 || sequence.bars !== 4)
      throw Error('Merged DAW sequence failed')
    const archive = await StudioStems.render(project, 'groups', 2, 2)
    const header = new Uint8Array(await archive.slice(0,4).arrayBuffer())
    if (header.join() !== '80,75,3,4' || archive.size < 3000000)
      throw Error('Stem session archive failed')
    const loop = await MidiLoop.run()
    if (!loop.complete || loop.matched !== 32 || ports.access) throw Error('Local loopback failed')
    const plan = StudioRehearsal.range(project, 1, 12, 4)
    const clip = await StudioRehearsal.renderLoop(project, plan)
    const half = await StudioRehearsal.renderLoop(project, StudioRehearsal.range(project, 1, 12, 4, 50))
    const nextBeat = StudioRehearsal.beat(project, 1, 12, 1)
    const csv = StudioSetlist.csv(StudioSetlist.decode(StudioSetlist.evening()).items)
    if (half.length !== 2 * clip.length || !half.getChannelData(0).some(sample => Math.abs(sample) > .001) ||
        nextBeat.bar !== 2 || nextBeat.step !== 1 ||
        !csv.includes('2,"Cloud Atlas",16,4.7,100,150,"3/4 → 7/8 → 4/4","ABB",3'))
      throw Error('Practice speed, beat navigation or CSV failed')
    const set = StudioSetlist.decode(JSON.parse(StudioSetlist.encode('Soundcheck', [StudioSetlist.entry(project)])))
    const draft = p
    const input = document.getElementById('file')
    const transfer = new DataTransfer()
    transfer.items.add(new File([JSON.stringify(StudioSetlist.evening())], 'Evening.set.json'))
    input.files = transfer.files
    await input.onchange({target:input})
    const songs = document.querySelectorAll('#setRows .setLoad').length
    if (!document.getElementById('sets').open || songs !== 3 || p !== draft || playing ||
        !document.getElementById('setCount').textContent.includes('0:42.5')) throw Error('Set file failed')
    document.getElementById('sets').close()
    document.getElementById('openPad').click()
    const pad = document.getElementById('xyPad')
    for (let i = 0; i < 7; i++)
      pad.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight'}))
    const pitch = document.querySelector('.xyReadout strong').textContent.split(' ')[0]
    document.getElementById('expression').close()
    if (plan.steps[1].meter !== '7/8' || plan.steps[1].pulse !== 2 || clip.length !== 26460 ||
        !clip.getChannelData(0).some(sample => Math.abs(sample) > .001) ||
        set.items[0].cues.length !== 4 || pitch !== 'C3' || ports.access) throw Error('Performance tools failed')
    return {parts:lines.length, midi:file.length, wav:bytes.length, webMidi:!!navigator.requestMIDIAccess,
      rehearsal:clip.length, halfSpeed:half.length, csvRows:csv.trimEnd().split(String.fromCharCode(10)).length-1,
      cues:set.items[0].cues.length, pitch, songs,
      loop:loop.matched, stems:archive.size, sequence:sequence.notes, bars:sequence.bars}
  })()`)
  const receipt = { ...result, platform: process.platform, arch: process.arch, runtime: process.versions.electron }
  if (process.env.STUDIO_SMOKE_RECEIPT) {
    writeFileSync(process.env.STUDIO_SMOKE_RECEIPT, JSON.stringify(receipt), {flag:'wx'})
  }
  console.log('Studio checks passed', receipt)
  app.exit(0)
}).catch(error => { console.error(error); app.exit(1) })
app.on('window-all-closed', () => app.quit())
