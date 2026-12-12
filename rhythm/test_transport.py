import unittest

from .transport import Condition, Position, Transport


class TransportTests(unittest.TestCase):
    def test_repeat_conditions(self):
        expected = {
            Condition.ALWAYS: [1, 2, 3, 4, 5, 6, 7, 8],
            Condition.ODD: [1, 3, 5, 7],
            Condition.EVEN: [2, 4, 6, 8],
            Condition.FOURTH: [4, 8],
        }
        for condition, passes in expected.items():
            self.assertEqual([p for p in range(1, 9) if condition.allows(p)], passes)

    def test_all_loop_lengths_and_transport(self):
        for length in range(1, 17):
            active = list(range(17 - length, 17))
            t = Transport(reversed(active))
            self.assertIsNone(t.advance())
            t.start()
            for index in range(8 * length):
                if index % 3 == 0:
                    t.stop()
                    self.assertIsNone(t.advance())
                    t.resume()
                self.assertEqual(t.advance(),
                                 Position(index, 1 + index // length, active[index % length]))
            t.start()
            self.assertEqual(t.advance(), Position(0, 1, active[0]))

    def test_load_keeps_run_state_and_resets_position(self):
        t = Transport()
        t.start()
        t.advance()
        t.load([8])
        self.assertEqual(t.advance(), Position(0, 1, 8))
        t.stop()
        t.load([1, 9])
        self.assertIsNone(t.advance())
        t.resume()
        self.assertEqual(t.advance(), Position(0, 1, 1))

    def test_sparse_masks_wrap_at_the_last_active_step(self):
        for first in range(1, 17):
            for last in range(first, 17):
                middle = (first + last) // 2
                steps = sorted({first, middle, last})
                t = Transport(steps)
                t.start()
                for n in range(1, 6):
                    for step in steps:
                        pos = t.advance()
                        self.assertEqual((pos.pass_number, pos.step), (n, step))
                    t.stop()
                    t.resume()

    def test_reject_bad_input(self):
        t = Transport()
        for bad in ([], [1, 1], [True], [17], [0], [1.0]):
            with self.assertRaises(ValueError):
                t.load(bad)
        for bad in (0, True, 1.0):
            with self.assertRaises(ValueError):
                Condition.ALWAYS.allows(bad)
