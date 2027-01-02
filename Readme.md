# Tiefgang

**Live-Demo:** [timolinde.de/showcase](https://timolinde.de/showcase/) · **Selbst einrichten:** [EINRICHTEN.md](EINRICHTEN.md) · **Mit KI einrichten:** [CLAUDE.md](CLAUDE.md) · Lizenz: [MIT](LICENSE)
**Where is my money? – Bankumsätze automatisch kategorisieren**

Tiefgang (Projektordner: `FinanceEnricher`) liest den Umsatz-Export aller Haushaltskonten aus MoneyMoney, ordnet jede Buchung einem Händler (*Vendor*) und einer Kategorie zu, eliminiert Überträge zwischen den eigenen Konten und zeigt das Ergebnis als Lebens-P&L in `Tiefgang.html`. Bis Version 4.6 hieß die App *MoneyMap*.
Die Zuordnung ist **regelbasiert und nachvollziehbar** (CSV-Regeln). Für Unbekanntes gibt es Vorschläge aus der eigenen Historie und auf Wunsch von Claude (per Zwischenablage oder mit eigenem API-Schlüssel per Knopf). Was übernommen wird, entscheidest du.

## Tiefgang.html – die Oberfläche

**`Tiefgang.html` per Doppelklick öffnen** (am besten in Chrome, Edge oder Arc) → *Projektordner öffnen* → fertig. Ab dem zweiten Start merkt sich die Seite den Ordner: ein Klick auf „Weiter mit …" genügt (je nach Chrome-Einstellung öffnet sie ihn sogar direkt).

| Ansicht | Wofür |
|---|---|
| **Cockpit** | Lebens-P&L in Staffelform (jede Zwischensumme direkt unter ihren Blöcken): Einnahmen, Ausgaben und Privat & Bargeld → Ausgaben gesamt, operatives Ergebnis, Sondereffekte → Überschuss vor Investitionen, Sparen & Investieren → Veränderung des Kontostands (Netto-Cashflow); darunter die operative Sparquote. Pro Monat, Quartal oder Jahr, mit Vorjahresvergleich und Aufklappen bis zum Händler (Lebenshaltung und Lifestyle sind beim Öffnen aufgeklappt). Ein Klick auf die Kachel Einnahmen, Fixkosten oder Variable Kosten filtert die Tabelle darauf. Dazu die **Abstimmung** der Konten und eine **Konten-Tabelle** (z. B. reicht der Fixkosten-Sammler?) |
| **Vermögen** | Nettovermögen: Haus (Kaufpreis, fix) aus `plaene/Vermoegen.xlsx`, Depots aus dem MoneyMoney-Depot-Export in `plaene/`, Kontostände automatisch aus dem Export, Restschuld der Darlehen; Vermögensaufbau pro Jahr (Haus · Invest · Cash) und die Darlehen-Tabelle (Zins, Tilgung, Restschuld Ist vs. Plan) |
| **Fixkosten** | Verträge automatisch erkannt (Rhythmus, teurer, neu, überfällig) und gegen die Überträge „Laufende Kosten → Gemeinschaftskonto" geprüft, mit Vorschlägen für Daueraufträge; reicht das Ansparen? Dazu die nächsten Termine, Haushaltsplan gegen Ist, Versicherungsliste gegen Zahlungen |
| **Zuordnen** | Unbekannte Buchungen: Kategorie wählen → „Regel anlegen" (wirkt sofort). 💡 Vorschläge aus eurer Historie, 🤖 KI-Vorschläge mit Claude. Oben: Überträge ohne Gegenbuchung und Lücken im Export |
| **Analyse** | Startseite: Wasserfall des Jahres (Δ VJ grün/rot nach IBCS; grau, wenn das Δ überwiegend aus der Kreditrate stammt, also nur Zins und Tilgung sich verschoben haben, Aufteilung im Tooltip) und die Ausgaben-Karte wie am iPhone (Umschalter **Datum \| Betrag**: neueste/älteste Ausgaben mit Kategorie, Verwendungszweck und Konto, oder größte/kleinste Händler mit Anzahl, Kategorie, Anteil und Ø je Buchung; Zeile anklicken = Buchung bzw. Händler-Analyse öffnen). Darin: Entwicklung einer Kategorie oder eines Händlers („Lidl", „Lebensmittel"), Monatsverlauf mit gleitendem Durchschnitt. Die Aufteilung klappt per Klick bis zum Händler auf; Monate/Quartale umschaltbar, Klick auf einen Balken filtert auf diesen Zeitraum, Klick auf eine Zeile der Aufteilung filtert Diagramm und Buchungen auf sie |
| **Buchungen** | Suchen, filtern, sortieren (Klick auf Datum, Name, Betrag, Händler oder Kategorie), einzelne Buchung umkategorisieren |
| **Zuordnen › Regeln** | Umschalter oben in Zuordnen: Händler, Muster und Kategorien pflegen, **neue Kategorien anlegen**, Diagnose |

- Die Seite rechnet alles selbst (Engine in `Tiefgang.html`). Python braucht es nur für das Menü (Regel-Audit, Reset).
- **Speichern** (⌘S) schreibt nach `rules/`. Vorher wird eine Sicherung in `rules/_backup/` angelegt. In Safari werden die Dateien stattdessen heruntergeladen.
- **Export CSV** (in schmaleren Fenstern nur „CSV“) schreibt `output/transactions_enriched.csv` (eine Zeile je Buchung, Betrag mit Dezimalkomma, Kategorie-Hierarchie) für eigene Auswertungen.
- **iOS** (Knopf mit Handy-Symbol) schreibt `output/Tiefgang_iOS.html`: eine einzelne Datei zum Nachschauen am Handy (Übersicht, Verlauf, Suche, Vermögen), nur lesen. Sie wird auch bei jedem Öffnen von Tiefgang und nach jedem Speichern automatisch erneuert. Am iPhone öffnet die kostenlose App Scriptable sie mit dem Skript `system/Tiefgang_iPhone.js` (Vorschau und Chrome führen lokale Dateien nicht mit JavaScript aus). Siehe [Handbuch 5.1](Handbuch.md#51-am-handy-nachschauen).
- Alle Exporte in `input/` werden zusammengeführt, doppelte Buchungen fallen weg. So lässt sich auch eine Lücke im Export nachträglich füllen.
- **Neue Konten** im Export erkennt Tiefgang selbst: Die IBAN wird als eigenes Konto gelernt (`rules/internal_ibans.csv`), Überträge dorthin gelten dann als intern. Ein Konto mit kurzer Historie verschiebt den Start des Cockpits (erster Monat, in dem alle Konten Daten haben).
- **PayPal:** Die PayPal-Konten als eigene Datei nach `input/` exportieren (Name mit „PayPal“). Sie zählen nicht als Haushaltskonten: Tiefgang holt sich daraus nur den Händler zu den PayPal-Abbuchungen eurer Haushaltskonten. Privat bezahlte PayPal-Käufe bleiben außen vor ([Handbuch 3.5a](Handbuch.md#35a-paypal-konten)).
- **Depots nicht nach `input/`:** Ein Verrechnungskonto (z. B. Trade Republic) würde sonst als eigenes Konto gelten – die Sparraten verschwänden als „interner Übertrag“ aus der Sparquote, die Käufe im Depot erschienen als Ausgaben. Depot-Exporte gehören nach `plaene/`.
- Das Cockpit startet im ersten vollen Monat, in dem **alle** Konten Daten haben (aktuell 12/2024). Kacheln, Tabelle, Trends und Analyse zählen erst ab dann. Ältere Daten: Häkchen „Historie".
- **Datenschutz:** Die Seite darf per Content-Security-Policy keine Netzwerkverbindung aufbauen, einzige Ausnahme ist `api.anthropic.com` für die KI-Vorschläge. Dafür kopierst du einen Text selbst nach Claude (nur Name, Zweck, Anzahl; keine Beträge, keine IBANs), oder die Seite schickt genau diesen Text auf Klick direkt, wenn ein Schlüssel in `system/anthropic.key` liegt.

## Schnellstart

| Schritt | Was | Wie |
|---|---|---|
| 1 | Exporter installieren (einmalig) | `system/FinanceEnricher.lua` nach MoneyMoney → *Hilfe → Datenbankverzeichnis zeigen* → `Extensions/` kopieren |
| 2 | Umsätze exportieren | MoneyMoney → Kontogruppe (z. B. „ING Haushalt“) markieren → *Umsätze exportieren* → Format **FinanceEnricher CSV** → in `input/` speichern, z. B. `input/ING Haushalt.csv` (Name frei) |
| 3 | Starten | `Tiefgang.html` öffnen → *Projektordner öffnen* (oder Doppelklick auf **`Tiefgang.command`** → **1**) |

`Tiefgang.html` braucht kein Python. Das Menü (`Tiefgang.command`) richtet beim ersten Start die Python-Umgebung (`venv.nosync/`) selbst ein; Voraussetzung ist Python ≥ 3.11 auf dem Mac.

## Wie gerechnet wird: Konsolidierung wie im Konzern

Alle Konten des Haushalts (aktuell Gemeinschaftskonto, Gehalt, Laufende Kosten, Sparkonto) bilden den Konsolidierungskreis.

| Flussart | Kategorie | Im Cockpit |
|---|---|---|
| Einnahme / Ausgabe | `INC.*`, `NDS.*`, `WNT.*` | operatives Ergebnis (P&L) |
| Sondereffekte | `SPC.*` (z. B. Dach, Modernisierung) | Ergebnis, aber getrennt ausgewiesen |
| Sparen | `INV.*` (Depot, Krypto, **Tilgung**) | unter dem Strich |
| Privat & Bargeld | `PRV.*`: Einlagen/Entnahmen je Person, Bargeld, eigene Konten außerhalb (ING, Revolut) | Konsum: im operativen Ergebnis und in der Sparquote, eigener Block |
| Intern | `TRF.INT.ACCNT` | eliminiert – **nur mit gefundener Gegenbuchung** |
| Offen | `REV.TRF.OPEN` | „Ungeklärt" + Zuordnen: intern markiert, aber keine Gegenbuchung |

Kreditraten werden in **Zins** (Ausgabe, Wohnen) und **Tilgung** (Sparen) geteilt. Die operative Sparquote wird aufgeteilt in **Immobilie** (Tilgung), **Investment** (Depot, Krypto) und **Cash** (bleibt auf den Konten; mit den Sondereffekten zusammen genau die Veränderung des Kontostands). Sparpläne für die Kinder zählen als Familienausgabe, weil die Depots den Kindern gehören.

Ein Übertrag gilt nur als intern, wenn auf einem anderen eigenen Konto die Gegenbuchung liegt (gleicher Betrag, ±3 Tage). Darum ist der Saldo aller eliminierten Buchungen immer genau 0, und was nicht aufgeht, wird sichtbar statt still zu verschwinden.

## Menü (`Tiefgang.command`)

1. **Tiefgang.html öffnen**
2. **Audit**: prüft das Regelwerk auf Fehler (ungültige Regex, fehlende Kategorien, Darlehen, Konto-Muster …).
- **R** Reset für die Weitergabe (löscht persönliche Daten, Handbuch Kapitel 6).

Details stehen im [Handbuch](Handbuch.md), die Technik in [System_context.md](system/System_context.md).

## Ordner

| Ordner | Inhalt | Privat? |
|---|---|---|
| `input/` | Umsatz-Exporte der Haushaltskonten (`*.csv`, Name frei) und der PayPal-Konten (Name mit „PayPal“); **kein Depot-Export** hier | 🔒 ja |
| `rules/` | Regelwerk: Vendoren, Kategorien, eigene IBANs, Overrides, Darlehen und Tilgungsplan, Reihenfolge und Zweck der Konten (`accounts.csv`), Entscheidungen zu Verträgen (`contracts.csv`) | 🔒 ja |
| `plaene/` | Excel-Listen zum Pflegen: `Haushaltsplan.xlsx`, `Versicherungen.xlsx` (Reiter Fixkosten), `Vermoegen.xlsx` und ein Depot-Export aus MoneyMoney (`*.csv` mit ISIN/Wert) für den Reiter Vermögen; dazu die alte Haushaltsrechnung als Archiv | 🔒 ja |
| `output/` | Ergebnisse und Reports | 🔒 ja |
| `archive/` | alte Programmstände **inkl. Daten** | 🔒 ja |
| `system/` | Python-Werkzeuge (Menü, Audit, Reset), iPhone-Skript, MoneyMoney-Exporter, Technik-Doku | nein |
| `tests/` | automatische Tests mit erfundenen Daten | nein |
| `konzepte/` | Ideen und Recherchen für Nebenprojekte (z. B. [Slim-Modus](konzepte/Slim-Modus.md) fürs Handy, inzwischen umgesetzt) | nein |

## Datenschutz
- Alles läuft lokal. Einzige mögliche Verbindung: „✨ Direkt an Claude senden“ bei den KI-Vorschlägen, nur auf Klick und nur mit Schlüssel in `system/anthropic.key` (nicht im Git, Reset löscht ihn). Ohne Schlüssel baut kein Programmteil eine Verbindung auf.
- `output/Tiefgang_iOS.html` und `output/Tiefgang_komplett.html` enthalten eure Buchungen im Klartext und sind nur durch den geteilten iCloud-Ordner geschützt. Nicht per Mail/Messenger weiterschicken. Auch sie dürfen nichts nachladen und nichts senden.
- Nur wenn du „🤖 KI-Vorschläge“ nutzt, gibst du selbst Text an Claude weiter: Name und Zweck der *unbekannten* Buchungen (lange Nummern maskiert), Anzahl, Richtung, eure Kategorien und die häufigsten Händlernamen. Keine Beträge, keine IBANs. Den Text siehst du vor dem Kopieren bzw. Senden.
- Wer den Ordner weitergibt, liest vorher [Handbuch, Kapitel 6](Handbuch.md#6-reset-weitergabe-an-eine-andere-person).

## Entwicklung
```bash
venv.nosync/bin/python -m unittest discover tests     # alle Tests mit erfundenen Daten, auch die Engine (via JavaScriptCore)
```
Der Code ist in Git versioniert (nur Code und Doku; alle Datenordner stehen in `.gitignore`). Die Engine steht in `Tiefgang.html` zwischen `ENGINE-START` und `ENGINE-END`; neue Regeln der Engine bekommen einen Fall in `tests/engine_cases.js`.

---
*Timo Linde · 2026*
