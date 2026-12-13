# What changed across Studio's GitHub Pages builds?

13 December 2026 · This repository through [Studio 1.0 RC1](https://github.com/fantuz/KORG-VOLCA-revival/blob/a4f0f0878f34eafcbf292ec66c158e69878a2d3a/workstation/index.html)

Every earlier static control ID survived in RC1. Two useful pieces of MIDI information became harder to find. The [MIDI tools](midi.md) now bring both into the file dialog without needing a MIDI device.

## Two details worth restoring

- **Timing before and after conversion.** The [0.8 preview](https://github.com/fantuz/KORG-VOLCA-revival/blob/64d40f41a6760500b9442417db868543d0ba3bbc/workstation/panel.js) showed the original meter and summarized changes in later requested bars. The [RC1 preview](https://github.com/fantuz/KORG-VOLCA-revival/blob/a4f0f0878f34eafcbf292ec66c158e69878a2d3a/workstation/panel.js) switched to fitted playback timing. A 9/4 file could read as 8/4, and changes after the eighth distinct scene disappeared from that summary. Expand **Source** to see the original PPQ and absolute ticks, including changes within the first selected bar and events outside the fit. **Studio** keeps the playback summary.
- **File channel assignments.** [0.7](https://github.com/fantuz/KORG-VOLCA-revival/blob/2a3c7c4b99837a6835cd8708e6cee21c4deeb057/workstation/index.html) listed default channels inside the live MIDI panel. In [0.8](https://github.com/fantuz/KORG-VOLCA-revival/blob/d60af8a70efcfcf2a20f71f9f01d5f7f37135e19/workstation/index.html) editable live routing replaced the list. The two maps can diverge. Open **MIDI → MIDI file channels & notes** to read all 23 export assignments, including drum pitches and tone controllers, without granting port access.

The [browser regression test](test_source.cjs) compares a 300 BPM, 9/4 file at 480 PPQ with its 240 BPM, 8/4 fit at 96 PPQ. It also checks timing across a ninth distinct bar, channel assignments, draft preservation and zero requests for MIDI access.

## Which versions reached Pages?

Ten successful Pages builds contained seven distinct Studio files. Each row groups identical `docs/index.html` bytes by SHA-256 prefix. The first column links to the archived file. The last column links to successful runs by revision. Each deployed source file matched its revision's `studio.html` byte for byte.

| Source | SHA-256 prefix | Control IDs | What changed | Pages builds |
|---|---|---:|---|---|
| [2a3c7c4](https://github.com/fantuz/KORG-VOLCA-revival/blob/2a3c7c4b99837a6835cd8708e6cee21c4deeb057/docs/index.html) | `984a0561cf` | 77 | 0.7 · 23 parts, Project MIDI, Beats and Kick | [2a3c7c4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49142043990) |
| [d60af8a](https://github.com/fantuz/KORG-VOLCA-revival/blob/d60af8a70efcfcf2a20f71f9f01d5f7f37135e19/docs/index.html) | `1e1a9b5936` | 90 | 0.8 · range import, full library, live routing | [d60af8a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49143658148) |
| [15932cf](https://github.com/fantuz/KORG-VOLCA-revival/blob/15932cf0a67eebb2cc8aad19661532121227d629/docs/index.html) | `337834e5b9` | 90 | Linked overdub and restart fixes | [15932cf](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49143977029), [5a8b5cb](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49144206588) |
| [64d40f4](https://github.com/fantuz/KORG-VOLCA-revival/blob/64d40f41a6760500b9442417db868543d0ba3bbc/docs/index.html) | `2687375999` | 90 | Source timing summary | [64d40f4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49144476730), [f361f39](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49145876501) |
| [3f28486](https://github.com/fantuz/KORG-VOLCA-revival/blob/3f28486d9d5953fc280f588b54133f0a85c3a307/docs/index.html) | `44a18261d3` | 97 | Drum rhythm editor, rotation, audition and undo | [3f28486](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49152977396) |
| [afe0ff5](https://github.com/fantuz/KORG-VOLCA-revival/blob/afe0ff5526e3acf76163a37b708a704973dda5c8/docs/index.html) | `1a992323a4` | 110 | 0.9 · DAW ZIP and loopback | [afe0ff5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49160399710), [1be028a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49162887961) |
| [a4f0f08](https://github.com/fantuz/KORG-VOLCA-revival/blob/a4f0f0878f34eafcbf292ec66c158e69878a2d3a/docs/index.html) | `e493a9a8d9` | 118 | 1.0 RC1 · tempo and meter editor, playback from a bar | [a4f0f08](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49163499899) |

Two apparent losses have simpler explanations. **Export scene to library** became **Scene sketch**, alongside **Full library**. The rhythm editor was absent on a [parallel 0.9 branch](https://github.com/fantuz/KORG-VOLCA-revival/blob/9d01fc88d70af3f379357c350edaa33e429243e2/workstation/index.html). The [merge](https://github.com/fantuz/KORG-VOLCA-revival/commit/3da5c40bd3c6415320b6c09a38f303627054b41a) brought it back before the next successful publication.

## Ideas from earlier standalone tools

[Studio 0.6](https://github.com/fantuz/KORG-VOLCA-revival/blob/5b90aa4227b0f4cf51c9071c81d74dc55b61941a/studio.html) and the following experiments predate this repository's first Studio Pages build. They offer useful design ideas in addition to the features that reached Pages.

| Earlier tool | Useful idea for Studio |
|---|---|
| [Three loops, one downbeat](https://github.com/fantuz/KORG-VOLCA-revival/blob/26b4fd1d3d80c88bcafae1f6a287b690e964661e/firmware/session.html) | Pick a step on a shared instrument timeline and listen from that point. The new arrangement cue adapts this idea to variable bar lengths. |
| [Four bars, two ways](https://github.com/fantuz/KORG-VOLCA-revival/blob/877113db0540e455690886ccf9c8277837718bce/preview/player.html) | Audition an original phrase and its variation from the same beat before committing edits. |
| [Follow the MIDI clock](https://github.com/fantuz/KORG-VOLCA-revival/blob/3e4d654993012f230359b1003f9f67b02793de3f/firmware/transport.html) | Step through a simulated transport trace to explain song position, stop and continue without physical MIDI equipment. |
| [Pattern librarian](https://github.com/fantuz/KORG-VOLCA-revival/blob/4df2d86d8312e7a2096a95cb688b224f787ea31b/librarian/studio.html) | Jump to the next common downbeat. A seven-step hi-hat and an eight-step kick starting together meet again on step 57. |

**Scope.** The audit matched GitHub Pages build records to Git revisions, compared static HTML IDs and element types, and reviewed selected JavaScript changes. Counts cover elements with IDs on `button`, `input`, `select`, `textarea`, `a` and `audio` tags, including hidden controls. Dynamic controls, browser caches, every historical interaction and publications in other repositories fall outside these counts.

## Other fantuz.github.io publications

In a separate review, all four versions of the hub that listed Studio pointed to the same project page. Compare the [earlier directory](https://github.com/fantuz/fantuz.github.io/blob/a3b91b4b66873ff4fd41e8665a5b75aa43761a16/index.html) and [later directory](https://github.com/fantuz/fantuz.github.io/blob/9c28a0e1dd899bcac1451b58cc30f0bfc3cd0991/index.html). The twelve distinct neighboring snapshots sampled did not reveal a second Studio implementation.

| Source | What Studio can reuse |
|---|---|
| [Beatgrid Studio](https://github.com/fantuz/rekordbox-beatgrid-reconstruction/blob/550a9bcb10f8db4311d695fbf316f69022550d5f/index.html#L339-L429) | RC2 adds [tap tempo](timing.md) and [WAV beat markers](beatgrid.md). Next, try one to sixteen beats of rehearsal with a click isolated from recordings, exports and MIDI. |
| [OpenTheremin Bridge](https://github.com/fantuz/OpenTheremin-Bridge/blob/87f782547824299bb70c868f32f03043435bdd87/index.html#L204-L247) | Try a pitch and volume pad for a selected synth, with scale snapping or glide. Keep it optional and release notes on pointer cancellation. |
| [Rekordbox migration helper](https://fantuz.github.io/rekordbox-migration-helper/) | Search a local project library by title or tempo and print a set sheet with scene order, meters and cues. |
| [Recordbox guide](https://github.com/fantuz/recordbox/blob/487c9f3f63217e4cbfb6ab211bdd3164593945ad/index.html#L84-L85) | Its two-player workflow suggests comparing a saved phrase and an edit at the same cue. The guide describes the workflow only. |

Studio 1.1 now includes [A/B rehearsal with an isolated click](rehearsal.md), [pitch and level control](pad.md) and [local search and printable set sheets](setlist.md). Studio runs locally and loads no code from the other projects.
