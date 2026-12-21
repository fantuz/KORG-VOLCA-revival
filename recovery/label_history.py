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


def _missing_intervals(numbers):
    return [[a+1, b-1] for a, b in zip(numbers, numbers[1:]) if b > a+1]


def compare_chain(sessions, histories, result, numbers=None):
    """Audit adjacent decisions and retain every exclusion, even across forks."""
    count = len(histories)
    if not 2 <= count <= 32:
        raise ValueError("Supply 2 to 32 retained histories")
    if numbers is not None and (len(numbers) != count or
            any(type(n) is not int or not 1 <= n <= 2147483647 for n in numbers) or
            any(a >= b for a, b in zip(numbers, numbers[1:]))):
        raise ValueError("Use one increasing review number per history")
    missing = _missing_intervals(numbers or [])
    transitions, returns, timelines = [], [], []
    excluded = {board: set() for board in board_records.BOARDS}
    conflict = bool(missing)
    for i, (old, new) in enumerate(zip(histories, histories[1:]), 1):
        pair = deepcopy(result)
        compare_histories(sessions, old, new, pair)
        diff = pair["history_comparison"]
        prior = diff.pop("previous")
        current = diff.pop("candidate")
        if i == 1:
            timelines.append(prior)
        timelines.append(current)
        transitions.append(dict(earlier=i, later=i+1, **diff))
        conflict |= pair["status"] == "conflicts"
        for board in board_records.BOARDS:
            excluded[board].update(pair["source_index"]["excluded"][board])

    # Match a withdrawal by its content and predecessor, never just a reused
    # reference. Number changes in unrelated sessions must not hide a return.
    seen = {}
    for i, ledger in enumerate(histories, 1):
        events = ledger["events"]
        for n, event in enumerate(events, 1):
            if event["alias"] is not None:
                continue
            prev = event["previous"]
            key = (event["session"], event["board"], event["evidence"],
                   events[prev-1]["evidence"] if prev else None)
            if key in seen and seen[key][0] < i-1:
                returns.append(dict(last_seen=seen[key], returned=[i, n]))
            seen[key] = [i, n]

    apply(sessions, histories[-1], result)
    result["history_chain"] = dict(review_numbers=numbers, missing_intervals=missing,
                                   transitions=transitions, histories=timelines,
                                   returned_withdrawals=returns)
    for board, ids in excluded.items():
        result["source_index"]["excluded"][board] = sorted(ids)
    if conflict:
        result["status"] = "conflicts"


def _uncovered(numbers, first, last):
    # Two sentinels include empty endpoints without expanding a sparse range.
    return _missing_intervals([first - 1, *numbers, last + 1])


def _register(sessions, register, result):
    declared = type(register) is dict and register.get("format") == "revival-review-register/2"
    if declared:
        board_records._bind(register, dict(format="revival-review-register/2", coverage=[], reviews=[]),
                            ("coverage", "reviews"))
        bounds = register["coverage"]
        if (type(bounds) is not list or len(bounds) != 2
                or any(type(n) is not int or not 1 <= n <= 2147483647 for n in bounds)
                or bounds[0] > bounds[1]):
            raise ValueError("Expected inclusive first and last review numbers")
    else:
        board_records._bind(register, dict(format="revival-review-register/1", reviews=[]), ("reviews",))
    rows = register["reviews"]
    if type(rows) is not list or not (1 if declared else 2) <= len(rows) <= 32:
        raise ValueError("Expected up to 32 reviews, at least two without declared coverage")
    references = set()
    for row in rows:
        if (type(row) is not dict or set(row) != {"number", "reference", "history"}
                or not acquisitions._reference(row["reference"]) or row["reference"] in references):
            raise ValueError("Expected a distinct private reference for each review")
        references.add(row["reference"])
    # Both comparisons must start from the original exclusions and status.
    branch = dict(status=result["status"], source_index=deepcopy(result["source_index"]))
    numbers = [row["number"] for row in rows]
    if declared and any(type(n) is not int or not bounds[0] <= n <= bounds[1] for n in numbers):
        raise ValueError("A review falls outside the declared coverage")
    if len(rows) == 1:
        # A single retained review still binds the inventory to the sessions.
        apply(sessions, rows[0]["history"], branch)
        history = branch.get("label_history", dict(events=[], cross_controller=[]))
        branch["history_chain"] = dict(review_numbers=numbers, transitions=[], histories=[history],
                                       returned_withdrawals=[])
    else:
        compare_chain(sessions, [row["history"] for row in rows], branch, numbers)
    if not declared:
        bounds = [numbers[0], numbers[-1]]
    missing = _uncovered(numbers, *bounds)
    branch["history_chain"].update(coverage=bounds.copy(), declared=declared, missing_intervals=missing)
    if missing:
        branch["status"] = "conflicts"
    return {row["number"]: row for row in rows}, branch


def compare_registers(sessions, registers, result):
    """Use shared review references to distinguish renumbering from repeated decisions."""
    if type(registers) not in (list, tuple) or len(registers) != 2:
        raise ValueError("Supply two review registers")
    first, left = _register(sessions, registers[0], result)
    second, right = _register(sessions, registers[1], result)
    a_span, b_span = (side["history_chain"]["coverage"] for side in (left, right))
    low, high = max(a_span[0], b_span[0]), min(a_span[1], b_span[1])
    if low > high:
        raise ValueError("The review numbers must overlap")

    # Compare only recorded numbers. A sparse register can span billions.
    covered = sorted(n for n in first.keys() | second.keys() if low <= n <= high)
    matched, competing, relabeled = [], [], []
    for n in covered:
        if n not in first or n not in second:
            continue
        a, b = first[n], second[n]
        if a == b:
            matched.append(n)
        else:
            competing.append(dict(number=n, changed_reference=a["reference"] != b["reference"],
                                  changed_history=a["history"] != b["history"]))

    # Search both entire registers for a moved review, including one moved
    # outside the shared range. Equal histories alone do not identify it.
    by_reference = {row["reference"]: row for row in second.values()}
    for n, a in first.items():
        b = by_reference.get(a["reference"])
        if b is not None and b["number"] != n:
            relabeled.append(dict(first=n, second=b["number"], changed_history=a["history"] != b["history"]))

    report = dict(overlap=[low, high], matched=matched, competing=competing, relabeled=relabeled,
                  missing_from_first=[n for n in covered if n not in first],
                  missing_from_second=[n for n in covered if n not in second],
                  missing_from_both=_uncovered(covered, low, high),
                  first=left["history_chain"], second=right["history_chain"])
    result["register_comparison"] = report
    for board in board_records.BOARDS:
        excluded = set(left["source_index"]["excluded"][board]) | set(right["source_index"]["excluded"][board])
        result["source_index"]["excluded"][board] = sorted(excluded)
    # Each missing number inside the overlap is also a gap in at least one
    # chain. Keep conflicts outside the overlap and earlier forks as well.
    states = (left["status"], right["status"])
    if competing or relabeled or "conflicts" in states:
        result["status"] = "conflicts"
    elif "gaps" in states:
        result["status"] = "gaps"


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
