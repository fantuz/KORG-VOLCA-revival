"""Review later label statements without rewriting a Bass or Keys session."""

from copy import deepcopy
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


def compare_histories(sessions, previous, candidate, result):
    """Check for a strict continuation, without assigning trust to either copy."""
    prior = deepcopy(result)
    apply(sessions, previous, prior)
    apply(sessions, candidate, result)
    old, new = previous["events"], candidate["events"]
    prefix = 0
    for left, right in zip(old, new):
        if left != right:
            break
        prefix += 1

    # Event numbers are local to a list. Compare the actual predecessor
    # references so a deleted event on another board cannot hide a fork.
    def index(events):
        return {e["evidence"]: (n, e["session"], e["board"], e["alias"],
                                events[e["previous"]-1]["evidence"] if e["previous"] else None)
                for n, e in enumerate(events, 1)}

    before, after = index(old), index(new)
    retained = [key for key in before if key in after]
    changed = [[before[k][0], after[k][0]] for k in retained if before[k][1:] != after[k][1:]]
    removed = [v[0] for k, v in before.items() if k not in after]
    added = [v[0] for k, v in after.items() if k not in before]
    reordered = retained != [key for key in after if key in before]
    if prefix == len(old):
        state = "extended" if added else "identical"
    elif changed or added:
        state = "diverged"
    else:
        state = "reordered" if reordered else "omitted"

    result["history_comparison"] = dict(
        state=state, common_prefix=prefix, removed=removed, added=added,
        changed=changed, reordered=reordered,
        previous=prior.get("label_history", dict(events=[], cross_controller=[])),
        candidate=result.get("label_history", dict(events=[], cross_controller=[])))
    if prefix != len(old):
        result["status"] = "conflicts"
        # Do not reinstate a withdrawn source, even if the new list is empty.
        # Preserve exclusions from both independently validated histories.
        for board in board_records.BOARDS:
            excluded = result["source_index"]["excluded"]
            excluded[board] = sorted(set(excluded[board]) | set(prior["source_index"]["excluded"][board]))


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
