"""Compare only the earliest live opening use. Never substitute a better location."""

import math
from collections import Counter, defaultdict
from itertools import product


def axis(value, shift=0):
    if not 0 <= value <= 1:
        raise ValueError("coordinate outside map")
    return min(11, math.floor(12 * value - shift))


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


def collect_cases(rounds, limit=10, scope=None):
    from .scope import accepts, inside

    groups = defaultdict(list)
    lineups = defaultdict(set)
    for r in rounds:
        if not inside(scope, r["date"]):
            continue
        for t in r["teams"]:
            roster = tuple(sorted(t["roster"]))
            if "cloud9" in t["name"].lower():
                lineups[t["id"]].add(roster)
            earliest = {}
            for u in sorted(r["uses"], key=lambda rec: rec["ms"]):
                if u["team"] == t["id"] and 0 <= u["ms"] < 20000:
                    earliest.setdefault((u["agent"], u["ability"]), u)
            for agent in t["agents"]:
                key = (r["circuit"], r["map"], t["side"], r["patch"], r["rate"], agent)
                groups[key].append(
                    {
                        "team": t["id"],
                        "name": t["name"],
                        "sid": r["sid"],
                        "date": r["date"],
                        "event": r.get("event", "Practice series"),
                        "roster": roster,
                        "casts": {b: u for (a, b), u in earliest.items() if a == agent},
                    }
                )
    # One preparation-local number per lineup, independent of input order,
    # map, ability or ranking. Only that number goes to the viewer.
    roster_numbers = {
        (tid, roster): ordinal
        for tid, rosters in lineups.items()
        for ordinal, roster in enumerate(sorted(rosters), start=1)
    }
    candidates = defaultdict(list)
    for key, g in sorted(groups.items()):
        if not accepts(
            scope,
            circuit=key[0],
            map=key[1],
            side=key[2],
            patch=key[3],
            rate=key[4],
            agent=key[5],
        ):
            continue
        subjects = sorted(
            {(r["team"], r["roster"]) for r in g if "cloud9" in r["name"].lower()}
        )
        for tid, roster in subjects:
            home = [r for r in g if r["team"] == tid and r["roster"] == roster]
            for ability in sorted({b for r in home for b in r["casts"]}):
                if not accepts(scope, team=home[0]["name"], ability=ability):
                    continue
                a = [r for r in home if ability in r["casts"]]
                b = [r for r in g if r["team"] != tid and ability in r["casts"]]

                def valid(row):
                    cast = row["casts"][ability]
                    return cast["quality"] == "ok" and cast["origin"] is not None

                own = [r for r in a if valid(r)]
                peers = [r for r in b if valid(r)]
                if not own:
                    continue

                def pts(items):
                    return [item["casts"][ability]["origin"] for item in items]

                team, peer = pts(own), pts(peers)
                counts = grid(team)
                leader = min(counts, key=lambda cell: (-counts[cell], cell[1], cell[0]))
                alternatives = sum(
                    n >= 2 for cell, n in counts.items() if cell != leader
                )
                test, lost, unstable = sensitive(team, peer, leader)
                sid = len({r["sid"] for r in own})
                nteams = len({r["team"] for r in peers})
                robust = (
                    not unstable
                    and test[0]["sign"] == 1
                    and len(own) >= 20
                    and sid >= 3
                    and len(peers) >= 40
                    and nteams >= 3
                    and len(own) * 5 >= 4 * len(a)
                    and len(peers) * 5 >= 4 * len(b)
                )
                other_id = (
                    sorted(
                        Counter(r["team"] for r in peers).items(),
                        key=lambda kv: (-kv[1], kv[0]),
                    )[0][0]
                    if peers
                    else None
                )
                opponent = [r for r in peers if r["team"] == other_id]

                def exclusions(items):
                    return dict(
                        Counter(
                            item["casts"][ability]["quality"]
                            for item in items
                            if not valid(item)
                        )
                    )

                card = {
                    "circuit": key[0],
                    "map": key[1],
                    "side": key[2],
                    "patch": key[3],
                    "rate": key[4],
                    "agent": key[5],
                    "ability": ability,
                    "team": home[0]["name"],
                    "rosterNumber": roster_numbers[tid, roster],
                    "event": " / ".join(sorted({r["event"] for r in home})),
                    "eligible": len(home),
                    "dates": [
                        min(r["date"] for r in home),
                        max(r["date"] for r in home),
                    ],
                    "recorded": len(a),
                    "excluded": exclusions(a),
                    "n": len(own),
                    "series": sid,
                    "data": tally(team),
                    "peers": tally(peer),
                    "peerN": len(peers),
                    "peerTeams": nteams,
                    "peerRecorded": len(b),
                    "peerExcluded": exclusions(b),
                    "peerSeries": len({r["sid"] for r in peers}),
                    "leader": list(leader),
                    "opponent": {
                        "team": opponent[0]["name"] if opponent else "",
                        "n": len(opponent),
                        "data": tally(pts(opponent)),
                        "dates": [
                            min(r["date"] for r in opponent),
                            max(r["date"] for r in opponent),
                        ]
                        if opponent
                        else [],
                        "excluded": exclusions([r for r in b if r["team"] == other_id]),
                    },
                    "checks": test,
                    "sensitive": unstable,
                    "lost": lost,
                    "robust": robust,
                    "alternatives": alternatives,
                }
                candidates[key[0]].append(
                    (
                        (
                            bool(peers) and alternatives >= 2,
                            bool(peers) and alternatives > 0,
                            alternatives > 0,
                            len(own),
                            len(peers),
                        ),
                        card,
                    )
                )
    return [
        card
        for circuit in sorted(candidates)
        for _, card in sorted(
            candidates[circuit], key=lambda row: row[0], reverse=True
        )[:limit]
    ]
