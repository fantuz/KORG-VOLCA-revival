"""Rehearse interrupted inventory transfers using invented records only."""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

from . import drum_transfer, fm_slots


def _digest(items):
    return {name: sha256(value).hexdigest() for name, value in items.items()}


def reconcile(expected, backup, observed, candidates):
    """Return a new mapping only when a complete prior inventory can be verified."""
    if set(expected) != set(observed) or _digest(backup) != expected:
        raise ValueError("Missing slot or unverified prior copy")
    changed = {name for name, digest in _digest(observed).items() if expected[name] != digest}
    if not changed.issubset(candidates):
        raise ValueError("Unexpected difference outside the reported transfer")
    restored = dict(observed)
    for item in changed:
        restored[item] = backup[item]
    if _digest(restored) != expected:
        raise ValueError("Reconstruction differs from the inventory")
    return restored, changed


def drum():
    # Directories are always new and private. No file argument or hardware I/O.
    items = sorted(set().union(*drum_transfer.SCOPES.values()))
    prior = {k: ("prior/" + k).encode() for k in items}
    expected = _digest(prior)
    runs = 0
    with TemporaryDirectory() as d:
        root = Path(d)
        for name, value in prior.items():
            (root / name).write_bytes(value)
        for scope, order in drum_transfer.SCOPES.items():
            for item in order:
                stop = drum_transfer.assess(scope, item)
                possible = {*stop.earlier, item}
                for fault in (None, b"truncated", b"new"):
                    observed = dict(prior)
                    for name in stop.earlier:
                        observed[name] = ("replacement/" + name).encode()
                    if fault is not None:
                        observed[item] = fault
                    copies = {name: (root / name).read_bytes() for name in items}
                    restored, changed = reconcile(expected, copies, observed, possible)
                    if restored != prior or len(changed) != len(stop.earlier) + int(fault is not None):
                        raise ValueError("Wrong recovery scope")
                    # A second pass after recovery must find nothing to replace.
                    if reconcile(expected, copies, restored, possible)[1]:
                        raise ValueError("Unexpected change after verification")
                    runs += 1
    return runs


def fm():
    # KORG documents bank sizes, not write order. Vary each position in
    # isolation and verify the recalled voice separately from phrase data.
    before = fm_slots.example()
    results = []
    for bank in ("programs", "sequences"):
        for index in range(len(before[bank])):
            partial = fm_slots.example()
            partial[bank][index] = None
            report = fm_slots.compare(before, partial)
            if report["ok"] or report[bank] != [index + 1]:
                raise ValueError("Missing FM item went undetected")
            results.append(report)
            partial[bank][index] = before[bank][index]
            if not fm_slots.compare(before, partial)["ok"]:
                raise ValueError("Unresolved FM inventory")
    return results


if __name__ == "__main__":
    print(f"{drum()} Drum and {len(fm())} original FM cases verified on synthetic records.")
    print("Physical contents, write order and hardware recovery remain unverified.")
