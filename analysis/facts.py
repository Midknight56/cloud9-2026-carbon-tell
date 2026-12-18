"""Extract round-level facts from a VAL series event feed."""

import io
from datetime import datetime

import orjson
import zstandard

from analysis import reader


FEED_MARKERS = (
    b"round-ended-freezetime",
    b"plantBomb",
    b"player-killed-player",
    b"team-won-round",
    b"game-started-round",
    b"series-started-game",
    b"series-!started-game",
)


def _nested(value, *keys):
    for key in keys:
        if not isinstance(value, dict):
            return None
        value = value.get(key)
    return value


def _coordinate(position, axis):
    value = position.get(axis) if isinstance(position, dict) else None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    return None


def _position(state):
    return _nested(state, "game", "position") or {}


def _time(occurred_at):
    return datetime.fromisoformat(occurred_at.replace("Z", "+00:00"))


def _elapsed_ms(occurred_at, freeze_at):
    return round((_time(occurred_at) - freeze_at).total_seconds() * 1000)


def _new_round():
    return {
        "map": None,
        "bounds": None,
        "sides": {},
        "plant": None,
        "winner": None,
        "winType": None,
        "kills": [],
        "operators": [],
        "_freeze_at": None,
    }


def _game_facts(event, game_id):
    state = event.get("seriesState") or {}
    games = state.get("games") or []
    game = next(
        (item for item in games if isinstance(item, dict) and item.get("id") == game_id),
        None,
    )
    if game is None:
        return None, None, {}, []

    map_data = game.get("map") or {}
    sides = {}
    operators = []
    for team in game.get("teams") or []:
        if not isinstance(team, dict):
            continue
        team_id = team.get("id")
        sides[team_id] = team.get("side")
        for player in team.get("players") or []:
            if not isinstance(player, dict):
                continue
            inventory = player.get("inventory") or {}
            items = inventory.get("items") or [] if isinstance(inventory, dict) else []
            holds_operator = any(
                isinstance(item, dict)
                and "operator" in str(item.get("name") or item.get("id") or "").lower()
                for item in items
            )
            if holds_operator:
                operators.append(
                    {
                        "player": player.get("id"),
                        "team": team_id,
                        "agent": _nested(player, "character", "name"),
                    }
                )
    return map_data.get("name"), map_data.get("bounds"), sides, operators


def round_facts(envelopes):
    """Return facts for rounds whose freeze time ended in ``envelopes``."""
    rounds = {}
    current_game = None
    current_round = None
    undone_games = set()

    for envelope in envelopes:
        occurred_at = envelope.get("occurredAt")
        for event in envelope.get("events") or []:
            kind = event.get("type")
            actor = event.get("actor") or {}
            target = event.get("target") or {}

            if kind == "series-started-game":
                current_game = target.get("id")
                current_round = None
                continue

            if kind == "series-!started-game":
                game_id = target.get("id")
                undone_games.add(game_id)
                if current_game == game_id:
                    current_game = None
                if current_round is not None and current_round[0] == game_id:
                    current_round = None
                continue

            if kind == "game-started-round":
                game_id = actor.get("id")
                round_id = target.get("id")
                if game_id is None or round_id is None:
                    current_round = None
                    continue
                current_game = game_id
                current_round = (game_id, round_id)
                rounds[current_round] = _new_round()
                continue

            if current_round is None or current_round not in rounds:
                continue
            fact = rounds[current_round]

            if kind == "round-ended-freezetime":
                fact["_freeze_at"] = _time(occurred_at)
                (
                    fact["map"],
                    fact["bounds"],
                    fact["sides"],
                    fact["operators"],
                ) = _game_facts(event, current_game)
                continue

            freeze_at = fact["_freeze_at"]
            if freeze_at is None or current_round[0] in undone_games:
                continue

            if kind == "player-completed-plantBomb":
                position = _position(_nested(actor, "state") or {})
                fact["plant"] = {
                    "ms": _elapsed_ms(occurred_at, freeze_at),
                    "x": _coordinate(position, "x"),
                    "y": _coordinate(position, "y"),
                    "team": _nested(actor, "state", "teamId"),
                    "player": actor.get("id"),
                }
            elif kind == "team-won-round":
                fact["winner"] = actor.get("id")
                fact["winType"] = _nested(actor, "state", "round", "winType")
            elif kind == "player-killed-player":
                killer_state = actor.get("state") or {}
                victim_state = target.get("state") or {}
                killer_position = _position(killer_state)
                victim_position = _position(victim_state)
                weapon_kills = _nested(actor, "stateDelta", "round", "weaponKills")
                weapon = next(iter(weapon_kills), None) if isinstance(weapon_kills, dict) else None
                fact["kills"].append(
                    {
                        "ms": _elapsed_ms(occurred_at, freeze_at),
                        "killer": actor.get("id"),
                        "kteam": killer_state.get("teamId"),
                        "victim": target.get("id"),
                        "vteam": victim_state.get("teamId"),
                        "weapon": weapon,
                        "kx": _coordinate(killer_position, "x"),
                        "ky": _coordinate(killer_position, "y"),
                        "vx": _coordinate(victim_position, "x"),
                        "vy": _coordinate(victim_position, "y"),
                    }
                )

    return {
        key: {name: value for name, value in fact.items() if not name.startswith("_")}
        for key, fact in rounds.items()
        if fact["_freeze_at"] is not None
        and fact["map"] is not None
        and key[0] not in undone_games
    }


def series_facts(row):
    """Read selected event lines from a compressed series feed."""
    root = reader.data_dir()
    path = (root / row["file"]).resolve()
    if root not in path.parents:
        raise ValueError("Source path outside starter")

    def envelopes():
        with (
            path.open("rb") as compressed,
            zstandard.ZstdDecompressor().stream_reader(compressed) as stream,
        ):
            for raw in io.BufferedReader(stream):
                if any(marker in raw for marker in FEED_MARKERS):
                    yield orjson.loads(raw)

    return round_facts(envelopes())