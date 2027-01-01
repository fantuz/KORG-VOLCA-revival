"""Short-lived diagnostics for the guarded, disposable installation job."""

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
from threading import Timer
import time


_journal = None


@contextmanager
def recording(path, runner, commit, edition="all", *, resume=False, final=True):
    """Keep this file outside all install trees, profiles and success receipts."""
    global _journal
    if resume:
        rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
        if (not rows or rows[0].get("commit") != commit or rows[0].get("edition") != edition
                or rows[0].get("runner") != runner or rows[-1].get("phase") != "setup-step"
                or rows[-1].get("state") != "complete"):
            raise ValueError("Missing or incomplete Windows step log")
        started = datetime.fromisoformat(rows[0]["at"])
    else:
        started = datetime.now(timezone.utc)
    with path.open("a" if resume else "x", encoding="utf-8") as handle:
        _journal = handle
        try:
            if not resume:
                event("job", "start", runner=runner, commit=commit, edition=edition)
            try:
                yield
            except BaseException as exc:
                event("job", "failed", edition=edition, error=type(exc).__name__)
                raise
            if final:
                elapsed = (datetime.now(timezone.utc) - started).total_seconds()
                event("job", "complete", edition=edition, elapsedMs=round(1000 * elapsed))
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
        failure = {"error": type(exc).__name__}
        if isinstance(exc, subprocess.TimeoutExpired):
            failure["limitSeconds"] = exc.timeout
        elif isinstance(exc, subprocess.CalledProcessError):
            failure["exitCode"] = exc.returncode
        event(name, "failed", **failure, **details)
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
              "| Phase | Package or action | State | Time | Details |", "| --- | --- | --- | --- | --- |"]
    for row in rows:
        if row["state"] == "start" and row is not rows[-1]:
            continue
        if row["state"] == "complete" and row["phase"] not in ("clean-install", "download", "upgrade", "job", "setup-step", "setup-placement"):
            continue
        label = row.get("package") or row.get("stage") or row.get("action") or row.get("area") or "—"
        duration = f"{row['elapsedMs']/1000:.2f} s" if "elapsedMs" in row else "—"
        detail = row.get("error", "")
        if row["phase"] == "portable-probe":
            label = row.get("fileRole", "all three files")
            detail = f"Attempt {row['attempt']}"
            if "winerror" in row:
                detail += f" · Windows code {row['winerror']}"
        if row["phase"] == "setup-placement":
            label = row["fileRole"]
        if row["phase"] in ("portable-final", "portable-placement"):
            label = row["action"] + " · " + row.get("fileRole", "all three files")
            if "winerror" in row:
                detail = f"Windows code {row['winerror']}"
        if row["phase"] in ("setup-probe", "setup-final") and "fileRole" in row:
            label = row["fileRole"]
            codes = ", ".join(str(code) for code in row["codes"])
            detail = f"{row['reason']} · attempts {row['attempts']} · Windows codes {codes}"
        if row["phase"] in ("setup-handoff", "setup-transition"):
            label = row["previous"] + " to " + row["step"]
            gap = row['gapMs'] if row['gapMs'] is not None else 'unknown'
            detail = (f"Last clear at {row['lastClearMs']} ms · next read after {gap} ms"
                      f" · code {row['beforeCode']} · Setup codes {row.get('codes', [])}")
        if row["phase"] == "exit-recurrence":
            label = row["fileRole"]
            detail = " · ".join(f"{at} ms code {code}" for at, code in
                               zip(row["samplesMs"], row["codes"], strict=True))
        if row["phase"] == "reopen-comparison":
            label = "Import minus launch"
            detail = (f"Launch first {row['importAfterLaunchMs']:+d} ms"
                      f" · import first {row['importBeforeLaunchMs']:+d} ms")
        if row["phase"] == "exit-processes":
            duration = f"{row['startedMs']}–{row['endedMs']} ms"
            count = row["matchingProcesses"]
            detail = ("Process count unavailable" if count is None else f"Matching app processes {count}")
            detail += " · interval from first observation · lock owner unknown"
        if row["phase"] in ("exit-resources", "exit-resources-after", "exit-resources-idle", "exit-resources-during"):
            label = row["stage"] + " · " + row["fileRole"]
            duration = f"{row['startedMs']}–{row['endedMs']} ms"
            if row["state"] == "observed":
                counts = ", ".join(f"{k} {n}" for k, n in sorted(row["categories"].items()))
                detail = "Restart Manager · " + (counts or "no users reported")
                if "matches" in row:
                    matches = row["matches"]
                    detail += (f" · test {matches['test']} · other {matches['other']}"
                               f" · uncertain {matches['uncertain']}"
                               f" · verified test processes {row['verifiedTestProcesses']}")
            else:
                detail = "Restart Manager unavailable"
                if "winerror" in row:
                    detail += f" · Windows code {row['winerror']}"
            detail += " · ownership unconfirmed"
            if row["phase"] == "exit-resources-idle":
                detail += " · pre-launch control · separate clock"
            if row["phase"] == "exit-resources-during":
                detail += (f" · denied at {row['deniedMs']} and {row['deniedAgainMs']} ms"
                           if row["bracketed"] else " · continued denial uncertain")
            if row["phase"] == "exit-resources-after":
                detail += (f" · first free read {row['firstFreeMs']} ms"
                           f" · category counts {row['comparison']} · original check failed")
                if "recheck" in row:
                    probe = row["recheck"]
                    detail += f" · {probe['result']} · " + ", ".join(
                        f"{ms} → {code}" for ms, code in zip(probe["samplesMs"], probe["codes"]))
                if "controlComparison" in row:
                    detail += f" · pre-launch comparison · {row['controlComparison']}"
                if "matchComparison" in row:
                    detail += f" · test match counts {row['matchComparison']}"
                    if row["deniedAgainMs"] is not None:
                        detail += f" · conflict reconfirmed at {row['deniedAgainMs']} ms"
        if row["phase"] in ("setup-recheck", "exit-read", "exit-followup"):
            label = row["fileRole"]
            duration = f"{row['samplesMs'][-1]} ms"
            detail = "Read checks (ms → code) " + ", ".join(
                f"{ms} → {code}" for ms, code in zip(row["samplesMs"], row["codes"]))
            if row["phase"] in ("exit-read", "exit-followup"):
                label = row["stage"] + " · " + label
                duration = f"{row['observerDelayMs'] + row['samplesMs'][-1]} ms"
                detail = f"Observer delay {row['observerDelayMs']} ms · " + detail
                if "driverDoneMs" in row:
                    close = "unknown" if row["appClosedMs"] is None else f"{row['appClosedMs']} ms"
                    detail = f"App close {close} · driver {row['driverDoneMs']} ms · " + detail
                if row["phase"] == "exit-followup":
                    detail = "Original check failed · " + detail
                    if window := row.get("releaseWindow"):
                        detail += (f" · Last busy {window['lastBusyMs']} ms · First clear "
                                   f"{window['firstAvailableMs']} ms · Interval {window['widthMs']} ms")
            if row["state"] == "late":
                detail = "Read finished outside the two-second gate · " + detail
        if row.get("originalIntact") is True:
            detail = "Original installation preserved"
        if "exitCode" in row:
            detail += f" (exit {row['exitCode']})"
        if "limitSeconds" in row and row["state"] in ("failed", "timeout"):
            detail += f" (limit {row['limitSeconds']} s)"
        output.append(f"| {row['phase']} | {label} | {row['state']} | {duration} | {detail.strip() or '—'} |")
    if rows[-1]["phase"] != "job" or rows[-1]["state"] != "complete":
        output.extend(["", "Check incomplete. The release requires a verified receipt."])
    return "\n".join(output)


if __name__ == "__main__":
    with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as handle:
        print(summary(Path("build/install-progress.jsonl")), file=handle)
