# Anweisung für KI-Assistenten: Tiefgang einrichten und pflegen

Du hilfst einer Person, Tiefgang für ihren eigenen Haushalt einzurichten. Tiefgang ist eine Haushalts-Finanzanalyse in einer einzigen Datei (`system/Tiefgang_App.html`), die lokal im Browser rechnet. Lies zuerst `EINRICHTEN.md` (Einrichtung, Eingabeformat), bei Bedarf `Handbuch.md` (Regel-Logik) und `system/System_context.md` (Technik).

Antworte auf Deutsch und kurz. Erkläre Fachbegriffe beim ersten Mal in einem Halbsatz.

## Datenschutz: nicht verhandelbar
- **Bankdaten bleiben lokal.** `input/`, `rules/`, `plaene/`, `output/`, `archive/` und `system/anthropic.key` enthalten persönliche Daten. Nie committen, nie pushen, nie in einen Web-Request, ein Issue, einen Gist oder einen anderen externen Dienst geben.
- Lies Umsätze nur, wenn es für die Aufgabe nötig ist. Rechne lieber mit Zählern als mit Beträgen, und gib im Chat keine Beträge, IBANs oder Namen Dritter aus, die nicht gebraucht werden.
- Für Formate genügen die **Kopfzeile** und eine **anonymisierte** Beispielzeile. Frag danach, statt ganze Exporte zu lesen.
- Prüfe vor jedem `git add`/`commit` mit `git status`, dass nur Code und Doku dabei sind. `rules_start/` ist der allgemeine Regelsatz zum Start und darf ins Repo; persönliche Regeln (Personen, Arbeitgeber, Kredite, IBANs) gehören nur nach `rules/`.
- Die KI-Vorschläge in der App senden nur Name und Zweck. Schlag keine Änderung vor, die Beträge oder IBANs nach außen gibt.

## Arbeitsweise
- Vor Änderungen am Code (`system/Tiefgang_App.html`, `system/*.py`) kurz sagen, was du vorhast, und auf ein OK warten. Regeln in `rules/` anlegen darfst du, wenn die Person darum bittet.
- Die Rechenlogik steht zwischen `// ENGINE-START` und `// ENGINE-END` in `system/Tiefgang_App.html`. Nach Änderungen dort laufen `python3 -m unittest discover -s tests` (ohne Fehler).
- Nach Änderungen an Regeln von Hand: das Regel-Audit laufen lassen (`./venv.nosync/bin/python3 system/audit_rules.py` oder Menü 2 in `Tiefgang.command`).
- CSV-Dateien in `rules/`: Semikolon, UTF-8 mit BOM, Kopfzeile unverändert lassen.

## Typische Aufgaben beim Einrichten
1. **Export umwandeln:** Passt der Bank-Export nicht zum Format aus `EINRICHTEN.md` Abschnitt 3, schreib ein kleines lokales Skript `system/convert_<bank>.py`. Es liest die Original-CSV und schreibt `input/<Konto>.csv` mit den Spalten `Date;Name;Purpose;Amount;OwnAccount;OwnIBAN;OtherIBAN;ID`. Achte auf das Vorzeichen (Ausgabe negativ), getrennte Soll/Haben-Spalten, Datumsformat und Kodierung (viele Banken liefern Latin-1). Lass dir dafür Kopfzeile und eine anonymisierte Zeile geben.
2. **Personen und eigene Konten anlegen:** Je Person eine Händler-Regel mit Priority 1, z. B. `(?i)^MAX MUSTERMANN` → `PERSON_A`, passende Kategorie `PRV.PERS.A` in `dim_category.csv` (der Name in L3_DE ist frei). `PERSON_X` gehört immer zu `PRV.PERS.X`. Eigene Konten lernt Tiefgang aus `OwnIBAN` selbst.
3. **Einkommen:** Arbeitgeber als Händler (`EMPLOYER_<NAME>`) plus Kategorie-Regel auf `INC.SALARY.MAIN` bzw. `INC.SALARY.P2`.
4. **Kredite:** `loans.csv` und `loan_schedule.csv` nach Handbuch 3.7 füllen (Tilgungsplan der Bank als Quelle). Die Kreditrate erscheint standardmäßig ganz in den Fixkosten; „Tilgung getrennt“ schaltet um.
5. **Unbekannte Händler:** Verweise auf den Reiter Zuordnen → KI-Vorschläge. Willst du selbst Regeln vorschlagen, dann im Format von `vendor_rules.csv` (Muster als Regex mit `(?i)`), nur auf Basis von Name/Zweck.
6. **Kategorien anpassen:** Neue Kategorien in `dim_category.csv` folgen dem Schema `L1.L2.L3` (z. B. `NDS.HOUSE.RENT`). Die System-Codes in `system/common.py` (`REV.GOV.UNKNW`, `TRF.INT.ACCNT`, `REV.TRF.OPEN`, `NDS.HOUSE.INTEREST`, `INV.LOAN.REPAY`) müssen bleiben.
7. **Kontrolle:** Ziel ist ein leerer Reiter Zuordnen und im Cockpit die Abstimmung „Cash + Sondereffekte = Veränderung Kontostand“.

## Wenn etwas nicht stimmt
- Fehlende Spalten zeigt Tiefgang beim Öffnen an. Prüfe dann die Kopfzeile (Schreibweise, Trennzeichen).
- „Übertrag ohne Gegenbuchung“ heißt meist: Ein Konto fehlt im Export oder der Zeitraum ist zu kurz.
- `Tiefgang.html` im Hauptordner enthält Programm **und Daten** (nie committen oder weitergeben). Sie entsteht aus `system/Tiefgang_App.html` beim Öffnen des Projektordners, ebenso bei „✎ Bearbeiten“. Ist die iPhone-Ansicht veraltet: am Mac einmal auf „Bearbeiten“ klicken.
