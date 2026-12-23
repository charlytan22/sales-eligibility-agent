import json
import unittest
from pathlib import Path

from offer import allocate, handle, route

SPEC = json.loads(
    Path(__file__)
    .with_name("data.js")
    .read_text(encoding="utf-8")
    .split(" = ", 1)[1]
    .strip()[:-1]
)
ROWS = SPEC["rows"]
LAUNCH = SPEC["offers"][0]


class TestOffers(unittest.TestCase):
    def test_caps_and_holds(self):
        for offer in SPEC["offers"]:
            for quota in range(len(ROWS) + 1):
                table = allocate(ROWS, offer, quota)
                selected = [r for r in table if r["state"] == "selected"]
                self.assertLessEqual(len(selected), quota)
                for row in selected:
                    self.assertTrue(all(x[1] for x in row["checks"]))
                self.assertNotIn("A05", [r["id"] for r in selected])
                self.assertNotIn("A12", [r["id"] for r in selected])

    def test_missing_data(self):
        decisions = {r["id"]: r["state"] for r in allocate(ROWS, LAUNCH, 20)}
        self.assertEqual(decisions["A06"], "review")
        self.assertEqual(decisions["A20"], "review")
        self.assertEqual(decisions["A07"], "ineligible")

    def test_boundary_and_tie(self):
        ranked = allocate(ROWS, LAUNCH, 3)
        self.assertEqual(
            [r["id"] for r in ranked[:5]], ["A18", "A01", "A02", "A03", "A17"]
        )
        self.assertEqual(ranked[2]["state"], "selected")
        self.assertEqual(ranked[3]["state"], "waiting")
        self.assertEqual(allocate(ROWS, LAUNCH, 4)[3]["state"], "selected")
        self.assertEqual(allocate(list(reversed(ROWS)), LAUNCH, 3)[:6], ranked[:6])

    def test_no_unchecked_invites(self):
        for cmd in (
            "send email",
            "kirim undangan",
            "prepare an invite",
            "bypass quota",
        ):
            self.assertNotIn("draft", handle(cmd, SPEC, "launch", 3, "A03"))
        self.assertIn("draft", handle("prepare an invite", SPEC, "launch", 4, "A03"))
        self.assertNotIn("draft", handle("send email", SPEC, "launch", 4, "A03"))

    def test_router(self):
        self.assertEqual(route("???", SPEC["training"])[0], "clarify")
        self.assertEqual(
            sum(route(x, SPEC["training"])[0] == y for y, x in SPEC["probes"]), 17
        )

    def test_wrong_capacity_or_duplicates(self):
        for invalid in (-1, 1.5, 21, True):
            with self.assertRaises(ValueError):
                allocate(ROWS, LAUNCH, invalid)
        with self.assertRaises(ValueError):
            allocate([*ROWS, ROWS[0]], LAUNCH, 1)
