# Was power actually removed from both Volca boards?

If you also have a service log, [check when the readbacks happened](service_history.md) against the same timeline. Each processor can have its own time bounds.

A service report can say “started twice” even if the main controller restarted while the touch panel stayed powered. Review existing records before counting either event as a cold start. Do not reset or power-cycle an instrument to fill in missing details.

## What the component manuals tell us

The [2013 Bass and Keys examples](independent.md) each have a Toshiba main controller and a separate Cypress PSoC panel controller. The exact revisions of the owner's instruments remain unknown.

| Existing evidence | How to interpret it |
| --- | --- |
| Main controller reset | [Toshiba TMPM330 family, chapter 5, §§5.1–5.2](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG) distinguishes a power-on sequence from a reset with stable supply and oscillator. A reset logged while the supply stayed up is a warm restart. |
| Panel status marked PORS | [Infineon CY8C20xx6A family manual, chapter 17, p. 140](https://www.infineon.com/assets/row/public/documents/30/57/infineon-psoc-cy8c20xx6a-as-l-family-technical-reference-manual-trm-additionaltechnicalinformation-en.pdf#page=140) says either power-on or external reset can set this bit. The [power-on discussion on p. 141](https://www.infineon.com/assets/row/public/documents/30/57/infineon-psoc-cy8c20xx6a-as-l-family-technical-reference-manual-trm-additionaltechnicalinformation-en.pdf#page=141) also describes a low-voltage threshold. The flag alone cannot establish removal of power from both boards. |
| Music recalled after startup | The [Bass](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) and [Keys](https://cdn.korg.com/jp/support/download/files/e5716312b3f916b1922f5c7fed4221fd.pdf#page=1) manuals each describe eight sequence locations. Keep a separate result per slot for each start. The Keys manual also describes automatic tuning during silence. Preserve the elapsed time and silent intervals with pitch comparisons. |

For a future written service assessment, ask which records account for both boards, any auxiliary power from the MIDI modification or test equipment, and the order of events relative to the pre-start readback. Retain the originals privately. A blank display, MIDI silence or two differently named reports leave the power history unresolved.

## Try the offline review

Run the [synthetic tests](test_cold_starts.py) with Python 3.10 or later from the repository root. They use invented observations only.

```console
python -m unittest -v recovery.test_cold_starts
```

For example, suppose a log shows the main controller off from 0 to 1,000 ms. A panel interval from 25 to 1,020 ms overlaps that interval. A panel interval from 1,001 to 1,020 ms leaves **no shared off time**. A reported transition at exactly 1,000 ms leaves the order unresolved at this precision. These invented times illustrate evidence quality. They specify no electrical thresholds or required delays.

## Check a private timeline

Use an existing [case file](assessment.md) and one shared timebase covering both starts. The [reader](cold_starts.py) prints a template with the same model, unit, revision and two report labels. Save the output as a separate private JSON file. The tool reads only the two named files.

```console
python -m recovery.cold_starts template recovery/records/bass-1/case.json
python -m recovery.cold_starts check recovery/records/bass-1/case.json recovery/records/bass-1/timeline.json
```

Use a reference such as `"ref:service-log"` in `timeline`. Keep the common origin across both entries. For each of `main` and `panel`, use one of these values.

| Value | Meaning |
| --- | --- |
| `{"off_ms": 25, "on_ms": 1020}` | The original record documents loss and return of power for this controller. Use nonnegative integer milliseconds, with `null` for an unknown endpoint. |
| `"reset_only"` | A reset is documented and the power history is unclear. |
| `"warm_reset"` | The supplied record explicitly describes a restart with power maintained. |
| `null` | No usable observation. |

Set `checked_ms` to the time the recorded functional and memory checks ended for that start. Within each entry, both off events must precede either on event. Both on events must precede completion of the checks. The second off period must begin after the first checks finish. Simultaneous transitions within one phase are allowed. Ties between phases leave a gap. This ordering rule is specific to this two-start review.

An absent observation yields `gaps`. A contradictory order, warm reset or changed slot yields `conflicts`. Both exit with 1. Invalid records or mismatched identities stop with 2. Exit 0 means `manual_review` for the two starts only. The check retains the case's identity, original-board, slot and functional results. It cannot authenticate a timeline, recognize fabricated timestamps, establish electrical stability or validate a repair. Continue the separate [strict archive and service review](review.md). Physical recovery remains unverified.
