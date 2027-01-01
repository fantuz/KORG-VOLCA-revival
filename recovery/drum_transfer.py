"""Inventory a partial Drum community transfer on paper. No device or file access."""

from dataclasses import dataclass

# The namespaces are intentionally disjoint. A saved bank alone cannot
# account for edits held only in memory, including a selected part.
KITS = tuple(f"kit-{n:02}" for n in range(1, 17))
PROGRAMS = tuple(f"program-{n:02}" for n in range(1, 17))
SCOPES = {
    "CPRT": ("selected-timbre",),
    "CKIT": ("current-kit",),
    "CPRG": ("current-program",),
    "CALL": ("current-kit", "current-program"),
    "MKIT": KITS,
    "MPRG": PROGRAMS,
    "MALL": KITS + PROGRAMS,
}


@dataclass(frozen=True)
class Exposure:
    earlier: tuple[str, ...]
    stopped_at: str | None
    unreached: tuple[str, ...]


def assess(scope, stopped_at):
    """Model an explicitly reported item error, or a confirmed end of transfer."""
    if scope not in SCOPES:
        raise ValueError("Unknown transfer scope")
    items = SCOPES[scope]
    if stopped_at is None:
        return Exposure(items, None, ())
    if stopped_at not in items:
        raise ValueError("No item evidence for this scope")
    index = items.index(stopped_at)
    return Exposure(items[:index], stopped_at, items[index + 1:])


if __name__ == "__main__":
    for kind, order in SCOPES.items():
        print(f"{kind} · {len(order)} item(s) · {order[0]} to {order[-1]}")
    print("Illustration only · first saved program failed")
    print(assess("MALL", "program-01"))
