"""Regel-Audit (Menü 2): prüft das Regelwerk in /rules auf Fehler und Widersprüche.

Prüfungen:
  ❌ Fehler   – ungültige Regex, CatCodes ohne dim_category-Eintrag, unbekannter MatchType
  ⚠️ Hinweise – tote Kategorie-Regeln, Vendoren ohne Kategorie, doppelte Muster,
                gleiche Priority bei verschiedenen Vendoren, Canon/Name-Inkonsistenz
Einzige Änderung: tote Kategorie-Regeln können nach Rückfrage gelöscht werden.
"""
from __future__ import annotations

import re
import sys

from common import (
    ACCOUNTS_FILE, CATEGORY_RULES_FILE, CSV_SEP, DIM_CATEGORY_FILE, LOAN_INTEREST_CAT, LOAN_PRINCIPAL_CAT, LOAN_SCHEDULE_FILE, LOANS_FILE,
    REVIEW_UNKNOWN_CAT, SELF_TRANSFER_CAT, TRANSFER_OPEN_CAT, TX_OVERRIDE_FILE, VENDOR_RULES_FILE, read_rules_csv, regex_error,
)

SYSTEM_CODES = {SELF_TRANSFER_CAT, TRANSFER_OPEN_CAT, REVIEW_UNKNOWN_CAT, LOAN_INTEREST_CAT, LOAN_PRINCIPAL_CAT}


def section(title: str, items: list[str], ok: str, icon: str = "⚠️ ", limit: int | None = None) -> int:
    if not items:
        print(f"✅ {ok}")
        return 0
    print(f"\n{icon} {title} ({len(items)}):")
    for it in items[:limit]:
        print(f"   - {it}")
    if limit and len(items) > limit:
        print(f"   … und {len(items) - limit} weitere")
    return len(items)


def _squash(text) -> str:
    return re.sub(r"[^a-z0-9]", "", str(text).lower().replace("ä", "ae").replace("ö", "oe")
                  .replace("ü", "ue").replace("ß", "ss"))


def names_match(canon, name) -> bool:
    """Canon und Name gelten als konsistent bei gemeinsamem Wort oder Teilstring."""
    t_c = set(re.findall(r"\b\w{3,}\b", str(canon).lower().replace("_", " ")))
    t_n = set(re.findall(r"\b\w{3,}\b", str(name).lower()))
    if not t_c or not t_n or t_c & t_n:
        return True
    c, n = _squash(canon), _squash(name)
    return len(min(c, n, key=len)) >= 3 and (c in n or n in c or c[:5] == n[:5])


