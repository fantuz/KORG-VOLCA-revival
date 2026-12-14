# What changed across Studio's GitHub Pages builds?

14 December 2026 · Releases through [the complete Studio 1.7 report](https://github.com/fantuz/KORG-VOLCA-revival/tree/8012d10/docs)

Studio 1.8 retains every earlier static control ID. The **Evening** example arrived separately from the editor. Its [publication](https://github.com/fantuz/KORG-VOLCA-revival/commit/31ccf41) added a set list while leaving the Studio HTML unchanged.

## Why Evening set failed to open

In 1.1 Beta 1, **Open** sent a valid set to the single-project reader. **Set lists → Open set** recognized all three songs. 1.1 Beta 2 routes both through the same validator and offers [the example](https://fantuz.github.io/KORG-VOLCA-revival/#evening) offline. The [browser check](test_setlist_ui.cjs) exercises the actual file picker, verifies the published example against the repository when run on Pages, and confirms that cancellation or a broken second song preserves both the list and draft. See [#39](https://github.com/fantuz/KORG-VOLCA-revival/issues/39).

## MIDI details restored

- **Timing before and after conversion.** The [0.8 preview](https://github.com/fantuz/KORG-VOLCA-revival/blob/64d40f41a6760500b9442417db868543d0ba3bbc/workstation/panel.js) showed the original meter and summarized changes in later requested bars. The [RC1 preview](https://github.com/fantuz/KORG-VOLCA-revival/blob/a4f0f0878f34eafcbf292ec66c158e69878a2d3a/workstation/panel.js) switched to fitted playback timing. A 9/4 file could read as 8/4, and changes after the eighth distinct scene disappeared from that summary. Expand **Source** to see the original PPQ and absolute ticks, including changes within the first selected bar and events outside the fit. **Studio** keeps the playback summary.
- **File channel assignments.** [0.7](https://github.com/fantuz/KORG-VOLCA-revival/blob/2a3c7c4b99837a6835cd8708e6cee21c4deeb057/workstation/index.html) listed default channels inside the live MIDI panel. In [0.8](https://github.com/fantuz/KORG-VOLCA-revival/blob/d60af8a70efcfcf2a20f71f9f01d5f7f37135e19/workstation/index.html) editable live routing replaced the list. The two maps can diverge. Open **MIDI → MIDI file channels & notes** to read all 23 export assignments, including drum pitches and tone controllers, without granting port access.

- **Export length.** [0.7](https://github.com/fantuz/KORG-VOLCA-revival/blob/2a3c7c4b99837a6835cd8708e6cee21c4deeb057/workstation/panel.js) reported the number of bars after saving Project MIDI. The count disappeared when range export arrived. 1.1 Beta 2 shows the full Project MIDI length again and keeps the selected range for Sequence only.

The [browser regression test](test_source.cjs) compares a 300 BPM, 9/4 file at 480 PPQ with its 240 BPM, 8/4 fit at 96 PPQ. It also checks timing across a ninth distinct bar, channel assignments, draft preservation and zero requests for MIDI access.

## Which versions reached Pages?

Through `8012d10`, [Pages](https://github.com/fantuz/KORG-VOLCA-revival/deployments/github-pages) served `main` from `/docs`. Of 44 build runs, 37 succeeded, four failed and three were cancelled. Checking every deployment's status history, including superseded deployments, confirmed 18 successful revisions across 26 deployment records through `31ccf41`. One 1.1 Beta 2, three 1.2 builds and the 1.3 and 1.4 releases followed. Studio 1.5 and the gallery, timing reports and footer updates added five more successful deployments. Studio 1.6, its timing report and the profile link added three. the complete Studio 1.7 report added two. [One failed run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159948192) accounts for two failed deployments. RC2 first reached Pages in `1c8dd7a` after the [cancelled build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166986978).

Those 37 successful builds contained twenty distinct Studio files. Each row groups identical `docs/index.html` bytes by SHA-256 prefix. The first column links to the archived file. The last column links to successful runs by revision. Each deployed source file matched its revision's `studio.html` byte for byte.

| Source | SHA-256 prefix | Control IDs | What changed | Pages builds |
|---|---|---:|---|---|
| [2a3c7c4](https://github.com/fantuz/KORG-VOLCA-revival/blob/2a3c7c4b99837a6835cd8708e6cee21c4deeb057/docs/index.html) | `984a0561cf` | 77 | 0.7 · 23 parts, Project MIDI, Beats and Kick | [2a3c7c4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49142043990) |
| [d60af8a](https://github.com/fantuz/KORG-VOLCA-revival/blob/d60af8a70efcfcf2a20f71f9f01d5f7f37135e19/docs/index.html) | `1e1a9b5936` | 90 | 0.8 · range import, full library, live routing | [d60af8a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49143658148) |
| [15932cf](https://github.com/fantuz/KORG-VOLCA-revival/blob/15932cf0a67eebb2cc8aad19661532121227d629/docs/index.html) | `337834e5b9` | 90 | Linked overdub and restart fixes | [15932cf](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49143977029), [5a8b5cb](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49144206588) |
| [64d40f4](https://github.com/fantuz/KORG-VOLCA-revival/blob/64d40f41a6760500b9442417db868543d0ba3bbc/docs/index.html) | `2687375999` | 90 | Source timing summary | [64d40f4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49144476730), [f361f39](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49145876501) |
| [3f28486](https://github.com/fantuz/KORG-VOLCA-revival/blob/3f28486d9d5953fc280f588b54133f0a85c3a307/docs/index.html) | `44a18261d3` | 97 | Drum rhythm editor, rotation, audition and undo | [3f28486](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49152977396) |
| [afe0ff5](https://github.com/fantuz/KORG-VOLCA-revival/blob/afe0ff5526e3acf76163a37b708a704973dda5c8/docs/index.html) | `1a992323a4` | 110 | 0.9 · DAW ZIP and loopback | [afe0ff5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49160399710), [1be028a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49162887961) |
| [a4f0f08](https://github.com/fantuz/KORG-VOLCA-revival/blob/a4f0f0878f34eafcbf292ec66c158e69878a2d3a/docs/index.html) | `e493a9a8d9` | 118 | 1.0 RC1 · tempo and meter editor, playback from a bar | [a4f0f08](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49163499899), [56bd3b5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49165716108), [0fca59e](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166185973), [68c9369](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166374094), [267d5ae](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166483672) |
| [1c8dd7a](https://github.com/fantuz/KORG-VOLCA-revival/blob/1c8dd7a91bcf5d83b947f15a38e4133e25cfd7cc/docs/index.html) | `9bc43447a1` | 122 | 1.0 RC2 · source timing, channel map, tap tempo, beat markers and step cues | [1c8dd7a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49167057866), [1f74602](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49169578244) |
| [8966f4a](https://github.com/fantuz/KORG-VOLCA-revival/blob/8966f4ab32d4bc89649ebf0fb77d3a240784a591/docs/index.html) | `b5f1c0bbc0` | 136 | 1.1 Beta 1 · A/B loops, click, set lists and XY pad | [8966f4a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49170098671), [31ccf41](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49170355156) |
| [1712c2b](https://github.com/fantuz/KORG-VOLCA-revival/blob/1712c2bfefdcbf10d676f85eaa2a98820631a1e3/docs/index.html) | `25744e30c4` | 136 | 1.1 Beta 2 · Open sets, built-in Evening example and Project MIDI bar count | [1712c2b](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49174071306) |
| [ec849b3](https://github.com/fantuz/KORG-VOLCA-revival/blob/ec849b31fa9f1596da60cb0d2816a85cd4b26175/docs/index.html) | `7927ff565f` | 139 | 1.2 · Slower rehearsal, beat navigation and CSV, before the [local loopback fix](https://github.com/fantuz/KORG-VOLCA-revival/issues/43) | [ec849b3](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49175515178) |
| [ddfd52e](https://github.com/fantuz/KORG-VOLCA-revival/blob/ddfd52e1ab141db87797e7028fc1a9fbaeb8a1cf/docs/index.html) | `98149cf46d` | 139 | 1.2 Beta 1 · Local loopback waits for the final send. The release template update kept the page identical. | [ddfd52e](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49175863673), [7bbf13c](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49178418707) |
| [f3bc892](https://github.com/fantuz/KORG-VOLCA-revival/blob/f3bc89272ed30372e6e8cbb54965d7b192876297/docs/index.html) | `7fce668223` | 141 | 1.3 · Stable Web, draft protection and standalone desktop previews | [f3bc892](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49179855438) |
| [230f69e](https://github.com/fantuz/KORG-VOLCA-revival/blob/230f69e97b991944aabb6a9be30e3b1255f519a1/docs/index.html) | `ae4bbc75f4` | 158 | 1.4 · Instrument profiles, Bridge input and Live timing | [230f69e](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49195480724) |
| [3edeaa4](https://github.com/fantuz/KORG-VOLCA-revival/blob/3edeaa4/docs/index.html) | `0c000f28a4` | 172 | 1.5 · Controller maps, set checks and comparison | [3edeaa4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49199761054), [5d09467](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49201210116), [9efb16e](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49201385516), [3678979](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49213898129) |
| [79cf269](https://github.com/fantuz/KORG-VOLCA-revival/blob/79cf269/docs/index.html) | `3c45b6e383` | 174 | GitHub and stable downloads in the online footer | [79cf269](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49217591233) |
| [49488c0](https://github.com/fantuz/KORG-VOLCA-revival/blob/49488c0/docs/index.html) | `6ad72af674` | 177 | Glass Arcade, four voices, MIDI profiles and startup timing | [49488c0](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49299781767) · [6d3a296](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49300997533) |
| [c9baf6a](https://github.com/fantuz/KORG-VOLCA-revival/blob/c9baf6a/docs/index.html) | `a8b3941533` | 178 | Follow me in the online footer | [c9baf6a](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49303097881) |
| [70b3a08](https://github.com/fantuz/KORG-VOLCA-revival/blob/70b3a08/docs/index.html) | `e363a0a243` | 185 | Prism Circuit, sample kit, FM editor, Modular and dense timing | [70b3a08](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304717152) |
| [34c5278](https://github.com/fantuz/KORG-VOLCA-revival/blob/34c5278/docs/index.html) | `b12c90deca` | 185 | Star on GitHub replaces GitHub in the online footer | [34c5278](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49305598952) · [656f980](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49309076111) · [89dea80](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49309953186) · [8012d10](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49334421721) |

Two apparent losses have simpler explanations. **Export scene to library** became **Scene sketch**, alongside **Full library**. The rhythm editor was absent on a [parallel 0.9 branch](https://github.com/fantuz/KORG-VOLCA-revival/blob/9d01fc88d70af3f379357c350edaa33e429243e2/workstation/index.html). The [merge](https://github.com/fantuz/KORG-VOLCA-revival/commit/3da5c40bd3c6415320b6c09a38f303627054b41a) brought it back before the next successful publication.

## Reproducing the checks

Use a full Git clone. The browser check also needs Playwright and Edge, or a browser channel set in `STUDIO_BROWSER`.

- [`node workstation/test_pages.cjs`](test_pages.cjs) opens each distinct archived bundle and the local Pages build in isolated browser sessions. The table counts IDs on buttons, inputs, text areas, selects, links and audio elements before scripts run. The test also compares the IDs after startup and 454 labeled controls across the grid, scene bank, copy targets, arrangement buttons and pads. All twenty archives had 23 parts and 304 step buttons. Shift-click and secondary-click inspected steps without editing them. Group mute, undo, redo and scene recall worked in each version.
- [`node --test workstation/test_history.cjs`](test_history.cjs) exercises ten historical writers, including pre-Pages and parallel development. All ten demo projects and scene sketches reopened. Nine embedded MIDI files and eight full libraries matched their upgraded projects. Nine plain MIDI sequences imported with notes. The earlier librarian example preserved both Monotribe hi-hat lengths.

These checks cover historical source files and selected interactions. They cannot establish identical sound, hardware MIDI behavior or every creative workflow across releases.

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

All four versions of the hub that listed Studio pointed to the same project page. Compare the [earlier directory](https://github.com/fantuz/fantuz.github.io/blob/a3b91b4b66873ff4fd41e8665a5b75aa43761a16/index.html) and [later directory](https://github.com/fantuz/fantuz.github.io/blob/9c28a0e1dd899bcac1451b58cc30f0bfc3cd0991/index.html). A separate check of file trees and root pages across 22 distinct deployment revisions in the ten other public Pages repositories found no alternate Volca or Monotribe Studio.

| Source | What Studio can reuse |
|---|---|
| [Beatgrid Studio](https://github.com/fantuz/rekordbox-beatgrid-reconstruction/blob/550a9bcb10f8db4311d695fbf316f69022550d5f/index.html#L339-L429) | RC2 adds [tap tempo](timing.md) and [WAV beat markers](beatgrid.md). Next, try one to sixteen beats of rehearsal with a click isolated from recordings, exports and MIDI. |
| [OpenTheremin Bridge](https://github.com/fantuz/OpenTheremin-Bridge/blob/87f782547824299bb70c868f32f03043435bdd87/index.html#L204-L247) | Try a pitch and volume pad for a selected synth, with scale snapping or glide. Keep it optional and release notes on pointer cancellation. |
| [Rekordbox migration helper](https://fantuz.github.io/rekordbox-migration-helper/) | Search a local project library by title or tempo and print a set sheet with scene order, meters and cues. |
| [Recordbox guide](https://github.com/fantuz/recordbox/blob/487c9f3f63217e4cbfb6ab211bdd3164593945ad/index.html#L84-L85) | Its two-player workflow suggests comparing a saved phrase and an edit at the same cue. The guide describes the workflow only. |

Studio 1.1 now includes [A/B rehearsal with an isolated click](rehearsal.md), [pitch and level control](pad.md) and [local search and printable set sheets](setlist.md). Studio runs locally and loads no code from the other projects.

Studio 1.2 adds [slower rehearsal and beat navigation](rehearsal.md) inspired by [Beatgrid Studio](https://github.com/fantuz/rekordbox-beatgrid-reconstruction/blob/ef9d75139b97cbec7c7911cbe87857d0dd372e48/index.html) and [CSV export](setlist.md#export-a-running-order) inspired by the [migration helper](https://github.com/fantuz/rekordbox-migration-helper/blob/632e4bdc59e02ad038c2da607a368551acfb0728/index.html). Neither appeared before Studio 1.2.
