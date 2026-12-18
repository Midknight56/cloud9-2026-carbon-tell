"""Collect target series rounds and their round-level facts."""

import os
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import orjson

from analysis import reader
from analysis.facts import series_facts


ROOT = Path(__file__).resolve().parents[1]


def target_rows():
    """Return target series rows, ordered by their string series id."""
    return sorted(
        (
            row
            for row in reader.records("val/series.csv")
            if row["event"].startswith(("VCT Americas", "Game Changers NA"))
        ),
        key=lambda row: row["series_id"],
    )


def _cache_path(row):
    if "STL_WORK_DIR" not in os.environ:
        return None

    cache_dir = (Path(os.environ["STL_WORK_DIR"]) / "carbon-tell" / "series").resolve()
    if cache_dir == ROOT or ROOT in cache_dir.parents:
        raise ValueError("STL_WORK_DIR cache must be outside the project")
    return cache_dir / f"{row['series_id']}.json"


def _load_cache(path):
    value = orjson.loads(path.read_bytes())
    facts = {
        (sid, gid, rid): fact
        for sid, gid, rid, fact in value["facts"]
    }
    return value["rounds"], facts, value["report"]


def _write_cache(path, rounds, facts, report):
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(path.suffix + ".partial")
    value = {
        "rounds": rounds,
        "facts": [
            [sid, gid, rid, fact]
            for (sid, gid, rid), fact in facts.items()
        ],
        "report": report,
    }
    partial.write_bytes(orjson.dumps(value))
    partial.replace(path)


def read_one(row):
    """Read and return the rounds, matching facts, and report for one series."""
    cache_path = _cache_path(row)
    if cache_path is not None and cache_path.is_file():
        return _load_cache(cache_path)

    try:
        rounds, report = reader.series(row, spatial=True)
    except ValueError as err:
        result = ([], {}, {f"excluded series: {err}": 1})
        if cache_path is not None:
            _write_cache(cache_path, *result)
        return result

    try:
        available_facts = series_facts(row)
    except Exception:
        facts = {}
        report["facts read failed"] = report.get("facts read failed", 0) + 1
    else:
        facts = {
            (round_["sid"], round_["gid"], round_["rid"]): available_facts[
                (round_["gid"], round_["rid"])
            ]
            for round_ in rounds
            if (round_["gid"], round_["rid"]) in available_facts
        }

    result = (rounds, facts, report)
    if cache_path is not None:
        _write_cache(cache_path, *result)
    return result


def _merge(results, target_count):
    rounds = []
    facts = {}
    report = Counter()
    processed = 0

    for index, (series_rounds, round_facts_map, series_report) in enumerate(results, 1):
        rounds.extend(series_rounds)
        facts.update(round_facts_map)
        report.update(series_report)
        processed += bool(series_rounds)
        if index % 25 == 0:
            print(f"processed {index}/{target_count} series", file=sys.stderr, flush=True)

    report["processed series"] = processed
    report["target series"] = target_count
    return rounds, facts, dict(report)


def collect(workers=None):
    """Read all target series and combine their rounds, facts, and counts."""
    rows = target_rows()
    if workers is None:
        workers = min(8, os.cpu_count() or 1)

    if workers == 1:
        return _merge((read_one(row) for row in rows), len(rows))

    with ProcessPoolExecutor(max_workers=workers) as pool:
        merged = _merge(pool.map(read_one, rows, chunksize=2), len(rows))
    return merged