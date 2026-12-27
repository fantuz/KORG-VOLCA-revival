"""Replay Windows sharing conflicts from Studio 2.29 and 2.33 with no installed files."""

import json
from pathlib import Path
import unittest
from unittest.mock import patch

from . import file_users, guard


class ExitConflictTests(unittest.TestCase):
    def test_post_release_samples_do_not_reopen_the_gate(self):
        gate = dict(fileRole="executable", result="still-busy", codes=[32], samplesMs=[2000])
        for codes, verdict in [([0, 0, 0], "three clear reads"), ([32], "busy again"),
                               ([0, 33], "busy again"), ([0, 0, 5], "unknown"), ([OSError()], "unknown")]:
            with (patch.object(guard, "exclusive_error", side_effect=codes),
                  patch.object(guard, "time") as clock):
                clock.monotonic.side_effect = [3.01, 3.135, 3.26]
                result = guard.release_samples("PRIVATE", "executable", 0)
            self.assertEqual(result["result"], verdict)
            self.assertEqual(result["samplesMs"], [3010, 3135, 3260][:len(codes)])
            self.assertEqual(clock.sleep.call_count, len(codes) - 1)
            self.assertEqual(result["codes"], [-1] if isinstance(codes[0], OSError) else codes)
            self.assertNotIn("PRIVATE", json.dumps(result))
            self.assertFalse(guard.released(gate))
            self.assertFalse(guard.released(result))

    def test_idle_and_bracketed_resource_counts_are_diagnostic_only(self):
        paths = {"executable": "PRIVATE"}
        gate = [dict(fileRole="executable", result="still-busy", codes=[32], samplesMs=[2000])]
        for final, bracketed in [(32, True), (0, False), (5, False)]:
            def follow(paths, gate, origin, *, denied):
                denied("executable", 2250)
                denied("executable", 2500)
                return [dict(fileRole="executable", codes=[32, 32, final], samplesMs=[2250, 2500, 2750])]
            with (patch.object(file_users, "snapshot", return_value=dict(state="observed", categories={})),
                  patch.object(file_users, "time") as clock):
                clock.monotonic.side_effect = [0, .01, .02, 2.27, 2.51]
                idle = file_users.idle(paths, {})
                rows, samples = file_users.follow_during(paths, gate, 0, {}, follow)
            self.assertEqual(idle["endedMs"], 20)
            self.assertEqual(len(samples), 1)
            self.assertEqual(samples[0]["bracketed"], bracketed)
            self.assertEqual(samples[0]["deniedAgainMs"], 2750 if bracketed else None)
            self.assertEqual(rows[0]["codes"][-1], final)
            self.assertNotIn("PRIVATE", json.dumps([idle, samples]))
            self.assertFalse(guard.released(gate[0]))

    def test_prelaunch_comparison_requires_same_role_and_confirmed_denials(self):
        # Pre-launch timing has its own origin, independent of the exit probes.
        idle = dict(fileRole="executable", state="observed", categories={}, startedMs=0, endedMs=4000)
        during = dict(idle, startedMs=2300, endedMs=2400, bracketed=True, deniedMs=2250, deniedAgainMs=2500)
        after = dict(idle, startedMs=3050, endedMs=3100, firstFreeMs=3000)
        compare = file_users.control_comparison
        busy = dict(during, categories={"console": 1})
        self.assertEqual(compare(idle, [during], after), "no users reported")
        self.assertEqual(compare(idle, [during, busy], after), "returned to idle counts")
        full = dict(after, categories=busy["categories"])
        self.assertEqual(compare(idle, [busy], full), "different after release")
        self.assertEqual(compare(dict(idle, categories=busy["categories"]), [busy], full), "unchanged counts")
        for changed in [dict(state="unknown"), dict(fileRole="editor"), dict(bracketed=False),
                        dict(deniedAgainMs=None), dict(deniedAgainMs=3000), dict(endedMs=2500),
                        dict(startedMs=2200), dict(categories=None)]:
            self.assertEqual(compare(idle, [dict(busy, **changed)], after), "unknown")
        self.assertEqual(compare(idle, [], after), "unknown")
        self.assertEqual(compare(idle, [busy], dict(after, startedMs=2900)), "unknown")
        self.assertEqual(compare(dict(idle, state="unknown"), [busy], after), "unknown")
        self.assertEqual(compare(idle, [busy], dict(after, fileRole="editor")), "unknown")

    def test_restart_233_sharing_conflict_and_bracketed_counts(self):
        # A console entry is a hint. Neither its category nor the process
        # count can establish what denied access to the executable.
        archive = Path(__file__).resolve().parents[1] / "workstation/installations-2.33.json"
        attempts = json.loads(archive.read_bytes())["interruptedAttempts"]
        checks = [("160479023363", "restart", 17, 6516), ("160480901816", "open", 22, 7766)]
        for job, stage, denials, first_free in checks:
            with self.subTest(stage=stage):
                case = next(row for row in attempts if row["job"] == job)
                events = [r for r in case["exitReads"] if r["stage"] == stage]
                self.replay_233(events, denials, first_free)

    def replay_233(self, events, denials, first_free):
        def single(phase):
            result, = [r for r in events if r["phase"] == phase]
            return result

        gate = [r for r in events if r["phase"] == "exit-read"]
        samples = [r for r in events if r["phase"] == "exit-resources-during"]
        idle, after = single("exit-resources-idle"), single("exit-resources-after")
        follow = single("exit-followup")
        self.assertEqual([r["fileRole"] for r in gate], list(guard.ROLES))
        self.assertEqual(gate[0]["codes"], [32] * 21)
        self.assertEqual(follow["codes"], [32] * denials + [0])
        self.assertEqual(follow["samplesMs"][-1], after["firstFreeMs"])
        self.assertEqual(after["firstFreeMs"], first_free)
        self.assertEqual(single("exit-processes")["matchingProcesses"], 0)
        self.assertEqual([idle["categories"], after["categories"]], [{}, {}])
        self.assertEqual(len(samples), 2)
        for row in samples:
            self.assertTrue(row["bracketed"])
            self.assertEqual(row["categories"], {"console": 1})
            self.assertEqual(row["matches"], dict(test=0, other=1, uncertain=0))
            for stamp in (row["deniedMs"], row["deniedAgainMs"]):
                self.assertEqual(follow["codes"][follow["samplesMs"].index(stamp)], 32)
        self.assertEqual(file_users.control_comparison(idle, samples, after), after["controlComparison"])
        self.assertEqual(after["controlComparison"], "returned to idle counts")
        self.assertEqual(file_users.control_comparison(idle, [], after), "unknown")
        self.replay(gate, follow, single("exit-resources"))

    def test_replay_previous_version_and_upgrade_retry(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/installations-2.29.json"
        attempts = json.loads(archive.read_bytes())["interruptedAttempts"]
        cases = [("reopen-only", "2.28.0", 3000), ("reopen-reader", "2.28.0", 3000),
                 ("retry", "2.29.0", 4250)]
        for stage, version, available in cases:
            with self.subTest(stage=stage):
                case = next(item for item in attempts if item["stage"] == stage)
                events = [row for row in case["exitReads"] if row["stage"] == stage]
                self.assertEqual({row["version"] for row in events}, {version})
                gate = [r for r in events if r["phase"] == "exit-read"]
                later, = [r for r in events if r["phase"] == "exit-followup"]
                observation, = [r for r in events if r["phase"] == "exit-resources"]
                count, = [r for r in events if r["phase"] == "exit-processes"]
                self.assertEqual(count["matchingProcesses"], 0)
                self.assertEqual(observation["categories"], {"console": 1})
                self.assertEqual([r["fileRole"] for r in gate], list(guard.ROLES))
                self.assertEqual(gate[0]["codes"], [32] * 21)
                samples = list(range(2250, available + 1, 250))
                self.assertEqual(later["samplesMs"], samples)
                self.assertEqual(later["codes"], [32] * (len(samples) - 1) + [0])
                self.replay(gate, later, observation)

    def replay(self, gate, later, observation):
        # Interleave the first three probes. Only the executable remains busy.
        codes = [r["codes"][0] for r in gate] + gate[0]["codes"][1:] + later["codes"]
        times = [r["samplesMs"][0] for r in gate] + gate[0]["samplesMs"][1:]
        for ms in later["samplesMs"]:
            times.extend([times[-1], ms])
        paths = {key: key for key in guard.ROLES}
        summary = {k: observation[k] for k in ("state", "categories")}
        with (patch.object(guard, "time") as clock,
              patch.object(guard, "exclusive_error", side_effect=codes) as probe,
              patch.object(file_users, "time") as query,
              patch.object(file_users, "snapshot", return_value=summary) as lookup):
            clock.monotonic.side_effect = [ms / 1000 for ms in times]
            query.monotonic.side_effect = [observation[k] / 1000 for k in ("startedMs", "endedMs")]
            initial = guard.observe_roles(paths, start=0)
            self.assertFalse(guard.released(initial[0]))
            hint, = file_users.after_conflict(paths, initial, 0)
            self.assertEqual(hint["categories"], observation["categories"])
            lookup.assert_called_once_with("executable", known=None)
            follow, = guard.follow_sharing(paths, initial, 0)
            self.assertEqual(probe.call_count, len(codes))
        # Neither the category nor the successful follow-up can reopen the gate.
        for result, record in zip([*initial, follow], [*gate, later], strict=True):
            for key in ("fileRole", "result", "samplesMs", "codes"):
                self.assertEqual(result[key], record[key])
        self.assertFalse(guard.released(initial[0]))
        self.assertTrue(all(guard.released(r, r["fileRole"]) for r in initial[1:]))

class BetweenVisitsTests(unittest.TestCase):
    def test_setup_transition_read_is_diagnostic_only(self):
        from . import setup_steps
        from types import SimpleNamespace
        app = SimpleNamespace(executable="PRIVATE")
        for code in (0, 32, 5, OSError()):
            with (patch.object(guard, "exclusive_error", side_effect=[code]) as read,
                  patch.object(setup_steps, "event") as emit,
                  patch.object(setup_steps, "time") as clock):
                clock.monotonic.return_value = 10.250
                prior = dict(stage="restart", observedMs=9812, elapsedMs=1812)
                setup_steps.observe_transition(app, "retry", prior)
                read.assert_not_called()
                setup_steps.observe_transition(app, "rollback", prior)
                read.assert_called_once_with("PRIVATE")
                self.assertEqual(app.transition["gapMs"], 438)
                self.assertEqual(app.transition["lastClearMs"], 1812)
                self.assertEqual(app.transition["beforeCode"], -1 if isinstance(code, OSError) else code)
                self.assertNotIn("PRIVATE", json.dumps(emit.call_args.kwargs))
                clock.sleep.assert_not_called()
        with (patch.object(guard, "exclusive_error", return_value=0),
              patch.object(setup_steps, "time") as clock):
            clock.monotonic.return_value = 1.0
            setup_steps.observe_transition(app, "retry", dict(prior, stage="rollback"))
            self.assertIsNone(app.transition["gapMs"])
