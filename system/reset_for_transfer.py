"""Reset für Weitergabe (Menü R): entfernt persönliche Daten, behält die Struktur.

Geleert (nur Kopfzeile bleibt): vendor_rules, category_rules, internal_ibans, tx_override, loans, loan_schedule, accounts, contracts
Gelöscht: alle Exporte in input/ (*.csv), alles in output/, Tiefgang.html (enthält Daten), system/anthropic.key (Claude-API-Schlüssel), eine alte system/config_local.py
Nicht angefasst (manuell prüfen!): rules/_backup/, plaene/ (inkl. Haushaltsplan.xlsx, Versicherungen.xlsx, Vermoegen.xlsx, Depot-Export), dim_category.csv (Personen-Kategorien!)
"""
from __future__ import annotations

import sys

import pandas as pd
from common import (
    ACCOUNTS_FILE, CATEGORY_RULES_FILE, CONTRACTS_FILE, CSV_SEP, INTERNAL_IBANS_FILE, LOAN_SCHEDULE_FILE, LOANS_FILE, OUTPUT_DIR, SYSTEM_DIR,
    TX_OVERRIDE_FILE, VENDOR_RULES_FILE, input_files,
)


def wipe_csv(path) -> None:
    if path.exists():
        header = pd.read_csv(path, sep=CSV_SEP, nrows=0, encoding="utf-8-sig")
        header.to_csv(path, sep=CSV_SEP, index=False, encoding="utf-8-sig")
        print(f"✅ Geleert: rules/{path.name}")


def main() -> int:
    for f in (VENDOR_RULES_FILE, CATEGORY_RULES_FILE, INTERNAL_IBANS_FILE, TX_OVERRIDE_FILE, LOANS_FILE, LOAN_SCHEDULE_FILE, ACCOUNTS_FILE, CONTRACTS_FILE):
        wipe_csv(f)

    for f in input_files():
        f.unlink()
        print(f"✅ Entfernt: input/{f.name}")

    if OUTPUT_DIR.exists():
        for f in OUTPUT_DIR.iterdir():
            if f.is_file():
                f.unlink()
        print("✅ Geleert: output/")

    main_file = SYSTEM_DIR.parent / "Tiefgang.html"   # Programm + Daten; entsteht beim nächsten Öffnen aus system/Tiefgang_App.html neu
    if main_file.exists():
        main_file.unlink()
        print("✅ Entfernt: Tiefgang.html (enthielt Daten)")

    for name, what in (("anthropic.key", "Claude-API-Schlüssel"), ("config_local.py", "alter API-Key")):
        local = SYSTEM_DIR / name
        if local.exists():
            local.unlink()
            print(f"✅ Entfernt: system/{name} ({what})")

    print("\n⚠️  Noch manuell erledigen:")
    print("   - dim_category.csv: Personen-Kategorien (PRV.PERS.*) umbenennen oder löschen")
    print("   - rules/_backup/ enthält alte Regeln und Stände mit Daten → Ordner löschen")
    print("   - plaene/ (Haushaltsplan, Versicherungen, Vermögen, Depot-Export) → Ordner löschen")
    print("   - rules/dim_category.csv auf private Namen prüfen")
    print("   - falls noch vorhanden: Schlüsselbund-Eintrag 'MoneyMapAI' entfernen")
    return 0


if __name__ == "__main__":
    sys.exit(main())
