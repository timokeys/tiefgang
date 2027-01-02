"""Engine-Tests: tests/engine_cases.js gegen die Engine aus system/Tiefgang_App.html (ENGINE-START … ENGINE-END).

Läuft mit JavaScriptCore (`jsc`), das jedem Mac beiliegt; ohne jsc wird der Test übersprungen.
"""
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSC = Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc")


@unittest.skipUnless(JSC.exists(), "JavaScriptCore (jsc) nicht gefunden")
class EngineCases(unittest.TestCase):
    def test_engine_cases(self):
        html = (ROOT / "system" / "Tiefgang_App.html").read_text(encoding="utf-8")
        engine = re.search(r"// ENGINE-START.*?// ENGINE-END", html, re.S)
        self.assertIsNotNone(engine, "ENGINE-START/ENGINE-END fehlt in Tiefgang_App.html")
        cases = (ROOT / "tests" / "engine_cases.js").read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "engine_test.js"
            script.write_text(engine.group(0) + "\n" + cases, encoding="utf-8")
            res = subprocess.run([str(JSC), str(script)], capture_output=True, text=True, timeout=120)
        self.assertEqual(res.returncode, 0, res.stderr or res.stdout)
        lines = [l for l in res.stdout.splitlines() if l.startswith(("ok ", "FAIL "))]
        self.assertTrue(lines, "keine Testergebnisse:\n" + res.stdout)
        for line in lines:
            with self.subTest(line.split(":")[0]):
                self.assertTrue(line.startswith("ok "), line)


if __name__ == "__main__":
    unittest.main()
