<p align="center">
  <img src="workstation/brand.svg" width="100" alt="">
</p>

<h1 align="center">KORG VOLCA Revival</h1>

<p align="center">
  <b>A browser and desktop sequencer for the KORG volca family and MONOTRIBE.</b><br>
  Build a groove across 23 parts, rehearse a whole set and take the multitrack session into your DAW.
</p>

<p align="center">
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/">Studio</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack">MIDI Rack</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/nubass.html">NuBass Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/drum.html">Drum Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html">Kick Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo">VOLCA FM Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/beats.html">VOLCA BEATS Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html">VOLCA Keys Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/bass.html">VOLCA Bass Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/solo.html">MONOTRIBE Solo</a> ·
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html">MONOTRIBE Live</a> ·
  <a href="#get-it">Downloads</a> ·
  <a href="workstation/README.md">Handbook</a> ·
  <a href="#instruments-and-preservation">Recovery</a> ·
  <a href="CHANGELOG.md">Release notes</a> ·
  <a href="#take-part">Contributing</a>
</p>

<p align="center">
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/"><img src="https://img.shields.io/badge/Play-Studio_2.51-2457C5?style=for-the-badge" alt="Play Studio 2.51 in your browser"></a>
  <a href="#get-it"><img src="https://img.shields.io/badge/Download-macOS_%C2%B7_Windows_%C2%B7_Linux-2e7d32?style=for-the-badge&amp;logo=github" alt="Download for macOS, Windows and Linux"></a>
  <a href="#documentation"><img src="https://img.shields.io/badge/Read-the_guides-3F4551?style=for-the-badge" alt="Read the guides"></a>
</p>

<!-- project-badges:start -->

| What | State |
| --- | --- |
| **Checks** | <a href="https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml?query=branch%3Amain"><img src="https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml/badge.svg?branch=main" alt="Combined release and preservation workflow" height="20"></a> <a href="workstation/results-2.51.md"><img src="https://img.shields.io/badge/tests-Studio_2.51-365AA2" alt="Studio 2.51 measurements" height="20"></a> |
| **Release** | <a href="https://github.com/fantuz/KORG-VOLCA-revival/releases/latest"><img src="https://img.shields.io/github/v/release/fantuz/KORG-VOLCA-revival?sort=date&amp;label=release&amp;logo=github" alt="Latest complete release" height="20"></a> <a href="https://github.com/fantuz/KORG-VOLCA-revival/releases"><img src="https://img.shields.io/github/downloads/fantuz/KORG-VOLCA-revival/total?label=downloads&amp;logo=github" alt="GitHub release downloads" height="20"></a> <a href="workstation/results-2.51.md"><img src="https://img.shields.io/badge/timing-2.51-365AA2" alt="Studio 2.51 measurements" height="20"></a> <a href="workstation/distribution.md#check-the-download-before-opening-it"><img src="https://img.shields.io/badge/checksums-SHA256SUMS-507269" alt="Verify SHA-256" height="20"></a> |
| **Runs on** | <a href="https://fantuz.github.io/KORG-VOLCA-revival/"><img src="https://img.shields.io/badge/web-desktop_browsers-507269" alt="Browser studio" height="20"></a> <a href="workstation/distribution.md"><img src="https://img.shields.io/badge/x86__64-Windows_%7C_macOS_%7C_Linux-507269" alt="Windows, macOS and Linux on x64" height="20"></a> <a href="workstation/distribution.md"><img src="https://img.shields.io/badge/arm64-macOS-507269" alt="macOS on Apple silicon" height="20"></a> |
| **Packages** | <a href="#get-it"><img src="https://img.shields.io/badge/installers-Windows_Setup_%7C_macOS_DMG-507269" alt="Windows Setup and macOS disk images" height="20"></a> <a href="#get-it"><img src="https://img.shields.io/badge/portable-ZIP_%7C_TAR.GZ-507269" alt="Portable archives" height="20"></a> <a href="#get-it"><img src="https://img.shields.io/badge/Debian-DEB-507269" alt="Debian package" height="20"></a> |
| **Works with** | <a href="workstation/devices.md"><img src="https://img.shields.io/badge/devices-Web_MIDI-365AA2" alt="Web MIDI inputs and outputs" height="20"></a> <a href="workstation/rendering.md"><img src="https://img.shields.io/badge/sessions-REAPER_%7C_LMMS-365AA2" alt="REAPER and LMMS sessions" height="20"></a> <a href="workstation/midi.md"><img src="https://img.shields.io/badge/files-MIDI_%7C_WAV-365AA2" alt="MIDI and WAV files" height="20"></a> |
| **Built with** | <a href="workstation/README.md"><img src="https://img.shields.io/badge/studio-Web_Audio-555555" alt="Web Audio" height="20"></a> <a href="desktop/RELEASE.md"><img src="https://img.shields.io/badge/desktop-Electron-555555?logo=electron" alt="Electron desktop" height="20"></a> <a href="DEVELOPMENT.md"><img src="https://img.shields.io/badge/checks-Python_%7C_Node.js-555555" alt="Python and Node.js checks" height="20"></a> |
| **Licences** | <a href="LICENSE"><img src="https://img.shields.io/github/license/fantuz/KORG-VOLCA-revival?color=365AA2" alt="Project licence" height="20"></a> <a href="NOTICE.md"><img src="https://img.shields.io/badge/third_party-credits_%26_terms-365AA2" alt="Third-party notices" height="20"></a> |
| **Activity** | <a href="https://github.com/fantuz/KORG-VOLCA-revival/commits/main"><img src="https://img.shields.io/github/last-commit/fantuz/KORG-VOLCA-revival/main?label=last%20commit" alt="Latest change on main" height="20"></a> <a href="https://github.com/fantuz/KORG-VOLCA-revival/stargazers"><img src="https://img.shields.io/github/stars/fantuz/KORG-VOLCA-revival?style=flat" alt="Stars" height="20"></a> <a href="https://github.com/fantuz/KORG-VOLCA-revival/issues"><img src="https://img.shields.io/github/issues/fantuz/KORG-VOLCA-revival" alt="Open issues" height="20"></a> <a href="https://github.com/fantuz/KORG-VOLCA-revival/pulls"><img src="https://img.shields.io/github/issues-pr/fantuz/KORG-VOLCA-revival" alt="Open pull requests" height="20"></a> |

