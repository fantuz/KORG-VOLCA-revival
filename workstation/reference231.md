# Studio 2.31 · The silent step before a late marker

The [Apple silicon Chromium run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820556) captured all 160 reference markers. The score had no backing voices. No voice was ready late against its **rescheduled** deadline, yet one restart moved the grid 287.833 ms. The fitted peak residual reached 288.115 ms. The entire take used 63,504.2 ms of wall time and 60,410.667 ms on the audio clock. Their 3,093.533 ms difference spans the whole take and cannot be attributed to that restart.

## What happened on step 58

The [recorded wake history](timing-2.31.json) shows 168.5 ms left to the silent step at the last callback before the stall. The 112 ms window left it unread. The next marker on step 59 lay 150 ms beyond the rest. By the next callback, 419.3 ms of wall time and 421.333 ms of audio time had elapsed. The rest was 252.833 ms past due and the marker was already 102.833 ms late. Balanced added 35 ms of lead when restarting on the rest.

Run `node --test workstation/test_reference231.cjs` from the checkout. The [offline replay](test_reference231.cjs) reconstructs the score's timing and marker positions, feeds the four recorded callbacks through the Studio scheduler and checks the complete restart log. The marker times below are scheduled deadlines measured from the original first step. No audio is rendered.

| Read policy | Steps read early | Restart step | Marker deadline | Shift |
| --- | --- | --- | ---: | ---: |
| Shipped Balanced | None | 58 | 8,075.333 ms | 287.833 ms |
| Model, rests only | 58 | 59 | 7,925.333 ms | 137.833 ms |
| Model, through the next marker | 58 and 59 | None | 7,787.500 ms | 0 ms |

## What the model assumes

The two experimental policies allow up to 400 ms of advance reading for one callback when the preceding gap is at least 50 ms and below 112 ms and the next step is silent. The recorded warning was 51.3 ms. At 49.9 or 32.6 ms with unchanged audio readings the model misses the warning and leaves the full shift. Moving the stall to the consecutive rests on steps 60 and 61 leaves step 62 outside that window. Reading both rests still preserves the next marker with 47.167 ms to spare on return.

The model assumes an on-time prefix, the observed initial 112 ms window, no additional setup time and regular 20 ms polls after the stall. Reading the marker early commits it 318.5 ms before its deadline. A simple addition on the queued rest can still land with 7 ms remaining. At 6 or 5 ms the mixer defers it. These limits assume the edit has already reached the mixer. No click can be processed while the browser thread is blocked.

The experiment addresses the recorded case in [#279](https://github.com/fantuz/KORG-VOLCA-revival/issues/279). It changes no shipped playback settings. It cannot establish the cause of the stall, the effect of widening the queue on future workload, or timing at a physical output.
