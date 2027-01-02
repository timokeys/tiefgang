"""Schutz: Tiefgang.html liegt in Git und ist Grundlage der öffentlichen Version, darf also nie Daten enthalten."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class PrivacyTest(unittest.TestCase):
    def test_program_contains_no_data_package(self):
        html = (ROOT / "Tiefgang.html").read_text(encoding="utf-8")
        self.assertIsNone(re.search(r'<script[^>]*id="mm(Data|Demo)"[^>]*>[A-Za-z0-9+/]{20}', html), "Datenpaket in Tiefgang.html")
        self.assertNotIn('<meta name="tiefgang-stand" content="', html.split("<body>")[0])

    def test_output_is_ignored(self):
        self.assertIn("output/", (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines())


if __name__ == "__main__":
    unittest.main()
