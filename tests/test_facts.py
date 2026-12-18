"""Synthetic round facts extracted from VAL event feeds."""

import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import orjson
import zstandard

from analysis.facts import round_facts, series_facts


START = datetime(2026, 1, 1, tzinfo=timezone.utc)


def batch(second, kind, actor=None, target=None, games=None):
    occurred_at = (START + timedelta(seconds=second)).isoformat().replace("+00:00", "Z")
    event = {"type": kind}
    if actor is not None:
        event["actor"] = actor
    if target is not None:
        event["target"] = target
    if games is not None:
        event["seriesState"] = {"games": games}
    return {"seriesId": "series", "occurredAt": occurred_at, "events": [event]}


def start_game(game_id="g", second=0):
    return batch(second, "series-started-game", target={"id": game_id})


def start_round(game_id="g", round_id="round-1", second=1):
    return batch(
        second,
        "game-started-round",
        actor={"id": game_id},
        target={"id": round_id},
    )


def game_state(game_id="g", name="Ascent", bounds=None, teams=None):
    return {
        "id": game_id,
        "map": {"name": name, "bounds": bounds if bounds is not None else {"x": 1, "y": 2}},
        "teams": teams if teams is not None else [],
    }


def freeze(second, games, round_id="round-1"):
    return batch(
        second,
        "round-ended-freezetime",
        target={"id": round_id},
        games=games,
    )


class RoundFactsTests(unittest.TestCase):
    def test_round_has_map_plant_winner_and_positioned_kill(self):
        bounds = {"x": 10, "y": 20, "width": 100, "height": 200}
        game = game_state(
            bounds=bounds,
            teams=[
                {"id": "attackers", "side": "attacker", "players": []},
                {"id": "defenders", "side": "defender", "players": []},
            ],
        )
        envelopes = [
            start_game(),
            start_round(),
            freeze(10, [game]),
            batch(
                22.5,
                "player-killed-player",
                actor={
                    "id": "killer",
                    "state": {"teamId": "attackers", "game": {"position": {"x": 11.5, "y": 12.5}}},
                    "stateDelta": {"round": {"weaponKills": {"operator": 1}}},
                },
                target={
                    "id": "victim",
                    "state": {"teamId": "defenders", "game": {"position": {"x": 31.5, "y": 32.5}}},
                },
            ),
            batch(
                50,
                "player-completed-plantBomb",
                actor={
                    "id": "planter",
                    "state": {
                        "teamId": "attackers",
                        "game": {"position": {"x": 41.5, "y": 42.5}},
                    },
                },
            ),
            batch(
                55,
                "team-won-round",
                actor={"id": "attackers", "state": {"round": {"winType": "elimination"}}},
            ),
        ]

        self.assertEqual(
            round_facts(envelopes),
            {
                ("g", "round-1"): {
                    "map": "Ascent",
                    "bounds": bounds,
                    "sides": {"attackers": "attacker", "defenders": "defender"},
                    "plant": {
                        "ms": 40000,
                        "x": 41.5,
                        "y": 42.5,
                        "team": "attackers",
                        "player": "planter",
                    },
                    "winner": "attackers",
                    "winType": "elimination",
                    "kills": [
                        {
                            "ms": 12500,
                            "killer": "killer",
                            "kteam": "attackers",
                            "victim": "victim",
                            "vteam": "defenders",
                            "weapon": "operator",
                            "kx": 11.5,
                            "ky": 12.5,
                            "vx": 31.5,
                            "vy": 32.5,
                        }
                    ],
                    "operators": [],
                }
            },
        )

    def test_operator_holders_include_team_and_ignore_null_inventory(self):
        game = game_state(
            teams=[
                {
                    "id": "alpha",
                    "side": "attacker",
                    "players": [
                        {
                            "id": "a1",
                            "character": {"name": "Jett"},
                            "inventory": {"items": [{"name": "Heavy Operator Rifle"}]},
                        },
                        {"id": "a2", "character": {"name": "Sage"}, "inventory": {"items": None}},
                    ],
                },
                {
                    "id": "beta",
                    "side": "defender",
                    "players": [
                        {
                            "id": "b1",
                            "character": {"name": "Chamber"},
                            "inventory": {"items": [{"id": "weapon-operator"}]},
                        }
                    ],
                },
            ]
        )
        result = round_facts([start_game(), start_round(), freeze(2, [game])])

        self.assertEqual(
            result[("g", "round-1")]["operators"],
            [
                {"player": "a1", "team": "alpha", "agent": "Jett"},
                {"player": "b1", "team": "beta", "agent": "Chamber"},
            ],
        )

    def test_missing_weapon_and_positions_are_none(self):
        game = game_state()
        envelopes = [
            start_game(),
            start_round(),
            freeze(2, [game]),
            batch(
                3,
                "player-killed-player",
                actor={"id": "killer", "state": {}, "stateDelta": {"round": {}}},
                target={"id": "victim", "state": {}},
            ),
        ]

        self.assertEqual(
            round_facts(envelopes)[("g", "round-1")]["kills"],
            [
                {
                    "ms": 1000,
                    "killer": "killer",
                    "kteam": None,
                    "victim": "victim",
                    "vteam": None,
                    "weapon": None,
                    "kx": None,
                    "ky": None,
                    "vx": None,
                    "vy": None,
                }
            ],
        )

    def test_round_without_freeze_and_events_before_round_start_are_ignored(self):
        game = game_state()
        envelopes = [
            start_round("orphan", "orphan-round", 0),
            freeze(0.5, [game], round_id="orphan-round"),
            start_game(),
            batch(0.5, "player-killed-player", actor={"id": "early"}, target={"id": "victim"}),
            start_round(second=1),
        ]

        self.assertEqual(round_facts(envelopes), {})

    def test_undone_game_rounds_are_removed(self):
        game = game_state()
        envelopes = [
            start_game(),
            start_round(),
            freeze(2, [game]),
            batch(3, "series-!started-game", target={"id": "g"}),
        ]

        self.assertEqual(round_facts(envelopes), {})

    def test_identical_round_ids_in_different_games_are_distinct(self):
        envelopes = [
            start_game("g1", 0),
            start_round("g1", second=1),
            freeze(2, [game_state("g1", "Ascent")]),
            start_game("g2", 3),
            start_round("g2", second=4),
            freeze(5, [game_state("g2", "Bind")]),
        ]

        result = round_facts(envelopes)
        self.assertEqual(set(result), {("g1", "round-1"), ("g2", "round-1")})
        self.assertEqual(result[("g1", "round-1")]["map"], "Ascent")
        self.assertEqual(result[("g2", "round-1")]["map"], "Bind")

    def test_series_facts_reads_filtered_lines_from_compressed_feed(self):
        game = game_state()
        envelopes = [start_game(), start_round(), freeze(2, [game])]
        lines = [b"not json and without an event marker"] + [orjson.dumps(item) for item in envelopes]
        with tempfile.TemporaryDirectory() as temporary:
            starter = Path(temporary)
            (starter / "val").mkdir()
            (starter / "val" / "series.csv").write_text("file\n", encoding="utf-8")
            feed = starter / "val" / "synthetic.jsonl.zst"
            feed.write_bytes(zstandard.ZstdCompressor().compress(b"\n".join(lines) + b"\n"))

            with patch.dict("os.environ", {"STL_DATA_DIR": str(starter)}):
                result = series_facts({"file": "val/synthetic.jsonl.zst"})

        self.assertEqual(set(result), {("g", "round-1")})
        self.assertEqual(result[("g", "round-1")]["map"], "Ascent")


if __name__ == "__main__":
    unittest.main()