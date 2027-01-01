# Studio 2.44 checks

[Playing guide](guide-2.44.md) · [Combined workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) · [Release and native results](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.44.0)

## Playing

| Test | What the local fixture checked |
| --- | --- |
| [BEATS](test_solo244.cjs) | Eight scenes, a close double hit, same-time mute ordering, a silent strike, the opening kit and a later clap. Editing the snare left the clap timing intact. |
| [Keys](test_solo244.cjs) | The test ignored a pickup, kept 200 ms of leading silence and split a held note at the scene for Studio. The original preview sent one continuous note, from sample 9,600 to 115,680 at 48 kHz. |
| [Audition](solo_playback.js) | Both engines rendered finite audio in original and grid modes, released every held note and stopped. Source files and project data stayed unchanged. |
| [Browser transfer](test_solo244_ui.cjs) | In muted Chromium and Firefox, both four-bar takes opened as ABCD. Both previews produced a signal. Switching playback and undo restored the same project. Project MIDI reopened in a fresh page without a Studio MIDI permission request. |

The source stores performance events. The editable grid and Studio sound simplify the performance. Replay on real instruments, acoustic matching, audio output latency and controller response remain unmeasured.

## MIDI wake

[The shared observer](../desktop/solo_wake.cjs) suspends and resumes Web Audio 16 times per run. On trial nine it replaces the synthetic port while paused and sends a stale attack after explicit reselection. It records the resume promise and later readiness separately. The input events have wall timestamps and audio-clock positions. The silent worklet reports onset and release sample frames. The first rendered signal after a synthetic event excludes hardware, OS transport and speaker delay. [Input research](https://github.com/fantuz/KORG-VOLCA-revival/issues/321)

Local Windows tests ran 16 wakes per instrument and browser. All 144 attacks and 144 releases were observed. Each of nine runs changed port on the ninth wake. No extra attack from a retired port was observed. These are maxima in milliseconds, not goals or averages.

| Instrument | Browser | Ready | Resume promise | Subsequent wait | Attack | Release |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Keys | Chromium | 133 | 129 | 15 | 10.79 | 98.19 |
| Keys | Edge | 154 | 134 | 20 | 0.23 | 87.90 |
| Keys | Firefox | 173 | 159 | 27 | 10.75 | 88.10 |
| Bass | Chromium | 113 | 102 | 17 | 10.69 | 28.17 |
| Bass | Edge | 155 | 147 | 23 | 2.71 | 38.38 |
| Bass | Firefox | 170 | 156 | 20 | 10.73 | 34.60 |
| MONOTRIBE | Chromium | 93 | 79 | 14 | 0.04 | 72.46 |
| MONOTRIBE | Edge | 98 | 87 | 19 | 10.69 | 71.94 |
| MONOTRIBE | Firefox | 199 | 172 | 31 | 18.69 | 72.42 |

The largest values can come from different trials, so the columns do not add up. Release includes the voice envelope and 15 ms of quiet. Keys uses a short dry test patch. The four-bar Firefox transfer fixture supplies deterministic input timestamps because the local browser sometimes paused longer than the take. Playback and file checks still use the browser.

## Mac timing

The Intel and Apple silicon jobs run the same dense Chromium minute twice. Intel runs the control first, Apple silicon second. The control clears only the one-step allowance. The regular pass can read one more busy local group within 640 ms when setup took at least 75 ms on either clock. Inspect the actual read count before attributing a difference to the change. The unloaded reference and desktop runs are separate. [Scheduling observations](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) · [Clock drift](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Recovery

[Windows diagnostics](../desktop/test_locks238.py) preserved a returning sharing violation between two clear observations. The retry check rejected both altered project bytes and a mismatched rollback record. The [Windows trials](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) exercise a controlled reader against disposable copies of both installation types. Observing a later release never overrides an earlier refusal.

The [dated review](../recovery/research.md) keeps old fields readable and adds optional version, start and end offsets, and observed input state. The comparison retains uncertainty across two dates. No physical device was read, written or restored.