<!-- project-badges:end -->

<p align="center">
  <a href="https://fantuz.github.io/KORG-VOLCA-revival/"><img src="workstation/studio-live-2.39.png" width="900" alt="Night Transit at 120 BPM in Studio with three orange Bass lanes, a teal Keys chord lane and live pads"></a>
  <br>
  <sub><b>Night Transit</b> · Three Bass oscillators and a Keys chord part. <a href="https://fantuz.github.io/KORG-VOLCA-revival/">Open Studio</a> and press <b>Play</b> to hear the pattern.</sub>
</p>

## Highlights

| [FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) | [Rack placements](workstation/guide-2.51.md#place-parts) |
| --- | --- |
| [![Three-voice FM player with six operator controls and a keyboard](workstation/fm-player-2.51.png)](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) | [![Two layers at different occurrences of A in an ABA song](workstation/rack-layers-2.51.png)](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) |
| Play FM in a browser tab. Edit operator levels and envelopes, save patches or record a take. | Select parts under **Record & replay**, choose a bar and press **Place selected parts**. Open **Arrange** to see their positions. |

- **[Record nine instruments](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack).** Choose an input and channel per instrument. Turn a real knob, [learn its CC](workstation/guide-2.49.md#learn-a-knob) and save a profile. Use [Record & replay](workstation/guide-2.50.md#record-the-rack) and keep each strip on its own MIDI track.

- **[Open the Studio FM editor](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo).** Record a chord with sustain. Keep the patch, compare takes and place the performance in your song. [Keyboard and MIDI guide](workstation/guide-2.48.md#record-fm-solo).

- **[Play VOLCA BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html).** Play ten pads from the home row or MIDI. Save a kit with individual levels, sample speeds and stutter.
- **[Record up to eight bars](workstation/guide-2.44.md#capture-a-take).** Start on the first hit or count in four beats. Open the take in Studio and listen to your grid edits through the original BEATS kit or Keys patch.
- **[Play VOLCA Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html).** Play three notes, switch between six voice modes and add a filtered echo. [Try the first chord](workstation/guide-2.42.md#play-your-first-chord).
- **[Play VOLCA Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html).** Tune and mute three oscillators, switch between saw and square, and slide between held notes. [Keyboard and MIDI controls](workstation/guide-2.41.md).
- **[Play MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html).** Open the instrument directly, select a patch and play with your MIDI controller, computer keys or the ribbon. Adjust Warmth or [compare two recordings](workstation/guide-2.41.md#compare-two-recordings) locally.

- **Eight scenes, 23 parts and up to 256 bars.** Write a bass line, layer Keys chords and bring in Beats, Kick and two linked MONOTRIBEs. The sounds run locally without hardware.
- **Play and record.** Connect a keyboard or MIDI interface, draw controller curves and record a live take. MIDI access starts off.
- **Keep the session editable.** Save a set, embed a project in a MIDI file or export aligned WAV stems, scene cues and a REAPER or LMMS session.
- **Keep a record of each instrument.** Compare saved slots, check a backup and rehearse a restore on a disposable copy. Physical instrument recovery remains experimental.

## What you can do with it

### [Play an instrument](workstation/guide-2.51.md#play-fm-without-a-project)

| [MONOTRIBE · V2 Yellow](https://fantuz.github.io/KORG-VOLCA-revival/solo.html?finish=yellow) | [VOLCA Keys · Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) |
| --- | --- |
| [![MONOTRIBE in V2 Yellow with ribbon and rhythm pads](workstation/monotribe-yellow-2.50.png)](https://fantuz.github.io/KORG-VOLCA-revival/solo.html?finish=yellow) | [![Keys Solo with brass panel, voice bank, filter, envelope and delay](workstation/keys-panel-2.50.png)](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) |
| Switch to graphite in [Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) or [Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html?finish=yellow). | Capture a phrase, compare patches and place a take. |

| Independent player | Try this |
| --- | --- |
| [FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) | Try the four software routing algorithms and three-note voice allocation. |
| [NuBass](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) | Blend sub level and saturation, then move the cutoff. |
| [Drum](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) | Shape six parts and switch the resonator from tube to string. |
| [Kick](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) | Save a tuned strike, open it in the [Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) and [edit its motion](workstation/guide-2.50.md#place-kick). |

### [Connect a hardware panel](workstation/guide-2.49.md#start-with-one-cable)

| [MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) | [VOLCA Kick Solo](https://fantuz.github.io/KORG-VOLCA-revival/?kick-solo) |
| --- | --- |
| [![Studio 2.49 routing and MIDI Learn on Keys](workstation/rack-2.49.png)](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) | [![Kick Solo with its tuned pads and resonator controls](workstation/kick-solo-2.49.png)](https://fantuz.github.io/KORG-VOLCA-revival/?kick-solo) |
| Use separate inputs or split by channel. **Soft takeover** waits for the physical knob to reach the saved setting. | Drag a dial to change the attack or sweep. Open **Show rack** to add the other six instruments. |

These 2.49 screenshots show the original seven strips. The current Rack adds NuBass and Drum. A MIDI OUT kit can expose different controls on each unit. [Observe one movement](workstation/guide-2.49.md#fingerprint-a-kit) before assigning it. The screenshots use simulated inputs.

### [Play the FM keyboard](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo)

[![VOLCA FM Solo with C, E and G held, a live waveform and two stacks of three operators](workstation/fm-solo-2.48.png)](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo)

Choose **Record**, then hold **A + D + G**. The first note starts the take. Review the orange keys and mint pedal holds, audition the sound and choose a destination. [Connect your hardware](workstation/guide-2.49.md#start-with-one-cable) to see each incoming CC and its assignment.

### Build a track with Keys and BEATS

Record in [Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) and [BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html). Choose **Add Solo…** to place selected bars in your song. Preview the scene letters and repeat count before replacing any rows.

| [Inside the editor](workstation/guide-2.50.md) | What to try |
| --- | --- |
| <a href="workstation/solo-2.46.png"><img src="workstation/solo-2.46.png" width="325" alt="Keys and BEATS tabs with an eight-bar cutoff curve, editable points and four preview buttons"></a> | **Combine** · Hear the captured patch and kit on separate mixer strips. Review the affected scenes before replacing either take. <br><br> **[Shape a filter sweep](workstation/guide-2.47.md#edit-a-range)** · Move or copy a range of points and preview beat snapping. Loop the original, edited and frozen versions. <br><br> **[Save a session](workstation/guide-2.47.md#keep-or-export-the-result)** · Reopen both sources and their edits from Project MIDI. Send the mix or aligned dry stems to a DAW. |

<details open>
<summary><b>Play VOLCA BEATS Solo</b> · Ten parts, four kits and twenty MIDI controls</summary>

[![BEATS Solo with the Carbon kit, part mixer, stutter and ten playable pads](workstation/beats-2.44.png)](https://fantuz.github.io/KORG-VOLCA-revival/beats.html)

Press **A** for the kick and **S** for the snare. Try **G** and **H** for the hats. [See all note numbers and controller assignments](workstation/guide-2.43.md#play-a-kit).

</details>

<details>
<summary><b>Play VOLCA Keys Solo</b> · Three voices, seven patches and touch or MIDI input</summary>

[![VOLCA Keys Solo playing A2, C3 and E3 with the Sunlit brass patch](workstation/keys-2.43.png)](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html)

Hold **A + E + G**. Add **Y** and release it to hear the oldest note return. [Explore the controls and MIDI assignments](workstation/guide-2.42.md).

</details>

<details>
<summary><b>Play VOLCA Bass Solo</b> · Three oscillators, six patches and independent MIDI input</summary>

[![VOLCA Bass Solo playing a stacked bass with the second oscillator seven cents sharp](workstation/bass-2.41.png)](https://fantuz.github.io/KORG-VOLCA-revival/bass.html)

Hold A, mute VCO 3 and use the second pitch dial to hear beating. [More ways to play](workstation/guide-2.41.md#volca-bass-solo).

</details>

<details>
<summary><b>Play MONOTRIBE Solo</b> · Warmth, ribbon, three drum pads and private comparisons</summary>

[![MONOTRIBE Solo playing Amber bass with Warmth at 47 percent](workstation/solo-2.41.png)](https://fantuz.github.io/KORG-VOLCA-revival/solo.html)

Try A and S for the synth, 1–3 for the drums and Esc to release the sound. Choose **Enable MIDI** to select an input. Try Warmth at 0 and 70 with the same note. See the [MIDI assignments](workstation/guide-2.40.md#midi-input) and [filter and envelope measurements](monotribe/solo.md).

</details>

| [Record a Flux gesture](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) | [Rehearse a set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) | [Loop a passage](workstation/rehearsal.md) |
| :---: | :---: | :---: |
| [<img src="workstation/flux-2.39.png" alt="Linked MONOTRIBEs playing a recorded ribbon gesture" width="272">](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) | [<img src="workstation/evening-2.39.png" alt="The Evening set playing Cloud Atlas" width="272">](https://fantuz.github.io/KORG-VOLCA-revival/#evening) | [<img src="workstation/loop-2.39.png" alt="A/B loop with a sixteen-step range and speed selector" width="272">](workstation/rehearsal.md) |
| **[Play the XY pad](workstation/live.md)** | **[Mix and export](workstation/rendering.md)** | **[Review saved slots](https://fantuz.github.io/KORG-VOLCA-revival/#librarian)** |
| [<img src="workstation/pad-2.39.png" alt="Bass pitch and level on the XY pad" width="272">](https://fantuz.github.io/KORG-VOLCA-revival/) | [<img src="workstation/render-2.39.png" alt="Master effects and WAV rendering options" width="272">](workstation/rendering.md) | [<img src="workstation/library-2.39.png" alt="Librarian with seven instruments and separate saved and working positions" width="272">](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) |

<sub>Captured in Studio 2.39 and MONOTRIBE Live using the built-in examples. For the ribbon performance choose <b>Try Flux demo</b>, then <b>Play</b>.</sub>

## Play your first set

1. Open [**Evening set**](https://fantuz.github.io/KORG-VOLCA-revival/#evening). Expand **Rehearse the whole show** at the bottom of the list.
2. Enable **Listen to the mix**, then **Start rehearsal**. In 42.5 seconds you’ll hear *Night Transit*, the changing meters of *Cloud Atlas* and the linked MONOTRIBEs in *Velvet Drive*.
3. **Save report** keeps the bar timings. **Save set** keeps the editable songs. Choose **Load** on any song to change its notes, mix or scene order.

### Studio controls

| In Studio | Try this |
| --- | --- |
| [Sequence and arrange](workstation/timing.md) | Build up to eight scenes and 256 bars. Change the tempo inside a step or switch meter at a bar. |
| [Play live](workstation/live.md) | Use a keyboard, the XY pad or OpenTheremin Bridge. Record [controller curves](workstation/automation.md) and cue scenes by Program Change. |
| [Practice a passage](workstation/rehearsal.md) | Set an A/B loop, slow it to half speed and bring in the metronome. |
| [Record and export](workstation/rendering.md) | Record a live take or render a stereo mix. Export six instrument stems or 23 separate parts with REAPER and LMMS sessions. |
| [Exchange MIDI](workstation/midi.md) | **Project MIDI** embeds an editable snapshot, including private notes. Choose **Sequence only** to share just the performance. |
| [Preserve a setup](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) | Compare archives, encrypt a backup and rehearse a selective restore before changing a workspace. |

<details>
<summary><b>See the Beats and Kick sequencer</b> · ten drum parts and a pitched kick</summary>

[![Beats and Kick rack showing separate drum lanes, selected steps, levels and pitches](workstation/studio-drums-2.39.png)](https://fantuz.github.io/KORG-VOLCA-revival/)

Choose **Beats + Kick**. Tap a step to toggle it, or Shift-click to edit it. Try [Glass Arcade](https://fantuz.github.io/KORG-VOLCA-revival/#glass) for FM, NuBass and Drum-inspired [software sounds](workstation/voices.md).

</details>

## Get it

**[Studio 2.51 on the web](https://fantuz.github.io/KORG-VOLCA-revival/)** includes [NuBass, Drum, Kick, FM, BEATS, Keys, Bass and MONOTRIBE Solo](workstation/guide-2.50.md), multi-set rehearsals and MIDI input recovery. For Web MIDI, start with current desktop Chrome. On Edge, leave **Prepare opening** on for full shows. Device access is off by default. [Check your routes](workstation/preflight.md) before connecting outputs.

[Complete releases](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest) include both Mac architectures, Windows, Linux and an offline edition. [Read the 2.51 test notes](workstation/results-2.51.md) and [Windows upgrade precautions](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

| Platform | Studio 2.51 downloads |
| --- | --- |
| [Offline web edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.51.0) | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51-portable.zip) · [SHA-256](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/SHA256SUMS.txt). Extract the ZIP and open `studio.html`. |
| Windows · x64 | [Installer](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64-setup.exe) · [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64.zip) |
| macOS | [Apple silicon DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-arm64.dmg) · [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-x64.dmg) |
| Linux · amd64 | [Debian package](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/volca-revival-studio_2.51.0_amd64.deb) · [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-linux-amd64.tar.gz) |

[Verify the SHA-256 checksums](workstation/distribution.md#check-the-download-before-opening-it) before opening a package. Desktop builds lack publisher signatures and Apple notarization. Keep system protections enabled.

## What we measured

These software tests used muted audio and simulated MIDI ports. Physical audio latency, MIDI delivery and instrument calibration remain open.

| Test | Result |
| --- | --- |
| [Song layers](workstation/results-2.51.md#placement) | Chromium, Edge and Firefox placed three parts on bar 3 and one on bar 1. MIDI retained the tempo map. Bar 2 stayed silent. |
| [FM and Drum](workstation/results-2.51.md#panels) | Independent FM recording and playback, full-screen controls, six split Drum parts and a rejected port conflict. |
| [Timing](workstation/results-2.51.md#timing) | Short buffer comparisons, reversed [Apple silicon trials](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) and a repeat [Intel desktop minute](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). |
| [Preservation](workstation/results-2.51.md#recovery) | 207 uncertain Drum transfer cases and 48 missing FM records, all synthetic. |

[All results and limits](workstation/results-2.51.md) · [Timing charts](https://fantuz.github.io/KORG-VOLCA-revival/timing.html) · [Release notes](CHANGELOG.md)

## Instruments and preservation

Studio’s six instrument groups cover Bass, Keys, Beats, Kick and two MONOTRIBEs. The preservation tools also cover the original Volca FM. The firmware experiments run on software models. **There is no firmware update to flash.** Independent recovery on physical units remains unverified.

| Instrument | Explore | Research |
| --- | --- | --- |
| VOLCA Bass and Keys | [Hear the variations](https://fantuz.github.io/KORG-VOLCA-revival/replay.html) · [Compare Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html) | [Bass panel](bass/docs/panel.png) · [Board review](recovery/assessment.md) |
| VOLCA Beats and Kick | [Drum fills](beats/README.md) · [Kick rolls](kick/README.md) | [Shared timing](rhythm/README.md) · [Kick reader](recovery/kick_reader.md) |
| VOLCA NuBass and Drum | [NuBass Solo](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) · [Drum Solo](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) | [Transfer and file evidence](recovery/research.md) |
| VOLCA FM | [Explore both original FM stages](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) | [Sound banks and sequences](recovery/fm_evidence.md) |
| MONOTRIBE A and B | [Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon) · [Flux and overdubs](monotribe/live.md) | [Virtual sequencer](monotribe/simulator.md) · [Preserve a take](recovery/monotribe_performance.md) |

## Run locally

Open `studio.html` in a desktop browser after cloning. The checked-in editor needs no build step. To serve all the web tools locally, use Python 3 from the repository root.

```sh
git clone https://github.com/fantuz/KORG-VOLCA-revival.git
cd KORG-VOLCA-revival
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [Studio](http://127.0.0.1:8000/), [VOLCA BEATS Solo](http://127.0.0.1:8000/beats.html), [VOLCA Keys Solo](http://127.0.0.1:8000/keys-solo.html), [VOLCA Bass Solo](http://127.0.0.1:8000/bass.html), [MONOTRIBE Solo](http://127.0.0.1:8000/solo.html) or [MONOTRIBE Live](http://127.0.0.1:8000/monotribe.html). Press Ctrl+C in the terminal to stop the server.

<details>
<summary><b>Run the offline checks</b> · Python 3.12 and Node.js 24</summary>

These commands run synthetic tests for Studio 2.51. They need no MIDI access, vendor files or connected instruments.

```sh
python -m unittest recovery.test_source_review recovery.test_fingerprints recovery.test_drum_transfer recovery.test_partial_rehearsal desktop.test_locks238 desktop.test_locks239
node --test workstation/test_show241.cjs workstation/test_show240.cjs workstation/test_show239.cjs
node --test workstation/test_keys242.cjs workstation/test_solo243.cjs workstation/test_solo244.cjs workstation/test_solo245.cjs workstation/test_solo246.cjs workstation/test_solo247.cjs workstation/test_solo248.cjs workstation/test_controllers249.cjs workstation/test_rack250.cjs workstation/test_rack251.cjs
node keys/measure242.cjs
```

[Development guide](DEVELOPMENT.md) · [Desktop build and release checks](desktop/RELEASE.md)

</details>

## Documentation

| For | Guides |
| --- | --- |
| Musicians | [Studio handbook](workstation/README.md) · [BEATS and Keys capture](workstation/guide-2.49.md) · [VOLCA Keys Solo](workstation/guide-2.42.md) · [VOLCA Bass Solo](workstation/guide-2.41.md#volca-bass-solo) · [MONOTRIBE Solo](monotribe/solo.md) · [MONOTRIBE Live](monotribe/studio.md) · [Set lists](workstation/setlist.md) · [DAW compatibility](workstation/hosts.md) |
| Instrument owners | [Virtual restore](https://fantuz.github.io/KORG-VOLCA-revival/restore.html) · [Recovery guide](recovery/README.md) · [Instrument experiments](INSTRUMENTS.md) · [Source reviews](recovery/research.md) |
| Contributors | [Roadmap](ROADMAP.md) · [Studio guide archive](STUDIO-INDEX.md) · [Related projects](PRESERVATION.md) · [Open issues](https://github.com/fantuz/KORG-VOLCA-revival/issues) |

[Interoperability checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/interchange.yml?query=branch%3Amain) · [Timing runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-timing.yml?query=branch%3Amain) · [Earlier release tests](workstation/history-2.7.md)

## Take part

[Report a problem](https://github.com/fantuz/KORG-VOLCA-revival/issues/new) with your Studio version, operating system, browser and steps to reproduce. Keep private projects, serial numbers, service records and firmware files out of public reports.

## Licence

[MIT](LICENSE) · [Credits and third-party terms](NOTICE.md). KORG VOLCA Revival is an independent project with no sponsorship or endorsement from KORG.
