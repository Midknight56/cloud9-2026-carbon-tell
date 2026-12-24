"""Agent and ability names as the game writes them. The feed holds them in small letters."""

IN_ITS_OWN_WAY = {
    "kay/o": "KAY/O",
    "flash-drive": "FLASH/drive",
    "frag-ment": "FRAG/ment",
    "null-cmd": "NULL/cmd",
    "zero-point": "ZERO/point",
    "from-the-shadows": "From the Shadows",
    "gravnet": "GravNet",
    "hunter's-fury": "Hunter's Fury",
    "light-speed": "Lightspeed",
    "nebula-dissipate": "Nebula / Dissipate",
    "pick-me-up": "Pick-me-up",
}


def label(raw):
    raw = str(raw or "")
    return IN_ITS_OWN_WAY.get(raw, raw.replace("-", " ").title())
