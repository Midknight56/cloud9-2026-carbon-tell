"""Collect series data and round facts without requiring the real feed."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import orjson

from analysis import collect


class CollectTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.starter = Path(self.temporary.name) / "starter"
        (self.starter / "val").mkdir(parents=True)
        (self.starter / "val" / "series.csv").write_text(
            "series_id,event,file\n"
            "20,VCT Americas 2025,twenty.zst\n"
            "3,Game Changers NA 2025,three.zst\n"
            "10,Other event,ten.zst\n",
            encoding="utf-8",
        )
        self.row = {"series_id": "20", "event": "VCT Americas 2025"}

    def round(self, sid, gid, rid):
        return {"sid": sid, "gid": gid, "rid": rid}

    def test_target_rows_filters_and_sorts_by_series_id_string(self):
        with patch.dict("os.environ", {"STL_DATA_DIR": str(self.starter)}):
            rows = collect.target_rows()

        self.assertEqual([row["series_id"] for row in rows], ["20", "3"])

    def test_read_one_excludes_series_when_reader_rejects_it(self):
        with (
            patch.object(collect.reader, "series", side_effect=ValueError("bad feed")),
            patch.object(collect, "series_facts") as read_facts,
        ):
            rounds, facts, report = collect.read_one(self.row)

        self.assertEqual(rounds, [])
        self.assertEqual(facts, {})
        self.assertEqual(report, {"excluded series: bad feed": 1})
        read_facts.assert_not_called()

    def test_read_one_keeps_facts_for_returned_rounds_only(self):
        rounds = [self.round("20", "g1", "r1")]
        with (
            patch.object(collect.reader, "series", return_value=(rounds, {"accepted": 1})),
            patch.object(
                collect,
                "series_facts",
                return_value={
                    ("g1", "r1"): {"map": "Ascent"},
                    ("g2", "r2"): {"map": "Bind"},
                },
            ),
        ):
            result = collect.read_one(self.row)

        self.assertEqual(
            result,
            (
                rounds,
                {("20", "g1", "r1"): {"map": "Ascent"}},
                {"accepted": 1},
            ),
        )

    def test_read_one_reports_fact_read_failure(self):
        rounds = [self.round("20", "g1", "r1")]
        with (
            patch.object(collect.reader, "series", return_value=(rounds, {"accepted": 1})),
            patch.object(collect, "series_facts", side_effect=OSError("feed unavailable")),
        ):
            result = collect.read_one(self.row)

        self.assertEqual(result, (rounds, {}, {"accepted": 1, "facts read failed": 1}))

    def test_cache_hit_skips_reads_and_restores_tuple_fact_keys(self):
        work = Path(self.temporary.name) / "work"
        rounds = [self.round("20", "g1", "r1")]
        fact = {"map": "Ascent"}
        with (
            patch.dict(
                "os.environ",
                {"STL_WORK_DIR": str(work), "STL_DATA_DIR": str(self.starter)},
            ),
            patch.object(collect.reader, "series", return_value=(rounds, {"accepted": 1})) as read_series,
            patch.object(collect, "series_facts", return_value={("g1", "r1"): fact}) as read_facts,
        ):
            first = collect.read_one(self.row)
            cache = work / "carbon-tell" / "series" / "20.json"
            self.assertTrue(cache.is_file())
            self.assertEqual(
                orjson.loads(cache.read_bytes()),
                {
                    "rounds": rounds,
                    "facts": [["20", "g1", "r1", fact]],
                    "report": {"accepted": 1},
                },
            )
            second = collect.read_one(self.row)

        self.assertEqual(first, second)
        self.assertEqual(second[1], {("20", "g1", "r1"): fact})
        read_series.assert_called_once_with(self.row, spatial=True)
        read_facts.assert_called_once_with(self.row)

    def test_cache_inside_repository_is_rejected(self):
        repo = Path(collect.__file__).resolve().parents[1]
        with (
            patch.dict("os.environ", {"STL_WORK_DIR": str(repo)}),
            patch.object(collect.reader, "series") as read_series,
        ):
            with self.assertRaises(ValueError):
                collect.read_one(self.row)

        read_series.assert_not_called()

    def test_collect_single_worker_merges_series_in_id_order(self):
        rounds = {
            "3": [self.round("3", "g3", "r3")],
            "20": [self.round("20", "g20", "r20")],
        }

        def read_series(row, spatial=False):
            return rounds[row["series_id"]], {"accepted": 1}

        def read_facts(row):
            gid = "g" + row["series_id"]
            rid = "r" + row["series_id"]
            return {(gid, rid): {"map": row["series_id"]}}

        with (
            patch.dict("os.environ", {"STL_DATA_DIR": str(self.starter)}),
            patch.object(collect.reader, "series", side_effect=read_series),
            patch.object(collect, "series_facts", side_effect=read_facts),
            patch.object(collect, "ProcessPoolExecutor") as pool,
        ):
            actual_rounds, facts, report = collect.collect(workers=1)

        pool.assert_not_called()

        self.assertEqual(
            [round_["sid"] for round_ in actual_rounds],
            ["20", "3"],
        )
        self.assertEqual(
            facts,
            {
                ("20", "g20", "r20"): {"map": "20"},
                ("3", "g3", "r3"): {"map": "3"},
            },
        )
        self.assertEqual(report["accepted"], 2)
        self.assertEqual(report["processed series"], 2)
        self.assertEqual(report["target series"], 2)


if __name__ == "__main__":
    unittest.main()