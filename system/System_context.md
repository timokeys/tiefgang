# System Context: Tiefgang (FinanceEnricher)
**Version:** 4.7 · **Stand:** Dezember 2026 · **Autor:** Timo Linde

Technische Referenz für Entwickler (und als Kontext für KI-Assistenten). Die Anwendersicht steht im [Handbuch](../Handbuch.md).

## 1. Zweck
Banktransaktionen aller Haushaltskonten aus MoneyMoney werden deterministisch klassifiziert (Override → IBAN → Regex → Kategorie-Regel → Konsolidierung) und in `Tiefgang.html` als Lebens-P&L ausgewertet. Die Engine gibt es nur dort; Python ist der Werkzeugkasten drumherum (Menü, Regel-Audit, Reset, Demo, Showcase). Vorschläge für neue Regeln kommen (A) lokal aus der eigenen Historie und (B) optional von Claude, über die Zwischenablage oder mit eigenem API-Schlüssel per Knopf. Ein Mensch entscheidet über die Übernahme. Einzige Netzwerkverbindung: dieser Knopf zu `api.anthropic.com`, nur mit `system/anthropic.key`.

## 2. Stack
- `Tiefgang.html`: Engine und Oberfläche, kein Build, keine Bibliotheken
- Python ≥ 3.11 (getestet mit 3.14), pandas, openpyxl – nur für die Werkzeuge
- Tests: `unittest`; die Engine-Tests laufen mit JavaScriptCore (`jsc`, Teil von macOS)
- Versionierung: lokales Git ohne Remote; `.gitignore` hält alle Datenordner und `demo/` heraus
- macOS: zsh-Launcher `Tiefgang.command`, `venv.nosync/` im Projektordner, `open` für Excel
- `Tiefgang.html`: eine Datei, CSP ohne Netzwerk außer `connect-src https://api.anthropic.com` (KI-Knopf; Showcase und iOS-Datei: `none`), File System Access API, Ordner-Handle in IndexedDB
- Datenquelle: MoneyMoney-Exporter `system/FinanceEnricher.lua` (v1.05, Spalten `Balance;BalanceDate` = `account.balance`/`balanceDate` laut Export-API; von der Kategorisierung ignoriert, der Reiter Vermögen liest daraus die Kontostände)

## 3. Module (`system/`)

| Datei | Rolle |
|---|---|
| `common.py` | absolute Pfade, Regeldateien, System-Codes für das Audit, `input_files`, `regex_error`, `read_rules_csv` |
| `main_menu.py` | Terminal-Menü (1 Tiefgang.html öffnen, 2 Regel-Audit, R Reset), startet die Skripte als Subprozess |
| `audit_rules.py` | Integritätsprüfung des Regelwerks (Menü 2), Exit-Code 1 bei Fehlern |
| `reset_for_transfer.py` | entfernt persönliche Daten (Menü R) |
| `Tiefgang_iPhone.js` | Scriptable-Skript: öffnet `output/Tiefgang_iOS.html` am iPhone in einer WebView |
| `FinanceEnricher.lua` | MoneyMoney-Exporter (Kopie der installierten Version) |

Alle Skripte sind auch einzeln lauffähig (`venv.nosync/bin/python system/<skript>.py`) und liefern Exit-Code 0/1.

## 4. Datenfluss

```
input/*.csv (alle Exporte; latest.csv zuerst, dann neueste zuerst)
rules/*.csv · plaene/*.xlsx · plaene/*.csv (Depot)
  │  Tiefgang.html (ENGINE + Ansichten)
  ├─▶ Zuordnen / KI-Vorschläge ── Speichern ─▶ rules/*.csv (Backup in rules/_backup/)
  ├─▶ Export CSV ─▶ output/transactions_enriched.csv
  └─▶ Knopf iOS ─▶ output/Tiefgang_iOS.html (auch bei jedem Öffnen und Speichern)
```

