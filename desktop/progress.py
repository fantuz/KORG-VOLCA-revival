"""Short-lived diagnostics for the guarded, disposable installation job."""

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from threading import Timer
import time


_journal = None


@contextmanager
def recording(path, runner, commit):
    """Keep this file outside all install trees, profiles and success receipts."""
    global _journal
    with path.open("x", encoding="utf-8") as handle:
        _journal = handle
        try:
            event("job", "start", runner=runner, commit=commit)
            yield
            event("job", "complete")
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
