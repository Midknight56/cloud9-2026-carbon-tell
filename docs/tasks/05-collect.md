# Task 05: read all target series in parallel, with an optional work-folder cache

Repo: carbon-tell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/collect.py`. It reads every VCT Americas and Game Changers North America series with the existing `analysis.reader.series(row, spatial=True)` and `analysis.facts.series_facts(row)`, in parallel, and returns the rounds, the round facts and a count report. A work-folder cache makes a second run fast.

## Files
- New: `analysis/collect.py`
- New: `tests/test_collect.py`
- Change nothing else.

## Behaviour
- `target_rows()` -> list of `series.csv` records (`analysis.reader.records("val/series.csv")`) whose `event` starts with `"VCT Americas"` or `"Game Changers NA"`, sorted by `series_id` as a string.
- `read_one(row)` -> `(rounds, facts, report)` for one series:
  - `rounds, report = reader.series(row, spatial=True)`. When it raises `ValueError`, return `([], {}, {"excluded series: " + str(err): 1})`.
  - `facts`: a dict `{(sid, gid, rid): fact}` from `series_facts(row)` (that function returns `{(gid, rid): fact}`), kept only for keys of the returned rounds (`r["sid"], r["gid"], r["rid"]`). If `series_facts` raises, return the rounds with `{}` facts and add `"facts read failed": 1` to the report.
- Cache: when the environment variable `STL_WORK_DIR` is set, `read_one` first looks for `<STL_WORK_DIR>/carbon-tell/series/<series_id>.json`. If it exists, load it with orjson and return it. Otherwise compute it and write it (write a `.partial` file, then rename). The file holds `{"rounds": [...], "facts": [[sid, gid, rid, fact], ...], "report": {...}}`. Fact keys are tuples in memory and lists in the file. The cache folder must never be inside the repo folder: if it resolves inside the repo, raise ValueError.
- `collect(workers=None)` -> `(rounds, facts, report)`: use `concurrent.futures.ProcessPoolExecutor` with `workers` (default `min(8, os.cpu_count())`) and `chunksize=2` over `target_rows()`; merge in series id order; add up the reports (`collections.Counter`) and add `"processed series"` (series that returned rounds) and `"target series"` (all target rows). Print one progress line every 25 series to stderr. With `workers == 1` do not start a pool.

## Tests first (fake starter folder outside the repo; patch `analysis.collect.reader.series` and `analysis.collect.series_facts` with `unittest.mock.patch`, so no real feed is needed; look at `tests/test_facts.py` and `tests/test_reader.py` for how a fake starter is built)
1. `target_rows` keeps VCT Americas and Game Changers NA series, drops others, sorted by id.
2. `read_one` when `reader.series` raises ValueError: no rounds, the "excluded series" count.
3. `read_one` keeps only facts whose key matches a returned round.
4. Cache: first call writes the file; the second call does not call the patched `reader.series` (call count stays 1) and returns equal data with tuple keys.
5. `STL_WORK_DIR` inside the repo raises ValueError.
6. `collect(workers=1)` merges two fake series; the report has `"target series": 2`.

## Done when
New tests pass, old tests pass, only the two files change.
