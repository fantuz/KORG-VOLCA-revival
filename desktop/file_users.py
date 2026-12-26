"""Aggregate Windows Restart Manager observations for disposable CI files only."""

from concurrent.futures import ThreadPoolExecutor
import ctypes as c
from pathlib import Path
import time


# Windows SDK RestartManager.h, RM_PROCESS_INFO. Keep the two UTF-16 buffers
# opaque. Only aggregate counts leave the comparison. Never put process
# identifiers, creation times, application or service names in the log.
class _Entry(c.Structure):
    _fields_ = [("pid", c.c_uint32), ("created", c.c_uint32 * 2),
                ("app", c.c_uint16 * 256), ("service", c.c_uint16 * 64),
                ("app_type", c.c_int32), ("status", c.c_uint32),
                ("session", c.c_uint32), ("restartable", c.c_int32)]


_TYPES = {1: "window", 2: "window", 3: "service", 4: "explorer",
          5: "console", 1000: "critical"}


def _manager():
    # Load from System32. Only bind session, registration and query APIs.
    dll = c.WinDLL("rstrtmgr.dll", winmode=0x800)
    word, ref = c.c_uint32, c.POINTER(c.c_uint32)
    names = c.POINTER(c.c_wchar_p)
    dll.RmStartSession.argtypes = [ref, word, c.c_wchar_p]
    dll.RmRegisterResources.argtypes = [word, word, names, word, c.c_void_p, word, names]
    dll.RmGetList.argtypes = [word, ref, ref, c.POINTER(_Entry), ref]
    dll.RmEndSession.argtypes = [word]
    for method in (dll.RmStartSession, dll.RmRegisterResources, dll.RmGetList, dll.RmEndSession):
        method.restype = word
    return dll


