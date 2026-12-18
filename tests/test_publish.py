"""Synthetic public-data publishing tests."""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from analysis.publish import build_public, write_public


ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DATA = ROOT / "public-data"
BOUNDS = {"min": {"x": 0, "y": 0}, "max": {"x": 1000, "y": 1000}}
CALLOUTS = {
    "maps": {
        "haven": {
            "callouts": [
                {"region": "Main", "super": "A", "x": 200, "y": 200},
                {"region": "Site", "super": "B", "x": 800, "y": 800},
            ]
        }
    }
}


def synthetic_data():
    rounds = []
    facts = {}
    for index in range(12):
        sid = f"series-{index // 6 + 1}"
        gid = f"game-{index // 6 + 1}"
        rid = f"round-{index + 1}"
        rounds.append(
            {
                "sid": sid,
                "gid": gid,
                "rid": rid,
                "round": index % 6 + 1,
                "number": 1,
                "date": f"2026-01-{index + 1:02d}",
                "map": "haven",
                "circuit": "VCT",
                "patch": "patch-1",
                "teams": [
                    {
                        "id": "cloud9",
                        "name": "Cloud9 GC",
                        "side": "attacker",
                        "agents": ["viper"],
                    },
                    {
                        "id": "other",
                        "name": "Other Team",
                        "side": "defender",
                        "agents": ["jett"],
                    },
                ],
                "uses": [
                    {
                        "team": team_id,
                        "agent": agent,
                        "ability": ability,
                        "ms": 1000 + offset,
                        "origin": [0.2, 0.2],
                        "quality": "ok",
                    }
                    for team_id, agent, abilities in (
                        ("cloud9", "viper", ("poison-cloud", "toxic-screen", "snake-bite")),
                        ("other", "jett", ("cloudburst", "updraft", "tailwind")),
                    )
                    for offset, ability in enumerate(abilities)
                ],
            }
        )
        facts[(sid, gid, rid)] = {
            "bounds": BOUNDS,
            "kills": [
                {
                    "ms": 12000,
                    "kteam": "cloud9",
                    "vteam": "other",
                    "weapon": "operator",
                    "kx": 100,
                    "ky": 200,
                    "vx": 300,
                    "vy": 400,
                }
            ],
            "plant": {"x": 500, "y": 600},
            "operators": [
                {"team": "cloud9", "player": "player-1", "agent": "viper"}
            ],
        }
    return rounds, facts


class BuildPublicTests(unittest.TestCase):
    def test_builds_maps_teams_and_cloud9_first(self):
        rounds, facts = synthetic_data()

        files = build_public(rounds, facts, CALLOUTS)
        index = files["index.json"]

        self.assertIn("index.json", files)
        self.assertIn("maps.json", files)
        self.assertIn("teams/cloud9-gc.json", files)
        self.assertEqual(index["teams"][0]["name"], "Cloud9 GC")
        self.assertEqual(index["maps"], ["haven"])
        self.assertEqual(index["counts"]["rounds"], 12)
        self.assertEqual(index["counts"]["series"], 2)
        self.assertEqual(index["counts"]["teams"], 2)
        self.assertEqual(index["counts"]["utilityCards"], 6)
        self.assertEqual(index["counts"]["operatorProfiles"], 2)
        self.assertEqual(sum(files["maps.json"]["haven"]["density"]["cells"]), 108)
        json.dumps(files, ensure_ascii=False)

    def test_colliding_team_slugs_get_circuit_suffixes(self):
        rounds = [
            {
                "sid": str(index),
                "gid": str(index),
                "rid": str(index),
                "date": "2026-01-01",
                "map": "haven",
                "circuit": circuit,
                "teams": [{"id": "one", "name": name, "side": "attacker", "agents": []}],
                "uses": [],
            }
            for index, (name, circuit) in enumerate(
                (("Team X", "VCT"), ("Team-X", "Game Changers")),
                start=1,
            )
        ]

        files = build_public(rounds, {}, CALLOUTS)

        self.assertIn("teams/team-x-vct.json", files)
        self.assertIn("teams/team-x-game-changers.json", files)

    def test_featured_cards_are_cloud9_only_and_limited_per_team(self):
        rounds, facts = synthetic_data()

        featured = build_public(rounds, facts, CALLOUTS)["index.json"]["featured"]

        self.assertEqual(len(featured), 2)
        self.assertEqual({item["team"] for item in featured}, {"Cloud9 GC"})
        self.assertTrue(all(item["n"] == 12 for item in featured))


    def test_slugs_are_plain_ascii_so_the_screen_can_load_every_team(self):
        from analysis.publish import _slug
        self.assertEqual(_slug("KR\u00dc Esports"), "kru-esports")
        self.assertEqual(_slug("Leviat\u00e1n Esports"), "leviatan-esports")
        self.assertEqual(_slug("Cloud9 GC"), "cloud9-gc")
        for name in ("KR\u00dc Esports", "Leviat\u00e1n Esports", ":3", "^-^", "Team \u00d1andu"):
            slug = _slug(name)
            if slug:
                self.assertRegex(slug, r"^[a-z0-9-]+$")


class WritePublicTests(unittest.TestCase):
    def test_writes_json_removes_stale_team_and_keeps_other_public_files(self):
        with tempfile.TemporaryDirectory(dir=PUBLIC_DATA) as temporary:
            folder = Path(temporary)
            (folder / "teams").mkdir()
            (folder / "teams" / "old.json").write_text("{}", encoding="utf-8")
            (folder / "valorant-callouts.json").write_text("{}", encoding="utf-8")
            files = {
                "index.json": {"teams": [], "maps": [], "counts": {}},
                "teams/new.json": {"team": "New"},
            }

            written = write_public(files, folder, {"accepted": 1})

            self.assertEqual(json.loads((folder / "teams" / "new.json").read_text(encoding="utf-8")), {"team": "New"})
            self.assertFalse((folder / "teams" / "old.json").exists())
            self.assertTrue((folder / "valorant-callouts.json").is_file())
            index = json.loads((folder / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(index["report"], {"accepted": 1})
            self.assertRegex(index["generated"], r"^\d{4}-\d{2}-\d{2}$")
            self.assertEqual(
                written,
                (folder / "index.json").stat().st_size
                + (folder / "teams" / "new.json").stat().st_size,
            )

    def test_refuses_folder_outside_public_data(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaises(ValueError):
                write_public({"index.json": {}}, Path(temporary), {})

    def test_refuses_oversized_file_before_writing(self):
        with tempfile.TemporaryDirectory(dir=PUBLIC_DATA) as temporary:
            folder = Path(temporary)
            files = {"index.json": {"data": "x" * (3 * 1024 * 1024)}}

            with self.assertRaises(ValueError):
                write_public(files, folder, {})

            self.assertFalse(folder.exists() and any(folder.iterdir()))


class PreparePublicAccessTests(unittest.TestCase):
    def test_prepare_public_needs_the_starter_folder(self):
        env = {k: v for k, v in os.environ.items() if k != "STL_DATA_DIR"}
        result = subprocess.run(
            [sys.executable, str(ROOT / "serve.py"), "--prepare-public"],
            cwd=ROOT,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertNotEqual(result.returncode, 0)
        self.assertIn("STL_DATA_DIR", result.stderr)

    def test_old_prepare_option_is_gone(self):
        result = subprocess.run(
            [sys.executable, str(ROOT / "serve.py"), "--prepare", "x.json"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

        self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()