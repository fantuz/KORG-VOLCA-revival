'use strict'
const { app, BrowserWindow, session, powerMonitor, powerSaveBlocker, dialog } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { mkdtempSync, readFileSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')

// Keep this expectation in the launcher, independent of the two files that
// a Windows replacement may have left from another edition.
const releaseVersion = '2.51.0'
const edition = releaseVersion.replace(/\.0$/, '')
function matchingEditor() {
  try {
    const metadata = JSON.parse(readFileSync(join(__dirname, 'package.json'), 'utf8'))
    if (metadata.version !== releaseVersion) return false
    const html = readFileSync(join(__dirname, 'studio.html'), 'utf8')
    const title = '<title>Volca Revival Studio ' + edition + '</title>'
    return html.includes(title) && html.indexOf('<title>') === html.lastIndexOf('<title>') &&
      html.includes("$('edition').textContent='VOLCA REVIVAL  /  Desktop " + edition + "'") &&
      /<\/script>\s*<\/body>\s*<\/html>\s*$/.test(html)
  } catch {
    return false
  }
}

const page = pathToFileURL(join(__dirname, 'studio.html')).href + '?desktop'
const smoke = process.argv.includes('--studio-smoke')
if (smoke) {
  app.setPath('userData', mkdtempSync(join(tmpdir(), 'studio-smoke-')))
  app.commandLine.appendSwitch('mute-audio')
}
app.setName('Volca Revival Studio')
app.enableSandbox()
let window
const companions = new Map()
const liveURL = pathToFileURL(join(__dirname, 'monotribe.html')).href
const soloURL = pathToFileURL(join(__dirname, 'solo.html')).href
const beatsURL = pathToFileURL(join(__dirname, 'beats.html')).href
const keysURL = pathToFileURL(join(__dirname, 'keys-solo.html')).href
const bassURL = pathToFileURL(join(__dirname, 'bass.html')).href
const players = new Set([liveURL, soloURL, beatsURL, keysURL, bassURL,
  ...['kick-solo.html','nubass.html','drum.html','fm-solo.html'].map(name=>pathToFileURL(join(__dirname,name)).href)])
async function openLive(target=liveURL) {
  if (!players.has(target)) return
  const companion=companions.get(target)
  if (companion && !companion.isDestroyed()) {
    companion.show()
    companion.focus()
    return
  }
  const secondary = new BrowserWindow({
    show: false, width: 1200, height: 940, minWidth: 680, minHeight: 530,
    backgroundColor: '#191c22', autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, webviewTag: false, devTools: false, navigateOnDragDrop: false,
      backgroundThrottling: false }
  })
  companions.set(target,secondary)
  const web = secondary.webContents
  function focusStudio(url) {
    if (!smoke && players.has(url))
      return openLive(url).catch(() => dialog.showErrorBox('MONOTRIBE', 'Could not open the packaged instrument.'))
    if (!smoke && window && !window.isDestroyed() &&
        (url === page || url === pathToFileURL(join(__dirname,'studio.html')).href ||
         url === 'https://fantuz.github.io/KORG-VOLCA-revival/')) {
      window.show()
      window.focus()
    }
  }
  web.setWindowOpenHandler(({url}) => {
    focusStudio(url)
    return {action:'deny'}
  })
  web.on('will-navigate', (event, url) => {
    event.preventDefault()
    focusStudio(url)
  })
  web.on('will-attach-webview', event => event.preventDefault())
  secondary.on('closed', () => { if (companions.get(target) === secondary) companions.delete(target) })
  await secondary.loadURL(target)
  if (!smoke && !secondary.isDestroyed()) secondary.show()
}
// macOS can reduce the priority of background work while a DAW is in front.
// Only hold an application assertion during audible output or a measured
// smoke run. The screen may still sleep and a real system suspend disarms us.
let audioBlock
function holdAudio(active) {
  if (process.platform !== 'darwin') return
  if (active && audioBlock == null) {
    audioBlock = powerSaveBlocker.start('prevent-app-suspension')
  } else if (!active && audioBlock != null) {
    powerSaveBlocker.stop(audioBlock)
    audioBlock = undefined
  }
}
function openStudio() {
  window = new BrowserWindow({
    show: !smoke, width: 1320, height: 940, minWidth: 760, minHeight: 590,
    backgroundColor: '#191c22', autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false,
      // Keep the scheduler running when the performer switches to a DAW.
      backgroundThrottling: false,
      webSecurity: true, webviewTag: false, devTools: false, navigateOnDragDrop: false }
  })
  const web = window.webContents
  if (process.platform === 'darwin') {
    if (!smoke) web.on('audio-state-changed', event => holdAudio(event.audible))
    web.on('render-process-gone', () => holdAudio(false))
    web.once('destroyed', () => holdAudio(false))
  }
  web.setWindowOpenHandler(({url}) => {
    if (!smoke && players.has(url) && web.getURL() === page)
      openLive(url).catch(() => dialog.showErrorBox('MONOTRIBE', 'Could not open the packaged instrument.'))
    return { action: 'deny' }
  })
  web.on('will-navigate', event => event.preventDefault())
  web.on('will-attach-webview', event => event.preventDefault())
  web.on('will-prevent-unload', event => {
    if (smoke || dialog.showMessageBoxSync(window, {
      type: 'warning', buttons: ['Keep editing', 'Close without saving'],
      cancelId: 0, defaultId: 0, message: 'Close Studio with unsaved work?',
      detail: 'Save the project, Librarian backup and digest, set list and any recording separately before closing.'
    }) === 1) event.preventDefault()
  })
  window.on('closed', () => { window = null })
  return window.loadURL(page)
}
app.whenReady().then(async () => {
  if (process.platform === 'win32' && !matchingEditor()) {
    if (!smoke) dialog.showErrorBox('Studio installation incomplete',
      'Studio could not verify that the editor and package match this version. ' +
      'Close other copies of Studio and reinstall from a verified download. Keep your project backups.')
    app.exit(1)
    return
  }
  const local = session.defaultSession
  // MIDI access requires Enable or Refresh in the editor. No SysEx or device discovery in CI.
  const allow = (web, permission) => !smoke && permission === 'midi' &&
    !!web && ((web === window?.webContents && web.getURL() === page) ||
      (web === companions.get(web.getURL())?.webContents))
  local.setPermissionCheckHandler(allow)
  local.setPermissionRequestHandler((web, permission, callback) => callback(allow(web, permission)))
  local.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url
    callback({cancel: url !== page && !players.has(url) && !url.startsWith('blob:') && !url.startsWith('data:')})
  })
  await openStudio()
  if (!smoke) {
    const disarm = wake => {
      holdAudio(false)
      for (const [url,secondary] of companions) {
        const live = secondary.webContents
        if (live && !live.isDestroyed() && live.getURL() === url)
          live.executeJavaScript("window.dispatchEvent(new Event('pagehide'))").catch(() => {})
      }
      const web = window?.webContents
      if (web && !web.isDestroyed() && web.getURL() === page)
        web.executeJavaScript(wake
          ? "suspendStudio('System resumed. Check audio and MIDI.')"
          : "suspendStudio('System sleep interrupted Studio.')")
          .catch(() => { /* The window may have closed during suspend. */ })
    }
    // Resume can be the first notification to reach the renderer. It
    // always invalidates stale MIDI work, even after a reported suspend.
    powerMonitor.on('suspend', () => disarm(false))
    powerMonitor.on('resume', () => disarm(true))
  }
  if (!smoke) return
  let keysWake
  if (process.env.STUDIO_SMOKE_RECEIPT) {
    await openLive()
    const companion=companions.get(liveURL)
    const ready = await companion.webContents.executeJavaScript(
      "typeof require==='undefined' && !!document.getElementById('sceneSlots') && !!document.getElementById('recordScenes') && typeof TribeScenes==='object' && !!document.getElementById('jitterStart') && !!document.getElementById('inputCalibration') && typeof TribeStudio==='object' && typeof TribeAudio.worker==='function'")
    companion.destroy()
    if (!ready) throw Error('Missing offline Monotribe editor')
    await openLive(soloURL)
    const solo=companions.get(soloURL)
    if (!await solo.webContents.executeJavaScript(
      "typeof require==='undefined' && typeof TribeVoice.Engine==='function' && document.querySelectorAll('#keys button').length===18 && document.getElementById('input').disabled"))
      throw Error('Missing standalone MONOTRIBE instrument')
    solo.destroy()
    await openLive(bassURL)
    const bass=companions.get(bassURL)
    if (!await bass.webContents.executeJavaScript(
      "typeof require==='undefined' && typeof BassVoice.Engine==='function' && document.querySelectorAll('#keys button').length===18 && document.getElementById('input').disabled"))
      throw Error('Missing standalone VOLCA Bass instrument')
    bass.destroy()
    await openLive(keysURL)
    const keysSolo=companions.get(keysURL)
    if (!await keysSolo.webContents.executeJavaScript(
      "typeof require==='undefined' && typeof KeysVoice.Engine==='function' && document.querySelectorAll('#keys button').length===18 && document.getElementById('input').disabled"))
      throw Error('Missing standalone VOLCA Keys instrument')
    if (process.env.STUDIO_INSTALL_CHECK!=='1') {
      // Silent observation. Missing output devices on hosted machines must
      // stay visible without invalidating the independent package checks.
      try {
        const script=require('./solo_wake.cjs').script()
        keysWake=await Promise.race([
          keysSolo.webContents.executeJavaScript(script,true),
          new Promise(resolve=>setTimeout(()=>resolve({unavailable:'probe timeout'}),20000))
        ])
      } catch (error) { keysWake={unavailable:error.message} }
    }
    keysSolo.destroy()
    await openLive(beatsURL)
    const beatsSolo=companions.get(beatsURL)
    if (!await beatsSolo.webContents.executeJavaScript(
      "typeof require==='undefined' && typeof BeatsVoice.Engine==='function' && document.querySelectorAll('#drums .hit').length===10 && document.getElementById('input').disabled"))
      throw Error('Missing standalone VOLCA Beats instrument')
    beatsSolo.destroy()
  }
  if (await window.webContents.executeJavaScript("!document.getElementById('edition').textContent.includes('Desktop " + edition + "')"))
    throw Error('Missing desktop edition label')
  const result = await window.webContents.executeJavaScript(`(async () => {
    if (typeof require !== 'undefined' || typeof process !== 'undefined' ||
        !isSecureContext || lines.length !== 23 || ports.access) throw Error('Invalid startup')
    // Exercise the actual packaged dialog, including file integrity and
    // failure detection. No dialogs requiring a person, downloads or device I/O.
    const relay = TribeStudio.ribbonDemo()
    if (TribePerformance.sourcePlan(relay.monotribeOriginal).plan.order.length!==3 ||
        Score.motionTake(relay,0,4)?.points.length!==24 ||
        JSON.stringify(MidiFile.decode(MidiFile.encode(relay)).project)!==JSON.stringify(relay) ||
        (await StudioMix.render(relay,2,1,1)).size<=44)throw Error('Native Monotribe motion failed')
    // Exercise the same Kick DSP and controller gate as the interactive rack.
    {
      const kit={...KickVoice.defaults},output=new Float32Array(4096)
      const ctl=MidiDesk.create(MidiDesk.spec('kick',KickVoice),k=>kit[k],(k,v)=>kit[k]=v)
      ctl.configure({},true);ctl.arm('pitch')
      ctl.process([178,90,3],3);ctl.process([178,90,4],3)
      if(kit.pitch!==50)throw Error('Unexpected pickup')
      ctl.process([178,90,100],3)
      const drum=new KickVoice.Engine(48000,kit)
      drum.command({note:36,velocity:110});drum.render(output)
      if(kit.pitch!==79||!output.some(v=>Math.abs(v)>.08))throw Error('Kick Solo failed')
    }
    // Verify the shared take and its independent native voice in the packaged renderer.
    {
      const song=Score.make(),t=RackTape
      let ms=0
      const session=t.recorder(result=>song.rackRecording=result,()=>ms)
      session.arm([3,7,8].map(slot=>({slot,channel:slot,velocity:100,patch:t.voice(slot).defaults})),120)
      for(const slot of [3,7,8]){
        session.event(slot,{type:'on',key:'first',note:48,velocity:95,midi:true});ms+=6
      }
      session.event(3,{type:'set',id:'drive',value:82});ms+=65;session.stop()
      KickCapture.place(song,song.rackRecording,0)
      const returned=MidiFile.decode(MidiFile.encode(song)).project
      if(returned.rackRecording.tracks[2].events[0].at!==12000||returned.kickSolo.events.length!==2||
        !(await t.render(returned.rackRecording,24000)).some(v=>Math.abs(v)>.001)||
        !new Int16Array(await (await StudioMix.render(returned,5,1,1)).arrayBuffer(),44).some(v=>Math.abs(v)>20))
        throw Error('Rack take and native Kick playback failed')
    }
    // Exercise two independent Solo strips using only generated input.
    {
      let ms=0,keys,beats
      const k=KeysCapture.recorder(()=>KeysVoice.defaults,t=>keys=t,()=>ms)
      k.arm(160);k.down('a',61,99);ms=550;k.control('cutoff',26);ms=850;k.stop()
      ms=0
      const b=BeatsCapture.recorder(()=>BeatsVoice.defaults,Array(10).fill(false),t=>beats=t,()=>ms)
      b.arm(120);b.hit(0,97);ms=210;b.hit(1,64);b.stop()
      let paired=SoloParts.merge(KeysCapture.project(keys,Score),beats,{native:true}).project
      paired=SoloParts.merge(paired,keys,{native:true,keep:true,place:{at:1}}).project
      let fm
      const capture=FMCapture.recorder(t=>fm=t,()=>ms)
      capture.arm(120,1,FMSolo.preset(1),true)
      capture.down(57,99,99,1);ms+=200;capture.stop()
      paired=FMCapture.place(paired,fm,1,0)
      SoloParts.setLane(paired,'beats','depth',[{at:10,value:72}])
      const restored=MidiFile.decode(MidiFile.encode(paired)).project
      if(JSON.stringify(restored)!==JSON.stringify(paired))throw Error('Solo MIDI mismatch')
      for(const group of [0,1,4]){
        const blob=await StudioMix.render(restored,group,1,1)
        if(!new Int16Array(await blob.arrayBuffer(),44).some(v=>Math.abs(v)>100))
          throw Error('Silent Solo group '+group)
      }
    }
    const beforeLibrary = JSON.stringify(p)
    const control = id => document.getElementById(id)
    const libraryAction = async id => {
      control(id).click()
      for(let i=0;i<300 && control('prClose').disabled;i++)
        await new Promise(resolve=>setTimeout(resolve,50))
      if(control('prClose').disabled || control('prStatus').classList.contains('prBad'))
        throw Error('Librarian check failed at '+id+': '+control('prStatus').textContent)
    }
    control('openPreserve').click()
    if(!control('preserve').open || document.querySelectorAll('#prUnits button').length!==7)
      throw Error('Librarian inventory failed')
    control('prTabBackup').click()
    await libraryAction('prCapture')
    if(!/^[a-f0-9]{64}$/.test(control('prPin').textContent))throw Error('Missing backup digest')
    if(document.querySelectorAll('#prPreviewRows section').length!==3)
      throw Error('Missing song, virtual set or private records comparison')
    await libraryAction('prCheck')
    const restoreTrials=Number.parseInt(control('prResult').textContent,10)
    if(restoreTrials!==13 || !control('prResult').textContent.includes('13 trials passed') ||
       JSON.stringify(p)!==beforeLibrary || ports.access)throw Error('Virtual restore rehearsal failed')
    await libraryAction('prDrill')
    const rollbacks=Number.parseInt(control('prDrillResult').textContent,10)
    if(rollbacks!==10 || JSON.stringify(p)!==beforeLibrary || ports.access)
      throw Error('Interrupted restore rehearsal failed')
    control('prPractice').open=true
    await libraryAction('prPracticeDemo')
    control('prOnlySong').click()
    await libraryAction('prPracticeSelection')
    if(!control('prPracticeStatus').textContent.includes('Selection · 1 section · 10 of 10') ||
       control('prPracticeRows').querySelectorAll('.prBox').length!==7 ||
       JSON.stringify(p)!==beforeLibrary || ports.access)throw Error('Selective restore rehearsal failed')
    control('prAll').click()
    control('prPractice').open=false
    control('prTabFM').click()
    if(!control('prTakes').querySelector('details summary'))throw Error('Missing FM performance editor')
    await StudioCheckpoints.drill()
    const interruptionVerified=true
    const probe=await RecoveryRig.backup(RecoveryRig.fixture(RigReferences),RigReferences)
    const sealed=await StudioArchive.seal(probe,'practice music only')
    const verified=await StudioArchive.unseal(sealed.data,'practice music only',sealed.pin)
    if(verified.pin!==probe.pin || control('prSections').querySelectorAll('input').length!==16 ||
        !control('toAutomation') || !control('ccEditor'))throw Error('Archive or automation check failed')
    const changed=await StudioArchive.migrate(sealed.data,'practice music only','second practice phrase',sealed.pin)
    if(changed.receipt.plainPin!==probe.pin || !control('prMigrate') || !control('prVerifyCopy'))
      throw Error('Passphrase migration failed')
    const importedCC=MidiFile.readAutomation(new Uint8Array([
      77,84,104,100, 0,0,0,6, 0,0,0,1,0,96, 77,84,114,107, 0,0,0,8, 0,176,74,33, 0,255,47,0]))
    const importedPlan=CCAutomation.planImport(Score.make(),importedCC,[{channel:1,action:'keep'}])
    if(!control('ccImport') || importedPlan.automation?.[0]?.points[0][1]!==33)
      throw Error('MIDI controller import failed')
    const inspected=await StudioInspection.inspect(sealed.data,sealed.pin,'practice music only')
    if(!control('prInspect') || !control('prInspectRecent') || inspected.pin!==probe.pin ||
        inspected.report.instruments.length!==7 || inspected.report.privateData!==null)
      throw Error('Read-only inspection failed')
    if(!control('ccAudition') || !CCAutomation.targets.bass[44] || !CCAutomation.targets.keys[44] ||
        CCAutomation.targets.bass[44]===CCAutomation.targets.keys[44] || typeof CCAutomation.range!=='function')
      throw Error('Controller mapping failed')
    if(!control('tcRepeats') || !control('timingRuns').querySelector('option[value="4"]') ||
        typeof StudioTimingCompare.byOrder!=='function' || typeof StudioTimingCompare.orderCsv!=='function')
      throw Error('Timing comparison failed')
    const warm=new StudioTiming(),clockCheck={},denseOpening=StudioBenchmark.denseFixture()
    if(warm.begin(clockCheck,denseOpening,Score.cursor(denseOpening))!==.128||
        warm.begin(clockCheck,denseOpening,Score.cursor(denseOpening))!==.035||
        typeof StudioTimingCompare.startsCsv!=='function'||!control('tcStarts')||
        typeof CCAutomation.thinLanes!=='function'||!control('ccThinScope')||
        typeof StudioPreflight.planChanges!=='function'||!control('saveRouteChanges'))
      throw Error('Opening timing or rehearsal controls unavailable')
    const archivePair26=new StudioArchiveCompare.Pair()
    await archivePair26.put('A',probe.data,probe.pin)
    await archivePair26.put('B',sealed.data,sealed.pin,'practice music only')
    if(!archivePair26.result().report.contentSame || !control('prPairChooseA') || !control('prTribeOpen') ||
        TribeSync.review(TribeSync.example()).directions[1].offset!==3)
      throw Error('Missing archive or SYNC checks')
    if(!control('ccMerge') || typeof CCAutomation.TakePair.prototype.merge!=='function' ||
        !control('tcRolls') || typeof StudioTimingCompare.rolls!=='function' || typeof StudioPreflight.routing!=='function')
      throw Error('Missing range, roll or routing review')
    const earlierPlan=StudioPreflight.routePlan([{id:'synthetic',notes:true,clock:false}])
    const recalledPlan=StudioPreflight.parsePlan(JSON.stringify(earlierPlan))
    const curve=Score.make()
    for(const tick of [0,24000,48000])CCAutomation.put(curve,1,74,tick,55)
    const lighter=new CCAutomation.TakePair(curve,1,74).thin(curve,Score.timeline(curve),0,96,0)
    const repeatedSync=TribeSync.series(TribeSync.append(TribeSync.example()))
    if(!control('rigPlan') || !control('ccThin') || !control('tcMatchMetric') ||
        typeof StudioTimingCompare.rollMatches!=='function' || !recalledPlan || lighter.removed!==1 ||
        repeatedSync[0].missing!==1 || archivePair26.instruments().length)
      throw Error('Studio 2.51 synthetic rehearsal failed')
    const historyIndex=StudioArchiveHistory.encode(StudioArchiveHistory.append([],inspected))
    const historyRows=await StudioArchiveHistory.load(historyIndex,await RecoveryRig.hash(historyIndex))
    const historyMatch=await StudioArchiveHistory.verify(historyRows,[new Blob([sealed.data])])
    if(!control('prLedgerCheck') || !historyMatch.ok || historyRows[0].content!==probe.pin)
      throw Error('Archive history check failed')
    if(!control('ccPresets') || !control('ccCompare') || typeof CCAutomation.TakePair!=='function' ||
        !control('tcMatched') || typeof StudioTimingCompare.matchedCsv!=='function')
      throw Error('Missing rehearsal controls')
    for(const model of ['bass','keys','kick','beats','monotribe-a','monotribe-b']){
      const record=Preservation.instrumentRecord(model,model+'-1')
      if(InstrumentRecords.compare(model,record,record).steps.length!==(model.startsWith('monotribe-')?8:16))
        throw Error('Missing record comparison')
    }
    if(!control('tcOpenA') || !control('tcOpenB') || typeof StudioTimingCompare.review!=='function' ||
        JSON.stringify(p)!==beforeLibrary || ports.access)throw Error('Studio 2.51 isolation check failed')
    control('prClose').click()
    const fmUnit=RecoveryRig.fixture(RigReferences).units.fm
    const bank=await RecoveryRig.inventory(fmUnit)
    fmUnit.programs.reverse()
    const fmReferences=Preservation.compare(bank,await RecoveryRig.inventory(fmUnit)).links.length
    if(fmReferences!==16)throw Error('FM reference check failed')
    const prism = Score.prism()
    const restored = MidiFile.decode(MidiFile.encode(prism, {embed:true})).project
    if (JSON.stringify(prism)!==JSON.stringify(restored) || Score.sampleCount(restored)!==3 ||
        !StudioSynth.validate('modular',restored.mix[0].patch) || !StudioSynth.validate('fm',restored.mix[1].patch) ||
        !document.getElementById('kitLoad') || !document.getElementById('editSynth'))
      throw Error('Portable kit or patch failed')
    const kitWav = await StudioMix.render(restored,-1,1,1)
    if (!new Uint8Array(await kitWav.arrayBuffer()).slice(44).some(Boolean))
      throw Error('Silent Prism Circuit')
    const demo = Score.glass()
    const song = MidiFile.decode(MidiFile.encode(demo, {embed:true})).project
    if (song.mix[0].voice!=='nubass' || song.mix[1].voice!=='fm' || song.mix[3].voice!=='fm2' ||
        song.mix[14].voice!=='drum' || !document.getElementById('voice'))
      throw Error('Glass Arcade Project MIDI failed')
    const demoWav = await StudioMix.render(song,-1,1,1)
    if (!new Uint8Array(await demoWav.arrayBuffer()).slice(44).some(Boolean))
      throw Error('Silent Glass Arcade')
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
    // Exercise the delivery path without requesting device permission on a build machine.
    const wire = [], inputPort = {id:'in',state:'connected'}, outputPort = {
      id:'out',state:'connected',send:bytes=>wire.push(bytes),clear:()=>{}
    }
    const beats = [], drums = {id:'drums',state:'connected',send:bytes=>beats.push(bytes),clear:()=>{}}
    const local = new LiveMidi({})
    local.access = {inputs:new Map([['in',inputPort]]),outputs:new Map([['out',outputPort],['drums',drums]])}
    const options = {device:{id:'fm2',track:3,channel:16},player:{mode:'bridge'},
      extra:[{id:'drums',config:{id:'drum'},clock:true,notes:true}]}
    await local.arm(local.plan('in','out','internal',true,false,undefined,options))
    local.start(false,performance.now())
    local.hit(3,{note:60,velocity:92,gate:6,offset:0},{},performance.now(),5)
    local.hit(12,{note:36,velocity:92,gate:6,offset:0},{},performance.now(),5)
    const scan = await StudioPreflight.check(StudioSetlist.evening().projects,options.extra)
    const controls = MidiPlayer.validateMap([{wire:0,n:74,target:'color',kind:'pickup'}])
    if (beats.length!==3 || beats[0][0]!==250 || beats[1][0]!==144 || beats[2][0]!==128 ||
        scan.songs.length!==3 || scan.bars!==23 || scan.notes<1 || controls.size!==1)
      throw Error('Multi-output or controller check failed')
    inputPort.onmidimessage({data:[177,18,127],timeStamp:performance.now()})
    const profiles = MidiDevices.profiles.length
    if (profiles!==13 || wire.length!==2 || wire[0][0]!==159 || wire[1][0]!==143 ||
        local.player.pitch!==84 || !local.disconnect() || local.input || local.output ||
        !setTimingMode('stage') || timing.horizon!==.4 || timing.settings.lead!==.1 ||
        !setTimingMode('live') || timing.settings.lead!==.012 || !setTimingMode('balanced') ||
        document.getElementById('device').length!==profiles+1 || ports.access)
      throw Error('Live MIDI profiles or timing failed')
    return {profiles, restoreTrials, rollbacks, interruptionVerified, fmReferences, routes:2, scanned:scan.bars, parts:lines.length, midi:file.length, wav:bytes.length, webMidi:!!navigator.requestMIDIAccess,
      rehearsal:clip.length, halfSpeed:half.length, csvRows:csv.trimEnd().split(String.fromCharCode(10)).length-1,
      cues:set.items[0].cues.length, pitch, songs,
      loop:loop.matched, stems:archive.size, sequence:sequence.notes, bars:sequence.bars}
  })()`)
  // Same isolated probe and mode order as workstation/test_benchmark.cjs.
  // Keep missing audio and incomplete results visible on headless hosts.
  const trials = []
  // The separate clean-install job repeats all functional checks on the
  // installed executable. Leave timing comparisons to the build runner.
  const installOnly = process.env.STUDIO_INSTALL_CHECK === '1'
  // These checks are intentionally silent, so audio-state-changed cannot
  // represent the active measurement. Never hold the assertion in install CI.
  if (!installOnly) holdAudio(true)
  const probes = installOnly ? [] : await window.webContents.executeJavaScript(
    'StudioBenchmark.matchedPlan(...' + JSON.stringify([process.platform, process.arch]) + ')', true)
  const liveWindows=[]
  for (const options of probes) {
    trials.push(await window.webContents.executeJavaScript(
      'StudioBenchmark.run(' + JSON.stringify(options) + ')', true))
    if(options.sustained)liveWindows.push({first:options.first,tail:await window.webContents.executeJavaScript('StudioBenchmark.liveWindow',true)})
  }
  const receipt = { ...result, platform: process.platform, arch: process.arch, runtime: process.versions.electron,
    chromium: process.versions.chrome, trials }
  if(liveWindows.length)receipt.liveWindows=liveWindows
  if (keysWake) receipt.keysWake=keysWake
  const mode = process.env.STUDIO_LONG_MODE
  if (!installOnly && process.env.STUDIO_SHOW_CHECK === '1') {
    receipt.show = await window.webContents.executeJavaScript('StudioShow.study()', true)
  }
  if (!installOnly && process.platform === 'darwin' && mode) {
    if (!['balanced', 'live', 'stage'].includes(mode)) throw Error('Invalid Studio rehearsal mode')
    // Run the packaged renderer with the same silent score as the web check.
    // Report an unavailable audio device or stalled clock separately.
    const control = process.env.STUDIO_BUFFER_CONTROL
    const run = (hint, cycles=8) => window.webContents.executeJavaScript(
      'StudioBenchmark.rehearse(' + JSON.stringify({mode,buffer:hint,cycles}) + ')', true
    ).catch(error => ({status: 'unavailable', mode, reason: error.message}))
    if (process.env.STUDIO_SHORT_PAIR === '1') {
      // Match the short Chromium pair on this host. Reverse the buffer
      // order for the long pair to expose start-order effects.
      receipt.shortPair = [await run('playback',1),await run('interactive',1)]
    }
    if (control === 'before') receipt.bufferRehearsal = await run('playback')
    receipt.longRehearsal = await run('interactive')
    if (process.env.STUDIO_INTEL_REPEAT === '1') receipt.intelRepeat = await run('interactive')
    if (control === 'after') receipt.bufferRehearsal = await run('playback')
  }
  holdAudio(false)
  if (process.env.STUDIO_SMOKE_RECEIPT) {
    writeFileSync(process.env.STUDIO_SMOKE_RECEIPT, JSON.stringify(receipt), {flag:'wx'})
  }
  console.log('Studio checks passed', receipt)
  app.exit(0)
}).catch(error => { holdAudio(false); console.error(error); app.exit(1) })
app.on('window-all-closed', () => app.quit())