def _created(pid):
    """Look up only a known, live test process, never an arbitrary file user."""
    kernel = c.WinDLL("kernel32.dll", winmode=0x800)
    kernel.OpenProcess.argtypes = [c.c_uint32, c.c_int, c.c_uint32]
    kernel.OpenProcess.restype = c.c_void_p
    kernel.CloseHandle.argtypes = [c.c_void_p]
    stamp = c.c_uint32 * 2  # FILETIME, matching RM_UNIQUE_PROCESS
    kernel.GetProcessTimes.argtypes = [c.c_void_p] + [c.POINTER(stamp)] * 4
    handle = kernel.OpenProcess(0x1000, 0, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return None
    try:
        created = stamp()
        if kernel.GetProcessTimes(handle, c.byref(created), stamp(), stamp(), stamp()) and any(created):
            return tuple(created)
    finally:
        kernel.CloseHandle(handle)
    return None


def test_processes(*pids):
    """Capture identity while the test processes are alive, without keeping handles."""
    known = {}
    for pid in pids:
        if type(pid) is not int or not 0 < pid < 2**32:
            continue
        try:
            known[pid] = _created(pid)
        except (OSError, AttributeError, ValueError, c.ArgumentError):
            known[pid] = None
    return known


def _counts(entries, known):
    categories = {}
    matches = dict(test=0, other=0, uncertain=0)
    for row in entries:
        category = _TYPES.get(row.app_type, "other")
        categories[category] = categories.get(category, 0) + 1
        if known is None:
            continue
        # A missing time or a reused PID cannot establish a test match.
        match = "uncertain"
        if row.pid and any(row.created) and known:
            if row.pid not in known:
                match = "other"
            elif tuple(row.created) == known[row.pid]:
                match = "test"
        matches[match] += 1
    result = dict(state="observed", categories=categories)
    if known is not None:
        result.update(matches=matches, verifiedTestProcesses=sum(v is not None for v in known.values()))
    return result


def _query(path, known):
    api = _manager()
    handle = c.c_uint32()
    error = api.RmStartSession(c.byref(handle), 0, c.create_unicode_buffer(33))
    if error:
        return dict(state="unknown", winerror=error)
    try:
        files = (c.c_wchar_p * 1)(str(Path(path).absolute()))
        error = api.RmRegisterResources(handle, 1, files, 0, None, 0, None)
        # A single bounded snapshot. ERROR_MORE_DATA is inconclusive.
        entries = (_Entry * 128)()
        count = c.c_uint32(len(entries))
        if not error:
            error = api.RmGetList(handle, c.byref(c.c_uint32()), c.byref(count),
                                  entries, c.byref(c.c_uint32()))
    finally:
        ended = api.RmEndSession(handle)
    if error or ended or count.value > len(entries):
        return dict(state="unknown", winerror=error or ended or 234)
    return _counts(entries[:count.value], known)


def snapshot(path, *, known=None):
    """An unavailable or empty observation says nothing about exclusive access."""
    try:
        return _query(path, known)
    except (OSError, AttributeError, ValueError, c.ArgumentError):
        return dict(state="unknown")


def _observe(paths, role, origin, known):
    start = time.monotonic()
    observation = snapshot(paths[role], known=known)
    return dict(fileRole=role, startedMs=round((start - origin) * 1000),
                endedMs=round((time.monotonic() - origin) * 1000), **observation)


def idle(paths, known):
    """Separate pre-launch control with its own origin."""
    return _observe(paths, "executable", time.monotonic(), known)


def follow_during(paths, gate, origin, known, follow):
    """Sample the first and a later ongoing denial off the polling thread."""
    tasks = {}
    with ThreadPoolExecutor(max_workers=1) as pool:
        def denied(role, at):
            previous = tasks.setdefault(role, [])
            if not previous or (len(previous) == 1 and at >= previous[0][0] + 1000
                                and previous[0][1].done()):
                previous.append((at, pool.submit(_observe, paths, role, origin, known)))

        rows = follow(paths, gate, origin, denied=denied)
    observations = []
    for row in rows:
        for at, task in tasks.get(row["fileRole"], []):
            sample = task.result()
            again = next((ms for ms, code in zip(row["samplesMs"], row["codes"])
                          if code == 32 and ms > sample["endedMs"]), None)
            # A later success, changed code or delayed query cannot confirm
            # the denial persisted. Even two denials do not identify a holder.
            bracketed = at <= sample["startedMs"] <= sample["endedMs"] and again is not None
            observations.append(dict(**sample, deniedMs=at, deniedAgainMs=again, bracketed=bracketed))
    return rows, observations


def control_comparison(idle, samples, after):
    """Compare anonymous counts only. The pre-launch clock has another origin."""
    def observed(row):
        return (row.get("state") == "observed" and row.get("fileRole") == "executable"
                and isinstance(row.get("categories"), dict))
    if not observed(idle) or not observed(after):
        return "unknown"
    free = after.get("firstFreeMs")
    if free is None or free > after["startedMs"]:
        return "unknown"
    during = [s["categories"] for s in samples if observed(s) and s.get("bracketed")
              and s.get("deniedAgainMs") is not None
              and s["deniedMs"] <= s["startedMs"] <= s["endedMs"] < s["deniedAgainMs"] < free]
    if not during:
        return "unknown"
    baseline = idle["categories"]
    if after["categories"] != baseline:
        return "different after release"
    if any(counts != baseline for counts in during):
        return "returned to idle counts"
    return "unchanged counts" if baseline else "no users reported"


def after_conflict(paths, gate, origin, known=None):
    """Inspect only files still busy at the deadline. Leave results unchanged."""
    return [_observe(paths, row["fileRole"], origin, known) for row in gate
            if row["result"] == "still-busy" and row["codes"][-1] in (32, 33)]


def after_release(paths, initial, followup, origin, known=None):
    """Compare aggregate counts only after a successful delayed read."""
    previous = {item["fileRole"]: item for item in initial}
    result = []
    for row in followup:
        role = row["fileRole"]
        if role not in previous or row["result"] != "available" or row["codes"][-1] != 0:
            continue
        before = previous[role]
        after = _observe(paths, role, origin, known)
        first_free = row["samplesMs"][-1]
        # A slow first query can overlap the successful read. Categorize
        # that result as unknown, even if both queries returned a list.
        comparison = "unknown"
        if (before["state"] == after["state"] == "observed"
                and before["endedMs"] < first_free <= after["startedMs"]):
            comparison = "same" if before["categories"] == after["categories"] else "changed"
        if known is not None:
            # A denial on each side of the first query gives stronger
            # evidence than a single read followed by an unobserved gap.
            denied_again = next((ms for ms, code in zip(row["samplesMs"], row["codes"])
                                 if code == 32 and ms > before["endedMs"]), None)
            outcome = "unknown"
            if (comparison != "unknown" and denied_again is not None
                    and all("matches" in r and not r["matches"]["uncertain"] for r in (before, after))):
                outcome = "same" if before["matches"] == after["matches"] else "changed"
            after.update(deniedAgainMs=denied_again, matchComparison=outcome)
        result.append(dict(firstFreeMs=first_free, comparison=comparison, **after))
    return result
