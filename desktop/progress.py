"""Short-lived diagnostics for the guarded, disposable installation job."""

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from threading import Timer
import time


_journal = None


@contextmanager
def recording(path, runner, commit, edition="all"):
    """Keep this file outside all install trees, profiles and success receipts."""
    global _journal
    with path.open("x", encoding="utf-8") as handle:
        _journal = handle
        try:
            event("job", "start", runner=runner, commit=commit, edition=edition)
            start = time.monotonic()
            try:
                yield
            except BaseException as exc:
                event("job", "failed", edition=edition, error=type(exc).__name__)
                raise
            event("job", "complete", edition=edition, elapsedMs=round(1000 * (time.monotonic() - start)))
        finally:
            _journal = None


def event(phase, state, **details):
    if _journal is None:
        return
    row = dict(at=datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
               phase=phase, state=state, **details)
    line = json.dumps(row, separators=(",", ":"))
    _journal.write(line + "\n")
    _journal.flush()
    print(line, flush=True)


@contextmanager
def phase(name, seconds=None, **details):
    """Guard blocking filesystem calls. External commands use subprocess timeouts."""
    if _journal is None:
        yield
        return
    start = time.monotonic()

    def timeout():
        # A filesystem call may never return. Fail this disposable worker
        # without running more cleanup against a potentially blocked path.
        try:
            event(name, "timeout", limitSeconds=seconds, **details)
        finally:
            os._exit(124)

    event(name, "start", **details)
    timer = Timer(seconds, timeout) if seconds is not None else None
    if timer:
        timer.daemon = True
        timer.start()
    try:
        yield
    except BaseException as exc:
        event(name, "failed", error=type(exc).__name__, **details)
        raise
    else:
        event(name, "complete", elapsedMs=round(1000 * (time.monotonic() - start)), **details)
    finally:
        if timer:
            timer.cancel()


def summary(path):
    """Describe whatever survived a cancelled check. Only the final receipt gates staging."""
    if not path.is_file():
        return "No installation phase log available for this attempt."
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            # The last write can be interrupted.
            break
    if not rows:
        return "No complete installation event available for this attempt."
    head = rows[0]
    output = [f"### Studio · {head['runner']} · {head['edition']}", "",
              "| Phase | Package or action | State | Time |", "| --- | --- | --- | --- |"]
    for row in rows:
        if row["state"] == "start" and row is not rows[-1]:
            continue
        if row["state"] == "complete" and row["phase"] not in ("clean-install", "download", "upgrade", "job"):
            continue
        label = row.get("package") or row.get("stage") or row.get("action") or row.get("area") or "—"
        duration = f"{row['elapsedMs']/1000:.2f} s" if "elapsedMs" in row else "—"
        output.append(f"| {row['phase']} | {label} | {row['state']} | {duration} |")
    if rows[-1]["phase"] != "job" or rows[-1]["state"] != "complete":
        output.extend(["", "Check incomplete. The release requires a verified receipt."])
    return "\n".join(output)


if __name__ == "__main__":
    with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as handle:
        print(summary(Path("build/install-progress.jsonl")), file=handle)