def run_audit(interactive: bool = True) -> int:
    print("=" * 50)
    print("   Tiefgang – Regel-Audit")
    print("=" * 50)
    try:
        vr = read_rules_csv(VENDOR_RULES_FILE)
        cr = read_rules_csv(CATEGORY_RULES_FILE)
        dim = read_rules_csv(DIM_CATEGORY_FILE)
        ovr = read_rules_csv(TX_OVERRIDE_FILE) if TX_OVERRIDE_FILE.exists() else None
    except Exception as e:
        print(f"❌ Regeldateien nicht lesbar: {e}")
        return 1

    vendor_canons = set(vr["VendorCanon"].dropna())
    category_canons = set(cr["VendorCanon"].dropna())
    valid_codes = set(dim["CatCode"].dropna())
    errors = 0

    # --- Fehler ---------------------------------------------------------
    bad_regex = [f"vendor_rules Z.{i + 2}: {r['Pattern']!r} → {err}"
                 for i, r in vr.iterrows() if (err := regex_error(r["Pattern"]))]
    bad_regex += [f"category_rules Z.{i + 2}: {r['PurposePattern']!r} → {err}"
                  for i, r in cr.dropna(subset=["PurposePattern"]).iterrows()
                  if (err := regex_error(r["PurposePattern"]))]
    errors += section("Ungültige Regex (Regel wird übersprungen)", bad_regex, "Alle Regex gültig.", "❌")

    used = set(cr["CatCode"].dropna())
    if ovr is not None:
        used |= set(ovr["CatCode"].dropna())
    errors += section("CatCodes ohne Eintrag in dim_category.csv (fehlen in der Kategorie-Hierarchie)",
                      sorted(used - valid_codes), "Alle CatCodes in dim_category vorhanden.", "❌")
    missing_sys = sorted(SYSTEM_CODES - valid_codes)
    errors += section("System-Codes fehlen in dim_category.csv", missing_sys, "System-Codes vorhanden.", "❌")

    bad_type = [f"Z.{i + 2}: {r['MatchType']}" for i, r in vr.iterrows()
                if str(r.get("MatchType", "REGEX")).strip().upper() not in ("REGEX", "NAN")]
    errors += section("Unbekannter MatchType (nur REGEX wird unterstützt)", bad_type, "MatchType ok.", "❌")

    dupe_dim = dim["CatCode"][dim["CatCode"].duplicated()].tolist()
    errors += section("Doppelte CatCodes in dim_category.csv", dupe_dim, "dim_category eindeutig.", "❌")

    if LOANS_FILE.exists():
        loans = read_rules_csv(LOANS_FILE).fillna("")
        sched_ids = set(read_rules_csv(LOAN_SCHEDULE_FILE)["LoanId"].dropna().str.strip()) if LOAN_SCHEDULE_FILE.exists() else set()
        bad_loans = [f"loans Z.{i + 2}: {r['LoanId']} – Muster {r['MatchPattern']!r} → {err}"
                     for i, r in loans.iterrows() if r["MatchPattern"].strip() and (err := regex_error(r["MatchPattern"]))]
        bad_loans += [f"loans Z.{i + 2}: {r['LoanId']} – Vendor {r['VendorCanon']} hat keine Vendor-Regel"
                      for i, r in loans.iterrows() if r["VendorCanon"].strip() not in vendor_canons]
        errors += section("Darlehen (loans.csv)", bad_loans, f"{len(loans)} Darlehen ok.", "❌")
        section("Darlehen ohne Tilgungsplan (Aufteilung nur, wenn Zins/Tilgung im Verwendungszweck stehen)",
                sorted(set(loans["LoanId"].str.strip()) - sched_ids), "Alle Darlehen haben einen Tilgungsplan.", "ℹ️ ")

    if ACCOUNTS_FILE.exists():
        acc = read_rules_csv(ACCOUNTS_FILE).fillna("")
        bad_acc = [f"accounts Z.{i + 2}: {r['Pattern']!r} → {err}"
                   for i, r in acc.iterrows() if r["Pattern"].strip() and (err := regex_error(r["Pattern"]))]
        errors += section("Konten (accounts.csv)", bad_acc, f"{len(acc)} Konto-Muster ok.", "❌")

    # --- Hinweise -------------------------------------------------------
    dead = sorted(category_canons - vendor_canons)
    section("Tote Kategorie-Regeln (VendorCanon hat keine Vendor-Regel)", dead,
            "Keine toten Kategorie-Regeln.")
    if dead and interactive and sys.stdin.isatty():
        if input("   Diese Kategorie-Regeln löschen? (y/N): ").strip().upper() == "Y":
            cr[cr["VendorCanon"].isin(vendor_canons) | cr["VendorCanon"].isna()].to_csv(
                CATEGORY_RULES_FILE, sep=CSV_SEP, index=False, encoding="utf-8-sig")
            print(f"   🗑️  {len(dead)} Vendoren bereinigt.")
        else:
            print("   ▶️  Übersprungen.")

    section("Vendoren ohne Kategorie-Regel (landen als REV.GOV.UNKNW im Review)",
            sorted(vendor_canons - category_canons), "Alle Vendoren haben eine Kategorie-Regel.")

    pat = vr["Pattern"].str.strip().str.lower()
    dupes = vr[pat.duplicated(keep=False)].groupby(pat)["VendorCanon"].apply(lambda s: sorted(set(s)))
    section("Doppelte Muster", [f"{p!r} → {', '.join(c)}" for p, c in dupes.items()], "Keine doppelten Muster.")

    by_prio = vr.groupby("Priority")["VendorCanon"].apply(lambda s: sorted(set(s)))
    ties = [f"Priority {p}: {', '.join(c)}" for p, c in by_prio.items() if len(c) > 1]
    section("Gleiche Priority bei verschiedenen Vendoren (bei Überschneidung entscheidet die Zeilenfolge)",
            ties, "Keine Prioritäts-Gleichstände.", "ℹ️ ", limit=10)

    incons = sorted({f"{r['VendorCanon']} ↔ '{r['VendorName']}'" for _, r in vr.iterrows()
                     if not names_match(r["VendorCanon"], r["VendorName"])})
    section("Canon und Name passen nicht zusammen", incons, "Benennung konsistent.", "ℹ️ ", limit=15)

    many = vr.groupby("VendorCanon").size()
    section("Vendoren mit > 2 Mustern (ggf. zusammenfassen)",
            [f"{c}: {n}" for c, n in many[many > 2].sort_values(ascending=False).items()],
            "Keine stark fragmentierten Vendoren.", "ℹ️ ", limit=10)

    print("\n" + "=" * 50)
    print(f"Audit abgeschlossen: {errors} Fehler." if errors else "Audit abgeschlossen: keine Fehler.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(run_audit())
