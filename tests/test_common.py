"""Tests der Python-Werkzeuge mit synthetischen Werten – berühren keine echten Dateien.

Start (alle Tests, auch die Engine):  venv.nosync/bin/python -m unittest discover tests
"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "system"))

from audit_rules import names_match  # noqa: E402
from common import regex_error  # noqa: E402


class Common(unittest.TestCase):
    def test_regex_error(self):
        self.assertIsNone(regex_error("(?i)abc"))
        self.assertIsNotNone(regex_error("abc(?i)"))  # globale Flags nur am Anfang erlaubt
        self.assertIsNotNone(regex_error(""))

    def test_audit_names_match(self):
        self.assertTrue(names_match("PERSON_ALEX", "Alex"))
        self.assertTrue(names_match("STADTWERKE_NORD", "Stadtwerke"))
        self.assertFalse(names_match("REWE", "Lidl"))


if __name__ == "__main__":
    unittest.main()