## 5. Engine (`ENGINE` in `Tiefgang.html`, zwischen `ENGINE-START` und `ENGINE-END`)
Reine Logik ohne DOM. `init()` lädt einmal (`loadTransactions`, `learnIbans`), `recompute()` wendet nach jeder Regeländerung `categorize` an und erweitert Kreditraten (`expandLoans`).
1. **Laden (`loadTransactions`):** Betrag per `parseAmount` (Punkt- und Komma-Formate; nicht lesbar → 0, gezählt in `info.badAmount`), Datum `parseDate` (TT.MM.JJJJ oder ISO), `nameC`/`purpC`, `matchText` = Großbuchstaben von Name + Zweck, `otherC` = bereinigte Gegen-IBAN. Dateien ohne `Date;Name;Purpose;Amount` werden übersprungen.
2. **TransactionKey:** `MM_<ID>`, ohne ID `md5(Date|Amount|Name|Purpose|Laufindex)`, leere Felder als `nan` (Format der früheren pandas-Pipeline – nicht ändern, sonst greifen bestehende Overrides nicht mehr; ein Engine-Test hält es fest). Doppelte Keys werden entfernt (über alle Dateien, vor der PayPal-Trennung).
2a. **PayPal-Konten** (`linkPayPal`): Zeilen, deren Datei- oder `OwnAccount`-Name „paypal“ enthält, werden aus dem Datensatz genommen (keine Haushaltskonten, kein IBAN-Lernen, kein Kontostand). Für jede Abbuchung eines Haushaltskontos mit „PAYPAL“ in Name+Zweck (Betrag < 0, in Dateireihenfolge) wird die unbenutzte PayPal-Zahlung mit gleichem Cent-Betrag und |Δ Tage| ≤ `PP_DAYS` gesucht (7, weil PayPal oft Tage später einzieht; kleinstes Δ, bei Gleichstand die erste); deren `nameC`/`purpC` ersetzen die der Bankbuchung. `raw.Name`/`raw.Purpose` (und der Export) bleiben original. Alles andere aus den PayPal-Konten (Aufladungen, privat bezahlte Käufe, Guthaben) fällt weg.
3. **Overrides** (`tx_override.csv`) → Vendor `MANUAL_OVERRIDE`.
4. **IBAN:** `learnIbans` ergänzt beim Öffnen neue `OwnIBAN` in `internal_ibans.csv` (mit „Speichern“ übernehmen). `OtherIBAN` ∈ eigene IBANs → Kandidat `SELF_TRANSFER`/`TRF.INT.ACCNT` (nur bei noch unbekannten Buchungen).
5. **Vendor-Regex:** stabil nach `Priority` sortiert, ohne Groß/klein gegen `matchText`, nur für `UNKNOWN`. Muster stehen in Python-Schreibweise in den Regeln; `pyRegex` übersetzt sie (`(?i)` nur am Anfang, `\w`/`\b` mit Umlauten, `(?P<…>)`). Ungültige Muster werden übersprungen und als Fehler gemeldet.
6. **Kategorie:** je Vendor die erste Regel nach `Priority`, die Min/Max (Betrag absolut; ist eine Grenze negativ, mit Vorzeichen) und `PurposePattern` erfüllt. Sonst `REV.GOV.UNKNW`. `IsReview` der Kategorie-Regel landet in `t.ruleReview`, wird aber nicht ausgewertet (maßgeblich ist `dim_category.IsReview`).
7. **Konsolidierung (`consolidate`):** Kandidaten = `TRF.INT.ACCNT`, `PRV.PERS.*`, `PRV.CIRC.*` (`PAIR_PRV`), `UNKNOWN` (ohne Overrides). Pool der Abgänge je Betrag in Cent. Zwei Durchgänge über die Eingänge in Dateireihenfolge: (1) nur Paare ohne IBAN-Widerspruch, (2) alle. Bedingungen: |Δ Tage| ≤ `PAIR_DAYS` (3), anderes `OwnAccount` (Ausnahme: zwei `UNKNOWN` mit gleichem Tag und Zweck), mindestens eine Seite bekannt. Gewählt wird der kleinste Datumsabstand, bei Gleichstand der erste im Pool. Paare → `SELF_TRANSFER`/`TRF.INT.ACCNT` (VendorName „Interner Übertrag", außer IBAN-Treffer). Nicht gepaarte `TRF.INT.ACCNT` ab Konsolidierungsbeginn (= spätester Erst-Buchungstag aller Konten, ≥ 2 Konten) → `REV.TRF.OPEN`.
   **Zweck-Abgleich (`purposeLookup` in `categorize`):** Nicht gepaarte `PRV.PERS.*` mit Betrag < 0 (ohne Override) werden gegen die Vendor-Regeln geprüft (ohne `PERSON_*`), aber nur mit dem Zweck. Treffer ohne `PURPOSE_SKIP`-Kategorie übernehmen Vendor und Kategorie; Zahlungsdienste mit Kategorie `TRF.*` → `REIMBURSE_CAT` (`WNT.SHOP.MISC`); PayPal/Klarna/Ratepay haben inzwischen eigene Konsum-Regeln, der Zweig greift nur noch für Einzelfälle.
   **Darlehen (`splitLoans`, `expandLoans`):** Raten (`VendorCanon` + `MatchPattern` aus `loans.csv`, Betrag < 0, kein Override) bekommen Zins/Tilgung in Cent: zuerst `LOAN_SPLIT_RE` im Zweck (Summe muss exakt passen), sonst Zins aus `loan_schedule.csv` für den Fälligkeitsmonat (`LOAN_DUE_RE` im Zweck, sonst Buchungsdatum − `LagDays`), Tilgung = Rest. Danach wird jede Rate zu bis zu zwei Zeilen `<Key>#ZINS` (`LOAN_ZINS`) und `<Key>#TILG` (`LOAN_TILG`); nur ein Teil > 0 → eine Zeile mit Original-Key. `S.base` = Buchungen, `S.tx` = `expandLoans(S.base)`; Overrides gehen immer auf den Original-Key (`baseKey`). Anzeige: `S.pl.loanSplit` (Standard `false`, nicht gespeichert) → `applyLoanMode()` setzt Tilgungszeilen auf `cls='exp'`, `kind='fix'`, Pfad unter L1/L2 von `LOAN_ZINS` (Original in `t.pathS`); Cockpit/Wasserfall zählen Tilgung über `t.kind === 'tilg'`, Vermögen/Darlehen über `t.cat`. `iosData()` liefert die Tilgung immer getrennt plus `loanPath`; iOS schaltet mit `setLJ()` (`t.c`/`t.c0`, `buildMS()`), Start `LJ = true`, Slim folgt.
8. **Hierarchie:** `recompute()` hängt die Zeile aus `dim_category.csv` an (`t.dimRow`) und bestimmt einmal Pfad, Flussart (`t.cls`), Fix/Var (`t.fix`) und Wasserfall-Block (`t.kind`).
   **Cockpit-Zeitraum:** `S.startYm` = erster voller Monat, in dem alle Konten Daten haben. `inHistory(t)` lässt Monate davor weg (außer Häkchen „Historie“, `S.pl.history`); das gilt für Tabelle (`scopeTx`), Kacheln, Trends, Jahresliste (`plYears`), Vermögensaufbau und Analyse (Wasserfall, Top-Händler) gleichermaßen.
9. **Export (`exportEnriched`):** `output/transactions_enriched.csv`, siehe unten.

### Kategorie-Präfixe mit Bedeutung
`INC` Einnahme · `NDS`/`WNT` Ausgabe · `SPC` Sondereffekt (einmalig; im Cockpit „Operatives Ergebnis“ ohne, „Überschuss“ mit) · `INV` Sparen · `PRV` Privat & Bargeld (Konsum: im operativen Ergebnis und in der Sparquote; Kandidat für Paarung) · `TRF` Umbuchung (`IsTransfer=1` → ausgeblendet) · `REV` Prüfung.

### Format `transactions_enriched.csv`
`;`-getrennt, ohne BOM, eine Zeile je Buchung bzw. Zins-/Tilgungsteil. `AmountFloat` mit zwei Nachkommastellen und Dezimalkomma, Year/Month/Quarter als ganze Zahlen, Hierarchie-Spalten unverändert aus `dim_category.csv` (leer, wenn der CatCode dort fehlt). Spaltenfolge:
`TransactionKey;ID;Date;Year;YearMonth;Month;Quarter;Name;Purpose;AmountFloat;VendorName;VendorCanon;CatCode;FixVar;SortOrder;IsTransfer;IsReview;OtherIBAN;OwnAccount;OwnIBAN;L1;L2;L3;L1_DE;L2_DE;L3_DE;L1_Sort;L2_Sort;L3_Sort;Sign`

## 6. Prüfregeln (Reiter „Zuordnen“, `inboxGroups`)
- **Unbekannt:** Vendor `UNKNOWN`, gruppiert nach `vkey` (bereinigter Name). Vorschläge siehe 7.
- **Vendor ohne Kategorie:** CatCode `REV.GOV.UNKNW`, gruppiert nach Vendor.
- **Prüfen:** CatCode beginnt mit `REV` **oder** `dim_category.IsReview == 1`; `REV.TRF.OPEN` (Übertrag ohne Gegenbuchung) separat. Dazu Exportlücken (`exportGaps`).
- Die Zahl im Reiter ist die Summe dieser Gruppen; „Später“ blendet eine Gruppe bis zum Neuladen aus.
- **Codes mit fester Bedeutung:** `UNKNOWN`, `REV.GOV.UNKNW`, `REV.TRF.OPEN`, `SELF_TRANSFER`, `TRF.INT.ACCNT`, `MANUAL_OVERRIDE`. `REV.GOV.UNKNW`, `REV.TRF.OPEN` und `TRF.INT.ACCNT` müssen in `dim_category.csv` stehen.

## 7. Vorschläge in `Tiefgang.html`
- **A) Historie (`historySuggester`):** Wort-Index über alle bekannten Buchungen (ohne Personen, Umbuchungen, `REV`, `PRV`). Wörter ≥ 3 Zeichen aus Name (doppelt gewichtet) und Zweck, Stoppwörter (`STOP`, nur Bank- und Buchungsbegriffe) raus; Wörter, die bei ≥ `SPREAD` (12) verschiedenen Vendoren vorkommen (Orte, Zahlungswege), zählen nicht. Score je Vendor = Σ idf · Anteil des Vendors am Wort. Vorschlag nur bei Score ≥ 2,5 und ≥ 55 % des Gesamtscores; Kategorie = häufigste Kategorie des Vendors bei diesem Wort. Wird nur vorausgewählt, nie automatisch übernommen.
- **B) Claude per Zwischenablage (`aiPrompt`, `parseAiAnswer`, `aiAction`):** Prompt mit Kategorien (ohne `REV`/`TRF`/`PRV.PERS`/`PRV.CIRC`), Top-120-Vendoren mit CatCode und bis zu 60 unbekannten Gruppen (Name/Zweck maskiert: IBAN-artige Folgen → `<IBAN>`, ≥ 6 Ziffern → `#`, 90 Zeichen; Anzahl, Richtung; keine Beträge). Antwort: JSON-Liste `{id, vendor, pattern, category, confidence, reason}` zwischen erstem `[` und letztem `]`. Prüfung: id, Kategorie in `dim_category`, Regex via `E.pyRegex`, Treffer in der eigenen Gruppe und in anderen unbekannten Buchungen. Übernahme über `addVendorRule` + `setDefaultCat` (nur wenn der Vendor noch keine Kategorie-Regel hat) in einem `mutate`.
- **C) Claude per API (`aiKey`, `aiSend`, Aktion `ai-send`):** nur wenn `system/anthropic.key` über das Ordner-Handle lesbar ist (nie im Demo/Showcase). Derselbe Prompt per `fetch` an `/v1/messages` (Header `anthropic-version: 2026-10-21`, `anthropic-beta: server-side-fallback-2026-07-01`, `anthropic-dangerous-direct-browser-access: true`), Modell `claude-opus-5-5`, `fallbacks: "default"`, `output_config.format` = JSON-Schema `{proposals: [...]}`, `max_tokens` 16000, Abbruch nach 5 min. Die Liste wird als Antworttext gesetzt und läuft durch `parseAiAnswer`. Kosten-Hinweis aus `usage` mit `AI_PRICE` (4/20 $ pro Mio. Token). Der Schlüssel wird bei jedem Senden neu gelesen und nicht im Zustand gehalten. Optional Websuche (`S.ai.web`, Aktion `ai-web`): Prompt mit `aiPrompt(groups, true)` (Abschnitt WEBSUCHE, je Fall „Websuche: ja/nein“ per `aiPersonLike`/`AI_BIZ`), Tool `web_search_20260318` mit `max_uses` `AI_SEARCHES` (20); Schleife über `pause_turn` (Antwort als assistant-Nachricht anhängen, `container` weitergeben, max. 5), bei 400 zu `output_config` ohne Format erneut; Antworttext = Textblöcke nach dem letzten Nicht-Text-Block; Kosten + `usage.server_tool_use.web_search_requests` × `AI_PRICE.search`.

