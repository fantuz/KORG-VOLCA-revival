# Does the readback report cover every ordinary byte?

A fictional Volca Bass panel report lists 8,064 bytes starting at offset 0 and another 128 bytes also starting at offset 0. The lengths add up to 8,192. The first 128 bytes appear twice and the last 128 never appear. Only 7,936 bytes have a single declared read.

The offline reviewer checks coverage for the main and panel controllers separately, after [reconciling their service records](record_reconciliation.md). It reads JSON descriptions only. No firmware, probe, instrument or network is needed.

## Review a service report

Use Python 3.10 or later from the repository root. The tests use fictional records only.

```sh
python -m unittest -v recovery.test_coverage_review
```

For an existing case, use the same five private records as in the reconciliation check. Replace the example paths with yours. Save the printed template as a new private UTF-8 file named `coverage.json`. Its contents include private references. Keep it outside the public repository.

```sh
python -m recovery.coverage_review template case.json boards.json timeline.json history.json record.json
python -m recovery.coverage_review check case.json boards.json timeline.json history.json record.json coverage.json
```

Leave all fields as printed except `view` and `ranges` under each board. Use only the provider's documented ascending ordinary export view. A report with only a byte count leaves the ranges unknown. Never infer them from file size.

| Controller | Confirmed view | Example length in bytes |
| --- | --- | ---: |
| Bass main | `user-boot-bytes` | 131,072 |
| Keys main | `user-boot-bytes` | 262,144 |
| Either example panel | `program-bytes` | 8,192 |

These are the existing [example profiles](bench.md). [Infineon table 2-3, PDF page 19](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=19) lists 64 blocks of 128 bytes for the example panel parts. A different board revision needs separate confirmation. Product information, calibration, protection and personal settings need their own evidence.

Each range uses a zero-based byte offset within the ordinary export and a positive byte count. The end is exclusive. Preserve repeated entries. The fictional conflicting panel above would have this `ranges` value.

```json
[
  {"offset": 0, "length": 8064, "state": "read"},
  {"offset": 0, "length": 128, "state": "read"}
]
```

Use `read`, `omitted` or `substituted` only when the service document identifies the source of that range. Use JSON `null` for an unknown state, view or entire range list. If an offset or length is missing, ask for the original report. Avoid combining separate readback passes in one list.

## Interpret the result

The counters divide the expected ordinary byte span into mutually exclusive categories. Any overlap takes priority over individual states, even for three or more claims on the same byte. Out-of-profile bytes are flagged and excluded from the counts. An unknown or mismatched view suppresses the corresponding board totals.

- **Conflicts** include repeated intervals, explicit omissions, substitution, out-of-profile claims or a mismatched view. The check exits 1.
- **Gaps** include unlisted bytes and unknown states or views. They remain visible alongside conflicts. The check exits 1.
- **Manual review** means the declarations cover both ordinary spans once each and earlier reviews have no open findings. The check exits 0.
- **Invalid input** includes stale references, malformed intervals or duplicate JSON keys. The check exits 2.

An internally consistent report cannot establish that the underlying bytes were readable or correct, that personal data survived, or that SYNC-independent recovery works. Both physical conclusions remain unverified. Keep the original documents intact and refer unresolved evidence to the provider.
