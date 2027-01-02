"""Gemeinsame Pfade, Konstanten und Hilfsfunktionen der Python-Werkzeuge (Menü, Regel-Audit, Reset).

Die Kategorisierung selbst rechnet system/Tiefgang_App.html. Alle Pfade sind absolut und hängen nicht vom
aktuellen Arbeitsverzeichnis ab.
"""
from __future__ import annotations

import math
import re
from pathlib import Path

SYSTEM_DIR = Path(__file__).resolve().parent
BASE_DIR = SYSTEM_DIR.parent
INPUT_DIR = BASE_DIR / "input"
RULES_DIR = BASE_DIR / "rules"
OUTPUT_DIR = BASE_DIR / "output"

VENDOR_RULES_FILE = RULES_DIR / "vendor_rules.csv"
CATEGORY_RULES_FILE = RULES_DIR / "category_rules.csv"
DIM_CATEGORY_FILE = RULES_DIR / "dim_category.csv"
INTERNAL_IBANS_FILE = RULES_DIR / "internal_ibans.csv"
TX_OVERRIDE_FILE = RULES_DIR / "tx_override.csv"
LOANS_FILE = RULES_DIR / "loans.csv"
LOAN_SCHEDULE_FILE = RULES_DIR / "loan_schedule.csv"
CONTRACTS_FILE = RULES_DIR / "contracts.csv"          # Entscheidungen zu erkannten Verträgen (ja/nein, gesehen)
ACCOUNTS_FILE = RULES_DIR / "accounts.csv"            # Reihenfolge und Zweck der Konten im Vermögen

CSV_SEP = ";"

# System-Codes der Engine, die in dim_category.csv stehen müssen (prüft das Audit)
REVIEW_UNKNOWN_CAT = "REV.GOV.UNKNW"     # Vendor bekannt, aber keine passende Kategorie-Regel
SELF_TRANSFER_CAT = "TRF.INT.ACCNT"      # interner Übertrag (Paar)
TRANSFER_OPEN_CAT = "REV.TRF.OPEN"       # "intern" markiert, aber keine Gegenbuchung gefunden
LOAN_INTEREST_CAT = "NDS.HOUSE.INTEREST"   # Kreditrate: Zinsanteil (Ausgabe)
LOAN_PRINCIPAL_CAT = "INV.LOAN.REPAY"      # Kreditrate: Tilgungsanteil (Vermögensaufbau)


def input_files() -> list[Path]:
    """Alle Exporte in input/ (*.csv), Name frei wählbar (z. B. „ING Haushalt.csv“), neueste zuerst."""
    if not INPUT_DIR.exists():
        return []
    files = [p for p in INPUT_DIR.iterdir() if p.is_file() and p.suffix.lower() == ".csv"]
    return sorted(files, key=lambda p: -p.stat().st_mtime)


def is_blank(val) -> bool:
    if val is None:
        return True
    if isinstance(val, float) and math.isnan(val):
        return True
    return str(val).strip() in ("", "nan", "NaN", "None", "<NA>")


def regex_error(pattern) -> str | None:
    """Fehlermeldung, wenn das Muster kein gültiger Regex ist (Regeln gelten immer ohne Groß/klein)."""
    if is_blank(pattern):
        return "leeres Muster"
    try:
        re.compile(str(pattern), re.IGNORECASE)
        return None
    except re.error as e:
        return str(e)


def read_rules_csv(path: Path, **kwargs):
    import pandas as pd
    return pd.read_csv(path, sep=CSV_SEP, encoding="utf-8-sig", dtype=str, **kwargs)
