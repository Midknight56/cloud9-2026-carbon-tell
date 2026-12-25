"""Synthetic Operator profile aggregation tests."""

import json
import unittest

from analysis.operator import operator_profiles


BOUNDS = {"min": {"x": 0, "y": 0}, "max": {"x": 1000, "y": 1000}}


def sample_data(count=10, holders=None):
    holders = holders or {}
    rounds = []
    facts = {}
    for index in range(count):
        rid = f"round-{index + 1}"
        rounds.append(
            {
                "sid": "series-1",
                "gid": "game-1",
                "rid": rid,
                "round": index + 1,
                "number": 1,
                "date": "2026-01-01",
                "map": "haven",
                "circuit": "VCT",
                "patch": "patch-1",
                "teams": [
                    {"id": "alpha", "name": "Alpha", "side": "attacker"},
                    {"id": "beta", "name": "Beta", "side": "defender"},
                ],
            }
        )
        player, agent = holders.get(index, (None, None))
        facts[("series-1", "game-1", rid)] = {
            "bounds": BOUNDS,
            "kills": [],
            "operators": (
                [{"player": player, "team": "alpha", "agent": agent}]
                if player is not None
                else []
            ),
        }
    return rounds, facts


def kill(kteam, vteam, weapon="operator", ms=12500, kx=100, ky=200, vx=300, vy=400):
    return {
        "ms": ms,
        "killer": f"{kteam}-player",
        "kteam": kteam,
        "victim": f"{vteam}-player",
        "vteam": vteam,
        "weapon": weapon,
        "kx": kx,
        "ky": ky,
        "vx": vx,
        "vy": vy,
    }


class OperatorProfileTests(unittest.TestCase):
    def test_operator_rounds_holders_players_and_share(self):
        rounds, facts = sample_data(
            holders={
                0: ("jett-1", "jett"),
                1: ("jett-1", "jett"),
                2: ("jett-1", "jett"),
                3: ("raze-1", "raze"),
            }
        )

        profile = operator_profiles(rounds, facts)[0]

        self.assertEqual(profile["withOperator"], 4)
        self.assertEqual(profile["holders"], [["jett", 3], ["raze", 1]])
        self.assertEqual(profile["holderPlayers"], 2)
        self.assertEqual(profile["share"], 0.4)

    def test_operator_kills_are_case_insensitive_and_timed(self):
        rounds, facts = sample_data()
        fact = facts["series-1", "game-1", "round-1"]
        fact["kills"] = [
            kill("alpha", "beta", weapon="OpErAtOr", ms=12500),
            kill("alpha", "beta", weapon="vandal", ms=13000),
        ]

        profile = operator_profiles(rounds, facts)[0]

        self.assertEqual(profile["kills"], 1)
        self.assertEqual(profile["timing"], [1, 0, 0])

    def test_opening_pick_requires_a_unique_earliest_kill(self):
        rounds, facts = sample_data()
        facts["series-1", "game-1", "round-1"]["kills"] = [
            kill("alpha", "beta", ms=12500),
            kill("beta", "alpha", weapon="vandal", ms=13000),
        ]
        facts["series-1", "game-1", "round-2"]["kills"] = [
            kill("alpha", "beta", ms=12500),
            kill("beta", "alpha", weapon="vandal", ms=12500),
        ]
        facts["series-1", "game-1", "round-3"]["kills"] = [
            kill("beta", "alpha", weapon="vandal", ms=12000),
            kill("alpha", "beta", ms=12500),
        ]

        self.assertEqual(operator_profiles(rounds, facts)[0]["openingPicks"], 1)

    def test_kills_against_are_referenced_and_drawn_as_against(self):
        rounds, facts = sample_data()
        facts["series-1", "game-1", "round-1"]["kills"] = [kill("beta", "alpha")]

        profile = operator_profiles(rounds, facts)[0]

        self.assertEqual(profile["killsAgainst"], 1)
        self.assertEqual(profile["refs"], [["series-1", 1, 1, "2026-01-01", "Beta", "patch-1"]])
        self.assertEqual(profile["lines"], [[0, 100, 200, 300, 400, 12500, "against"]])

    def test_fewer_than_minimum_studied_rounds_are_omitted(self):
        rounds, facts = sample_data(9)

        self.assertEqual(operator_profiles(rounds, facts), [])

    def test_headlines_cover_operator_and_no_operator(self):
        rounds, facts = sample_data(
            holders={
                0: ("jett-1", "jett"),
                1: ("jett-1", "jett"),
                2: ("jett-1", "jett"),
                3: ("raze-1", "raze"),
            }
        )
        facts["series-1", "game-1", "round-1"]["kills"] = [kill("alpha", "beta")]

        profiles = operator_profiles(rounds, facts)

        self.assertEqual(
            profiles[0]["headline"],
            "Alpha had an Operator in 4 of 10 attack rounds on Haven (40%), "
            "most often on Jett (3 rounds). It made 1 Operator kill, "
            "in the first 20 seconds.",
        )
        self.assertEqual(
            profiles[1]["headline"],
            "Beta had no Operator in 10 defence rounds on Haven.",
        )

    def test_headline_says_always_when_one_agent_held_it_each_time(self):
        for held, words in ((3, "always on Jett."), (1, "on Jett.")):
            rounds, facts = sample_data(
                holders={index: ("jett-1", "jett") for index in range(held)}
            )
            for fact in facts.values():
                fact["kills"] = []
            self.assertEqual(
                operator_profiles(rounds, facts)[0]["headline"],
                f"Alpha had an Operator in {held} of 10 attack rounds on Haven "
                f"({held * 10}%), {words}",
            )

    def test_out_of_bounds_kill_counts_without_a_line(self):
        rounds, facts = sample_data()
        facts["series-1", "game-1", "round-1"]["kills"] = [
            kill("alpha", "beta", kx=1001)
        ]

        profile = operator_profiles(rounds, facts)[0]

        self.assertEqual(profile["kills"], 1)
        self.assertEqual(profile["lines"], [])

    def test_profiles_are_json_serializable(self):
        rounds, facts = sample_data()

        json.dumps(operator_profiles(rounds, facts))


if __name__ == "__main__":
    unittest.main()