"""Pattern-relative positions and musical conditions, independent of the clock source."""

from dataclasses import dataclass
from enum import Enum
from bisect import bisect_right


STEPS = tuple(range(1, 17))


def check_step(step):
    if type(step) is not int or step not in STEPS:
        raise ValueError("Select an integer step from 1 to 16")


def ordered_steps(active_steps):
    steps = tuple(active_steps)
    for step in steps:
        check_step(step)
    if not steps or len(set(steps)) != len(steps):
        raise ValueError("Select one or more distinct active steps")
    return tuple(sorted(steps))


class Condition(Enum):
    ALWAYS = "always"
    ODD = "odd"
    EVEN = "even"
    FOURTH = "fourth"

    def allows(self, pass_number):
        if type(pass_number) is not int or pass_number < 1:
            raise ValueError("Pass numbers start at one")
        if self is Condition.ALWAYS:
            return True
        if self is Condition.FOURTH:
            return pass_number % 4 == 0
        return pass_number % 2 == (1 if self is Condition.ODD else 0)


@dataclass(frozen=True)
class Position:
    index: int        # zero-based clock position including active rests
    pass_number: int  # complete loops plus one
    step: int         # printed pad number


class Transport:
    """Each advance consumes one active position. Stop freezes the next one."""

    def __init__(self, active_steps=STEPS):
        self._running = False
        self.load(active_steps)

    def load(self, active_steps=STEPS):
        """Select a new pattern at its first position, retaining run/stop state."""
        self._steps = ordered_steps(active_steps)
        self.seek(0)

    def start(self):
        self.seek(0)
        self._running = True

    def stop(self):
        self._running = False

    def resume(self):
        self._running = True

    def seek(self, index):
        """Set the next active position without changing run/stop state."""
        if type(index) is not int or index < 0:
            raise ValueError("Expected a nonnegative active position")
        self._index = index
        self._loop, self._slot = divmod(index, len(self._steps))
        self._last = None

    def edit_active(self, active_steps):
        """At the next boundary, follow the last played pad in the new mask."""
        self._steps = ordered_steps(active_steps)
        if self._last is None:
            self.seek(self._index)
            return
        self._slot = bisect_right(self._steps, self._last.step)
        self._loop = self._last.pass_number - 1
        if self._slot == len(self._steps):
            self._slot = 0
            self._loop += 1

    def advance(self):
        if not self._running:
            return None
        self._last = Position(self._index, self._loop + 1, self._steps[self._slot])
        self._index += 1
        self._slot += 1
        if self._slot == len(self._steps):
            self._slot = 0
            self._loop += 1
        return self._last