## 7a. Reiter „Fixkosten" (`renderFix`, nur Tiefgang.html)
Fenster: 12 volle Monate (`fixWindow`), Kreditraten per `loanYm`. `t.pair` (Partner der Konsolidierung, nur in JS) liefert Quell- und Zielkonto.
- `fixData(W, inW)`: alles für den Reiter (Verträge, `collectorData`, `cover` je Vertrag, `stale`, `save`). `collectorData`: Sammelkonto = Konto mit ≥ 20 und ≥ 80 % gepaarten Abgängen (bei mehreren das mit den meisten); Ziel = häufigstes Partnerkonto. Überträge werden nach Zweck (nur Buchstaben) zu Strömen gruppiert und einem (Händler, Kategorie) zugeordnet: Score = Anteil betragsgleicher Lastschriften ±10 Tage + Hinweis (Vendor-Regex auf Zweck oder Namens-Token; ein Token in ≥ 3 Vendor-Namen zählt nicht) gewichtet mit Betragsnähe; Schwelle 0,3.
- `E.coverTransfers(list, transfers, asOf)` setzt `c.cover.kind` (`ok`/`diff`/`missing`/`none`, UI zusätzlich `off` bei `Transfer` = `nein`): jüngster Termin ±10 Tage, erst centgenau, dann bester einzelner, doppelter oder gesamter Übertrag desselben Händlers; jeder Übertrag wird nur einmal vergeben. `E.runway` schreibt den Stand des Sammelkontos 365 Tage fort, `E.dueDates` liefert Termine. Direkte Kreditraten vom Sammelkonto zählen beim Ansparen mit.
- `foldCard`/`foldRows`: eingeklappte Karten und Gruppen, offene merkt sich `S.fixOpen` (nur in dieser Sitzung).
- `contractsCard`: Anzeige zu `E.contracts(tx, asOf, { acct, gaps, skip })` (ENGINE, rein, Tests „Verträge: …“). Gruppen = `vkey|cat` der letzten 3 Jahre, erste passende Stufe: ganze Gruppe → letzte 425 Tage (nur Fix) → nach Betrag getrennt (±15 % zum letzten Betrag, bei Fix mit Anschluss nach Preissprung). `RHYTHMS` = Abstände, Toleranzen, Mindestzahl; `contractStep` = letzte Preisstufe der letzten 90 Tage. Stichtag = `BalanceDate` je Konto, höchstens heute, ohne diese Spalte die letzte Buchung. Status `ok`/`late`/`gap`, Beendete fehlen im Ergebnis. Entscheidungen: `rules/contracts.csv` (`TransactionKey;VendorCanon;CatCode;Amount;Status;Rhythm;SeenUntil;Transfer;Note;UpdatedAt`, `Status` `ja`/`nein`), zugeordnet von `matchDecisions` über die gemerkte Buchung (`TransactionKey`), ersatzweise Händler + Kategorie + Betrag ±15 %. `Rhythm` (`4w`/`m`/`2m`/`q`/`h`/`j`, leer = automatisch) ersetzt bei `ja` den erkannten Rhythmus oder baut den Vertrag ab der gemerkten Buchung auf (`addContract`). `SeenUntil` = Tag, bis zu dem Erhöhungen gesehen sind: bei „Ja“ Stichtag − 91 Tage, bei „Gesehen“ der Tag der Stufe. Klicks laufen über `decideContract` → `mutate` (Rückgängig, Speichern wie Regeln). Hintergrund: `konzepte/Vertragserkennung.md`.
- `planCard`: `plaene/Haushaltsplan.xlsx` (Blatt „Plan"), `planMatcher(Match)`; Gruppierung nach Match, Status nach Δ (±5 %) und Rhythmus.
- `insuranceCard`: `plaene/Versicherungen.xlsx` (Blatt „Versicherungen"); Policennummer (alphanumerisch) im Text → vertragsgenau, sonst Händler.

Die beiden Excel-Dateien liest `readXlsxSheet` ohne Bibliothek: ZIP-Verzeichnis selbst parsen, entpacken mit `DecompressionStream('deflate-raw')`, XML mit `DOMParser`; Shared Strings, Inline-Strings, Zahlen (→ deutsches Dezimalkomma), Datumsspalten (Serial → ISO). Spalten werden über die Kopfzeile gefunden (`PLAN_FILES`, `HEADERS`), Formel- und Zusatzspalten ignoriert. Kein Schreiben, nicht Teil der Engine/Parität.

## 7b. Reiter „Vermögen" (`renderAssets`, nur Tiefgang.html)
Rechnet immer mit dem letzten Jahr (`plYears().pop()`), wie `iosAssets()` – nicht mit der Jahresauswahl `S.pl.year` des Cockpits. `plaene/Vermoegen.xlsx` (`PLAN_FILES.assets`), Darlehen aus `S.loans` (Restschuld = Principal − Σ Tilgung). `savingsByYear()`: op = inc + exp + unk, Tilgung = `INV.LOAN.REPAY`, Investment = übrige `INV.*`, Cash = op − Tilgung − Investment. Dieselbe Aufteilung als Prozentzeilen im Cockpit. Konten: `accountBalances()` nimmt je `OwnAccount` den jüngsten `Balance`/`BalanceDate` aus `t.raw`; Reihenfolge und Zweck aus `rules/accounts.csv` (`accountInfo()`, erstes passendes `Pattern`, sonst `ACC_DEFAULT`); `balanceAtYearEnd(accs, y)` = Stand − Σ Buchungen nach dem 31.12.y bis zum Stand-Datum. Ohne die Spalten erscheint eine Hinweiszeile. Depot-Export: `plaene/*.csv` mit `ISIN` und `Wert` in der Kopfzeile (`isDepotCsv`) → `S.depots`; Wertpapiere (mit ISIN) und Krypto (ohne) ersetzen je eine Gruppe von Excel-Zeilen mit Art „Depot“ bzw. „Krypto“ ohne Wert durch eine Summenzeile (Wert = Σ Wert). Mehrere Exporte: je Position zählt der neueste Handelstag, der letzte Export bis 31.12. Vorjahr liefert die Vorjahresspalte. Solange Depot-Werte fehlen, zeigt die Kachel „eingezahlt“ (Σ Buchungen laut `Match`).

## 7c. Demo-Modus (Showcase, nur Tiefgang.html)
Aktiv nur, wenn die Seite ein Element `#mmDemo` enthält; das fügt allein `make_showcase.py` ein (ohne Paket bleibt die App unverändert). Paket = base64(gzip(JSON-Zeile `[[Name, Bytes, mtime_ms], …]` + `\n` + Dateien hintereinander)). `openDemo()` entpackt mit `DecompressionStream('gzip')`, baut `File`-Objekte und lädt sie über `readFromFiles` – derselbe Weg wie hineingezogene Dateien. Im Demo-Modus: kein Speichern/Export (Buttons ausgeblendet, Strg+S nur Hinweis), kein `restoreDir`, keine Rückfrage beim Schließen; 📱 iOS öffnet die Ansicht als Blob in einem neuen Tab. Am Handy (`PHONE`: `max-width: 760px` oder Touch mit `max-height: 500px`) baut `init(…, show = false)` keine Desktop-Ansicht, `iosHtml()` ersetzt die Seite per `document.open/write`. Deshalb steckt das Skript der iOS-Vorlage in einem Block `{ … }`: Die Namen der laufenden App (`S`, `$`, `render` …) bleiben im selben Realm bestehen und würden sonst mit den `const`-Deklarationen der Vorlage kollidieren. `iosData()` setzt dann `demo: 1` (Fußzeile „Demo mit erfundenen Beispieldaten“).

**Geführte Tour (Mac-Ansicht):** letztes `<script>` in `Tiefgang.html`, eine IIFE, die nur die Oberfläche bedient (`S`, `go`, `openDemo`, `openWithHandle`, `PHONE`). Schritte mit Selektoren; fehlt ein Element, wird der Schritt übersprungen. Einstieg: `#tourStart` neben `#openDir` (Showcase, lädt die Demo) bzw. neben `#reopenDir` (eigene App, öffnet den gemerkten Ordner); `#tourBtn` „?“ nur im Showcase. Direktlink: `#tour` oder `?tour` in der Adresse klickt im Showcase beim Laden einmal `#tourStart` (eigene App nicht, die Ordnerfreigabe braucht einen echten Klick). Texte über `T(demo, eigen)`.

## 8. Tests
`venv.nosync/bin/python -m unittest discover tests` – alles mit erfundenen Daten:
- `tests/test_engine.py` setzt den ENGINE-Block aus `Tiefgang.html` und `tests/engine_cases.js` zusammen und führt beides mit `jsc` aus: Beträge, TransactionKey (fester MD5), Python-Regex, IBAN-Lernen, Override-Vorrang, Vendor-Priorität, Kategorie-Grenzen (auch negative Grenze), Konsolidierung (Notar, Paare über Konten, Zeitfenster, IBAN-Präferenz, Konsolidierungsbeginn), Zweck-Abgleich, Darlehen (Zweck, Plan, Fälligkeit, Verzug), PayPal-Verknüpfung, Exportformat.
- `tests/test_common.py`: `regex_error`, Namensprüfung des Audits.

**Slim (iOS-Ansicht):** Abschnitt „Slim“ am Ende der iOS-Vorlage `#iosTpl` (vor dem abschließenden `render();`). Ersetzt `VIEWS.home` je nach Modus (`SLIM`: `?mode=slim|pro` → `<html data-mode>` → sonst immer Slim; der Wechsel per `#mswitch` wird nicht gespeichert), blendet Verlauf/Vermögen aus und hängt `#mswitch` an die Tab-Leiste. `slimModel(ym)`: Ø je L2 über die 12 Monate davor (ab Startmonat, Monate ohne Buchung = 0), im laufenden Monat nur Tag 1 bis Stichtag (letzte Buchung); Warnungen nur für variable Kosten und Privat & Bargeld, Schwellen in `SL`. Geprüft per Chrome-Fernsteuerung (CDP) am Showcase; kein Unit-Test, weil die Ansicht im Browser rechnet. Kategorienzeile: `slSpread(v)` liefert `med` (Median) sowie `lo`/`hi` (25./75. Perzentil, linear interpoliert, `null` unter 6 Monaten); `stat()` und `op` nutzen es. Kacheln (`usuT` „üblichem Monat“), Kategorienzeilen (`usu` „üblich“, Strich, Δ %) und die Skala `mx` rechnen mit `med`, `.slb s` zeichnet `lo`–`hi`. Warnlogik `level` (Variante E, an Echtdaten gewählt): Hinweis, wenn `cur > top2` (zweithöchster Vergleichsmonat) und `cur − med ≥ SL.warnEur` (75) und `≥ SL.warnRel` (30 %); rot, wenn `cur > max` und `≥ SL.hotEur` (150); `nb ≥ SL.minMonths` (6). `wexp` schließt Fixkosten, Ungeklärtes und `prv` aus.

## 9. Bekannte Grenzen / Ideen
- `MatchType` kennt nur `REGEX`.
- Zahlungsdienste (PayPal, Klarna, Ratepay) ohne erkannten Händler: Abbuchung → `WNT.SHOP.ONLINE` (Konsum, unaufgeteilt), Gutschrift/Auszahlung aus dem PayPal-Guthaben → `INC.OTHER.REFUND` (Kategorie-Regeln mit negativer Grenze). Klarna (Rechnung/Ratenkauf) bleibt damit dauerhaft unaufgeteilt, weil MoneyMoney nur das Klarna-Girokonto anbindet. `TRF.INT.PROC` nutzen nur noch Einzelfälle.
- Die Python-Umgebung heißt `venv.nosync/`: iCloud synchronisiert sie nicht, jeder Mac hat seine eigene (`Tiefgang.command` legt sie an bzw. benennt ein altes `venv/` um).
