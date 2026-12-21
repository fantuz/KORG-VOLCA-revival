# A dense first chord in Live

## Can Studio time the attack?

The timing readout now includes the setup margin of the first and last voices on the opening step, alongside the minimum across the step. These are scheduling margins, in construction order. A negative value means a voice finished setup late.

On **Record set**, Studio checks for at least 128 quiet frames before the first detected master signal. If audio is already present or the lead-in is too short, the take shows **Audio present · onset unconfirmed** and keeps the WAV. A quiet take says **No signal detected**. The threshold is 66 counts of signed 16-bit PCM in either channel. Device latency is outside the measurement. Play after a rest or start recording before playing to capture a clearer lead-in.

## Opening preparation

Choose **MIDI → Timing → Live**. A local song with eight or more audible attacks in the first step now uses more of the startup interval to build voices. No new setting is needed. This includes a song started away from bar one. Mixer mutes, solos, levels and master volume affect the decision.

| Live transport | Target audio age before scheduling | Preparation lead |
| --- | ---: | ---: |
| First local dense Play after a running preview (2.16) | 60 ms already met | 24 ms |
| First local dense start on a new clock, or Record | 40 ms | 44 ms |
| Other first starts with the internal clock | 60 ms | 24 ms |
| Later starts on the same running clock | 60 ms | 12 ms |

On a fresh clock the first two targets add to the same 84 ms. The wait depends on the audio clock's **age**, so in 2.15 a preview on an already running clock could add 20 ms to the first dense start. [Studio 2.16 removes that extra wait for Play](warm-start.md). The lead appears in the timing report. The first scheduling pass has room to queue that chord, then Live resumes its usual 36 ms lookahead unless a load or wake guard applies. An external clock, an assigned MIDI input or output, a routed bus or armed Overdub excludes this change. Keyboard response is separate. Balanced and Stage keep their previous behavior.

## Why 44 ms

The [2.14 Intel observation](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/results-2.14.md#the-intel-desktop-outlier) had a 24 ms lead and the first voice was 10.83 ms late. That totals 34.83 ms of elapsed audio time. A 44 ms lead would leave 9.17 ms at that cost. A longer stall can still exhaust it.

For a private check, run **Live** with all **23 parts** in the one-minute rehearsal. Save either the complete report or the partial file and compare the same output in the [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/intel.html). Use the short sustained timing comparison for onset detail. A probe's residual after alignment, a scheduled voice's margin, elapsed time and the delay through your speakers are different measurements. The tests have no microphone or physical MIDI input.

[Read the timing study](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/results-2.15.md) · [Interrupted rehearsals](partial-clock.md) · [Live edits](edit-feedback.md)

## Prepare recording in 2.23

Before a performance, stop playback, use internal timing, disconnect MIDI routes and turn off Overdub. Open **MIDI → Timing → Prepare recording** and press **Prepare recording**. Studio opens its regular audio output and loads the WAV writer without starting playback or replacing a take. When the preparation time appears, close Timing. Press **Record set** when you want to begin. The regular Record button also works without this step.

Preparation moves work before the click. Its elapsed time is separate from click-to-signal latency. It leaves the output open, including after cancellation. It does not start a recording, use a microphone, send MIDI or change your project. Repeat the check after switching devices or restoring audio. On a first dense Live recording the 40 ms clock check and the 44 ms opening lead still apply.

## Cold Record in 2.22

On a fresh local Live recording with a dense opening, Studio schedules one silent sample at the existing 40 ms audio target. The end of this cue can wake a waiting clock check between browser timers. The timer stays available if the cue cannot run. The transport still checks the actual audio clock, cancellation and the 44 ms opening lead. The silent cue is removed before the writer starts. The check leaves Play, warm starts, MIDI routes, Overdub and ordinary sparse openings alone.

The [controlled comparison](../.github/workflows/studio-record-222.yml) varied the writer request and voice preparation independently in the 2.21 editor. The [release comparison](../.github/workflows/studio-order-222.yml) observes the new cue, samples audio and elapsed time at every clock check, and checks the WAV against an independent signal detector. An earlier audio callback cannot make a stalled device advance.

## Cold Record in 2.21

Press **Record set** while stopped on the internal clock. Studio requests the local audio writer as soon as the new audio context and master meter exist. It can load while the mixer is built. Like Play, a dense local opening prepares disconnected voices during the clock wait. The writer stays disconnected until the transport is ready. Neither the 40 ms Live warm-up target nor the 44 ms dense opening lead is shortened.

If you press Stop while the writer is loading, the canceled request cannot arm a recording. The previous WAV remains available until a new take replaces it. If you join playback or follow MIDI, the first-signal measurement stays blank. A blank measurement does not imply silence. Always save a take you want to keep before closing the tab.

The paired study starts on a fresh page for every click, with 20 Play and 20 Record clicks per edition per computer. A separate observer checks both buttons. For Record, it also checks the clicked WAV link, the actual first nonquiet stereo sample and the recorder's own audio frame. A short lead-in or disagreement between observers is reported separately. Cold refers to a fresh audio context within a running browser. The timing excludes the physical audio interface and speakers.

## Cold Record checks in 2.25

Choose **MIDI → Timing → Response → Live**. A dense opening means at least eight audible attacks in the first step. Stop Studio, use the internal clock with MIDI disconnected and turn off Overdub. After a take, open **Prepare recording** to inspect the clock.

The first positive reading and the remaining wait add up to the time spent checking the clock. Within that wait, Studio reports the longest gap between checks. It also reports the longest span of repeated positive readings with checks no more than 16 ms apart. Every longer interval breaks that span. Its duration goes into a separate total, even if the clock readings on either side agree. A slow callback can hide clock progress. These observations exclude graph setup, the writer and hardware output latency.

If the wait is long, use **Prepare recording** before the performance. Complete or cancel any rehearsal first. Preparation moves work ahead of Record, so include that time when comparing immediate starts.

The 2.25 experiment uses one editor and randomized pairs of cold clicks. One schedule checks every 8 ms. The other can request at most three 4 ms checks near the 40 ms target. The silent cue and 44 ms opening lead remain the same in both. Each click opens a fresh page. A positive result requires 128 preceding silent frames and agreement between the saved WAV, its writer and the independent tap.
