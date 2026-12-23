"""Grid helpers for first casts. Never substitute a better location."""

import math
from collections import Counter
from itertools import product


def axis(value, shift=0):
    if not 0 <= value <= 1:
        raise ValueError("coordinate outside map")
    return min(11, math.floor(12 * value - shift))


def thousandths(value):
    """Round to 1/1000 of the map. A point near a cell border stays in its cell."""
    nearest = int(round(value * 1000))
    return nearest + axis(value) - axis(nearest / 1000)


def grid(points, dx=0, dy=0):
    return Counter((axis(x, dx), axis(y, dy)) for x, y in points)


def sensitive(team, peer, leader):
    """One original plus every neighbor touching the shifted reference center."""
    if not team:
        raise ValueError("No usable team origin")
    results = []
    for dx, dy in ((0, 0), (0.5, 0), (0, 0.5), (0.5, 0.5)):
        mine = grid(team, dx, dy)
        field = grid(peer, dx, dy)
        for ix, iy in product([0, 1] if dx else [0], [0, 1] if dy else [0]):
            cell = leader[0] - ix, leader[1] - iy
            diff = mine[cell] * len(peer) - field[cell] * len(team)
            results.append(
                {
                    "shift": [dx, dy],
                    "cell": list(cell),
                    "own": mine[cell],
                    "other": field[cell],
                    "first": mine[cell] == max(mine.values()),
                    "sign": int(diff > 0) - int(diff < 0) if peer else None,
                }
            )
    lost = any(not r["first"] for r in results)
    unstable = lost or any(r["sign"] != results[0]["sign"] for r in results)
    return results, lost, unstable if peer else None


def tally(points):
    return [
        [x, y, n]
        for (x, y), n in sorted(grid(points).items(), key=lambda k: (k[0][1], k[0][0]))
    ]
