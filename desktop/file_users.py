"""Aggregate Windows Restart Manager observations for disposable CI files only."""

import ctypes as c
from pathlib import Path
import time


# Windows SDK RestartManager.h, RM_PROCESS_INFO. Keep the two UTF-16 buffers
# opaque. No application name, PID, service name or process timestamp leaves
# the query. "fixture" only identifies the known reader in the guard fixture.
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


def _query(path, fixture_pid):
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
    users = {}
    for i in range(count.value):
        row = entries[i]
        category = "fixture" if row.pid == fixture_pid else _TYPES.get(row.app_type, "other")
        users[category] = users.get(category, 0) + 1
    return dict(state="observed", categories=users)


def snapshot(path, *, fixture_pid=None):
    """An unavailable or empty observation says nothing about exclusive access."""
    try:
        return _query(path, fixture_pid)
    except (OSError, AttributeError, ValueError, c.ArgumentError):
        return dict(state="unknown")


def _observe(paths, role, origin):
    start = time.monotonic()
    observation = snapshot(paths[role])
    return dict(fileRole=role, startedMs=round((start - origin) * 1000),
                endedMs=round((time.monotonic() - origin) * 1000), **observation)


def after_conflict(paths, gate, origin):
    """Inspect only files still busy at the deadline. Leave results unchanged."""
    return [_observe(paths, row["fileRole"], origin) for row in gate
            if row["result"] == "still-busy" and row["codes"][-1] in (32, 33)]


def after_release(paths, initial, followup, origin):
    """Compare aggregate counts only after a successful delayed read."""
    previous = {item["fileRole"]: item for item in initial}
    result = []
    for row in followup:
        role = row["fileRole"]
        if role not in previous or row["result"] != "available" or row["codes"][-1] != 0:
            continue
        before = previous[role]
        after = _observe(paths, role, origin)
        first_free = row["samplesMs"][-1]
        # A slow first query can overlap the successful read. Categorize
        # that result as unknown, even if both queries returned a list.
        comparison = "unknown"
        if (before["state"] == after["state"] == "observed"
                and before["endedMs"] < first_free <= after["startedMs"]):
            comparison = "same" if before["categories"] == after["categories"] else "changed"
        result.append(dict(firstFreeMs=first_free, comparison=comparison, **after))
    return result
