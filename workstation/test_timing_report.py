"""Check published data, including the gaps and the release workload boundaries."""
from unittest import TestCase

from . import timing_report


class TimingReportTests(TestCase):
    def test_page_is_current(self):
        self.assertEqual(timing_report.DEST.read_text(encoding="utf8"), timing_report.render())

    def test_cross_version_and_injected_groups(self):
        rows = timing_report.summarize()
        local = [r for r in rows if r["source"] != "hosted"]
        self.assertEqual(sum(r["good"] for r in local), 96)
        self.assertEqual(sum(r["attacks"] for r in local), 576)
        delayed = [r for r in local if r["source"] == "gap"]
        self.assertEqual({r["version"] for r in delayed}, {"1.8"})
        for row in delayed:
            self.assertEqual(row["load"], "dense")
            self.assertEqual(row["restarts"], row["trials"] if row["mode"] == "balanced" else 0)

    def test_hosted_results_do_not_include_local_runs(self):
        hosted = [r for r in timing_report.summarize()
                  if r["source"] == "hosted" and r["version"] == "1.8"]
        self.assertEqual({r["app"] for r in hosted}, {"Chromium", "Desktop"})
        self.assertEqual(sum(r["good"] for r in hosted), 160)
        self.assertEqual(sum(r["steps"] for r in hosted), 2240)
        self.assertEqual(sum(r["late"] for r in hosted), 1)
        self.assertEqual(sum(r["restarts"] for r in hosted), 0)
