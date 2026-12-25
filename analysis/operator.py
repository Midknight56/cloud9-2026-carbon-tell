"""Summarize Operator availability and kills for every team."""

from collections import Counter, defaultdict

from .mapdata import normalize
from .names import label


SIDES = {"attacker": "attack", "defender": "defence"}


def operator_profiles(rounds, facts, min_rounds=10):
    groups = defaultdict(list)
    for row in rounds:
        fact = facts.get((row["sid"], row["gid"], row["rid"]))
        if not fact or fact.get("bounds") is None:
            continue
        for team in row["teams"]:
            key = (
                team["name"],
                row["circuit"],
                row["map"],
                SIDES.get(team["side"], team["side"]),
            )
            groups[key].append((row, team, fact))

    profiles = []
    for (team_name, circuit, map_name, side), studied in sorted(groups.items()):
        if len(studied) < min_rounds:
            continue

        holders = Counter()
        holder_players = set()
        with_operator = 0
        own_kills = 0
        kills_against = 0
        timing = [0, 0, 0]
        opening_picks = 0
        referenced_rounds = []

        for row, team, fact in studied:
            team_operators = [
                operator
                for operator in fact.get("operators", [])
                if operator.get("team") == team["id"]
            ]
            if team_operators:
                with_operator += 1
            for agent in {operator.get("agent") for operator in team_operators}:
                holders[agent] += 1
            holder_players.update(
                operator["player"]
                for operator in team_operators
                if operator.get("player") is not None
            )

            all_kills = fact.get("kills", [])
            operator_kills = [
                kill
                for kill in all_kills
                if "operator" in str(kill.get("weapon") or "").lower()
            ]
            own = [kill for kill in operator_kills if kill.get("kteam") == team["id"]]
            against = [kill for kill in operator_kills if kill.get("vteam") == team["id"]]
            own_kills += len(own)
            kills_against += len(against)

            for kill in own:
                if kill["ms"] < 20000:
                    timing[0] += 1
                elif kill["ms"] < 40000:
                    timing[1] += 1
                else:
                    timing[2] += 1

            if own and all_kills:
                first_time = min(kill["ms"] for kill in all_kills)
                first_kills = [kill for kill in all_kills if kill["ms"] == first_time]
                if len(first_kills) == 1 and first_kills[0] in own:
                    opening_picks += 1

            if own or against:
                opponents = sorted(
                    other["name"]
                    for other in row["teams"]
                    if other["id"] != team["id"]
                )
                referenced_rounds.append(
                    (
                        [
                            row["sid"],
                            row["number"],
                            row["round"],
                            row["date"],
                            opponents[0] if opponents else "",
                            row["patch"],
                        ],
                        fact["bounds"],
                        own,
                        against,
                    )
                )

        referenced_rounds.sort(
            key=lambda item: (item[0][3], item[0][0], item[0][1], item[0][2])
        )
        refs = []
        lines = []
        for ref_index, (ref, bounds, own, against) in enumerate(referenced_rounds):
            refs.append(ref)
            for direction, kills in (("own", own), ("against", against)):
                for kill in kills:
                    killer = normalize(bounds, kill.get("kx"), kill.get("ky"))
                    victim = normalize(bounds, kill.get("vx"), kill.get("vy"))
                    if killer is None or victim is None:
                        continue
                    lines.append(
                        [
                            ref_index,
                            round(killer[0] * 1000),
                            round(killer[1] * 1000),
                            round(victim[0] * 1000),
                            round(victim[1] * 1000),
                            kill["ms"],
                            direction,
                        ]
                    )

        holder_rows = [
            [agent, count]
            for agent, count in sorted(
                holders.items(), key=lambda item: (-item[1], str(item[0] or ""))
            )
        ]
        share = with_operator / len(studied)
        if with_operator:
            headline = (
                f"{team_name} had an Operator in {with_operator} of {len(studied)} "
                f"{side} rounds on {label(map_name)} ({round(100 * share)}%)"
            )
            if holder_rows:
                agent, count = holder_rows[0]
                if count < with_operator:
                    headline += (
                        f", most often on {label(agent)} "
                        f"({count} round{'s' if count != 1 else ''})"
                    )
                else:
                    always = "always " if count > 1 else ""
                    headline += f", {always}on {label(agent)}"
            headline += "."
            if own_kills == 1:
                when = "in" if timing[0] else "after"
                headline += f" It made 1 Operator kill, {when} the first 20 seconds."
            elif own_kills:
                headline += (
                    f" It made {own_kills} Operator kills, {timing[0]} of them "
                    "in the first 20 seconds."
                )
        else:
            headline = (
                f"{team_name} had no Operator in {len(studied)} {side} rounds "
                f"on {label(map_name)}."
            )

        profiles.append(
            {
                "team": team_name,
                "circuit": circuit,
                "map": map_name,
                "side": side,
                "rounds": len(studied),
                "withOperator": with_operator,
                "share": share,
                "holders": holder_rows,
                "holderPlayers": len(holder_players),
                "series": len({row["sid"] for row, _, _ in studied}),
                "kills": own_kills,
                "killsAgainst": kills_against,
                "timing": timing,
                "openingPicks": opening_picks,
                "refs": refs,
                "lines": lines,
                "headline": headline,
            }
        )

    return profiles