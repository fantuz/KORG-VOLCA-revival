# Volca Modular, NuBass, Mix and Sample OK GO

Use the exact model name on the faceplate. **NuBass and Bass need different firmware.** The [KORG Volca lineup](https://www.korg.com/us/products/dj/index.php) also distinguishes Sample OK GO from Sample2.

No hardware tests have been performed. A published updater establishes a supported update path for an eligible, responsive instrument. Recovery from erased firmware or an older-version rollback remains unverified. **Never play update audio through speakers or headphones.** Keep the Mix out of the signal path.

## Before retrying Modular or NuBass

Use a KA-350 supply or six new alkaline or fully charged NiMH AA cells. Low batteries can prevent update mode. Connect a stereo mini-jack cable directly from the player's audio out to the instrument's SYNC IN. Disable other sounds, EQ and crossfade. Wait for the model's ready signal before starting its unmodified WAV from the beginning. Leave power and playback uninterrupted. The step LEDs track progress. Wait for the panel result, even after the file ends.

After an explicit failure, check the cable and output level. A weak or excessive signal can cause errors. Try another player if needed. Restart the model-specific update procedure from the beginning. If the unit cannot show the ready signal on known-good power or repeatedly fails, stop and request service.

## Volca Modular

1. Photograph the patch connections and knob positions. Document important patterns, scale and microtuning settings. If the sequencer appears frozen, first remove any external sync cable while the instrument is off, then test the internal clock. A connected SYNC IN overrides the internal step clock. [Owner's manual](https://cdn.korg.com/us/support/download/files/1980a153b12ce04c50510eb2b430c91b.pdf#page=3)
2. **Check the version.** Hold REC at power-on. Read the step LED during the MEMORY-lit phase. The illustrations on page 2 of `volca_modular_firmware update_EN_0108.pdf` in [KORG's 1.08 package](https://www.korg.com/us/support/download/software/0/808/4198/) show step 4 for 1.04, step 5 for 1.05 and step 8 for 1.08. The alternate display with the AMOUNT knob lit is a different phase. If already at 1.08, stop. For an unrecognized indication, confirm eligibility with KORG first.
3. **Update or retry.** Power on holding **MEMORY + PLAY**. The ready lights are **MEMORY + FUNC**. Start `volcamodular_sys_0108.wav`. Allow about four minutes.
4. **Check the result.** REC and FUNC blinking together signal failure. Follow the retry checks above. Steady PLAY, REC, MEMORY and FUNC together signal success. Switch off, then repeat the REC version check for 1.08.

If only externally controlled pitch is wrong, 1.08 adds a dedicated CV calibration procedure. Review the [calibration sheet](https://cdn.korg.com/us/support/download/files/d85ec50411f93e953c4eb13ff101fbc9.pdf) before changing any settings. PLAY exits calibration without saving.

## Volca NuBass

1. If pitch drifts, stop sounding notes for about ten seconds to allow auto-tuning. A plugged-in SYNC IN can also explain a stalled sequencer. [Owner's manual](https://cdn.korg.com/us/support/download/files/cbf3490d918940101e3298eddad56c20.pdf#page=3)
2. **Check the version.** Hold **REC** at power-on per `volca_nubass_firmware_update_EN.pdf` in [KORG's 1.07 package](https://www.korg.com/us/support/download/software/0/820/4364/). Record the main version and the separate `P`-prefixed panel version. PLAY continues normal startup. The [earlier 1.04 guide](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_nubass_firmware_update_EN_0104.pdf) specifies PLAY for the version check. Use the instructions accompanying the intended package. No same-version reinstallation or downgrade has been established.
3. **Update or retry.** Power on holding **FUNC + PLAY**. Wait for `UPdt` before starting `volca_nubass_sys_0107.wav`. Allow about six and a half minutes.
4. **Check the result.** All knob LEDs blinking indicates failure. Follow the retry checks above. After `End.`, switch off, repeat the REC version check and verify that the main version is 1.07.

## Volca Mix

The [Mix downloads page](https://www.korg.com/us/support/download/product/0/772/) lists no system updater. Its synchronization jack is **SYNC OUT only**. Do not send firmware to that jack, the channel inputs or AUX IN.

For a missing clock, isolate one receiving unit and one sync cable. Start its sequencer and press PLAY on the Mix to send pulses. If timing is doubled, halved or inconsistent, power up the Mix holding PLAY. Turn TEMPO to inspect polarity and the pulse interval. The factory choices are `SoH` (rising edge) and `St2` (one pulse per two steps). Match the receiver. PLAY changes the selected value. Choose `CAn` then PLAY to exit unchanged, or `SAV` then PLAY to save. If the mixer cannot start on its specified supply, request service. [Mix manual, synchronization and global parameters](https://cdn.korg.com/us/support/download/files/c4492e010ae7e5ba36c6e77793faf1a8.pdf#page=3)

## Volca Sample OK GO edition

KORG explicitly lists the original Sample and OK GO on the [same 1.42 updater page](https://www.korg.com/us/support/download/software/0/525/1475/). Follow the [original Sample instructions](digital.md). The **OK GO factory sample bank** is edition-specific. Recovering those sounds replaces sample content. Use only the edition-specific download linked in the [OK GO FAQ](https://www.korg.com/uk/products/dj/volca_sample_okgo_edition/faq.php). Restoring sequences is a separate operation.

## Factory data reset only

**This erases saved data.** Use only if the unit boots, you intend to replace its data, and your work has been preserved. On Modular, NuBass and Sample OK GO, powering on with FUNC + MEMORY held opens the reset prompt. REC and PLAY blink. NuBass also displays `Ld.Pr`. **PLAY cancels. REC confirms.** Modular and OK GO reset sequences. NuBass describes this as a reset of all data. None of these actions reinstalls firmware. See the linked model manuals and FAQ above.
