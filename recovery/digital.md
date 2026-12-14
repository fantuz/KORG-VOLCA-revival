# Volca FM, Sample and Drum recovery

These procedures cover **a working stock updater or a confirmed transfer error**. None establishes recovery after a lost bootloader or guarantees a downgrade. If the required updater display never appears on stable power, a write stalls without a documented failure signal, or the device already runs a newer or unofficial version, stop and consult [KORG support](https://www.korg.com/us/support/) with the model, version, last display and file used. Avoid interrupting an active write. A factory reset can erase user work and does not reinstall firmware.

## Choose the correct procedure

Hold each indicated combination while switching on from off. Check the model marking and original panel layout. An added MIDI OUT on an original FM does **not** make it an FM2.

| Model | Version check | Update entry | Transfer | Success |
| --- | --- | --- | --- | --- |
| [FM, original](#original-fm) | REC | FUNC + PLAY, `uPdatE` | Two WAVs, in order | Auto power-off after 1, `End` after 2 |
| [FM2](#fm2) | REC | FUNC + PLAY, `uPdatE` | One WAV | `End` |
| [Sample, original](#original-sample) | REC | FUNC + PLAY, `UPdt` | One WAV | `End` |
| [Sample2](#sample2) | Computer updater checks the version | FUNC + PLAY with USB connected | USB utility | Computer confirmation |
| [Drum](#drum) | **PLAY** | **FUNC + REC**, `SYS uPdt` | One WAV | `UPD End` |

## Before an audio retry

1. Preserve user work if the unit still starts. Obtain the matching **System Updater** from the links below. Read the included English update PDF for the exact release. Never substitute a factory sound pack or use a different model's audio.
2. Use the correct power adapter or six fresh alkaline or fully charged NiMH AA cells. Check the version first. The original FM, FM2 and original Sample guides say an already updated system cannot take the same update again.
3. With playback stopped, route a dedicated audio output straight to **SYNC IN** using a stereo mini-jack cable. **Never listen to update audio on speakers or headphones.** Disable EQ, crossfade, notifications, looping and automatic next-track playback. Close other audio applications.
4. Enter the listed updater and confirm the expected display before starting the WAV from the beginning. Never stop playback or power down during a transfer, programming or verification. Wait for the exact completion signal. Then switch off and repeat the version check.
5. After a **documented failure** only, check cable seating, audio processing and output level. Increase a weak level or reduce an excessively hot one. Try a different player if necessary. Re-enter the model's update mode and restart the documented procedure from its first step. Never seek into a file. Record repeated errors for service.

## Original FM

[Compare the two WAV fingerprints locally](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) or review [both decoded stages](fm_reader.md) and [what remains outside the transfer](fm_evidence.md). The updater and a personal bank export serve different purposes.

[KORG FM 1.07](https://www.korg.com/us/support/download/software/0/558/3012/) includes `volca_fm_firmware_update_EN_0107.pdf`, pages 2–4. Keep both files from the same archive.

**Preserve sounds and sequences separately.** The [original FM manual, page 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) distinguishes the 32-program bank, 16-sequence bank and combined export. [Pajen's decoder](https://github.com/pajen/volcafmpatchdecoder) is a community option for converting compatible program recordings to MIDI SysEx. Keep your original recording and label the conversion separately. A successful conversion does not establish sequence, combined-export or OS recovery. This project has not tested that decoder.

1. In update mode play `volca_fm_sys_1_0107.wav`. Step LEDs show progress. Let the unit switch **itself** off. This is the expected midpoint.
2. Turn it back on normally. Manually start `volca_fm_sys_2_0107.wav`. Wait for `End`, switch off and check with REC.
3. Blinking knobs indicate a failed transfer. KORG directs restarting from step 1 after correcting the signal. If it is unclear whether part 1 completed, do not guess the phase. Report the observed sequence to service.

## FM2

[KORG FM2 1.12](https://www.korg.com/us/support/download/software/0/892/4964/) includes `volca_fm2_firmware_update_EN_0112.pdf`, pages 1–5. Confirm second-generation hardware with factory MIDI OUT. The ZIP contains **one** file named `volca_fm2_sys_112.wav`. The PDF spells the number `0112`. Use the supplied WAV unchanged.

Progress appears as `SYS_000` through `SYS_100`. Dark step LEDs are expected. Allow approximately 8½ minutes and wait for `End`. Record the full `Err_xxxx` code on failure before following the retry procedure.

### Preserve FM programs and sequences

Both the [original FM manual](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf) and [FM2 manual](https://cdn.korg.com/us/support/download/files/fd37180c39c87b20df510643347ee119.pdf) describe transmitting programs and sequences from SYNC OUT to a second FM's SYNC IN. Use a compatible same-generation receiver whose contents can be replaced. In EDIT, use SAVE/EXPORT and the PROGRAM knob to select the program collection and the sequence collection in separate passes. Confirm each export with SAVE/EXPORT. Verify both on the receiving unit. Without a suitable receiver, preserve original patch files and manually document irreplaceable sequences. A MIDI performance capture alone cannot recreate all settings.

## Original Sample

[KORG Sample 1.42](https://www.korg.com/us/support/download/software/0/370/1475/) includes `volca_sample_firmware_update_EN_0142.pdf`, pages 1–4. Use `volcasample_sys_0142.wav` only on the original non-USB model. Step LEDs show progress. Blinking knobs indicate failure. Retry from update entry after correcting the signal.

Keep the source audio, slot assignments, sequences and song arrangements. The separate [factory sample library](https://www.korg.com/us/support/download/product/0/370/) supplies sound data. It cannot restore your personal library or repair the operating system.

## Sample2

**Use USB for this second-generation micro-USB model.** The [Windows 1.01 archive](https://www.korg.com/us/support/download/software/0/867/4647/) contains `volca_sample_usb_win_en.pdf`, `kmupdate.exe` and `volca_sample_ver101.vsb`. For a Mac, use [KORG's Mac package](https://www.korg.com/us/support/download/software/0/867/4648/) and its own instructions. Preserve samples, patterns and original audio using the [Sample2 Librarian and supporting files](https://www.korg.com/us/support/download/product/0/867/) where possible. Verify saved files independently.

**Windows compatibility matters.** The 2020 updater PDF calls for a KORG USB-MIDI driver. Follow KORG's [2026 notice for Windows 11 24H2 and later](https://www.korg.com/us/news/2026/0312/) instead on those systems. The old driver conflicts with Windows MIDI Services. KORG's [compatibility chart](https://www.korg.com/download/global/support/os/pdf/win_compatibilitychart_KORG_en.pdf) lists the Sample2 updater as supported on 64-bit Windows 11 24H2 and 25H2. The Librarian is still under examination there. If utility compatibility is uncertain, use a supported setup or contact KORG.

On a compatible Windows setup, extract the whole archive together, close other applications, connect a USB data cable and enter update mode. Run the matching KORG utility. Exit if it reports the unit is current. For an applicable update, follow its Update prompt and wait for explicit completion before quitting and turning the unit off. For a connection error, check USB and platform compatibility. Do not downgrade. The Windows guide explicitly warns against it.

## Drum

[KORG Drum 1.14](https://www.korg.com/us/support/download/software/0/809/4244/) includes `volca_drum_firmware_update_EN_0114.pdf`, pages 1–3. Preserve both kit settings and programs, including motion and kit assignments, following the [Drum manual](https://cdn.korg.com/us/support/download/files/c65c033ee08932b5bd69303ebf7f31b0.pdf).

Record both `MAI` and `PNL` readings using PLAY at startup. The version numbers printed in the guide's display example are illustrative. In **FUNC + REC** update mode play `volca_drum_sys_0114.wav`. LEDs 1–8 track reception and 9–16 track programming and verification. Keep power connected through both stages. All step LEDs blinking indicate a failure. A successful update shows `UPD End`. Recheck both versions and compare the main system with 1.14. Do not assume the panel version should match the main version.
