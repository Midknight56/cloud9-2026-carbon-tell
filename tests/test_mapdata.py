"""Synthetic map rendering data helpers."""

import json
import unittest
from pathlib import Path

from analysis.mapdata import (
    callout_label,
    cell_names,
    density_grid,
    map_entry,
    normalize,
    to_world,
)


BOUNDS = {"min": {"x": 0, "y": 0}, "max": {"x": 1200, "y": 1200}}
FAKE_CALLOUTS = {
    "maps": {
        "fake": {
            "callouts": [
                {"region": "Main", "super": "A", "x": 50, "y": 50},
                {"region": "Site", "super": "B", "x": 1150, "y": 1150},
            ]
        }
    }
}


class MapDataTests(unittest.TestCase):
    def test_callout_labels(self):
        cases = [
            ({"region": "Site", "super": "A"}, "A Site"),
            ({"region": "Spawn", "super": "Attacker Side"}, "Attacker Spawn"),
            ({"region": "Spawn", "super": "Defender Side"}, "Defender Spawn"),
            ({"region": "Main", "super": "A"}, "A Main"),
            ({"region": "Catwalk", "super": "Mid"}, "Mid Catwalk"),
        ]
        for callout, expected in cases:
            with self.subTest(callout=callout):
                self.assertEqual(callout_label(callout), expected)

    def test_normalize_and_to_world_round_trip(self):
        bounds = {"min": {"x": -10, "y": -20}, "max": {"x": 90, "y": 80}}
        self.assertEqual(normalize(bounds, 15, 5), (0.25, 0.25))
        self.assertEqual(to_world(bounds, 0.25, 0.25), (15, 5))
        self.assertIsNone(normalize(bounds, -11, 0))
        self.assertIsNone(normalize(bounds, 91, 0))
        self.assertIsNone(normalize(bounds, 0, None))
        self.assertIsNone(normalize(bounds, None, 0))

    def test_cell_names_use_nearest_callout_or_grid_label(self):
        names = cell_names("FAKE", BOUNDS, FAKE_CALLOUTS)
        self.assertEqual(len(names), 144)
        self.assertEqual(names[0], "A Main")
        self.assertEqual(names[-1], "B Site")

        unnamed = cell_names("missing", BOUNDS, FAKE_CALLOUTS)
        self.assertEqual(unnamed[0], "A1")
        self.assertEqual(unnamed[-1], "L12")

    def test_density_grid_counts_valid_points_and_includes_edges(self):
        density = density_grid(
            [(0, 0), (1.0, 1.0), (0.5, 0.5), (-0.1, 0.2), (1.1, 0.2)],
            size=4,
        )
        self.assertEqual(density["size"], 4)
        self.assertEqual(sum(density["cells"]), 3)
        self.assertEqual(density["cells"][-1], 1)
        self.assertEqual(density["cells"][0], 1)

    def test_map_entry_is_json_friendly_and_sorts_plants(self):
        result = map_entry(
            "fake",
            {"min": {"x": 0, "y": 0}, "max": {"x": 100, "y": 100}},
            {
                "maps": {
                    "fake": {
                        "callouts": [
                            {"region": "Main", "super": "A", "x": 25, "y": 25},
                            {"region": "Site", "super": "B", "x": 101, "y": 50},
                        ]
                    }
                }
            },
            [(0.25, 0.25), (1.0, 1.0), (-0.1, 0.5)],
            [(0.8, 0.4997), (0.25, 0.7504), (-0.2, 0.5), (1.0, 1.0)],
        )

        self.assertEqual(
            set(result), {"bounds", "callouts", "cellNames", "density", "plants"}
        )
        self.assertEqual(
            result["callouts"],
            [{"name": "A Main", "region": "Main", "super": "A", "nx": 0.25, "ny": 0.25}],
        )
        self.assertEqual(result["plants"], [[0.25, 0.75], [0.8, 0.5], [1.0, 1.0]])
        self.assertEqual(sum(result["density"]["cells"]), 2)
        json.dumps(result)

    def test_source_data_has_three_sites_for_haven_and_lotus(self):
        data_path = Path(__file__).resolve().parents[1] / "public-data" / "valorant-callouts.json"
        with data_path.open(encoding="utf-8") as source:
            maps = json.load(source)["maps"]

        for map_name in ("haven", "lotus"):
            with self.subTest(map_name=map_name):
                sites = [
                    callout
                    for callout in maps[map_name]["callouts"]
                    if callout["region"] == "Site"
                ]
                self.assertEqual(len(sites), 3)


    def test_missing_bounds_gives_plain_cell_labels(self):
        names = cell_names("haven", None, {"maps": {"haven": {"callouts": [{"region": "Site", "super": "A", "x": 1, "y": 2}]}}})
        self.assertEqual(names[0], "A1")
        self.assertEqual(names[-1], "L12")
        entry = map_entry("haven", None, {"maps": {}}, [], [])
        self.assertEqual(entry["cellNames"][0], "A1")


if __name__ == "__main__":
    unittest.main()