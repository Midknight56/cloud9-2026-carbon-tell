import hashlib
import json
import posixpath
import re
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock
from urllib.parse import unquote, urlsplit

import package_release
from package_release import build


ROOT = Path(__file__).resolve().parents[1]
MAX_ARCHIVE_BYTES = 6 * 1024 * 1024
FORBIDDEN_SUFFIXES = (".zst", ".jsonl", ".parquet", ".sqlite", ".duckdb")
EXPECTED_HEADERS = (
    "/*\n"
    "  Referrer-Policy: no-referrer\n"
    "  X-Content-Type-Options: nosniff\n"
    "  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\n"
)


class ReleasePackageTests(unittest.TestCase):
    def test_build_is_complete_valid_deterministic_and_small(self):
        version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
        expected_name = f"carbon-tell-{version}.zip"

        with tempfile.TemporaryDirectory() as temporary:
            first = build(Path(temporary) / "first")
            second = build(Path(temporary) / "second")

            self.assertEqual(first.name, expected_name)
            self.assertEqual(second.name, expected_name)
            first_hash = hashlib.sha256(first.read_bytes()).hexdigest()
            second_hash = hashlib.sha256(second.read_bytes()).hexdigest()
            self.assertEqual(first_hash, second_hash)
            self.assertLess(first.stat().st_size, MAX_ARCHIVE_BYTES)

            with zipfile.ZipFile(first) as archive:
                names = archive.namelist()
                members = set(names)
                self.assertEqual(names, sorted(names))
                self.assertTrue(
                    {
                        "index.html",
                        "app.js",
                        "style.css",
                        "public-data/index.json",
                        "public-data/maps.json",
                        "public-data/teams/cloud9.json",
                        "public-data/DATA-NOTICE.md",
                        "_headers",
                    }.issubset(members)
                )
                self.assertEqual(archive.read("_headers").decode("utf-8"), EXPECTED_HEADERS)

                for name in names:
                    self.assertFalse(name.lower().endswith(FORBIDDEN_SUFFIXES), name)
                    info = archive.getinfo(name)
                    self.assertEqual(info.date_time, (2026, 12, 18, 0, 0, 0))
                    self.assertEqual(info.external_attr >> 16, 0o100644)
                    self.assertEqual(info.compress_type, zipfile.ZIP_DEFLATED)
                    if name.lower().endswith(".json"):
                        json.loads(archive.read(name))

                index = json.loads(archive.read("public-data/index.json"))
                self.assertIn("teams", index)
                self.assertIn("featured", index)

                html = archive.read("index.html").decode("utf-8")
                for reference in re.findall(
                    r"\b(?:src|href)\s*=\s*['\"]([^'\"]+)['\"]", html, re.IGNORECASE
                ):
                    parsed = urlsplit(reference)
                    self.assertFalse(parsed.scheme or parsed.netloc, reference)
                    target = posixpath.normpath(unquote(parsed.path))
                    self.assertIn(target, members, reference)

                import_pattern = re.compile(r"\bfrom\s+['\"](\./[^'\"]+)['\"]")
                for name in names:
                    if not name.endswith(".js"):
                        continue
                    text = archive.read(name).decode("utf-8")
                    for reference in import_pattern.findall(text):
                        target = posixpath.normpath(
                            posixpath.join(posixpath.dirname(name), reference[2:])
                        )
                        self.assertIn(target, members, f"{name} imports {reference}")

                text_paths = [
                    name
                    for name in names
                    if name in {"index.html", "app.js"}
                    or (name.startswith("view-") and name.endswith(".js"))
                ]
                forbidden_text = re.compile(r"\binvented\b|practice data|demo data", re.IGNORECASE)
                for name in text_paths:
                    self.assertIsNone(forbidden_text.search(archive.read(name).decode("utf-8")), name)

    def test_version_one_requires_explicit_approval(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "package.json").write_text('{"version": "1.0.0"}', encoding="utf-8")
            with mock.patch.object(package_release, "ROOT", root):
                with self.assertRaisesRegex(SystemExit, "VERSION-1.0-APPROVED\\.md"):
                    build(root / "dist")


if __name__ == "__main__":
    unittest.main()