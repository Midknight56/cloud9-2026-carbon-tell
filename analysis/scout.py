"""Summarize opening ability-start locations for every team."""

from collections import defaultdict

from .origins import grid, tally

SHIFTS = ((0, 0), (0.5, 0), (0, 0.5), (0.5, 0.5))


def shift_floor(points):
    """Lowest top-cell share when the grid edge moves by half a cell."""
    return min(max(grid(points, dx, dy).values()) / len(points) for dx, dy in SHIFTS)


def utility_cards(rounds, names, min_casts=8, min_series=2):
    eligible = defaultdict(list)
    first_casts = defaultdict(list)
    contexts = defaultdict(list)

    for row in rounds:
        circuit = row["circuit"]
        map_name = row["map"]

        for team in row["teams"]:
            identity = team["name"], circuit
            side = {"attacker": "attack", "defender": "defence"}[team["side"]]
            for agent in team["agents"]:
                eligible[identity, map_name, side, agent].append(row)

            earliest = {}
            for use in row["uses"]:
                if use["team"] != team["id"]:
                    continue
                pair = use["agent"], use["ability"]
                if pair not in earliest or use["ms"] < earliest[pair]["ms"]:
                    earliest[pair] = use

            for (agent, ability), use in earliest.items():
                if agent not in team["agents"]:
                    continue
                card_key = identity, map_name, side, agent, ability
                context_key = map_name, side, agent, ability
                opponent = sorted(
                    other["name"]
                    for other in row["teams"]
                    if other["id"] != team["id"]
                )
                record = {
                    "identity": identity,
                    "team": team["name"],
                    "circuit": circuit,
                    "map": map_name,
                    "side": side,
                    "agent": agent,
                    "ability": ability,
                    "round": row,
                    "use": use,
                    "opp": opponent[0] if opponent else "",
                }
                first_casts[card_key].append(record)
                contexts[context_key].append(record)

    cards = []
    for card_key, recorded_casts in first_casts.items():
        identity, map_name, side, agent, ability = card_key
        team_name, circuit = identity
        own = [
            record
            for record in recorded_casts
            if record["use"]["quality"] == "ok"
            and record["use"]["origin"] is not None
        ]
        own.sort(
            key=lambda record: (
                record["round"]["date"],
                record["round"]["sid"],
                record["round"]["number"],
                record["round"]["round"],
            )
        )
        series_ids = {record["round"]["sid"] for record in own}
        if len(own) < min_casts or len(series_ids) < min_series:
            continue

        peer_records = [
            record
            for record in contexts[map_name, side, agent, ability]
            if record["identity"] != identity
            and record["use"]["quality"] == "ok"
            and record["use"]["origin"] is not None
        ]
        team_points = [record["use"]["origin"] for record in own]
        peer_points = [record["use"]["origin"] for record in peer_records]
        team_counts = grid(team_points)
        leader = min(
            team_counts,
            key=lambda cell: (-team_counts[cell], cell[1], cell[0]),
        )
        leader_n = team_counts[leader]
        share = leader_n / len(own)
        callout = names[map_name][leader[1] * 12 + leader[0]]

        alternatives = [
            {"cell": [x, y], "callout": names[map_name][y * 12 + x], "n": count}
            for (x, y), count in sorted(
                (
                    (cell, count)
                    for cell, count in team_counts.items()
                    if cell != leader and count >= 2
                ),
                key=lambda item: (-item[1], item[0][1], item[0][0]),
            )[:2]
        ]

        peer_counts = grid(peer_points)
        # Solid: moving the grid edge by half a cell keeps at least three
        # quarters of the lead. Otherwise the spot sits on a cell border.
        floor = shift_floor(team_points)
        badge = "solid" if floor >= 0.75 * share else "fragile"
        peer_share = peer_counts[leader] / len(peer_points) if peer_points else None

        refs_by_round = {}
        for record in own:
            row = record["round"]
            ref_key = row["sid"], row["number"], row["round"]
            refs_by_round.setdefault(ref_key, record)
        ref_records = sorted(
            refs_by_round.values(),
            key=lambda record: (
                record["round"]["date"],
                record["round"]["sid"],
                record["round"]["number"],
                record["round"]["round"],
            ),
        )
        ref_indexes = {
            (
                record["round"]["sid"],
                record["round"]["number"],
                record["round"]["round"],
            ): index
            for index, record in enumerate(ref_records)
        }
        refs = [
            [
                record["round"]["sid"],
                record["round"]["number"],
                record["round"]["round"],
                record["round"]["date"],
                record["opp"],
                record["round"]["patch"],
            ]
            for record in ref_records
        ]
        casts = [
            [
                ref_indexes[
                    (
                        record["round"]["sid"],
                        record["round"]["number"],
                        record["round"]["round"],
                    )
                ],
                int(round(record["use"]["origin"][0] * 1000)),
                int(round(record["use"]["origin"][1] * 1000)),
                record["use"]["ms"],
            ]
            for record in own
        ]

        dates = sorted({record["round"]["date"] for record in own})
        patches = sorted({record["round"]["patch"] for record in own})
        peer_teams = {record["identity"] for record in peer_records}
        headline = (
            f"{team_name} most often ({round(100 * share)}%) starts "
            f"{agent.title()}'s {ability.replace('-', ' ').title()} at {callout} "
            f"on {map_name.title()} {side}: {leader_n} of {len(own)} rounds, "
            f"{len(series_ids)} series."
        )
        cards.append(
            {
                "team": team_name,
                "circuit": circuit,
                "map": map_name,
                "side": side,
                "agent": agent,
                "ability": ability,
                "abilityName": ability.replace("-", " ").title(),
                "eligible": len(eligible[identity, map_name, side, agent]),
                "recorded": len(recorded_casts),
                "n": len(own),
                "series": len(series_ids),
                "dates": [dates[0], dates[-1]],
                "patches": patches,
                "cells": tally(team_points),
                "leader": list(leader),
                "leaderN": leader_n,
                "share": share,
                "callout": callout,
                "alternatives": alternatives,
                "peers": tally(peer_points),
                "peerN": len(peer_points),
                "peerTeams": len(peer_teams),
                "peerShare": peer_share,
                "badge": badge,
                "shiftFloor": floor,
                "refs": refs,
                "casts": casts,
                "headline": headline,
            }
        )

    return sorted(
        cards,
        key=lambda card: (
            card["team"],
            card["map"],
            card["side"],
            card["agent"],
            card["ability"],
            card["circuit"],
        ),
    )