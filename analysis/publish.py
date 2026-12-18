"""Build small, static JSON files for the public scouting screen."""

import json
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from analysis import mapdata, operator, scout


ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DATA = (ROOT / "public-data").resolve()
MAX_FILE_BYTES = 3_000_000
MAX_TOTAL_BYTES = 40_000_000


def _slug(value):
    parts = []
    separator = False
    folded = unicodedata.normalize("NFKD", str(value or "")).encode("ascii", "ignore").decode("ascii")
    for character in folded.lower():
        if character.isalnum():
            if separator and parts:
                parts.append("-")
            parts.append(character)
            separator = False
        else:
            separator = True
    return "".join(parts)


def _cloud9(name):
    return "cloud9" in str(name).casefold()


def _date_range(dates):
    ordered = sorted(date for date in dates if date is not None)
    return [ordered[0], ordered[-1]] if ordered else [None, None]


def _leader_median_ms(card):
    """Median start time (ms) of the casts in the leading cell."""
    times = sorted(
        cast[3]
        for cast in card["casts"]
        if min(11, int(12 * cast[1] / 1000)) == card["leader"][0]
        and min(11, int(12 * cast[2] / 1000)) == card["leader"][1]
    )
    return times[len(times) // 2] if times else 0


def _worth_featuring(card):
    """A habit at the spawn door in the first second says nothing to a coach."""
    return "Spawn" not in card["callout"] and _leader_median_ms(card) >= 1000


def _featured(cards):
    cards = [card for card in cards if _worth_featuring(card)]
    order = lambda card: (
        -card["share"] * min(card["n"], 40),
        card["team"].casefold(),
        card["circuit"].casefold(),
        card["map"].casefold(),
        card["side"],
        card["agent"],
        card["ability"],
    )
    candidates = [
        card
        for card in cards
        if _cloud9(card["team"])
        and card["n"] >= 12
        and card["share"] >= 0.5
        and card["badge"] == "solid"
    ]
    candidates.sort(key=order)

    selected = []
    per_team = defaultdict(int)
    selected_keys = set()

    def add(card):
        key = (
            card["team"],
            card["circuit"],
            card["map"],
            card["side"],
            card["agent"],
            card["ability"],
        )
        if key in selected_keys or per_team[card["team"]] >= 2:
            return
        selected_keys.add(key)
        per_team[card["team"]] += 1
        selected.append(card)

    for card in candidates:
        add(card)
        if len(selected) >= 6:
            break

    selected.sort(key=order)
    return [
        {
            "team": card["team"],
            "circuit": card["circuit"],
            "slug": None,
            "map": card["map"],
            "side": card["side"],
            "agent": card["agent"],
            "ability": card["ability"],
            "headline": card["headline"],
            "n": card["n"],
            "share": card["share"],
        }
        for card in selected
    ]


def build_public(rounds, facts, callouts, min_casts=8):
    """Return the relative public-data filenames and their JSON objects."""
    bounds = {}
    for row in rounds:
        fact = facts.get((row["sid"], row["gid"], row["rid"]))
        if fact and fact.get("bounds") is not None:
            bounds.setdefault(row["map"], fact["bounds"])

    names = {
        map_name: mapdata.cell_names(map_name, bounds.get(map_name), callouts)
        for map_name in {row["map"] for row in rounds}
    }
    points = defaultdict(list)
    plants = defaultdict(list)
    for row in rounds:
        map_name = row["map"]
        for use in row.get("uses", []):
            if use.get("quality") == "ok" and use.get("origin") is not None:
                points[map_name].append(use["origin"])

        fact = facts.get((row["sid"], row["gid"], row["rid"]))
        if not fact:
            continue
        map_bounds = bounds.get(map_name)
        for kill in fact.get("kills", []):
            for x_key, y_key in (("kx", "ky"), ("vx", "vy")):
                position = mapdata.normalize(
                    map_bounds, kill.get(x_key), kill.get(y_key)
                )
                if position is not None:
                    points[map_name].append(position)

        plant = fact.get("plant")
        if plant:
            position = mapdata.normalize(map_bounds, plant.get("x"), plant.get("y"))
            if position is not None:
                point = list(position)
                points[map_name].append(point)
                plants[map_name].append(point)

    map_entries = {
        map_name: mapdata.map_entry(
            map_name,
            map_bounds,
            callouts,
            points[map_name],
            plants[map_name],
        )
        for map_name, map_bounds in sorted(bounds.items())
    }

    cards = scout.utility_cards(rounds, names, min_casts=min_casts)
    profiles = operator.operator_profiles(rounds, facts)

    teams = {}
    for row in rounds:
        for team in row["teams"]:
            identity = team["name"], row["circuit"]
            stats = teams.setdefault(
                identity,
                {
                    "rounds": 0,
                    "series": set(),
                    "maps": set(),
                    "dates": set(),
                    "facedCloud9": False,
                },
            )
            stats["rounds"] += 1
            stats["series"].add(row["sid"])
            stats["maps"].add(row["map"])
            stats["dates"].add(row.get("date"))
            if any(
                other is not team and _cloud9(other["name"])
                for other in row["teams"]
            ):
                stats["facedCloud9"] = True

    base_slugs = defaultdict(list)
    for identity in teams:
        base_slugs[_slug(identity[0]) or "team"].append(identity)
    slugs = {}
    for base, identities in base_slugs.items():
        for identity in identities:
            if len(identities) == 1:
                slug = base
            else:
                slug = f"{base}-{_slug(identity[1]) or 'circuit'}"
            slugs[identity] = slug

    used_slugs = set()
    for identity in sorted(
        slugs, key=lambda pair: (pair[0].casefold(), pair[1].casefold())
    ):
        slug = slugs[identity]
        unique = slug
        suffix = 2
        while unique in used_slugs:
            unique = f"{slug}-{suffix}"
            suffix += 1
        slugs[identity] = unique
        used_slugs.add(unique)

    utility_by_team = defaultdict(list)
    for card in cards:
        utility_by_team[card["team"], card["circuit"]].append(card)
    operator_by_team = defaultdict(list)
    for profile in profiles:
        operator_by_team[profile["team"], profile["circuit"]].append(profile)

    team_index = []
    files = {"maps.json": map_entries}
    for identity, stats in teams.items():
        name, circuit = identity
        utility = utility_by_team[identity]
        operator_profiles = operator_by_team[identity]
        team_slug = slugs[identity]
        dates = _date_range(stats["dates"])
        team_index.append(
            {
                "name": name,
                "circuit": circuit,
                "slug": team_slug,
                "rounds": stats["rounds"],
                "series": len(stats["series"]),
                "maps": sorted(stats["maps"]),
                "cards": len(utility),
                "profiles": len(operator_profiles),
                "dates": dates,
                "isCloud9": _cloud9(name),
                "facedCloud9": stats["facedCloud9"],
            }
        )
        files[f"teams/{team_slug}.json"] = {
            "team": name,
            "circuit": circuit,
            "slug": team_slug,
            "utility": utility,
            "operator": operator_profiles,
        }

    team_index.sort(
        key=lambda entry: (
            0 if entry["isCloud9"] else 1 if entry["facedCloud9"] else 2,
            entry["name"].casefold(),
            entry["circuit"].casefold(),
        )
    )
    dates = [row.get("date") for row in rounds]
    all_cards = _featured(cards)
    for item in all_cards:
        item["slug"] = slugs[item["team"], item["circuit"]]

    files["index.json"] = {
        "teams": team_index,
        "maps": sorted(map_entries),
        "counts": {
            "rounds": len(rounds),
            "series": len({row["sid"] for row in rounds}),
            "teams": len(teams),
            "utilityCards": len(cards),
            "operatorProfiles": len(profiles),
        },
        "range": _date_range(dates),
        "report": {},
        "generated": "",
        "featured": all_cards,
    }
    return files


def write_public(files, folder, report):
    """Atomically write a validated public-data rebuild and prune stale teams."""
    target_folder = Path(folder).resolve()
    if target_folder != PUBLIC_DATA and not target_folder.is_relative_to(PUBLIC_DATA):
        raise ValueError(
            "Public data must be written inside this repository's public-data folder."
        )

    if "index.json" not in files:
        raise ValueError("Public files must include index.json.")
    index = files["index.json"]
    index["report"] = report
    index["generated"] = datetime.now(timezone.utc).date().isoformat()

    serialized = {}
    for name, value in files.items():
        relative = Path(name)
        target = (target_folder / relative).resolve()
        normalized_name = (
            target.relative_to(target_folder).as_posix()
            if target.is_relative_to(target_folder)
            else ""
        )
        if (
            relative.is_absolute()
            or target == target_folder
            or not target.is_relative_to(target_folder)
            or normalized_name in ("DATA-NOTICE.md", "valorant-callouts.json")
        ):
            raise ValueError(f"Invalid public data filename: {name}")
        data = json.dumps(
            value,
            separators=(",", ":"),
            ensure_ascii=False,
            sort_keys=True,
        ).encode("utf-8")
        if len(data) > MAX_FILE_BYTES:
            raise ValueError(f"Public data file exceeds 3 MB: {name}")
        serialized[target] = (normalized_name, data)

    total_bytes = sum(len(data) for _, data in serialized.values())
    if total_bytes > MAX_TOTAL_BYTES:
        raise ValueError("Public data files exceed 40 MB in total.")

    target_folder.mkdir(parents=True, exist_ok=True)
    for target, (_, data) in serialized.items():
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".partial")
        partial.write_bytes(data)
        partial.replace(target)

    teams_folder = target_folder / "teams"
    if teams_folder.is_dir():
        written_team_files = {
            name for name, _ in serialized.values() if name.startswith("teams/")
        }
        for stale in teams_folder.glob("*.json"):
            if stale.relative_to(target_folder).as_posix() not in written_team_files:
                stale.unlink()

    return total_bytes