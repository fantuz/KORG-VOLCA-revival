# Record and replay a MONOTRIBE scene take

[Open the 12-second example](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes) in a fresh window. On desktop open **MONOTRIBE Live**. In the browser ZIP open **monotribe.html**. Save any current work first and choose **Try scene take**.

![Live with the saved chain and the four launches in the example take](scene-take-2.28.png)

## Listen to the difference

Press **Replay take**. Expand **Launch history** and watch the slot number change. The example ends automatically at 96 steps. Then press **Play** to hear the original 1 → 2 → 1 order. Stop after the first 12 seconds to compare the same span.

| Displayed step | Destination | Listen for |
| ---: | --- | --- |
| 9 | Slot 2, pattern 2 | The second pattern starts after eight steps of the first. |
| 25 | Slot 1, pattern 1 | The first phrase returns early. |
| 33 | Slot 3, pattern 1 | The same pattern starts again, this time from the last slot. |
| 73 | Slot 2, pattern 2 | The second phrase returns for the final 24 steps. |

## Record your own pass

1. Stop the transport. Enable **Chain** with at least two slots. Choose **Turn** for an eight-step grid or **Pattern** for 32.
2. Choose **Record scenes**. With external sync, send a fresh MIDI Start and clock. Keep your recorded take separate from a normal playback pass.
3. Tap a slot to queue it. Try replacing a queued launch or cancelling one. Only launches that actually land belong in the take. Let an active overdub finish.
4. Stop. Review **Launch history** and choose **Save take**. Use **Save project** separately for a set that follows its original order.
5. Open the take in another Live window. Compare **Replay take** and **Play** before closing your original session.

The take keeps the final musical data and the route through it. It cannot recreate the timing of every incoming MIDI pulse or the sound before each edit. Keep a recording if you need the exact performance. See [clock and recording behavior](../monotribe/scenes.md) and the [offline comparison and extraction commands](../recovery/monotribe_scenes.md).

## Before using a Mac on stage

Compare the browser and desktop with the same arrangement, output and buffer settings. Check **MIDI → Timing** for stalls and restarts. A complete list of attacks can still contain an audible delay. See [how Studio measures a restart](mac-timing-2.28.md).
