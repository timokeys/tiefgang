"""Schutz: Tiefgang.html enthält echte Daten und darf nie in Git; das Programm system/Tiefgang_App.html darf nie Daten enthalten."""
import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class PrivacyTest(unittest.TestCase):
    def test_program_contains_no_data_package(self):
        html = (ROOT / "system" / "Tiefgang_App.html").read_text(encoding="utf-8")
        self.assertIsNone(re.search(r'<script[^>]*id="mm(Data|Ios|Demo)"[^>]*>[A-Za-z0-9+/]{20}', html), "Datenpaket im Programm")
        self.assertNotIn('<meta name="tiefgang-stand" content="', html.split("<body>")[0])

    def test_data_files_are_ignored(self):
        lines = (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
        for entry in ("/Tiefgang.html", "output/"):
            self.assertIn(entry, lines)

    def test_data_file_is_not_tracked(self):
        if not (ROOT / ".git").exists():
            self.skipTest("kein Git-Ordner")
        cmd = ["git", "ls-files", "--", "Tiefgang.html", "output"]
        for prefix in ([], ["/usr/bin/arch", "-arm64"]):   # Intel-Python unter Rosetta: git sonst nicht startbar
            try:
                res = subprocess.run(prefix + cmd, cwd=ROOT, capture_output=True, text=True)
            except OSError:
                continue
            if res.returncode == 0:
                break
        else:
            self.skipTest("git nicht verfügbar")
        self.assertEqual(res.stdout.strip(), "", "Datei mit Daten ist in Git")


if __name__ == "__main__":
    unittest.main()
