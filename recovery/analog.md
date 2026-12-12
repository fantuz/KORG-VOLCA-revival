# Volca Bass, Beats, Keys, Kick and Monotribe recovery

These instructions cover **a responsive KORG updater and a failed audio transfer**. The files and instructions were checked offline. No hardware recovery has been demonstrated. An updater WAV is not a backup of your patterns, settings or calibration. Factory reset does not reinstall firmware.

**Stop if the updater cannot start on known-good power, the installed firmware is unofficial or newer, the displayed version is unfamiliar, or a write appears stuck without an explicit error.** Avoid interrupting a possible write. Record the panel indication, exact model, hardware modifications and last file used for [KORG support](https://www.korg.com/us/support/). No downgrade or same-version reinstall is established here.

## Volca quick reference

Start from power off for each check or update. **Hold REC while switching on to check the version** on these four models. On Bass, Beats and Kick read the number without a letter prefix. The alternating `P` and `E` values are separate indications.

| KORG stock package | Exact file inside the ZIP | Hold at power-on for update | Ready | Failure | Complete |
| --- | --- | --- | --- | --- | --- |
| [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) | `volcabass_sys_0102.wav` | FUNC + PLAY | `UPdt` | Knobs blink | `End` |
| [Beats 1.04](https://www.korg.com/us/support/download/software/0/141/1474/) | `volcabeats_sys_0104.wav` | FUNC + PLAY | `UPdt` | Knobs blink | `End` |
| [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) | `volcakeys_sys_0103.wav` | **MEMORY + PLAY** | DETUNE, CUTOFF and ATTACK lit | PEAK and DECAY/RELEASE blink | All knobs lit |
| [Kick 1.05](https://www.korg.com/us/support/download/software/0/726/3497/) | `volca_kick_sys_0105.wav` | FUNC + PLAY | `UPdt` | Knobs blink | `End` |

### Check eligibility before retrying

Use the version illustrations on page 2 of the corresponding update guide. If current, stop. Bass, Beats and Kick guides explicitly warn that the update cannot be applied again once installed.

- **Bass.** The guide shows 1.01 as eligible and 1.02 as current. Stock 1.02 is not a verified way back from the experimental Revival image. Do not install that image. Bass and NuBass use different packages.
- **Beats.** Versions 1.00–1.03 are shown as eligible. Use the 1.04 file. The `E1.00` shown in the version cycle is not an update failure.
- **Keys.** Watch the alternating LED display. The lit step under M2 indicates 1.02 and M3 indicates 1.03 in the illustrated version phase. Wait for both phases before deciding. Use the Keys-specific update buttons above.
- **Kick.** The guide covers earlier stock versions and shows 1.05 as current. The archive is `volca_kick_firmware_updater_105.zip`. Use the actual WAV spelling in the table even though the manual varies its spacing.

## Monotribe

Keep a separate record for each unit. Check each independently. **Hold PLAY + GATE TIME while switching on**. The English guide abbreviates GATE TIME to GATE. FLUX blinks during this check and step LEDs 5–8 may also light.

| Steady lights during the version check | Version family | KORG guide |
| --- | --- | --- |
| SYNTH, HH and PLAY | 1.x | Eligible |
| SYNTH, HH and REC with step 4 dark | 2.0x | Eligible |
| SYNTH, HH, REC and step 4 | 2.1x | Already current, stop |

**Check the archive before connecting audio.** The two 2.11 packages inspected differ.

- [KORG US](https://www.korg.com/us/support/download/software/0/310/1473/) supplies `monotribe_updater_0211e.zip`. Its English PDF calls for a WAV, but the file in the inspected ZIP is `MONOTRIBE_V211/MONOTRIBE_SYS_0211.m4a`. Treat this as a mismatch. Do not play, rename or convert it for recovery.
- [KORG Japan](https://www.korg.com/jp/support/download/software/0/310/652/) supplies `monotribe_updater_0211j.zip` with `MONOTRIBE_SYS_0211.WAV` and `monotribe update guide JP.pdf`. Its version chart and transfer indicators agree with pages 2–3 of the English guide. The Japanese guide specifies 2.11 on page 4. The English page 4 references 2.0 inconsistently. The LED chart identifies the 2.1x family, not an exact patch number.

The offline signal comparison found matching polarity in all 982,836 five-sample intervals after alignment. This supports a shared data stream. It does not establish reception on a particular board. If the package or hardware revision is uncertain, confirm applicability with KORG before transferring anything.

**With an eligible unit and confirmed matching package**, hold **FLUX + HH + STEP 1** at power-on. SYNTH, BD and SN lit together indicate readiness. Follow the transfer procedure below using **SYNC IN**, never AUDIO IN. Step LEDs 1–8 show progress. FLUX, REC and PLAY blinking together indicate failure. Wait until **PLAY alone** stays lit for completion.

## Transfer and retry

1. Preserve important patterns and settings if the unit still boots. Check eligibility and use the exact model's unmodified file. Use a KA-350 supply or six new alkaline or fully charged NiMH AA cells. Weak batteries can prevent updater entry.
2. With playback stopped, connect a dedicated audio output directly to **SYNC IN** with a stereo mini-jack cable. **Never play update files through speakers or headphones.** Disable EQ, crossfade, looping, automatic next-track playback, notifications and other audio.
3. Enter the matching update mode above and wait for the ready indication. Play the file once from its beginning. Leave power and playback uninterrupted. Step LEDs show progress. The panel result determines completion, even if the file has finished.
4. After the specified success indication, switch off and repeat the model's version check. Record the result. Test pattern playback separately.
5. After the specified failure signal, check the cable, audio processing and output level. Increase a weak signal or reduce an excessive level. Try a different player if necessary. Re-enter update mode and restart the file from the beginning. If it repeatedly fails, stop and request service.

The linked packages contain the model-specific instructions. For the four Volcas, consult `volca_bass_firmware_update_EN_0102.pdf`, `volca_beats_firmware_update_EN_0104.pdf`, `volca_keys_firmware_update_EN_0103.pdf` or `volca_kick_firmware update_EN_0105.pdf`. For Monotribe, compare the Japanese guide with `MONOTRIBE_V211/monotribe update guide EN.pdf` as described above.
