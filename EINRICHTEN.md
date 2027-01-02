# Tiefgang einrichten

Tiefgang zeigt die Finanzen eines Haushalts wie den Abschluss einer Firma: Einnahmen, Fix- und variable Kosten, operatives Ergebnis, Vermögensaufbau. Dazu kommen eine Ansicht für iPhone und iPad und eine einfache Ansicht „Slim“ für alle, die nur mitlesen wollen.

**Live-Demo:** [timolinde.de/showcase](https://timolinde.de/showcase/) zeigt Tiefgang mit einem erfundenen Haushalt, direkt im Browser und ohne Installation. **▶ Tour** führt durch alle Ansichten, am Handy öffnet sich die iPhone-Ansicht mit Slim.

Dieses Repository ist die Vorlage für einen eigenen Haushalt. Darin stecken der komplette Code, ein allgemeiner Regelsatz (bekannte Händler, Kategorien) und den Link zur Live-Demo. Persönliche Daten sind nicht enthalten. Die Details stehen im [Handbuch](Handbuch.md), dieses Dokument bringt dich bis zur ersten sauberen Auswertung.

**Hilfe von einer KI:** Öffne den Ordner in Claude Code (oder einem anderen KI-Assistenten, der Dateien lesen darf) und sag „Hilf mir, Tiefgang einzurichten“. Die Anweisungen dafür stehen in [CLAUDE.md](CLAUDE.md).

---

## 1. Was du brauchst
- Einen **Mac** mit **Chrome, Edge oder Arc**. Safari geht nicht, weil es die Ordner-Freigabe nicht kennt.
- **Python 3.11+** für die Hilfsskripte (Regel-Prüfung, Reset). Die App selbst braucht kein Python.
- Kontoumsätze als **CSV** (Abschnitt 3). Am bequemsten geht das mit MoneyMoney und dem Exporter aus `system/`, jede andere Quelle geht aber auch.
- Optional: **iCloud Drive**, wenn iPhone/iPad mitlesen sollen, und die App **Scriptable** (Handbuch 5.1).

## 2. In 30 Minuten zur ersten Auswertung
1. **Ordner anlegen:** Lege diesen Ordner dort ab, wo deine Daten liegen sollen, z. B. in iCloud Drive. Er ist ein Git-Repository; die Datenordner sind per `.gitignore` ausgeschlossen (Abschnitt 5).
2. **Erster Start:** Doppelklick auf `Tiefgang.command`. Das richtet Python ein und kopiert beim ersten Mal den Regelsatz aus `rules_start/` nach `rules/`. Ab dann arbeitest du nur noch in `rules/`.
3. **Ausprobieren ohne eigene Daten (optional):** In der [Live-Demo](https://timolinde.de/showcase/). **▶ Tour** führt durch alle Ansichten.
4. **Umsätze exportieren:** Lege eine CSV je Konto oder eine gemeinsame CSV nach `input/` (Abschnitt 3). Exportiere nur die Konten, die zum Haushalt gehören.
5. **Öffnen:** Öffne beim ersten Mal `system/Tiefgang_App.html` per Doppelklick und klicke **„Projektordner öffnen“**, dann gibst du den Ordner frei. Dabei entsteht `Tiefgang.html` im Hauptordner, mit Programm und deinen Daten. Ab dann öffnest du nur noch diese Datei; zum Ändern klickst du auf **✎ Bearbeiten**. Gib sie nicht weiter, sie ist per `.gitignore` ausgeschlossen.
6. **Zuordnen:** Der Reiter **Zuordnen** zeigt, was noch keine Kategorie hat. Bearbeite es in dieser Reihenfolge:
   1. **Personen und eigene Konten** (Abschnitt 4.1)
   2. **🤖 KI-Vorschläge** für die großen Gruppen (Abschnitt 4.2)
   3. den Rest von Hand.

   Danach **Speichern**.
7. **Kontrolle:** Im Cockpit gilt: Cash + Sondereffekte = Veränderung Kontostand. Stimmt die Zeile, ist die Konsolidierung sauber.

## 3. Das Eingabeformat (`input/*.csv`)
Tiefgang liest **jede CSV in `input/`** und führt sie zusammen; doppelte Buchungen fallen weg. Der Dateiname ist frei. Dateien, deren Name „PayPal“ enthält, gelten als PayPal-Konto: Aus ihnen kommen nur die Händlernamen zu PayPal-Abbuchungen auf den Bankkonten (Handbuch 3.5a).

**Formatregeln**
- Trennzeichen **Semikolon** `;`, Kodierung **UTF-8** (mit oder ohne BOM).
- Die erste Zeile enthält die Spaltennamen, **genau so geschrieben** wie unten. Die Reihenfolge ist egal, zusätzliche Spalten werden ignoriert.
- Felder mit `;` oder Zeilenumbruch stehen in Anführungszeichen `"…"`.

| Spalte | Pflicht? | Inhalt | Beispiel |
|---|---|---|---|
| `Date` | **ja** | Buchungsdatum, `TT.MM.JJJJ` oder `JJJJ-MM-TT` | `30.11.2026` |
| `Name` | **ja** | Gegenpartei (Händler, Person, Firma) | `LIDL SAGT DANKE` |
| `Purpose` | **ja** (Spalte muss da sein, Feld darf leer sein) | Verwendungszweck | `Kartenzahlung 29.11.` |
| `Amount` | **ja** | Betrag, **negativ = Ausgabe**. `-12.50`, `-12,50` und `-1.234,56` gehen alle | `-23,40` |
| `OwnAccount` | empfohlen | Name des eigenen Kontos. Gruppiert die Konten und erkennt Überträge | `Gemeinschaftskonto` |
| `OwnIBAN` | empfohlen | IBAN des eigenen Kontos. Neue IBANs lernt Tiefgang als „eigenes Konto“ | `DE00 1234 …` |
| `OtherIBAN` | empfohlen | IBAN der Gegenseite. Damit werden Überträge zwischen eigenen Konten sicher erkannt | |
| `ID` | optional | eindeutige Buchungs-ID der Bank/App. Ohne ID bildet Tiefgang einen Schlüssel aus Datum, Betrag, Name und Zweck | `48213` |
| `Balance` | optional | **aktueller** Kontostand (in jeder Zeile des Kontos gleich). Daraus rechnet der Reiter Vermögen die Kontostände | `1841,02` |
| `BalanceDate` | optional | Datum zu `Balance` | `30.11.2026` |
| `Currency` | optional | wird derzeit nicht ausgewertet (alles in Euro) | `EUR` |

**Beispiel**
```
Date;Name;Purpose;Amount;OwnAccount;OwnIBAN;OtherIBAN;ID
30.11.2026;LIDL SAGT DANKE;Kartenzahlung;-23,40;Gemeinschaftskonto;DE00100000000000000001;;48213
29.11.2026;Muster GmbH;Gehalt 11/2026;3250,00;Gehaltskonto;DE00100000000000000004;DE00999999999999999999;48210
28.11.2026;Gemeinschaftskonto;Haushaltsgeld;-1500,00;Gehaltskonto;DE00100000000000000004;DE00100000000000000001;48207
```

**Andere Quellen umwandeln.** Fast jede Bank und jede Finanz-App exportiert CSV, nur mit anderen Spaltennamen. Typische Zuordnung:

| Bank-Export (typisch) | Tiefgang |
|---|---|
| Buchungstag / Buchungsdatum / Valuta | `Date` |
| Empfänger / Auftraggeber / Zahlungspflichtiger / Beguenstigter | `Name` |
| Verwendungszweck / Buchungstext | `Purpose` |
| Betrag / Umsatz (bei getrennten Soll/Haben-Spalten: Soll negativ) | `Amount` |
| IBAN / Kontonummer der Gegenseite | `OtherIBAN` |
| (Kontoname, den du selbst festlegst) | `OwnAccount` |

So geht es am einfachsten:
- **Einmalig von Hand:** CSV in Excel/Numbers öffnen, Spalten umbenennen, als CSV mit Semikolon und UTF-8 speichern.
- **Dauerhaft:** Lass dir von der KI ein kleines Umwandlungsskript schreiben (`system/convert_<bank>.py`, siehe CLAUDE.md). Es läuft lokal; die KI braucht dafür nur die **Kopfzeile** und eine anonymisierte Beispielzeile, nicht deine Umsätze.
- **MoneyMoney:** `system/FinanceEnricher.lua` nach *Hilfe → Datenbankverzeichnis → Extensions* kopieren, dann exportierst du im Format „FinanceEnricher CSV“. Es liefert alle Spalten inkl. Kontostand (Handbuch 1.1).

**Tipp:** Exportiere lieber zu viel als zu wenig Zeitraum. Doppelte Zeilen stören nicht, Lücken schon: Überträge ohne Gegenbuchung landen in „Zuordnen“.

## 4. Den Regelsatz an dich anpassen
Alle Regeln liegen als CSV in `rules/`. Pflegen kannst du sie in Tiefgang (Reiter Zuordnen und Regeln) oder direkt in der Datei. Die Logik erklärt Handbuch Kapitel 3.

| Datei | Inhalt | Mitgeliefert |
|---|---|---|
| `dim_category.csv` | Kategorienstamm (L1/L2/L3, fix/variabel) | vollständig; Personen heißen „Person A/B“ |
| `vendor_rules.csv` | Muster → Händler | bekannte Ketten und allgemeine Muster (Versicherer legst du selbst an, z. B. per KI-Vorschlag) |
| `category_rules.csv` | Händler (+ Zweck, Betrag) → Kategorie | passend zu den Händlern |
| `internal_ibans.csv` | eigene Konten | leer, füllt sich beim ersten Öffnen |
| `accounts.csv` | Kontozweck für die Vermögensansicht | leer |
| `contracts.csv` | Entscheidungen zu erkannten Verträgen | leer, füllt sich über die Karte „Verträge“ |
| `loans.csv`, `loan_schedule.csv` | Kredite, Tilgungsplan | leer (Handbuch 3.7) |
| `tx_override.csv` | einzelne Buchungen fest zuordnen | leer |

### 4.1 Zuerst: Personen und eigene Konten
- **Eigene Konten** lernt Tiefgang aus `OwnIBAN`. Überträge zwischen ihnen heben sich auf (Konsolidierung, Handbuch 3.5).
- **Personen im Haushalt:** Lege für jede Person eine Händler-Regel mit Priority 1 an, z. B. Muster `(?i)^MAX MUSTERMANN` → Händler `PERSON_A`. Die Kategorie dazu ist `PRV.PERS.A` („Person A“). Die Namen in `dim_category.csv` kannst du ändern. Code und Händler gehören zusammen: `PERSON_X` ↔ `PRV.PERS.X`.
- **Gehälter:** Den Arbeitgeber als Händler anlegen (z. B. `EMPLOYER_MUSTER`), Kategorie `INC.SALARY.MAIN` bzw. `INC.SALARY.P2`.

### 4.2 Dann: KI-Vorschläge
Im Reiter Zuordnen erzeugt **„KI-Vorschläge (Claude)“** einen Text mit den unbekannten Gruppen. Er enthält nur Name und Zweck, **keine Beträge und keine IBANs**. Den Text gibt es auf zwei Wegen an Claude:
- **Ohne API-Schlüssel:** Text kopieren, in Claude (claude.ai) einfügen, die Antwort zurück einfügen und prüfen.
- **Mit eigenem API-Schlüssel:** Schlüssel als einzige Zeile in `system/anthropic.key`. Danach holt **„✨ Direkt an Claude senden“** die Vorschläge per Knopf (meist 0,10–0,20 $ pro Durchlauf, Prepaid ohne Auto-Aufladen). Die Datei ist von Git ausgeschlossen.

In beiden Fällen prüft Tiefgang jede vorgeschlagene Regel, bevor du sie übernimmst (Handbuch 4.1).

## 5. Warum ist Tiefgang so gebaut?
**Ziel: Die Bankdaten verlassen den eigenen Bereich nicht.** Kontoumsätze verraten fast alles über einen Haushalt: Gehalt, Gesundheit, Kinder, Gewohnheiten, Aufenthaltsorte. Deshalb:
- **Kein Server, keine Cloud-Datenbank, kein Konto.** Tiefgang ist eine einzelne Datei, der Browser ist die App. Sie liest die Dateien aus deinem Ordner und rechnet alles selbst.
- **Keine Verbindung nach außen.** Die Seite verbietet sich per Content-Security-Policy jede Verbindung. Einzige Ausnahme ist der optionale KI-Knopf mit eigenem Schlüssel, und auch der sendet nur Name und Zweck.
- **Speicherort iCloud (oder nur lokal).** Die Daten liegen als normale CSV-/Excel-Dateien im eigenen Ordner. iCloud dient nur dazu, Mac, iPhone und iPad zu verbinden, mit denselben Schutzmechanismen wie deine übrigen Dokumente. Ohne iCloud funktioniert alles am Mac genauso.
- **Code und Daten getrennt.** Git versioniert nur den Code. `input/`, `rules/`, `plaene/` und `output/` stehen in `.gitignore`. So kann der Code auf GitHub liegen, ohne dass Daten mitwandern.
- **iPhone/iPad ohne Netz.** Die iOS-Ansicht ist eine Momentaufnahme: Code und fertig gerechnete Daten stecken zusammen in einer Datei, und sie wird ohne Netz geöffnet.
- **Nachvollziehbar statt Blackbox.** Jede Zuordnung kommt aus einer lesbaren Regel. Fehler sieht und korrigiert man an einer Stelle.

**Es geht auch offener, wenn du das willst.** Ein paar Wege, jeweils mit dem Preis dafür:

| Ausbau | Gewinn | Preis |
|---|---|---|
| **Automatischer Bankabruf** über MoneyMoney/FinTS (lokal) | kein manueller Export | MoneyMoney-Lizenz; Daten bleiben lokal |
| **Bank-API über einen Dienstleister** (PSD2-Aggregatoren wie GoCardless Bank Account Data, finAPI, Tink) | Umsätze täglich automatisch | ein Dritter sieht alle Umsätze; Zugänge alle 90 Tage erneuern; Skript nötig, das die API-Antwort ins Format aus Abschnitt 3 schreibt |
| **Andere Cloud statt iCloud** (Google Drive, OneDrive, Dropbox, Nextcloud) | auch für Android/Windows | die Ordner-Freigabe braucht Chrome am Rechner; iOS-Ansicht über den jeweiligen Datei-Weg |
| **Auf einem Server hosten** (z. B. Webspace mit Login) | im Browser überall aufrufbar | Daten liegen auf fremder Hardware; Login, HTTPS und Updates werden Pflicht. Für eine Demo mit erfundenen Daten (wie die Live-Demo) ist das unkritisch |
| **KI mit allen Daten** (Beträge an ein Sprachmodell geben, Auswertungen per Chat) | Fragen in Alltagssprache | alle Umsätze gehen an den KI-Anbieter; nur mit einem Vertrag, dem du das anvertraust |

Wichtig bei jedem Ausbau: Der Code bleibt offen, die Daten bleiben in den ignorierten Ordnern. Wer Daten doch versionieren will, macht das in einem **eigenen, privaten** Repo, getrennt vom Code.

## 6. Eigene Kopie und Updates
Dieses Repository wird aus dem privaten Original-Projekt gebaut. Am einfachsten: auf GitHub **Fork** oder **Use this template**, dann ein eigenes **privates** Repo für deine Regeln. Neue Versionen holst du so:
```
git remote add upstream https://github.com/timokeys/tiefgang.git   # einmalig
git pull upstream main
```
Deine Regeln in `rules/` sind davon nicht betroffen. `rules_start/` zeigt, welche Standardregeln neu dazugekommen sind; übernehmen kannst du sie in Tiefgang oder mit Hilfe der KI.
