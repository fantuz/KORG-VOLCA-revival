"""Exercise transition log validation without Windows or an installation."""
import unittest

from . import guard, guard_fixture


def log(index, refused=False):
    records = []
    for i, role in enumerate(guard.ROLES):
        n = (guard.SHARING_ATTEMPTS if refused else 4) if i == index else 1
        records.extend(f"{guard.MARKER}{role} waiting {j} 32" for j in range(1, n))
        if i == index and refused:
            records.extend([f"{guard.MARKER}{role} refused {n} 32", guard.BUSY])
            break
        records.append(f"{guard.MARKER}{role} ready {n} 0")
    return "\n".join(records).encode()


class TransitionTests(unittest.TestCase):
    def test_all_roles(self):
        for i in range(3):
            for refused in (False, True):
                rows = guard_fixture.check_transition(log(i, refused), i, refused)
                self.assertEqual(rows[i]["codes"], [32] * 9 if refused else [32, 32, 32, 0])

    def test_reject_missing_wrong_or_unexpected_lock(self):
        for data in (b"", log(2), log(1).replace(b" 32", b" 5"), log(1, True),
                     log(1).replace(b"waiting 2 32", b"waiting 2 33"),
                     log(1) + b"\n" + guard.BUSY.encode()):
            with self.assertRaises(ValueError):
                guard_fixture.check_transition(data, 1, False)
        with self.assertRaises(ValueError):
            guard_fixture.check_transition(log(1, True).replace(guard.BUSY.encode(), b""), 1, True)
