# Anwenderhandbuch: Tiefgang
**Version:** 4.7 · **Stand:** Dezember 2026 · **Autor:** Timo Linde

Dieses Handbuch beschreibt die tägliche Nutzung und die Logik hinter der Kategorisierung. Die tägliche Arbeit läuft in **`Tiefgang.html`** (siehe [Readme](Readme.md)); dieses Handbuch erklärt die Regeln dahinter und die Hilfsskripte im Menü.

---

## 0. So funktioniert Tiefgang (Überblick)

**Kurz gesagt:** Tiefgang ist eine einzige Webseite, die nur auf dem Mac läuft. Es gibt keinen Server und keine Cloud-Datenbank; der Browser ist die App. Er liest die Dateien aus dem iCloud-Ordner, rechnet alles selbst und schreibt Änderungen direkt in den Ordner zurück.

**Die vier Bausteine**

| Baustein | Was es ist | Aufgabe |
|---|---|---|
| **MoneyMoney + Exporter** (`system/FinanceEnricher.lua`) | kleines Zusatzskript in MoneyMoney | schreibt die Umsätze als CSV nach `input/` |
| **Ordner im iCloud** (`input/`, `rules/`, `plaene/`) | normale Dateien: CSV und Excel | Rohdaten, Regeln, Pläne und Vermögen |
| **`Tiefgang.html`** (gebaut aus `system/Tiefgang_App.html`) | **HTML** (Aufbau), **CSS** (Aussehen), **JavaScript** (Logik) in einer Datei | liest, rechnet, zeigt an, speichert |
| **Python-Skripte** (`system/`) | Hilfswerkzeuge | Regel-Prüfung, Reset |

**Der Ablauf**
1. **Export:** in MoneyMoney exportieren, die CSV landet in `input/` (Kapitel 1.1).
2. **Öffnen:** Doppelklick auf `Tiefgang.html` zeigt sofort alle Ansichten mit dem Stand der Datei. **✎ Bearbeiten** liest den Projektordner neu ein, auch frische Exporte, und schaltet Speichern frei (Chrome, Edge oder Arc; beim ersten Mal den Ordner freigeben).
3. **Rechnen:** Das JavaScript liest alle Dateien und ordnet jede Buchung über die Regeln einem Händler und einer Kategorie zu (Kapitel 3). Daraus erkennt es Umbuchungen zwischen eigenen Konten und berechnet Cockpit, Wasserfall und Vermögen. Das passiert bei jedem Öffnen neu, in ein bis zwei Sekunden.
4. **Anzeigen:** HTML und CSS stellen die Ergebnisse dar: Reiter, Tabellen, Diagramme, hell und dunkel.

**Wie Tiefgang zurückschreibt:** Chrome hat eine eingebaute Schnittstelle, mit der eine Webseite in einen Ordner schreiben darf, den man ausdrücklich freigegeben hat. Darüber laufen alle Schreibvorgänge:
- **Speichern:** Zuordnungen und neue Regeln wirken sofort in der Ansicht. „Speichern“ schreibt sie danach als CSV nach `rules/`.
- **iOS-Datei:** Bei jedem Öffnen und Speichern schreibt Tiefgang zusätzlich `output/Tiefgang_iOS.html`.
- **Rückgängig:** „Rückgängig“ und die Warnung bei ungespeicherten Änderungen sorgen dafür, dass nichts verloren geht.

Deshalb gehen nur Chrome, Edge oder Arc: Safari kennt diese Ordner-Freigabe nicht.

**iPhone und iPad:** Auch sie öffnen `Tiefgang.html`, eine Momentaufnahme. Ansicht und fertig gerechnete Daten stecken zusammen in einer Datei, die nur gelesen werden kann. iCloud bringt sie aufs Gerät, und die App Scriptable zeigt sie an; sie ist nötig, weil die Dateien-App kein JavaScript ausführt. Dieselbe Datei erkennt die Bildschirmgröße und ordnet sich als iPhone, iPad hochkant oder iPad quer an (Kapitel 5.1).

