import json
import unittest

from analysis.scout import utility_cards


def make_round(
    sid,
    number,
    team_id,
    team_name,
    casts,
    *,
    side="attacker",
    circuit="VCT",
    map_name="haven",
    agents=None,
    patch="10.01",
):
    agents = agents or ["viper"]
    other_side = "defender" if side == "attacker" else "attacker"
    date = f"2026-01-{int(sid[-1]) + 1:02d}"
    return {
        "sid": sid,
        "gid": f"{sid}-{number}",
        "rid": f"{sid}-{number}-1",
        "round": 1,
        "number": number,
        "date": date,
        "map": map_name,
        "circuit": circuit,
        "patch": patch,
        "teams": [
            {
                "id": team_id,
                "name": team_name,
                "side": side,
                "roster": [],
                "agents": agents,
            },
            {
                "id": f"opponent-{sid}-{number}",
                "name": "Opponent",
                "side": other_side,
                "roster": [],
                "agents": ["jett"],
            },
        ],
        "uses": [
            {
                "team": team_id,
                "agent": cast.get("agent", "viper"),
                "ability": cast.get("ability", "poison-cloud"),
                "ms": cast["ms"],
                "origin": cast["origin"],
                "quality": cast["quality"],
            }
            for cast in casts
        ],
    }


def team_rounds(name, counts, *, team_id=None, origin=(0.51, 0.52), **kwargs):
    team_id = team_id or name.lower().replace(" ", "-")
    rounds = []
    number = 1
    for series_number, count in enumerate(counts, start=1):
        sid = f"series{series_number}"
        for _ in range(count):
            rounds.append(
                make_round(
                    sid,
                    number,
                    team_id,
                    name,
                    [{"ms": 1000, "origin": list(origin), "quality": "ok"}],
                    **kwargs,
                )
            )
            number += 1
    return rounds


def callouts(**labels):
    result = {"haven": ["Unknown"] * 144}
    for label, (x, y) in labels.items():
        result["haven"][y * 12 + x] = label
    return result


class UtilityCards(unittest.TestCase):
    def test_leader_callout_and_headline(self):
        rounds = team_rounds("Cloud9", [4, 4, 4])
        for index in range(9):
            rounds[index]["uses"][0]["origin"] = [0.51, 0.52]
        for index in range(9, 12):
            rounds[index]["uses"][0]["origin"] = [0.05, 0.05]

        cards = utility_cards(rounds, callouts(**{"A Main": (6, 6), "C Lobby": (0, 0)}))

        self.assertEqual(len(cards), 1)
        card = cards[0]
        self.assertEqual(card["n"], 12)
        self.assertEqual(card["leader"], [6, 6])
        self.assertEqual(card["leaderN"], 9)
        self.assertEqual(card["share"], 0.75)
        self.assertEqual(card["callout"], "A Main")
        self.assertEqual(
            card["headline"],
            "Cloud9 most often (75%) starts Viper's Poison Cloud at A Main on Haven attack: 9 of 12 rounds, 3 series.",
        )

    def test_only_first_use_counts_and_invalid_use_is_recorded(self):
        rounds = team_rounds("Cloud9", [4, 3, 2])
        for index in range(8):
            rounds[index]["uses"].append(
                {
                    "team": "cloud9",
                    "agent": "viper",
                    "ability": "poison-cloud",
                    "ms": 2000,
                    "origin": [0.05, 0.05],
                    "quality": "ok",
                }
            )
        rounds[8]["uses"][0]["quality"] = "uncertain"

        card = utility_cards(rounds, callouts())[0]

        self.assertEqual(card["recorded"], 9)
        self.assertEqual(card["n"], 8)
        self.assertEqual(card["cells"], [[6, 6, 8]])

    def test_cast_and_series_thresholds(self):
        rounds = team_rounds("Seven", [4, 3]) + team_rounds("One Series", [8])

        self.assertEqual(utility_cards(rounds, callouts()), [])

    def test_other_teams_are_counted_as_peers(self):
        rounds = team_rounds("Cloud9", [4, 4])
        rounds.extend(
            team_rounds("Peer", [2, 2], origin=(0.05, 0.05), side="attacker")
        )

        card = next(card for card in utility_cards(rounds, callouts()) if card["team"] == "Cloud9")

        self.assertEqual(card["cells"], [[6, 6, 8]])
        self.assertEqual(card["peers"], [[0, 0, 4]])
        self.assertEqual(card["peerN"], 4)
        self.assertEqual(card["peerTeams"], 1)

    def test_no_peers_have_no_peer_share(self):
        card = utility_cards(team_rounds("Cloud9", [4, 4]), callouts())[0]

        self.assertIsNone(card["peerShare"])

    def test_casts_references_and_json(self):
        rounds = team_rounds("Cloud9", [4, 4])

        card = utility_cards(rounds, callouts())[0]

        self.assertEqual(card["casts"][0], [0, 510, 520, 1000])
        self.assertEqual(len(card["refs"][0]), 6)
        self.assertEqual(card["refs"][0], ["series1", 1, 1, "2026-01-02", "Opponent", "10.01"])
        json.dumps([card])

    def test_a_rounded_position_stays_in_its_cell(self):
        # 0.49996 rounds up over the border at 0.5, 0.08334 rounds down over 1/12.
        card = utility_cards(
            team_rounds("Cloud9", [4, 4], origin=(0.49996, 0.08334)), callouts()
        )[0]

        self.assertEqual(card["leader"], [5, 1])
        self.assertEqual(card["casts"][0], [0, 499, 84, 1000])

    def test_unit_coordinates_fall_in_last_cell(self):
        card = utility_cards(
            team_rounds("Cloud9", [4, 4], origin=(1.0, 1.0)), callouts()
        )[0]

        self.assertEqual(card["leader"], [11, 11])
        self.assertEqual(card["cells"], [[11, 11, 8]])


if __name__ == "__main__":
    unittest.main()