import re
import tempfile
import unittest
import zipfile
from pathlib import Path
from urllib.parse import unquote, urlsplit

import serve
from package_release import build


ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
CSS = WEB / "style.css"
FONT_LICENSE = ROOT / "FONT-LICENSE.txt"
URL_PATTERN = re.compile(
    r"url\(\s*(?:'([^']*)'|\"([^\"]*)\"|([^)]*?))\s*\)", re.IGNORECASE
)


def _url_value(match):
    return next(value for value in match.groups() if value is not None).strip()


class BundledFontTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = CSS.read_text(encoding="utf-8")

    def test_font_face_files_exist_and_are_the_bundled_woff2_files(self):
        font_faces = re.findall(
            r"@font-face\s*\{([^}]*)\}", self.css, re.IGNORECASE | re.DOTALL
        )
        references = set()

        for font_face in font_faces:
            sources = re.findall(
                r"\bsrc\s*:\s*([^;}]+)", font_face, re.IGNORECASE
            )
            for source in sources:
                for match in URL_PATTERN.finditer(source):
                    reference = _url_value(match)
                    parsed = urlsplit(reference)
                    self.assertFalse(parsed.scheme or parsed.netloc, reference)
                    font_path = (WEB / unquote(parsed.path).lstrip("/")).resolve()
                    self.assertIn(WEB.resolve(), font_path.parents, reference)
                    self.assertTrue(font_path.is_file(), reference)
                    self.assertTrue(
                        font_path.read_bytes().startswith(b"wOF2"), reference
                    )
                    references.add(font_path.relative_to(WEB.resolve()).as_posix())

        bundled_fonts = {
            font.relative_to(WEB).as_posix() for font in WEB.glob("*.woff2")
        }
        self.assertEqual(references, bundled_fonts)

    def test_display_and_text_families_have_font_faces(self):
        font_faces = re.findall(
            r"@font-face\s*\{([^}]*)\}", self.css, re.IGNORECASE | re.DOTALL
        )
        declared_families = {
            match.group(1).strip().strip("\"'").casefold()
            for font_face in font_faces
            for match in re.finditer(
                r"\bfont-family\s*:\s*([^;}]+)", font_face, re.IGNORECASE
            )
        }

        for variable in ("display", "text"):
            with self.subTest(variable=variable):
                match = re.search(
                    rf"--{variable}\s*:\s*([^;]+);", self.css, re.IGNORECASE
                )
                self.assertIsNotNone(match, f"Missing --{variable} family")
                first_family = match.group(1).split(",", 1)[0].strip().strip("\"'")
                self.assertIn(first_family.casefold(), declared_families)

    def test_server_static_pattern_accepts_font_files(self):
        for path in ("/anton-400.woff2", "/inter-700.woff2"):
            with self.subTest(path=path):
                self.assertIsNotNone(serve.STATIC.fullmatch(path))

    def test_release_archive_contains_fonts_and_license(self):
        bundled_fonts = {font.name for font in WEB.glob("*.woff2")}

        with tempfile.TemporaryDirectory() as temporary:
            archive_path = build(Path(temporary))
            with zipfile.ZipFile(archive_path) as archive:
                self.assertTrue(
                    bundled_fonts.union({"FONT-LICENSE.txt"}).issubset(
                        set(archive.namelist())
                    )
                )

    def test_license_names_sil_open_font_license_version_1_1(self):
        license_text = FONT_LICENSE.read_text(encoding="utf-8")
        self.assertEqual(
            license_text.count("SIL OPEN FONT LICENSE Version 1.1"), 2
        )

    def test_css_has_no_remote_urls(self):
        for match in URL_PATTERN.finditer(self.css):
            reference = _url_value(match)
            with self.subTest(reference=reference):
                self.assertFalse(reference.casefold().startswith("http"))


if __name__ == "__main__":
    unittest.main()