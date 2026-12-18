"""Prepare normalized map data for rendering and analysis."""


def callout_label(callout):
    region = callout.get("region", "")
    super_region = callout.get("super", "")
    if region == "Spawn":
        side = super_region.removesuffix(" Side")
        return f"{side} Spawn"
    if region == "Site":
        return f"{super_region} Site"
    return f"{super_region} {region}".strip()


def normalize(bounds, x, y):
    if bounds is None or x is None or y is None:
        return None
    try:
        min_x = bounds["min"]["x"]
        min_y = bounds["min"]["y"]
        max_x = bounds["max"]["x"]
        max_y = bounds["max"]["y"]
        nx = (x - min_x) / (max_x - min_x)
        ny = (y - min_y) / (max_y - min_y)
    except (KeyError, TypeError, ZeroDivisionError):
        return None
    if not 0 <= nx <= 1 or not 0 <= ny <= 1:
        return None
    return float(nx), float(ny)


def to_world(bounds, nx, ny):
    min_x = bounds["min"]["x"]
    min_y = bounds["min"]["y"]
    max_x = bounds["max"]["x"]
    max_y = bounds["max"]["y"]
    return (
        min_x + nx * (max_x - min_x),
        min_y + ny * (max_y - min_y),
    )


def _map_callouts(map_name, callouts):
    maps = callouts.get("maps", {}) if isinstance(callouts, dict) else {}
    map_data = maps.get(str(map_name).lower(), {})
    return map_data.get("callouts", [])


def _cell_label(ix, iy):
    return f"{chr(ord('A') + ix)}{iy + 1}"


def cell_names(map_name, bounds, callouts, size=12):
    map_callouts = _map_callouts(map_name, callouts)
    if not map_callouts or not bounds:
        return [_cell_label(ix, iy) for iy in range(size) for ix in range(size)]

    names = []
    for iy in range(size):
        for ix in range(size):
            nx = (ix + 0.5) / size
            ny = (iy + 0.5) / size
            x, y = to_world(bounds, nx, ny)
            nearest = min(
                map_callouts,
                key=lambda callout: (callout["x"] - x) ** 2
                + (callout["y"] - y) ** 2,
            )
            names.append(callout_label(nearest))
    return names


def _normalized_pair(point):
    if point is None or len(point) != 2:
        return None
    nx, ny = point
    if nx is None or ny is None or not 0 <= nx <= 1 or not 0 <= ny <= 1:
        return None
    return float(nx), float(ny)


def density_grid(points, size=64):
    cells = [0] * (size * size)
    for point in points:
        normalized = _normalized_pair(point)
        if normalized is None:
            continue
        nx, ny = normalized
        ix = min(int(nx * size), size - 1)
        iy = min(int(ny * size), size - 1)
        cells[iy * size + ix] += 1
    return {"size": size, "cells": cells}


def map_entry(map_name, bounds, callouts, points, plants):
    map_callouts = _map_callouts(map_name, callouts)
    visible_callouts = []
    for callout in map_callouts:
        position = normalize(bounds, callout.get("x"), callout.get("y"))
        if position is None:
            continue
        nx, ny = position
        visible_callouts.append(
            {
                "name": callout_label(callout),
                "region": callout.get("region"),
                "super": callout.get("super"),
                "nx": round(nx, 4),
                "ny": round(ny, 4),
            }
        )

    normalized_plants = sorted(
        (round(nx, 3), round(ny, 3))
        for plant in plants
        if (position := _normalized_pair(plant)) is not None
        for nx, ny in (position,)
    )

    return {
        "bounds": bounds,
        "callouts": visible_callouts,
        "cellNames": cell_names(map_name, bounds, callouts),
        "density": density_grid(points),
        "plants": [[nx, ny] for nx, ny in normalized_plants],
    }