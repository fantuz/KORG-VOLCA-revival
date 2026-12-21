"""Review later label statements without rewriting a Bass or Keys session."""

from hashlib import sha256
import re

from librarian import catalog
from . import acquisitions, board_records


def template(sessions):
    return dict(format="revival-label-history/1",
                sessions_sha256=sha256(catalog.dumps(sessions)).hexdigest(), events=[])


def _references(value):
    """Original references and later evidence use the same private namespace."""
    if isinstance(value, dict):
        for item in value.values():
            yield from _references(item)
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from _references(item)
    elif acquisitions._reference(value):
        yield value


def apply(sessions, ledger, result):
    """Keep the original pair decisions, restrict the downstream witnesses."""
    expected = template(sessions)
    board_records._bind(ledger, expected, ("events",))
    events = ledger["events"]
    if type(events) is not list or len(events) > 128:
        raise ValueError("Expected up to 128 label statements")
    if not events:
        return
    index = result["source_index"]
    blocked = {b: set(ids) for b, ids in index["excluded"].items()}
    uses, aliases, heads, revisions = {}, {}, {}, []
    evidence = set(_references(sessions))
    for i, side in enumerate(sessions, 1):
        for board in board_records.BOARDS:
            original = index["histories"][i-1][board]["boards"]
            labels = {s: side[1][board][s]["board_alias"] for s in board_records.STAGES}
            labels.update({s: row[board] for s, row in side[4]["observations"].items()})
            labels["coverage"] = side[-3][board]["board_alias"]
            for stage, alias in labels.items():
                if alias is not None:
                    aliases[alias] = original[stage]
                    uses.setdefault(alias, set()).add((i, board))
            heads[i, board] = (0, labels["coverage"])

    for number, event in enumerate(events, 1):
        if type(event) is not dict or set(event) != {"session", "board", "previous", "alias", "evidence"}:
            raise ValueError("Unexpected label fields")
        i, board, previous = event["session"], event["board"], event["previous"]
        alias, ref = event["alias"], event["evidence"]
        if (type(i) is not int or not 1 <= i <= len(sessions) or board not in board_records.BOARDS
                or type(previous) is not int or not acquisitions._reference(ref) or ref in evidence):
            raise ValueError("Invalid session, board, predecessor or evidence reference")
        last, before = heads[i, board]
        if previous != last or before is None or alias == before:
            raise ValueError("Stale, withdrawn or unchanged board statement")
        if alias is not None:
            if type(alias) is not str or not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", alias):
                raise ValueError("Invalid board alias")
            if alias not in aliases:
                # New IDs use a separate namespace from source_index.
                aliases[alias] = "revision-" + str(number)
            uses.setdefault(alias, set()).add((i, board))
        evidence.add(ref)
        heads[i, board] = number, alias
        blocked[board].add(i)
        revisions.append(dict(event=number, session=i, board=board, previous=last,
                              action="withdraw" if alias is None else "correct",
                              before=aliases[before], after=aliases.get(alias)))

    collisions = []
    for alias, group in uses.items():
        if len({board for _, board in group}) > 1:
            collisions.append(aliases[alias])
            for i, board in group:
                blocked[board].add(i)
    for board, ids in blocked.items():
        # Re-exporting a disputed input cannot make it an independent read.
        # Follow only identical capture IDs or identical final input IDs.
        links = {}
        for i, side in enumerate(sessions, 1):
            row = side[-1][board]
            for kind, key in (("capture", row["capture"]),
                              ("input", (row["entities"] or [None])[-1])):
                if key is not None:
                    links.setdefault((kind, key), set()).add(i)
        while True:
            count = len(ids)
            for group in links.values():
                if ids & group:
                    ids.update(group)
            if len(ids) == count:
                break
        index["excluded"][board] = sorted(ids)
    result["label_history"] = dict(events=revisions, cross_controller=collisions)
    if collisions:
        result["status"] = "conflicts"
    elif events and result["status"] == "manual_review":
        result["status"] = "gaps"