**Live-Demo:** [timolinde.de/showcase](https://timolinde.de/showcase/) ist dasselbe Programm mit einem erfundenen Haushalt, fest eingebettet und ohne jede Verbindung.

**Sicherheit**
- **Keine Verbindungen nach außen:** Die Seite verbietet sich selbst jede Verbindung ins Internet. Einzige Ausnahme ist der optionale Knopf für KI-Vorschläge mit Claude, und auch der nur, wenn ein Schlüssel hinterlegt ist (Kapitel 4.1 C). iOS-Datei und Showcase sind komplett ohne Verbindung.
- **Daten getrennt vom Code:** Die Bankdaten liegen nur im iCloud-Ordner. Git (die lokale Versionsverwaltung) sichert ausschließlich den Code, nie die Daten.

**In einem Satz:** MoneyMoney → CSV im iCloud-Ordner → Browser rechnet alles selbst → schreibt Regeln und die iOS-Datei zurück in den Ordner → iCloud bringt die iOS-Datei auf iPhone und iPad.

---

## 1. Einrichtung (einmalig)

### 1.1 Exporter in MoneyMoney
1. MoneyMoney → *Hilfe → Datenbankverzeichnis im Finder zeigen*.
2. `system/FinanceEnricher.lua` in den Unterordner `Extensions/` kopieren.
3. Beim Export erscheint dann das Format **„FinanceEnricher CSV"**.
4. Exportieren: Kontogruppe der Haushaltskonten (z. B. „ING Haushalt“) markieren → *Umsätze exportieren* → in `input/` speichern. Der Dateiname ist frei; mehrere Dateien werden zusammengeführt, Doppelte fallen weg. Neue Konten werden automatisch als eigene Konten gelernt. **Depots nicht nach `input/` exportieren** (siehe 3.9).

Der Exporter (Version 1.05) schreibt diese Spalten: `Date;Name;Purpose;Amount;Currency;OtherIBAN;OwnAccount;OwnIBAN;ID;Balance;BalanceDate`. `Balance` ist der aktuelle Kontostand laut MoneyMoney (in jeder Zeile des Kontos gleich); daraus rechnet der Reiter Vermögen die Kontostände. Ältere Exporte ohne diese Spalten funktionieren weiter, nur ohne Kontostände.
Wenn du die Lua-Datei änderst, kopiere sie in **beide** Orte (Projekt und MoneyMoney), damit sie gleich bleiben.

### 1.2 Tiefgang.html
**Erster Start:** `system/Tiefgang_App.html` per Doppelklick öffnen (Chrome, Edge oder Arc) → *Projektordner öffnen*. Dabei entsteht `Tiefgang.html` im Hauptordner. Ab dann nur noch `Tiefgang.html` öffnen und zum Ändern auf **✎ Bearbeiten** klicken. Ein API-Key ist nicht nötig: Die KI-Vorschläge laufen über die Zwischenablage. Wer sie per Knopf direkt von Claude holen will, legt einen Schlüssel in `system/anthropic.key` (siehe 4.1).

**Tour:** `system/Tiefgang_App.html` öffnen → Klick auf „bis … / … Buchungen“ oben rechts → auf der Projektauswahl neben „Weiter mit …“ **▶ Tour starten**. Tiefgang öffnet den Ordner wie gewohnt und führt in 22 Schritten durch alle Ansichten, mit euren echten Daten (Beispielsuche „Lidl“; findet die Suche nichts, werden diese Schritte übersprungen). Die Tour ändert nichts; Esc oder × beendet sie.

Farbschema: Der Knopf **Auto / Hell / Dunkel** oben in der Leiste schaltet zwischen *Auto* (wie macOS), *Hell* und *Dunkel*; der Browser merkt sich die Wahl.

---

## 2. Das Hauptmenü (Python)

Start per Doppelklick auf **`Tiefgang.command`**. Oben siehst du, wie viele Exporte in `input/` liegen und von wann der neueste ist. Kategorisiert wird nur in `Tiefgang.html`; eine CSV mit allen Buchungen schreibt dort **Export CSV** (`output/transactions_enriched.csv`).

| Taste | Funktion | Ergebnis |
|---|---|---|
| **1** | `Tiefgang.html` öffnen | – |
| **2** | Regel-Audit | Prüfbericht im Terminal |
| **R** | Reset für Weitergabe | siehe Kapitel 6 |

---

## 3. Die Kategorisierungs-Logik

Jede Buchung durchläuft diese Stufen. **Die erste zutreffende Stufe gewinnt.**

| # | Stufe | Quelle | Ergebnis |
|---|---|---|---|
| – | PayPal-Händler übernehmen | PayPal-Export in `input/` | Name/Zweck der passenden PayPal-Zahlung, siehe 3.5a |
| 0 | Manueller Override | `rules/tx_override.csv` | festgelegter CatCode, Vendor `MANUAL_OVERRIDE` |
| 1 | Gegenkonto ist eigenes Konto (IBAN) | `rules/internal_ibans.csv` | Kandidat `TRF.INT.ACCNT` |
| 2 | Vendor-Regel | `rules/vendor_rules.csv` | `VendorCanon`, `VendorName` |
| 3 | Kategorie-Regel | `rules/category_rules.csv` | `CatCode`, sonst `REV.GOV.UNKNW` |
| 4 | Konsolidierung | Gegenbuchung auf anderem eigenen Konto | Paar → `TRF.INT.ACCNT` (eliminiert), sonst siehe 3.5 |
| 5 | Zweck-Abgleich | Vendor-Regeln, nur gegen den Verwendungszweck | nur für Abgänge an Personen ohne Gegenbuchung, siehe 3.6 |

Eigene IBANs lernt das System automatisch aus der Spalte `OwnIBAN` des Exports.

### 3.1 Vendor-Regeln (`vendor_rules.csv`)
`Priority;MatchType;Pattern;VendorCanon;VendorName`
- `Pattern` ist ein Python-Regex. Er wird gegen **„Name + Verwendungszweck"** (in Großbuchstaben) geprüft, Groß-/Kleinschreibung spielt keine Rolle. Ein `(?i)` am Anfang ist üblich, aber nicht nötig.
- `(?i)` darf **nur am Anfang** stehen. Sonst ist der Regex ungültig, und das Audit meldet ihn.
- Kleinere `Priority` wird zuerst geprüft. Bei gleicher Priority entscheidet die Zeilenfolge in der Datei.
- `VendorName` ist der Anzeigename („Friendly Name“), z. B. „Lidl“ statt „VISA LIDL …“. Leer → der Name aus der Buchung wird übernommen. Gesetzt wird er in *Zuordnen* im Feld „Händler“ beim Anlegen der Regel; ändern lässt er sich später unter *Zuordnen › Regeln* mit ✎ (gilt für alle Muster des Händlers).
- **Reihenfolge der Prioritäten:** Personen und eigene Konten stehen ganz oben (1). Händler liegen dazwischen. Allgemeine Muster, die auch im Zweck anderer Buchungen vorkommen, stehen bewusst weit hinten: Kinder-Namen (`FAMILY_KIDS`, 800) und Zahlungsdienste wie PayPal, Klarna, Ratepay (900). So gewinnt bei „PayPal … Zalando" der Händler und nicht PayPal. Bleibt es bei PayPal, Klarna oder Ratepay, zählt eine Abbuchung als Konsum unter *Amazon & Online (unaufgeteilt)* und eine Gutschrift (Erstattung, Auszahlung aus dem PayPal-Guthaben) unter *Rückerstattungen*.
- **Ein Vendor pro Versicherer** (`INS_*`). Welche Sparte es ist, entscheidet die Kategorie-Regel. Hat ein Versicherer mehrere Sparten (z. B. Gebäude und Haftpflicht beim selben Versicherer), trennt eine Regel mit `PurposePattern` nach **Policennummer** oder Stichwort im Verwendungszweck. Die Nummern stehen dort oft mit Trennzeichen (z. B. `00-031-123456` oder `21.12345678`), also `\W?` zwischen die Blöcke setzen. Kategorien unter *Versicherungen*: `NDS.INSUR.HEALTH` Kranken, Pflege & Auslandsreise · `.LIAB` Haftpflicht · `.PROP` Hausrat, Gebäude, Glas & PV · `.ACCID` Unfall · `.LIFE` Risikoleben & BU · `.PENSION` Riester-Rente; Kfz-Versicherung unter `NDS.MOBIL.OWN`.

### 3.2 Kategorie-Regeln (`category_rules.csv`)
`Priority;VendorCanon;PurposePattern;MinAmount;MaxAmount;CatCode;IsReview`
- Pro Vendor gewinnt die erste passende Regel (kleinste Priority).
- `MinAmount`/`MaxAmount` beziehen sich auf den **Betrag ohne Vorzeichen**. Liegt eine Buchung außerhalb, wird die nächste Regel geprüft. Ausnahme: Ist eine Grenze **negativ**, wird mit Vorzeichen verglichen – `MaxAmount` `-0,01` heißt „nur Abbuchungen“ (z. B. negativer Rechnungsabschluss → Bankgebühren).
  *Beispiel:* Regel A für Amazon mit `MaxAmount=100` (Priority 40) und Regel B ohne Grenzen (Priority 90) mit einem `REV.*`-Code. Dann landen Käufe über 100 € automatisch im Review.
- `PurposePattern` (optional) ist ein Regex auf den Verwendungszweck.
- `IsReview` wird derzeit nicht ausgewertet. Ob eine Buchung zur Prüfung kommt, entscheidet die Kategorie (`IsReview` in `dim_category.csv` oder ein `REV.*`-Code, siehe 4).

### 3.3 Kategorien (`dim_category.csv`)
Hier steht die Hierarchie für die Analyse (L1/L2/L3, Sortierung, Fix/Variabel, Vorzeichen). **Jeder verwendete CatCode muss hier stehen**, sonst landen die Buchungen unter *Ungeklärt › Ohne Kategorie-Stamm* und im Export ohne Hierarchie. Das Audit (Menü 2) warnt davor. Das Audit prüft auch `loans.csv` (Muster gültig, Vendor vorhanden, Tilgungsplan da).

### 3.4 Einzelne Buchung festlegen (`tx_override.csv`)
`TransactionKey;CatCode;Note;UpdatedAt`. Den `TransactionKey` zeigt Tiefgang bei einer aufgeklappten Buchung unter *Buchungen*; er steht auch im Export (`transactions_enriched.csv`). Ein Override hat immer Vorrang, auch vor der IBAN-Erkennung und der Konsolidierung.

### 3.5 Konsolidierung: Überträge zwischen eigenen Konten
Kandidaten für einen internen Übertrag sind Buchungen mit `TRF.INT.ACCNT` (per IBAN oder Regel), mit `PRV.PERS.*` (z. B. „Person B", erkannt am Namen) oder `PRV.CIRC.*` (Kontoumlauf) und unbekannte Buchungen. Bargeld und externe Konten (`PRV.EXT.*`) werden nie gepaart. Zwei Kandidaten bilden ein Paar, wenn
- der Betrag gleich ist und das Vorzeichen entgegengesetzt,
- sie auf **verschiedenen** eigenen Konten liegen,
- höchstens **3 Tage** dazwischen liegen (`PAIR_WINDOW_DAYS` in `common.py` und `PAIR_DAYS` in `system/Tiefgang_App.html`),
- und mindestens eine Seite bekannt ist (zwei unbekannte Buchungen nur bei gleichem Tag und gleichem Zweck – das ist der frühere „Notar-Check").

Passt die Gegenkonto-IBAN zum Konto der Gegenbuchung, wird dieses Paar bevorzugt. Paare werden eliminiert; ihr Saldo ist deshalb immer 0.

**Ohne Gegenbuchung:**
- `PRV.*` bleibt stehen und erscheint im Cockpit unter „Privat & Bargeld": Einlagen/Entnahmen je Person, Bargeld, eigene Konten außerhalb des Exports. Der Block zählt als Konsum, also in „Ausgaben gesamt“, im operativen Ergebnis und in der Sparquote (seit 4.7; vorher stand er unter dem Strich). Kindergeld wird über den Verwendungszweck als Einnahme erkannt.
- **Kontoumlauf (Roundhouse Kick)**: Gemeinschaftskonto → Person B → Person A → Gemeinschaftskonto, damit die Konten kostenlos bleiben. Erkannt am Zweck („Roundhouse", auch vertippt „Eoundhouse"), Kategorie `PRV.CIRC.ROUND`. Tiefgang sucht zu jeder Hinbuchung die Rückbuchung (bis 7 Tage, auch über das Monatsende). Geht der Umlauf auf, verschwindet er wie ein interner Übertrag (Herkunft „↻ Umlauf“). Geht er nicht auf (z. B. 1.000 € raus, 950 € zurück), stehen beide Teile bei der Person, die zurücküberwiesen hat, unter Einlagen/Entnahmen: Die Differenz ist deren Entnahme bzw. Einlage. Ohne Rückbuchung bleibt die Buchung Kontoumlauf. Hat eine Hin- oder Rückbuchung einen anderen Zweck, legst du sie in „Buchungen" einzeln auf Kontoumlauf fest.
- `TRF.INT.ACCNT` wird zu `REV.TRF.OPEN` („Übertrag ohne Gegenbuchung") und landet in der Prüfung. Meist fehlt ein Stück Export: `Tiefgang.html` zeigt solche **Exportlücken** an. Den Zeitraum neu exportieren und als weitere CSV in `input/` legen (Seite und Python-Pipeline lesen alle CSVs in `input/`).
- Erst ab dem Tag, an dem **alle** Konten im Export Daten haben (Konsolidierungsbeginn), wird „offen" gemeldet. Davor bleiben einseitige Überträge `TRF.INT.ACCNT`.

### 3.5a PayPal-Konten
Die PayPal-Konten (je Person eins) gehören **nicht** zum Haushalt, sie dienen nur als Auskunft, *wofür* bezahlt wurde. Exportiert sie als eigene Datei nach `input/`, z. B. `input/PayPal.csv` (Datei- oder Kontoname muss „PayPal“ enthalten).
- Zu jeder PayPal-Abbuchung von einem Haushaltskonto sucht Tiefgang im PayPal-Konto die Zahlung mit gleichem Betrag (±7 Tage – PayPal zieht die Lastschrift oft erst Tage später ein) und übernimmt Name und Zweck. Dann greifen die normalen Händler-Regeln: Lidl über PayPal ist Lidl. In „Buchungen“ steht „via PayPal“.
- Alles andere aus den PayPal-Konten bleibt **außen vor**: privat aufgeladene Käufe, Zahlungen aus dem PayPal-Guthaben, die Aufladungen selbst. Die PayPal-Konten erscheinen weder in den Konten noch im Vermögen.
- PayPal liefert in MoneyMoney nur rund drei Jahre Historie. Ältere PayPal-Abbuchungen zählen ohne Händler als *Amazon & Online (unaufgeteilt)*.
- Ohne Treffer (z. B. Zahlung teils aus Guthaben, Fremdwährung) zählt die Abbuchung als *Amazon & Online (unaufgeteilt)*. Erstattungen landen im PayPal-Guthaben und kommen als „Abbuchung vom PayPal-Konto“ zurück – sie zählen als *Rückerstattungen*. Unbekannte Händler landen in **Zuordnen**: dort wie gewohnt eine Regel anlegen.
- Hinweis: Die Datei enthält auch die privaten PayPal-Umsätze. Tiefgang zeigt sie nicht an, sie liegen aber im Ordner.

### 3.6 Zweck-Abgleich bei Zahlungen an Personen
Geht Geld an eine Person (`PRV.PERS.*`) und es gibt keine Gegenbuchung, steht der eigentliche Zweck oft im Verwendungszweck, z. B. „Trade Republic" oder „PayPal-Erstattung". Dann prüft das System die Vendor-Regeln **nur gegen den Verwendungszweck** und übernimmt die passende Kategorie (Spalte „Quelle" in Tiefgang.html: *⚙ Zweck*). Steht nur ein Zahlungsdienst im Zweck (z. B. „PayPal“), gilt dessen Regel: Abbuchung → *Amazon & Online (unaufgeteilt)*. Das gilt nur für Abgänge, nie für Eingänge.

### 3.7 Darlehen: Zins und Tilgung (`loans.csv`, `loan_schedule.csv`)
Jede Kreditrate wird in zwei Teile zerlegt: **Zins** → *Wohnen › Kreditzinsen* (Ausgabe) und **Tilgung** → *Sparen & Investieren › Tilgung* (Vermögensaufbau). In `transactions_enriched.csv` und in „Buchungen" erscheinen dafür zwei Zeilen (`…#ZINS`, `…#TILG`); die Summe bleibt der abgebuchte Betrag.

**Anzeige der Rate:** Standard ist **Rate ganz**: Die Tilgung steht mit unter *Wohnen* in den Fixkosten, so passen die Zahlen zum Kontoauszug. Umschalten am Mac mit dem Haken **Tilgung getrennt** im Cockpit, auf iPhone/iPad in Tiefgang mit „Rate ganz | Tilgung getrennt“ über der Grafik (Slim zeigt dann dasselbe). Gemerkt wird das nicht. Reiter Vermögen, Darlehen-Karte und Restschuld rechnen immer mit getrennter Tilgung.

`loans.csv`: `LoanId;Name;VendorCanon;MatchPattern;Principal;FirstDue;LagDays`
- `VendorCanon` + `MatchPattern` (Regex auf den Verwendungszweck, z. B. die Vertragsnummer) erkennen die Rate.
- `Principal` = Darlehensbetrag. Restschuld (Ist) = Darlehensbetrag − alle Tilgungen aus euren Buchungen.
- `LagDays`: Wie viele Tage nach dem Fälligkeitsmonat bucht die Bank? (Bank B bucht die Rate für Oktober am 1./2. November → 7; Bank A bucht am 1. für denselben Monat → 0.) Steht „Fälligkeit: TT.MM.JJJJ" im Zweck, gilt dieses Datum.

`loan_schedule.csv`: `LoanId;Month;Payment;Interest;Principal;Balance` – der Tilgungsplan, ein Monat pro Zeile (`Month` = Fälligkeitsmonat `JJJJ-MM`).

**Woher die Aufteilung kommt:** Stehen Tilgung und Zins im Verwendungszweck (Bank A: „tilg 700,00 Zins 500,00"), gelten diese Werte. Sonst nimmt das System den Zins aus dem Tilgungsplan für den Fälligkeitsmonat; der Rest der Rate ist Tilgung. So stimmt die Aufteilung auch dann, wenn die Bank früher mit der Tilgung beginnt als geplant.

Im Reiter **Vermögen** zeigt die Karte **Darlehen** Zins und Tilgung des letzten Jahres, den Tilgungsanteil und die Restschuld (Ist) im Vergleich zum Plan. Eine Abweichung mit „+" heißt: mehr Restschuld als geplant, meist fehlt eine Rate im Export.

Eine Rate lässt sich weiterhin in „Buchungen" festlegen; das gilt dann für die ganze Rate (ohne Aufteilung).

### 3.8 Reiter „Fixkosten" (`plaene/Haushaltsplan.xlsx`, `plaene/Versicherungen.xlsx`)
Oben steht eine Tabelle mit allen Verträgen und ihren Überträgen, darunter die nächsten Termine. Alles, was nur zum Nachschlagen ist, ist eingeklappt.

**Verträge:** Laufende Zahlungen, die Tiefgang selbst aus den Buchungen erkennt, an gleichmäßigen Abständen je Händler und Kategorie (alle 4 Wochen bis jährlich). Kreditraten sind nicht dabei. Ein Klick auf die Zeile öffnet die Buchungen des Händlers.
- **Neu erkannt**: Vorschläge, die erst nach **Ja, Vertrag** mitzählen. **Nein** wird gemerkt. Beim ersten Mal bestätigt „Alle … bestätigen“ alle Fixkosten und Sparpläne auf einmal; variable Kategorien entscheidet ihr einzeln.
- **Gesehen** blendet eine Erhöhung aus. **✕** nimmt einen bestätigten Vertrag heraus, „… abgelehnt“ unter der Tabelle holt ihn mit **Doch Vertrag** zurück.
- **Rhythmus von Hand**: Bei bestätigten Verträgen unter dem Namen wählen; „automatisch“ nimmt wieder den erkannten. Unter **Ohne erkannten Rhythmus** stehen Fixkosten, die Tiefgang nicht zuordnen kann, etwa ein Jahresbeitrag mit erst einer Zahlung: Rhythmus wählen, dann zählt er als Vertrag.
- Danach oben auf **Speichern** klicken: Die Entscheidungen stehen in `rules/contracts.csv`.
- **▲ teurer**: Ein vorher stabiler Beitrag ist um mehr als 2 % und mindestens 12 € im Jahr gestiegen. Der Hinweis bleibt, bis ihr „Gesehen“ klickt (vor der Bestätigung 90 Tage). Gesunkene Beiträge stehen grün mit ▼.
- **neu**: erste Zahlung in den letzten 6 Monaten. Monatliche Verträge erscheinen ab der dritten Zahlung, jährliche ab der zweiten.
- **überfällig**: Die Zahlung kommt später als sonst. Oft kommt sie noch; bleibt sie lange aus, verschwindet der Vertrag aus der Liste. „Export fehlt“ heißt: Im fraglichen Zeitraum hat der Export eine Lücke.
- **Sparpläne** zählen in den Kacheln nicht mit.

**Überträge:** Tiefgang erkennt das Konto, das fast nur an ein anderes eigenes Konto überweist (bei euch: Laufende Kosten → Gemeinschaftskonto). Zu jedem Vertrag sucht es den Übertrag bis 10 Tage vor oder nach der jüngsten Abbuchung: über den Händlernamen im Verwendungszweck oder den gleichen Betrag. Unter **Zu klären** steht dann ein Vorschlag:
- **Dauerauftrag von … auf … ändern**: Der Übertrag passt nicht mehr zur Abbuchung. Bei schwankenden Beträgen zählt der Schnitt (Ø).
- **kein Übertrag seit …** bzw. **ohne Übertrag**: Betrag, Rhythmus und Tag für einen neuen Dauerauftrag. Soll der Vertrag ohne Übertrag laufen, klickt auf **Passt so**; „ohne“ in der Spalte Übertrag schaltet die Prüfung wieder ein.
- **Übertrag läuft noch → löschen?**: Es gibt keine passende Abbuchung mehr. Passt er zu einem neuen Anbieter, steht dort stattdessen „ändern (läuft noch als …)“.

**Ansparen pro Monat:** Regelmäßige Zuflüsse auf das Sammelkonto, verglichen mit dem Ø aller Verträge, die darüber laufen (Jahresbeiträge mit einem Zwölftel). „Reicht nicht“ heißt: Der Kontostand fiele in den nächsten 12 Monaten unter null, Tag und Betrag stehen unter „Zu klären“. „Polster schrumpft“ heißt: Es geht sich noch aus, aber ihr spart weniger an, als abgeht.

**Nächste Termine:** bestätigte Verträge der nächsten 30 Tage, danach bis 90 Tage nur Quartals-, Halbjahres- und Jahresbeiträge. Datum und Betrag sind aus Rhythmus und letzter Zahlung geschätzt.

Haushaltsplan und Versicherungen pflegt ihr in **Excel** im Ordner `plaene/`. Tiefgang liest sie beim Öffnen des Projektordners (nur lesen; nach einer Änderung die Seite neu laden). Wichtig ist nur die **Kopfzeile** im ersten Blatt: Spalten dürfen umsortiert und ergänzt werden, die Namen der Pflichtspalten müssen bleiben. Das Blatt „Übersicht" rechnet Summen nach Typ, Konto und Person bzw. Sparte.

**Haushaltsplan vs. Ist** (die letzten 12 vollen Monate, Ø pro Monat; `Haushaltsplan.xlsx`, Blatt „Plan"): Pflichtspalten `Gruppe, Name, Anbieter, Wer, Betrag, Rhythmus, Typ, Match`; dazu `Monatsbetrag` (Formel), `Konto` (von welchem Konto die Zahlung abgeht; „Laufend" = Sammelkonto) und `Notiz`. `Betrag` mit Vorzeichen (Kosten negativ), `Rhythmus` `m`/`q`/`h`/`j` (Auswahlliste). `Match` verbindet die Zeile mit Buchungen:
- `INS_MUSTER`: alle Buchungen dieses Händlers,
- `INS_MUSTER@NDS.INSUR.LIFE`: Händler, aber nur diese Kategorie (mehrere mit `|`),
- `@NDS.FOOD.GROC` oder `@NDS.FOOD.*`: nur Kategorie,
- leer: noch nicht zugeordnet (z. B. Brennholz, Disney+).
Zeilen mit gleichem Match werden zusammengefasst (z. B. alle Unfallversicherungen eines Versicherers). Darunter: **Fixkosten, die nicht im Plan stehen**.

**Versicherungen** (`Versicherungen.xlsx`, Blatt „Versicherungen"): Pflichtspalten `Sparte, Produkt, Person, VersichertePerson, Gesellschaft, Beitrag, ZW, PolicenNr, Beginn, Ende, Status, Notiz, Match`; `Jahresbeitrag` rechnet Excel. Steht die Policennummer im Verwendungszweck, wird jeder Vertrag einzeln verfolgt (Abweichung von der Liste, letzte Zahlung, „keine Zahlung seit … – beendet?"). Darunter: **Versicherungszahlungen, die nicht in der Liste stehen**. Nach dem Gespräch mit dem Berater einfach die Excel-Datei aktualisieren (Spalte `Match` = Händler-Code, Policennummer ohne Leerzeichen). Quelle ist der Vertragsspiegel des Beraters (ecoplan-Bilanz). Nur Verträge mit laufendem Beitrag eintragen; beitragsfreie (z. B. ruhende Riester-Verträge) und die gesetzliche Krankenversicherung (läuft übers Gehalt) weglassen.

### 3.9 Sparquote und Reiter „Vermögen" (`plaene/Vermoegen.xlsx`)
**Sparquote operativ** = (Einnahmen − Konsum) ÷ Einnahmen, ohne Sondereffekte. Zum Konsum gehören alle Ausgaben und „Privat & Bargeld“. Sie wird aufgeteilt:
- **Immobilie (Tilgung):** fließt ins Haus – „verdeckte" Sparquote, nicht frei verfügbar. Im Cockpit nur mit „Tilgung getrennt“ (sonst steckt sie in den Fixkosten), im Reiter Vermögen immer.
- **Investment:** Sparpläne und Einzahlungen in eigene Depots und Krypto.
- **Cash:** was danach auf den Konten bleibt (Zeile „Freier Cash-Überschuss“). Prüfsumme: Cash + Sondereffekte = Veränderung Kontostand = Saldo Σ der Konten-Tabelle.
Sparpläne für die Kinder (`NDS.FAM.SAVE`) sind eine Familienausgabe, weil die Depots den Kindern gehören.

**Reiter Vermögen:** Er zeigt immer den heutigen Stand und das letzte Jahr (Vergleich mit dem 31.12. davor, Darlehen-Karte, Kachel „Vermögensaufbau“), egal welches Jahr im Cockpit gewählt ist – genau wie die iPhone-Ansicht. Werte pflegt ihr in `plaene/Vermoegen.xlsx`, Blatt „Vermögen": `Position, Art, Wert, Stand, Match, Notiz`. `Art` = Immobilie, Depot, Krypto, Konto oder Sonstiges. **Konten im Export** (Gemeinschaftskonto, Gehalt inkl. Notgroschen, Laufende Kosten, Sparkonto) trägt Tiefgang selbst ein, mit dem Kontostand aus dem Export (Exporter 1.05). Reihenfolge und Zweck in Klammern stehen in `rules/accounts.csv` (`Pattern;Purpose`, eine Zeile je Konto, Muster wie bei den Vendor-Regeln, erste passende Zeile gewinnt, Zeilenfolge = Reihenfolge). Fehlt die Datei, gilt eine allgemeine Vorgabe (Giro/Gemeinschaft, Laufende Kosten, Spar, Gehalt). In die Excel gehören nur gemeinsame Konten, die *nicht* im Export sind; private Konten gar nicht. **Depot-Export:** In MoneyMoney die Depots markieren → Wertpapiere als CSV exportieren → nach `plaene/` legen (Name frei, z. B. `Depots.csv`; erkannt an den Spalten `ISIN` und `Wert`). Tiefgang zeigt dann eine Zeile „Depots laut MoneyMoney“ mit der Summe der Positionen, Stand = letzter Handelstag. Sie ersetzt die Depot- und Krypto-Zeilen der Excel, die keinen Wert haben; deren `Match` liefert weiter „eingezahlt“. Krypto (Bitvavo) darf im selben Export stehen: Positionen ohne ISIN zählen als Krypto und ersetzen die Krypto-Zeile der Excel (eigene Zeile). Beim Haus zeigt die Notiz den Eigenanteil (Wert − Restschuld). Spalten **31.12. Vorjahr** und **Δ YTD**: Konten aus den Buchungen zurückgerechnet, Darlehen = Restschuld + Tilgungen seitdem, Haus fix; für Depot/Krypto einen älteren Depot-Export dazulegen (z. B. `Depots_2026-12-31.csv`), es zählt je Position der letzte Stand bis zum 31.12. Nur eure eigenen Depots exportieren, keine Kinderdepots. Für einen neuen Stand die Datei einfach überschreiben; liegen doch mehrere Exporte in `plaene/`, zählt je Position nur der neueste Handelstag. Depot-Exporte gehören nach `plaene/`, nie nach `input/`: Dort würde ein Verrechnungskonto als eigenes Konto gelernt, die Sparraten fielen als interner Übertrag aus der Sparquote, und Wertpapierkäufe erschienen als Ausgaben. `Match` (Händler-Code wie im Haushaltsplan) verbindet einen Depot-Eintrag mit seinen Einzahlungen; Die Einzahlungen erscheinen in der Sparquote (Investment). Das Haus steht bewusst fix mit dem Kaufpreis drin. Die Darlehen trägt Tiefgang selbst ein (Restschuld aus `loans.csv` und den Tilgungen). Darunter: Vermögensaufbau pro Jahr mit **Konten Jahresende** und **Δ Konten** (echte Veränderung der Kontostände; Cash frei + Sondereffekte + Privat & Bargeld + ausgeblendete Umbuchungen ergibt genau Δ Konten; eine Lücke zeigt fehlende Buchungen oder Exporte) und die Darlehen-Tabelle.

### 3.10 Sondereffekte
Einmalige große Posten (z. B. Dachsanierung, Modernisierung) stehen unter **Sondereffekte (einmalig)** (`SPC.*`). Das Cockpit zeigt dann zwei Zeilen: **Operatives Ergebnis (ohne Sondereffekte)** und **Überschuss vor Investitionen** (inklusive). Die Sparquote rechnet mit dem operativen Ergebnis, damit ein Dach nicht das ganze Jahr verzerrt. Vorhanden sind `SPC.HOUSE.MODERN` (Haus: Modernisierung & Reparatur), `SPC.HOUSE.GRANT` (Zuschüsse & Förderung, z. B. der PV-Zuschuss) und `SPC.FIN.ADVICE` (Beratung & Gebühren: Vermögensberater, Notar, Anwalt …). Einzelne Posten stellst du unter *Buchungen* um; eine Kategorie-Regel lohnt sich nur bei einem Händler, der ausschließlich Sondereffekte liefert (z. B. der Dachdecker).

---

## 4. Prüfen: der Reiter „Zuordnen“

Die Zahl am Reiter **Zuordnen** zählt alles, was noch eine Entscheidung braucht:

| Bereich | Inhalt | Was tun |
|---|---|---|
| **Unbekannt** | Buchungen ohne Vendor, gruppiert nach Name | Kategorie wählen → „Regel anlegen“ (Vorschläge siehe 4.1) |
| **Händler ohne Kategorie** | Vendor bekannt, aber keine passende Kategorie-Regel (`REV.GOV.UNKNW`) | Kategorie-Regel anlegen |
| **Zur Prüfung** | Kategorie mit `REV.*` oder `IsReview=1` in `dim_category.csv` | Regel ergänzen oder unter *Buchungen* einzeln festlegen (Override) |
| **Übertrag ohne Gegenbuchung** | `REV.TRF.OPEN`, siehe 3.5 | fehlenden Export ergänzen oder einzeln festlegen |
| **Lücken im Export** | lange Zeit ohne Buchung auf einem Konto | Export für den Zeitraum nachholen |

„Später“ blendet eine Gruppe bis zum nächsten Öffnen aus.

**Kategorie wählen:** Ein Klick auf ein Kategorie-Feld öffnet ein Suchfeld. Einfach lostippen, z. B. „ausl“ → „Shopping › Sonstige Einkäufe & Auslagen“. Gesucht wird in Bereich, Gruppe, Kategorie und Code, egal wo im Wort. Mehrere Wörter müssen alle vorkommen, `*` steht für beliebige Zeichen (`auto*vers`). Mit ↑ ↓ wählen, Enter übernimmt, Esc bricht ab. Ohne Eingabe zeigt die Liste alle Kategorien. Das gilt überall in Tiefgang, auch unter *Buchungen* und *Regeln*.

**`REV` vs. `INC`:** `REV.*` ist ein provisorischer Topf und erscheint zur Prüfung. `INC.*` ist eine endgültige Einnahme-Kategorie. Um etwas von `REV` nach `INC` zu bringen, legst du eine Kategorie-Regel an.

🎯 **Ziel:** Der Reiter Zuordnen zeigt keine Zahl mehr.

### 4.1 Vorschläge in „Zuordnen" (Tiefgang.html)
**A) Aus eurer Historie (automatisch, lokal):** Für jede unbekannte Gruppe sucht die Seite Wörter aus Name und Zweck, die sonst bei genau einem bekannten Händler vorkommen (seltene Wörter zählen mehr). Ist der Treffer eindeutig genug, ist die Kategorie vorausgewählt und darunter steht „💡 Vorschlag aus eurer Historie …". Der Händler wird **nicht** automatisch zusammengelegt, du entscheidest mit „Regel anlegen".

**B) 🤖 KI-Vorschläge mit Claude (per Zwischenablage):**
1. Oben rechts **„KI-Vorschläge (Claude)"** → die Seite erzeugt einen Text mit bis zu 60 unbekannten Gruppen. Er enthält nur Name, Zweck (lange Nummern und IBANs maskiert), Anzahl und Richtung, **keine Beträge und IBANs**. Dazu kommen eure Kategorien und die 120 häufigsten Händlernamen.
2. **Kopieren** → in Claude einfügen → die Antwort (eine JSON-Liste) komplett kopieren.
3. Antwort einfügen → **Vorschläge prüfen**. Jede Zeile wird geprüft: Kategorie vorhanden? Muster gültig? Trifft es diese Gruppe? Trifft es auch andere unbekannte Buchungen (⚠)? Zeilen mit Problemen sind nicht angehakt.
4. Händler, Muster und Kategorie lassen sich direkt in der Tabelle korrigieren → **Ausgewählte übernehmen** → **Speichern**.

Die Seite selbst baut dabei keine Verbindung auf. Was Claude sieht, entscheidest du beim Kopieren.

**C) Direkt per Knopf (mit eigenem API-Schlüssel):** Statt Kopieren und Einfügen holt **„✨ Direkt an Claude senden"** die Vorschläge selbst. Es geht genau der Text aus Schritt 1 hinaus, die Antwort landet in derselben Prüftabelle (Schritte 3–4). Neben dem Knopf stehen danach Modell, Token und ungefähre Kosten (meist 0,10–0,20 $ für 60 Gruppen).
- **Einrichten:** In der Claude Console (platform.claude.com, ein eigenes Konto, nicht das claude.ai-Abo) Guthaben aufladen, **automatisches Aufladen aus**, dann unter *API Keys* einen Schlüssel „Tiefgang" erzeugen. Ihn als einzige Zeile in `system/anthropic.key` speichern. Fehlt die Datei, gibt es den Knopf nicht und alles läuft wie in B).
- **🔎 mit Websuche** (Häkchen neben dem Knopf, standardmäßig aus): Claude darf unbekannte Firmen im Web nachschlagen, z. B. „XYZ GmbH" → Elektronikhandel für PV-Bedarf, oder ein Restaurant. Solche Vorschläge beginnen in der Begründung mit „Web:". Es bleibt eine Anfrage für alle Gruppen, mit höchstens 20 Suchen; ein Durchlauf dauert dann 2–5 Minuten und kostet meist 0,30–1 $ (ca. 1 Cent pro Suche plus die Suchergebnisse als Token). **Privatpersonen:** Fälle, deren Name wie eine Person aussieht (zwei, drei Wörter ohne Firmenwort wie GmbH, Shop, Restaurant, Praxis …), tragen im Text „Websuche: nein", und Claude ist angewiesen, nie nach Personen zu suchen. Die Einordnung ist bewusst vorsichtig: Ein kleines Lokal ohne Firmenwort im Namen bekommt im Zweifel keine Suche. Was markiert ist, steht im Text oben, bevor du sendest.
- **Kosten deckeln:** Prepaid ohne automatisches Aufladen ist die harte Grenze: Ist das Guthaben aufgebraucht, lehnt Claude ab („Guthaben aufgebraucht"), es wird nichts nachgebucht.
- **Sicherheit:** `system/anthropic.key` steht in `.gitignore` und liegt nur im iCloud-Ordner. Der Reset (Kapitel 6) löscht ihn. Wer die Datei hat, kann auf eure Rechnung Anfragen stellen: bei Verdacht den Schlüssel in der Console widerrufen.
- **Technik:** Die Content-Security-Policy von `Tiefgang.html` erlaubt genau eine Verbindung, zu `api.anthropic.com`, und nur dieser Knopf nutzt sie. Modell `claude-opus-5-5`, Antwort in festem JSON-Format, bei einer Ablehnung durch die Sicherheitsfilter springt automatisch ein anderes Claude-Modell ein. Showcase und iPhone-Ansicht bleiben komplett ohne Verbindung.

---

## 5. Tipps
- **Jahr im Cockpit wechseln:** Oben stehen Knöpfe für das laufende und das letzte Jahr. Mit ‹ und › geht es ein Jahr zurück oder vor.
- **Mehrfach-Import ist unkritisch:** Jede Buchung hat einen eindeutigen `TransactionKey` (MoneyMoney-ID). Doppelte Zeilen werden entfernt.
- **Nach Änderungen an `/rules` von Hand** → Menü 2 (Audit) ausführen.
- **Excel-Regeldateien:** Speichere die CSVs mit `;` als Trenner und in UTF-8.
- **Geschenke:** Einzelne Geldgeschenke unter *Buchungen* auf `WNT.GIFT.CASH` umstellen (Override). Keine Regel auf die Person, sonst wird jede Zahlung an sie zum Geschenk, und keine Regel auf Wörter wie „Geburtstag“ im Zweck. Regeln nur für Wiederkehrendes (Dauerauftrag ans Patenkind) oder reine Geschenkeläden (`WNT.GIFT.ITEM`). Erhaltene Geldgeschenke → `INC.OTHER.GIFT`; wird das Geld danach aufs Kinderdepot gelegt, ist das ein eigener Schritt unter Sparen. Geschenke zwischen euch beiden bleiben unter Privat.

### 5.1 Am Handy nachschauen
Das Handy öffnet dieselbe `Tiefgang.html` wie der Mac und zeigt daraus die Handy-Ansicht. Die Datei entsteht neu, sobald am Mac jemand auf „Bearbeiten“ klickt oder speichert.
- **Öffnen:** Das iPhone führt in der Dateien-Vorschau kein JavaScript aus (dann steht dort „Die Ansicht startet nicht“), und Chrome/Safari öffnen keine Dateien aus der Dateien-App. Deshalb öffnet die kostenlose App **Scriptable** die Datei. Einmalig pro iPhone:
  1. **Scriptable** aus dem App Store installieren.
  2. Dateien-App: `FinanceEnricher/Tiefgang.html` gedrückt halten → **Offline verfügbar** bzw. **Geladen lassen** (dann ist immer die neueste Datei auf dem Handy).
  3. Scriptable → Einstellungen (Zahnrad) → **File Bookmarks** → **+** → **Ordner wählen** → `FinanceEnricher` → Name genau **`Tiefgang`**.
  4. Dateien-App: `FinanceEnricher/system/Tiefgang_iPhone.js` antippen → Text komplett kopieren. In Scriptable **+** (neues Skript) → einfügen → oben den Namen auf **Tiefgang** ändern → Fertig.
  5. App-Icon: **Kurzbefehle** → **+** → Aktion **„URL öffnen“** → URL `scriptable:///run/Tiefgang` → Kurzbefehl „Tiefgang“ nennen, Symbol wählen → Teilen → **Zum Home-Bildschirm**. (Nicht die Aktion „Skript ausführen“: Der Kurzbefehl wartet dann auf das Skript und meldet beim Schließen „…abgebrochen wurde“.)

  6. *Optional,* zweites Icon, das gleich **in Tiefgang** startet statt in Slim: wie Schritt 5, nur mit der URL `scriptable:///run/Tiefgang?mode=pro`. Voraussetzung ist das Skript ab Dezember 2026 (Schritt 4; bei älterem Skript den Text einmal durch `system/Tiefgang_iPhone.js` ersetzen).

  Danach: Icon antippen → Tiefgang öffnet sich in Scriptable, immer mit dem Stand der letzten Datei. Oben bleibt Scriptables schmale Leiste mit ✕ zum Schließen; ausblenden lässt sie sich nicht.

  **Umstieg von `Tiefgang_iOS.html` (vor Januar 2027):** Im Scriptable-Skript den Text durch den Inhalt von `system/Tiefgang_iPhone.js` ersetzen, dann die Ordner-Freigabe „Tiefgang“ löschen und neu auf `FinanceEnricher` anlegen (Schritt 3). Ohne Umstieg läuft alles wie bisher: `output/Tiefgang_iOS.html` wird weiter erneuert.

  **Umstieg von MoneyMap (bis Version 4.6):** Es reicht, im bestehenden Scriptable-Skript den Text durch den Inhalt von `system/Tiefgang_iPhone.js` zu ersetzen. Die alte Ordner-Freigabe „MoneyMap“ und der alte Kurzbefehl funktionieren weiter. Die alte Datei `output/MoneyMap_iOS.html` wird nicht mehr erneuert und kann gelöscht werden.
- **Übersicht:** Monat / Jahr / Alles mit ‹ › blättern. Start ist immer der laufende Monat, auch wenn schon Buchungen mit späterem Datum da sind. Kacheln Einnahmen, Fixkosten, Variable Kosten und Operatives Ergebnis mit Sparquote, jeweils mit Vergleich (Monat ggü. Ø der 12 Monate davor, Jahr ggü. Vorjahr). Darunter ein Wasserfall wie in der Analyse: Block antippen = auf-/zuklappen, Gruppe antippen → Kategorie → Händler → Buchung. Darunter die Ausgaben-Karte mit Umschalter **Datum | Betrag**: Betrag ↓ = größte Händler, Betrag ↑ = kleinste, Datum ↓ = neueste einzelne Ausgaben, Datum ↑ = älteste (aktive Taste nochmal antippen = Richtung umdrehen). Darunter „Alle … Buchungen ›“.
- **Buchungslisten** (alle Buchungen, Händler, Kategorie, Suche): ebenfalls **Datum | Betrag** im Kopf der Liste. Betrag sortiert nach Höhe, egal ob Einnahme oder Ausgabe. Übersicht und Listen merken sich ihre Sortierung getrennt.
- **Weiter eingrenzen (Drill):** Was ihr antippt, filtert zusätzlich zur Ebene davor, wie die Auswahl in der Analyse am Mac. Beispiel: Suche „PayPal“ → Händler PayPal → Kategorie Erstattungen zeigt nur die Erstattungen von PayPal, nicht alle Erstattungen des Kontos. Andersherum genauso: Kategorie → Händler zeigt nur dessen Buchungen in dieser Kategorie. Ein blauer Hinweis oben nennt den Filter; „alle Händler in …“ bzw. „alle Kategorien von …“ hebt ihn auf. Über der Überschrift steht der Weg (z. B. „Suche › PayPal“): einen Teil antippen springt direkt dorthin zurück.
- **Verlauf:** Einnahmen/Ausgaben und Ergebnis pro Monat, Monats- und Jahresliste. Monat antippen springt in die Übersicht.
- **Suche:** über alle Buchungen nach Händler, Kategorie, Text oder Betrag (z. B. `12,99`), filterbar nach Richtung und Jahr.
- **Vermögen:** wie der Reiter Vermögen, kompakt.
- **Hell/Dunkel:** Rechts neben der Überschrift schaltet der Knopf **Auto → Hell → Dunkel** (Auto = wie das iPhone). Ob Scriptable die Wahl über das Schließen hinaus merkt, hängt von dessen Browser-Speicher ab; sonst startet die Ansicht wieder mit Auto.
- **Slim und Tiefgang:** Die Ansicht startet immer in **Slim**, an der Oberfläche. Der letzte Knopf der Tab-Leiste („Tiefgang“) wechselt in die ausführliche Ansicht wie oben beschrieben, dort heißt er „Slim“. Der Wechsel gilt bis zum Schließen; beim nächsten Öffnen geht es wieder in Slim los (eigenes Icon für den direkten Start in Tiefgang: Schritt 6). Slim zeigt eine Seite für alle, die nur wissen wollen, wo es gerade aus dem Ruder läuft: oben **⚠️ Achtung** mit höchstens drei Kategorien des Alltags und Konsums, die deutlich über dem üblichen Monat liegen. 🟠: mehr als in den zwei teuersten der 12 Monate davor und mindestens +75 € und +30 % über üblich; 🔴: neuer Höchststand der 12 Monate und mindestens +150 € über üblich. Erst ab 6 Vergleichsmonaten. Die Schwellen sind an echten Daten so gewählt, dass normale Schwankung nicht warnt, jeweils mit dem Grund („vor allem Amazon (+142 €)“, „neu: …“, „größer als sonst: …“); sonst „✓ Alles im üblichen Rahmen“. Fixkosten, Ungeklärtes und Privat & Bargeld (Geld zwischen Personen) lösen keinen Kategorie-Hinweis aus. Dazu kommen höchstens drei bestätigte **Verträge, die teurer geworden sind** (📄). Die Warnung verschwindet, wenn ihr am Mac im Reiter Fixkosten „Gesehen“ klickt und speichert. Darunter Einnahmen, Ausgaben und Ergebnis gegen den **üblichen Monat** (Median der 12 Monate davor: ein einzelner teurer Monat wie Urlaub verzerrt ihn nicht), **Wofür ging das Geld?** (Balken = Monat, Strich = üblich, grauer Schatten = die mittleren 6 der 12 Monate, ab 6 Vergleichsmonaten; Δ % gegen üblich) und die letzten Ausgaben ohne feste Kosten. Slim rechnet in Zeiträumen **vom 21. bis zum 20.** (oben z. B. „21. Nov – 20. Dez 2026“), damit Kreditraten am 30. oder 1. und das Gehalt am Monatsende immer im selben Zeitraum landen; Tiefgang bleibt beim Kalendermonat. ‹ › blättert die Zeiträume bis zum Stand der Datei (letzte Buchung, höchstens der Tag, an dem die iOS-Datei erstellt wurde), Antippen öffnet die Details desselben Zeitraums wie in Tiefgang. Im laufenden Monat ist der Strich der übliche ganze Monat, der Balken das bisher Gebuchte, und rechts steht „noch ~X €“, was bis zum üblichen Monat sonst noch dazukommt; gewarnt wird dann nur, was schon jetzt deutlich darüber liegt. In Slim gibt es nur Übersicht und Suche; Verlauf und Vermögen sind in Tiefgang.
- **iPad:** Einrichten wie am iPhone (Scriptable, Schritte 1–5). Dieselbe Datei nutzt den größeren Bildschirm. Hochkant: alle Kacheln in einer Reihe, größere Diagramme, Vermögen als Tabelle mit Vorjahr und Δ. Quer: zwei Spalten wie am Mac. Übersicht mit Wasserfall neben den Ausgaben, Verlauf mit einer **Monatstabelle** wie im Cockpit (Block antippen = auf-/zuklappen, Gruppe antippen = Details, Monatsname antippen = Übersicht für den Monat, ‹ › = Jahr wechseln), Suche mit den Details der angetippten Buchung rechts neben der Trefferliste. Beim Drehen ordnet sich die Ansicht sofort neu.
- **Nur lesen:** Zuordnen und Regeln gibt es nur am Mac. Die Datei zeigt den Stand vom letzten Öffnen/Speichern (unten auf jeder Seite steht das Datum).

### 5.1a Am Mac: eine Datei mit allem
`Tiefgang.html` im Hauptordner enthält Programm und Daten. Doppelklick genügt, ein Ordner muss nicht gewählt werden. Alle Ansichten sind da; oben steht „nur Ansicht“, der Tooltip nennt den Stand der Daten.
- **Ändern:** **✎ Bearbeiten** öffnet den Projektordner (beim ersten Mal auswählen, danach nur noch erlauben) und schaltet die volle App frei: Regeln, Zuordnungen, Verträge, Speichern mit Backup. Gelesen wird immer der aktuelle Stand aus dem Ordner, auch neue Exporte in `input/`. Klick auf „… Buchungen“ oben beendet das Bearbeiten. Geht in Chrome, Edge oder Arc; andere Browser zeigen nur an.
- **Neue Programmversion:** Liegt in `system/` ein neueres Programm (`Tiefgang_App.html`), baut „Bearbeiten“ zuerst `Tiefgang.html` neu und lädt die Seite. Danach noch einmal klicken. `system/Tiefgang_App.html` nicht löschen, daraus entsteht `Tiefgang.html`.
- **Aktuell halten:** Die Datei entsteht neu, sobald jemand in Tiefgang den Projektordner öffnet (auch über „Bearbeiten“) oder speichert und sich Daten, Regeln oder Programm geändert haben.
- **Nicht weitergeben:** Sie enthält alle Buchungen, Regeln, Versicherungen und Vermögenswerte unverschlüsselt und gehört nur in den gemeinsamen iCloud-Ordner. Git und die öffentliche Version lassen sie aus. Der API-Schlüssel ist nicht enthalten.

## 6. Reset: Weitergabe an eine andere Person

### Schritt 1: Persönliche Daten entfernen
**Vorher ein Backup anlegen.** Dann Menü → **R** → `RESET` eingeben. Das passiert dabei:
- `vendor_rules.csv`, `category_rules.csv`, `internal_ibans.csv`, `tx_override.csv`, `loans.csv`, `loan_schedule.csv`, `accounts.csv` und `contracts.csv` werden geleert, die Kopfzeilen bleiben.
- Alle Exporte in `input/` und alles in `output/` werden gelöscht, `Tiefgang.html` (enthält Daten) auch, ebenso der Claude-Schlüssel `system/anthropic.key` (und eine alte `system/config_local.py`, falls noch vorhanden).

**Danach von Hand erledigen** (das Skript erinnert daran):
- Den Ordner `plaene/` löschen (Haushaltsplan, Versicherungen, Vermögen, Depot-Export).
- Den Ordner `rules/_backup/` löschen (alte Regeln, teils ganze Programmstände mit Daten).
- `dim_category.csv` auf private Namen prüfen (Personen-Kategorien `PRV.PERS.*`).
- Falls noch vorhanden: den alten Schlüsselbund-Eintrag „MoneyMapAI" entfernen.

### Schritt 2: Erster Durchlauf für die neue Person
1. Export nach `input/` legen, `system/Tiefgang_App.html` öffnen → Projektordner wählen. Ohne Regeln landet fast alles in „Zuordnen".
2. Zuerst Personen und eigene Konten anlegen (Vendor-Regeln mit Priority 1), dann **🤖 KI-Vorschläge** für die großen Gruppen nutzen.
3. Wiederholen, bis die Abdeckung passt. Danach gilt der normale Ablauf aus Kapitel 4.

---
*Stand: Dezember 2026*
