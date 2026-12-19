"""Build the static Carbon Tell release archive."""

import hashlib
import io
import json
import re
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent
FIXED_TIMESTAMP = (2026, 12, 18, 0, 0, 0)
MAX_ARCHIVE_BYTES = 6 * 1024 * 1024
FORBIDDEN_SUFFIXES = (".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb")
HEADERS = (
    "/*\n"
    "  Referrer-Policy: no-referrer\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
)


def _version(package_file):
    try:
        version = json.loads(package_file.read_text(encoding="utf-8"))["version"]
    except (OSError, KeyError, json.JSONDecodeError) as error:
        raise SystemExit(f"Could not read the package version from {package_file}.") from error

    match = re.match(r"^(\d+)\.(\d+)(?:\.|$)", str(version))
    if match is None:
        raise SystemExit(f"Invalid package version: {version!r}.")
    if (int(match.group(1)), int(match.group(2))) >= (1, 0):
        approval = package_file.parent / "docs" / "VERSION-1.0-APPROVED.md"
        if not approval.is_file():
            raise SystemExit(
                "Refusing to package version 1.0 or later without "
                "docs/VERSION-1.0-APPROVED.md."
            )
    return str(version)


def _members(root):
    web = root / "web"
    public_data = root / "public-data"
    sources = {
        "index.html": web / "index.html",
        "style.css": web / "style.css",
        "LICENSE": root / "LICENSE",
        "THIRD-PARTY-NOTICES.md": root / "THIRD-PARTY-NOTICES.md",
        "FONT-LICENSE.txt": root / "FONT-LICENSE.txt",
        "public-data/DATA-NOTICE.md": public_data / "DATA-NOTICE.md",
    }
    for path in web.glob("*.js"):
        sources[path.name] = path
    for path in web.glob("*.svg"):
        sources[path.name] = path
    for path in web.glob("*.woff2"):
        sources[path.name] = path
    for path in public_data.rglob("*.json"):
        sources[path.relative_to(root).as_posix()] = path

    if any(not path.is_file() for path in sources.values()):
        missing = sorted(name for name, path in sources.items() if not path.is_file())
        raise SystemExit(f"Release package source files are missing: {', '.join(missing)}")

    members = {name: path.read_bytes() for name, path in sources.items()}
    members["_headers"] = HEADERS.encode("utf-8")
    for name in members:
        if name.lower().endswith(FORBIDDEN_SUFFIXES):
            raise SystemExit(f"Refusing to package disallowed data file: {name}")
    return members


def build(output_folder):
    root = ROOT
    version = _version(root / "package.json")
    output_folder = Path(output_folder)
    output_folder.mkdir(parents=True, exist_ok=True)
    members = _members(root)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, content in sorted(members.items()):
            info = zipfile.ZipInfo(name, FIXED_TIMESTAMP)
            info.create_system = 3
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    contents = buffer.getvalue()
    if len(contents) > MAX_ARCHIVE_BYTES:
        raise SystemExit(
            f"Refusing to write release archive over 6 MB: {len(contents)} bytes."
        )

    archive_path = output_folder / f"carbon-tell-{version}.zip"
    archive_path.write_bytes(contents)
    digest = hashlib.sha256(contents).hexdigest()
    print(f"{archive_path.name} sha256 {digest}")
    return archive_path


if __name__ == "__main__":
    build(Path("dist"))