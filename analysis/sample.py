"""Invented training grounds. Every displayed count is computed from these points."""

from .origins import collect_cases


def sample_cases():
    rows = []
    for i, (league, place, side) in enumerate(
        (
            ("VCT", "Harbor", "attacker"),
            ("GC", "Granary", "defender"),
            ("GC", "Pavilion", "attacker"),
            ("VCT", "Orchard", "defender"),
            ("VCT", "Quarry", "attacker"),
        )
    ):
        for tid, name in enumerate(("Cloud9 practice", "Ibis", "Wren", "Lark")):
            pattern = (
                (
                    [(4, 8)] * 15
                    + [(7, 5)] * 5
                    + [(9, 3)] * 4
                    + [(3, 4)] * 3
                    + [(2, 8)] * 2
                )
                if tid == 0
                else (
                    [(7, 5)] * 5
                    + [(10, 2)] * 6
                    + [(4, 8)] * 4
                    + [(8, 9)] * 2
                    + [(2, 8)] * 4
                    + [(6, 4)] * 6
                )
            )
            if place == "Orchard":
                # Four equal quadrants keep the lead under every half-cell shift.
                pattern = (
                    [(5, 6)] * 16 + [(1, 2)] * 2 + [(8, 9)] * 2
                    if tid == 0 else [(2 + tid, 1)] * 10 + [(9, 4)] * 5
                )
            if place == "Quarry":
                if tid:
                    continue
                pattern = [(7, 4)] * 3 + [(3, 1), (2, 9)]
            for j, (x, y) in enumerate(pattern):
                if i == 1:
                    x, y = 11 - y, x
                if i == 2:
                    x, y = 11 - x, 11 - y
                offset = 0.25 if j % 2 else 0.75
                y_offset = 0.75 if j % 3 else 0.25
                if place == "Orchard":
                    y_offset = 0.75 if j % 4 < 2 else 0.25
                pid = str(tid)
                rows.append(
                    {
                        "date": f"2026-05-{12 + j % 3:02}",
                        "sid": str(j % 3),
                        "teams": [
                            {
                                "id": pid,
                                "name": name,
                                "agents": ["Echo"],
                                "roster": list("ABCDE"),
                                "side": side,
                            }
                        ],
                        "circuit": league,
                        "map": place,
                        "patch": "Practice",
                        "rate": 5,
                        "uses": [
                            {
                                "team": pid,
                                "agent": "Echo",
                                "ms": 4500,
                                "ability": "sight-beacon",
                                "origin": [
                                    (x + offset) / 12,
                                    (y + y_offset) / 12,
                                ],
                                "quality": "ok"
                                if i >= 3 or j not in (15, 21)
                                else "poor position",
                            }
                        ],
                    }
                )
    return collect_cases(rows)
