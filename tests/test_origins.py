import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from analysis.sample import sample_cases
from serve import outside, payload, scope_allowed


class ReleaseGate(unittest.TestCase):
    def test_deadline(self):
        self.assertTrue(
            scope_allowed(datetime(2027, 2, 3, 22, 59, 59, tzinfo=timezone.utc))
        )
        self.assertFalse(
            scope_allowed(datetime(2027, 2, 3, 23, 0, tzinfo=timezone.utc))
        )
        with self.assertRaises(ValueError):
            outside("web/study.json")

    def test_withdrawal(self):
        from unittest.mock import patch

        with (
            TemporaryDirectory() as tmp,
            patch("serve.scope_allowed", return_value=True),
        ):
            case = Path(tmp) / "example.json"
            case.write_bytes(b"first")
            self.assertEqual(payload(case, b"fallback"), b"first")
            case.with_suffix(".stop").touch()
            self.assertEqual(payload(case, b"fallback"), b"fallback")
        self.assertEqual(payload(None, b"fixture"), b"fixture")


from analysis.reader import position


class Recording(unittest.TestCase):
    def test_join_and_boundary(self):
        event = {
            "game_id": "1",
            "player_id": "p",
            "occurred_at": "2026-01-01T00:00:00Z",
            "ability": "glow",
            "quality": "ok",
            "interpolated": {"position": {"x": 50, "y": 100}},
        }
        bounds = {"min": {"x": 0, "y": 0}, "max": {"x": 100, "y": 100}}

        def pos(s):
            return position(s, "1", "p", 1767225600000, "glow", bounds)

        self.assertEqual(pos(event), ([0.5, 1], "ok"))
        self.assertEqual(pos(None)[1], "unmatched")
        self.assertEqual(pos({**event, "player_id": "q"})[1], "join conflict")
        self.assertEqual(pos({**event, "quality": "gap_exceeded"})[1], "poor position")
        event["interpolated"]["position"]["y"] = 100.01
        self.assertEqual(pos(event)[1], "out of bounds")


from analysis.origins import axis, collect_cases, grid, sensitive


