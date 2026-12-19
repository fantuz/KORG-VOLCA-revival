# Can the service record establish what happened before the first start?

Check [the identity of both boards](board_records.md) separately. An ordered timeline can still describe a replacement.

A Bass report says both controllers were read back before startup. A separate log records the main controller coming back on at 1,000 ms. Which entries support that claim?

| Documented end of a readback | Result for this one comparison |
| --- | --- |
| 900 to 980 ms on the same clock | **Ordered**. Even the latest possible time comes first. |
| 990 to 1,010 ms, or exactly 1,000 ms | **Unresolved**. The record cannot separate these events. |
| 1,001 ms or later on the same clock | **Reversed**. Even the earliest recorded bound contradicts the claim. |
| 50 ms on an unrelated recorder | **Unlinked**. The numbers cannot be compared across different origins. |

All examples are invented. The times are for comparing documents and have no electrical significance. Use only records you already have. Do not cause a failure, connect a probe or power-cycle an instrument to fill a gap.

## Evidence to preserve

The [published Bass and Keys examples](independent.md) each have a main processor and a separate panel processor. Retain the unit alias, revisions, service scope, any modification that could affect power and the separate readback records. A [reset flag alone](cold_starts.md) does not establish loss of power. The [Bass](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) and [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) manuals both describe eight sequence memories. Record each slot separately for each reported start. For Keys, retain any silent interval in the pitch comparison because the unit can retune during silence.

[W3C PROV §6.2](https://www.w3.org/TR/prov-constraints/) separates the required order of events from time observations on potentially different timelines. [RFC 5424 §7.1](https://www.rfc-editor.org/rfc/rfc5424.html#section-7.1) distinguishes clock synchronization from its accuracy. Those distinctions motivate this small review. It does not require either data format. Keep the original timestamps, origin, resolution and clock evidence privately. A file modification date or the order in which reports arrived cannot establish event order.

## Offline review

From the repository root, try [the synthetic tests](test_service_history.py) first. They need Python 3.10 or newer.

```console
python -m unittest -v recovery.test_service_history recovery.test_cold_starts
```

For an existing [case](assessment.md) and its [two-start timeline](cold_starts.md), print a matching worksheet. Save that output locally as a new private file. The [reader](service_history.py) reads only the named files.

```console
python -m recovery.service_history template recovery/records/bass-1/case.json recovery/records/bass-1/timeline.json
python -m recovery.service_history check recovery/records/bass-1/case.json recovery/records/bass-1/timeline.json recovery/records/bass-1/history.json
```

The same commands accept a Keys case and its own two files. Keep identity, revision, report references and both start labels as generated. The four event fields correspond to the case’s independence claims.

| Event | Time to transcribe |
| --- | --- |
| `failed_sync` | Recorded observation of failed SYNC updating. |
| `repair` | Completion of the documented repair independent of the updater. |
| `main_readback` | Completion of the reported main processor readback after repair. |
| `panel_readback` | Completion of the reported panel readback after repair. |

A filled event might look like this.

```json
{
  "report": "ref:readback",
  "clock": "ref:service-log",
  "earliest_ms": 900,
  "latest_ms": 980
}
```

- Use the two-start `timeline` reference as `clock` only if the event shares its time origin and scale. The clock reference names a continuous timebase. Use separate labels across recorder resets. A different clock can establish the relative order within its own log.
- Enter inclusive nonnegative integer millisecond bounds supported by the original record. Account for stated rounding and uncertainty. Use equal endpoints for an exact observation at this precision. Leave unknown fields as `null`. A single bound can expose a contradiction while the other remains unknown.
- A template copies the case's report references. A negative claim stays `false`. If new evidence changes the underlying case, preserve the original and make a fresh template from the revised copy.

## Reading the result

The required order is failed SYNC, completed independent repair, both completed readbacks in either order, then the first return of power on either board. The review tests all nine applicable pairs, so a missing repair time cannot conceal a readback before the reported failure.

`start_boundary` is the earliest available first power return, first check completion or later recorded start event. If a first return is missing, a later event still provides an upper bound. A readback after that later event contradicts the claim. An earlier readback cannot fill the missing first return. The original power and slot gaps remain visible. The two-start timeline still requires the shared clock described in [its own guide](cold_starts.md).

| Exit | Meaning |
| --- | --- |
| 0 | `manual_review` for documented order and two starts only. |
| 1 | `gaps` or `conflicts`. Inspect both lists even when a conflict takes priority. |
| 2 | Invalid input, mismatched references or unreadable files. |

This check cannot authenticate a clock or establish that either readback contained the right bytes. Continue the [strict archive review](review.md) separately. The actual boards and complete physical recovery remain [unverified](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).
