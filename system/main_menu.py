"""Tiefgang – Hauptmenü. Start über Tiefgang.command im Projektordner."""
from __future__ import annotations

import os
import subprocess
import sys

from common import BASE_DIR, SYSTEM_DIR, input_files

PYTHON = sys.executable


def run(script: str) -> int:
    return subprocess.run([PYTHON, str(SYSTEM_DIR / script)]).returncode


def open_file(path) -> None:
    if path.exists():
        subprocess.run(["open", str(path)])
    else:
        print(f"❌ {path.name} existiert (noch) nicht.")


def status_line() -> str:
    parts = []
    files = input_files()
    if files:
        from datetime import datetime
        newest = max(f.stat().st_mtime for f in files)
        parts.append(f"{len(files)} Export(e) in input/, neuester vom {datetime.fromtimestamp(newest):%d.%m.%Y}")
    else:
        parts.append("⚠️ kein Export in input/")
    return " · ".join(parts)


MENU = """
==================================================
                 🌊  TIEFGANG  🌊
          Haushaltsfinanzen wie im Konzern
==================================================
  {status}
--------------------------------------------------
  1 🗺️  Tiefgang.html öffnen (Cockpit, Zuordnen, Export, KI-Vorschläge)
  2 🔍 Regel-Audit
--------------------------------------------------
  R ⚠️  Reset für Weitergabe (löscht persönliche Daten)
  Q 🚪 Beenden
=================================================="""


def main() -> None:
    while True:
        os.system("clear")
        print(MENU.format(status=status_line()))
        choice = input("📍 Auswahl: ").strip().upper()

        if choice == "1":
            main = BASE_DIR / "Tiefgang.html"   # Programm + Daten; fehlt sie noch, das Programm allein
            open_file(main if main.exists() else BASE_DIR / "system" / "Tiefgang_App.html")
            continue
        elif choice == "2":
            run("audit_rules.py")
        elif choice == "R":
            print("\n⚠️  RESET: Regeln, IBANs, Overrides, Export und Ausgaben werden gelöscht.")
            print("   Vorher Handbuch Kapitel 6 lesen und ein Backup anlegen!")
            if input("   Zum Bestätigen RESET eingeben: ").strip() == "RESET":
                run("reset_for_transfer.py")
            else:
                print("🛡️  Abgebrochen – nichts geändert.")
        elif choice == "Q":
            print("🚪 Bis zum nächsten Mal!")
            break
        else:
            continue
        input("\n↩️  ENTER: zurück zum Menü")


if __name__ == "__main__":
    main()