class Locations(unittest.TestCase):
    def test_edges(self):
        self.assertEqual([axis(v) for v in (0, 1 / 12, 1)], [0, 1, 11])
        self.assertEqual(axis(0, 0.5), -1)
        with self.assertRaises(ValueError):
            axis(-0.0001)
        self.assertEqual(sum(grid([(0, 0), (1, 1), (0.5, 0.5)], 0.5, 0.5).values()), 3)

    def test_all_interpretations(self):
        equal = [(x / 12, y / 12) for x in (4.25, 4.75) for y in (8.25, 8.75)]
        checks, lost, unstable = sensitive(equal, equal, (4, 8))
        self.assertEqual(len(checks), 9)
        self.assertFalse(lost or unstable)
        self.assertTrue(all(c["sign"] == 0 for c in checks))
        checks, lost, unstable = sensitive(equal, [], (4, 8))
        self.assertIsNone(unstable)
        self.assertTrue(all(c["sign"] is None for c in checks))
        checks, lost, unstable = sensitive(equal + [(0.05, 0.05)], equal, (4, 8))
        self.assertTrue(all(c["sign"] < 0 for c in checks))
        self.assertFalse(unstable)

    def test_dropped_lead(self):
        checks, lost, unstable = sensitive(
            [(0.35, 0.7)] * 5, [(0.02, 0.03)] * 5, (4, 8)
        )
        self.assertTrue(unstable and lost)

    def test_samples(self):
        original = sample_cases()
        self.assertEqual([c["map"] for c in original[:3]], ["Granary", "Pavilion", "Harbor"])
        for c in original[:3]:
            self.assertEqual(c["recorded"], 29)
            self.assertEqual(sum(q[2] for q in c["data"]), 27)
            self.assertEqual(c["peerN"], 75)
            self.assertGreaterEqual(c["alternatives"], 2)

    def test_contrasting_decisions(self):
        stable, sparse = sample_cases()[3:]
        self.assertEqual((stable["map"], stable["n"], stable["peerN"]), ("Orchard", 20, 45))
        self.assertTrue(stable["robust"])
        self.assertTrue(all(c["first"] and c["sign"] == 1 for c in stable["checks"]))
        self.assertEqual((sparse["map"], sparse["n"], sparse["peerN"]), ("Quarry", 5, 0))
        self.assertEqual(sparse["alternatives"], 0)
        self.assertFalse(sparse["robust"])
        self.assertIsNone(sparse["sensitive"])

    def test_no_promotion(self):
        rows = []
        for side in (0, 1):
            for i in range(8):
                loc = [0.2, 0.2] if i < 4 else [0.75, 0.75]
                row = {
                    "team": str(side),
                    "agent": "Echo",
                    "ability": "a",
                    "ms": 9000,
                    "quality": "ok",
                    "origin": loc,
                }
                uses = [row]
                if i == 1:
                    uses.append(
                        {**row, "quality": "unmatched", "origin": None, "ms": 8800}
                    )
                rows.append(
                    {
                        "sid": str(i),
                        "map": "Example",
                        "patch": "1",
                        "circuit": "GC",
                        "rate": 1,
                        "date": "2026-01-01",
                        "teams": [
                            {
                                "id": str(side),
                                "name": "Cloud9" if not side else "Other",
                                "agents": ["Echo"],
                                "side": "attacker",
                                "roster": ["p"],
                            }
                        ],
                        "uses": uses,
                    }
                )
        card = collect_cases(rows)[0]
        self.assertEqual(
            (card["recorded"], card["n"], card["excluded"]), (8, 7, {"unmatched": 1})
        )
        # Narrowing the period or map can remove all peers or all alternatives.
        # The coach must still see the observation and its limits.
        alone = collect_cases(rows[:8])[0]
        self.assertIsNone(alone["sensitive"])
        self.assertEqual(alone["opponent"]["n"], 0)
        self.assertFalse(alone["robust"])
        self.assertTrue(all(check["sign"] is None for check in alone["checks"]))
        concentrated = collect_cases(rows[:4] + rows[8:])[0]
        self.assertEqual(concentrated["alternatives"], 0)
        self.assertEqual(concentrated["n"], 3)
        self.assertGreater(concentrated["peerN"], 0)

    def test_sign_change_without_a_lost_lead(self):
        home = [(x / 12, y / 12) for x in (4.25, 4.75) for y in (8.25, 8.75)]
        peers = [home[-1]] * 4 + [(0, 0)]
        checks, lost, unstable = sensitive(home, peers, (4, 8))
        self.assertFalse(lost)
        self.assertTrue(unstable)
        self.assertEqual(checks[0]["sign"], 1)
        self.assertIn(-1, {r["sign"] for r in checks})

    def test_coverage_thresholds_and_roster_separation(self):
        def card(home=20, peers=40, series=3, teams=3, home_missing=5, away_missing=10):
            rows = []
            for own, good, missing in ((True, home, home_missing), (False, peers, away_missing)):
                for i in range(good + missing):
                    name = "Cloud9 practice" if own else str(i % teams)
                    x = (3.25, 3.75)[i % 2] if own else 8.5
                    y = (4.25, 4.75)[(i // 2) % 2] if own else 8.5
                    rows.append(dict(
                        date="2026-05-01", sid=str(i % series), circuit="GC", map="Demo",
                        patch="Practice", rate=5,
                        teams=[dict(id=name, name=name, agents=["A"], roster=list("ABCDE"), side="defender")],
                        uses=[dict(team=name, agent="A", ability="ping", ms=19999,
                                   quality="ok" if i < good else "poor position", origin=[x/12, y/12])],
                    ))
            # Neither another roster nor a cast exactly at 20s may raise the count.
            alt = {**rows[0]["teams"][0], "roster": list("FGHIJ")}
            rows.append({**rows[0], "teams": [alt]})
            rows.append({**rows[0], "uses": [{**rows[0]["uses"][0], "ms": 20000}]})
            cases = collect_cases(rows)
            self.assertEqual(len(cases), 2)
            self.assertEqual(cases[0]["n"], home)
            self.assertEqual(cases[0]["recorded"], home + home_missing)
            self.assertEqual(cases[1]["n"], 1)
            self.assertEqual([c["rosterNumber"] for c in cases], [1, 2])
            self.assertTrue(all("roster" not in c for c in cases))
            self.assertEqual(
                {c["n"]: c["rosterNumber"] for c in collect_cases(reversed(rows))},
                {home: 1, 1: 2},
            )
            return cases[0]
        self.assertTrue(card()["robust"])
        for change in (dict(home=19), dict(peers=39), dict(series=2), dict(teams=2),
                       dict(home_missing=6), dict(away_missing=11)):
            with self.subTest(change=change):
                self.assertFalse(card(**change)["robust"])
