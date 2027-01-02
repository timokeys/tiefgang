// Engine-Tests mit erfundenen Daten. Läuft hinter dem ENGINE-Block aus system/Tiefgang_App.html in JavaScriptCore
// (Start: venv.nosync/bin/python -m unittest discover tests → tests/test_engine.py). Ausgabe je Fall: "ok <Name>" oder "FAIL <Name>: …".
const E = ENGINE;
const results = [];
function test(name, fn) {
  try { fn(); results.push('ok ' + name); } catch (e) { results.push('FAIL ' + name + ': ' + e.message); }
}
function eq(actual, expected, what = '') {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${what ? what + ': ' : ''}erwartet ${b}, erhalten ${a}`);
}
function near(actual, expected, what = '') { if (Math.abs(actual - expected) > 1e-6) throw new Error(`${what}: erwartet ${expected}, erhalten ${actual}`); }

// ---- Hilfen: Export im MoneyMoney-Format und Regeltabellen
const HDR = ['Date', 'Name', 'Purpose', 'Amount', 'OtherIBAN', 'OwnAccount', 'OwnIBAN', 'ID'];
const row = (Date, Name, Purpose, Amount, x = {}) => ({ Date, Name, Purpose, Amount, ...x });
const csv = rows => [HDR.join(';'), ...rows.map(r => HDR.map(h => r[h] ?? '').join(';'))].join('\n') + '\n';
const table = (header, rows = []) => ({ header, rows: rows.map(r => Object.fromEntries(header.map(h => [h, r[h] ?? '']))) });
const rules = (o = {}) => ({
  vendorRules: table(['Priority', 'MatchType', 'Pattern', 'VendorCanon', 'VendorName'], (o.vendor || []).map(([Priority, Pattern, VendorCanon, VendorName]) => ({ Priority: String(Priority), MatchType: 'REGEX', Pattern, VendorCanon, VendorName }))),
  catRules: table(['Priority', 'VendorCanon', 'PurposePattern', 'MinAmount', 'MaxAmount', 'CatCode', 'IsReview'], (o.cat || []).map(([Priority, VendorCanon, CatCode, x = {}]) => ({ Priority: String(Priority), VendorCanon, CatCode, ...x }))),
  overrides: table(['TransactionKey', 'CatCode', 'Note', 'UpdatedAt'], o.overrides),
  ibans: table(['IBAN', 'Name'], o.ibans),
  loans: table(['LoanId', 'Name', 'VendorCanon', 'MatchPattern', 'Principal', 'FirstDue', 'LagDays'], o.loans),
  schedule: table(['LoanId', 'Month', 'Payment', 'Interest', 'Principal', 'Balance'], o.schedule),
});
function run(rows, o) {
  const { tx, info } = E.loadTransactions([csv(rows)], ['Haushalt.csv']);
  return { tx, info, ...E.categorize(tx, rules(o)) };
}
const PERSON_A = { vendor: [[1, '(?i)^ALEX', 'PERSON_A', 'Alex']], cat: [[10, 'PERSON_A', 'PRV.PERS.A']] };
const acc = (OwnAccount, OwnIBAN, x = {}) => ({ OwnAccount, OwnIBAN, ...x });

// ---- Einlesen
test('Beträge in allen Formaten', () => {
  eq([E.parseAmount('-12.50'), E.parseAmount('12,50'), E.parseAmount('1.234,56'), E.parseAmount('1,234.56'), E.parseAmount('-1234.56')], [-12.5, 12.5, 1234.56, 1234.56, -1234.56]);
  eq([E.parseAmount(''), E.parseAmount('abc')], [null, null]);
});

test('TransactionKey: ID zuerst, sonst MD5 (unverändert, sonst greifen Overrides nicht mehr)', () => {
  const { tx } = run([
    row('01.01.2026', 'Shop', 'Kauf', '-5.00', { ID: '42' }),
    row('02.01.2026', 'Shop', 'Kauf', '-5.00'),
    row('02.01.2026', 'Shop', 'Kauf', '-5.00'),          // gleiche Zeile → Laufindex 1
    row('03.01.2026', 'Shop', '', '-5.00'),              // leeres Feld zählt als "nan"
  ]);
  eq(tx.map(t => t.key), ['MM_42', '94e87097a11c0036e7ad0204d620f132', '81958ab8d7578a75fe334336eddcdc49', '87c112450ac3ad110c49f0be23f0a34d']);
});

test('Python-Regex: (?i) nur am Anfang, \\w mit Umlauten', () => {
  eq(E.pyRegex('(?i)^m\\w+r$').test('MÜLLER'), true);
  let threw = false; try { E.pyRegex('abc(?i)'); } catch (e) { threw = true; }
  eq(threw, true, 'globales Flag mitten im Muster');
});

test('Eigene IBANs lernen', () => {
  const { tx } = E.loadTransactions([csv([row('01.01.2026', 'X', 'y', '-1.00', acc('Giro', 'DE01', { ID: '1' }))])], ['a.csv']);
  const ibans = table(['IBAN', 'Name']);
  eq([E.learnIbans(tx, ibans), E.learnIbans(tx, ibans)], [1, 0]);
  eq(ibans.rows, [{ IBAN: 'DE01', Name: 'Giro' }]);
});

// ---- Regeln
test('Override schlägt IBAN', () => {
  const { tx } = run([row('01.01.2026', 'Ich', 'x', '-1.00', { OtherIBAN: 'DE00 1234', ID: '1' })],
    { ibans: [{ IBAN: 'DE001234', Name: 'Giro' }], overrides: [{ TransactionKey: 'MM_1', CatCode: 'XYZ' }] });
  eq([tx[0].vendor, tx[0].cat], ['MANUAL_OVERRIDE', 'XYZ']);
});

test('Vendor-Regeln nach Priority, ungültige Regex übersprungen', () => {
  const { tx, errors } = run([row('01.01.2026', 'PAYPAL *SPOTIFY', 'Abo', '-9.99', { ID: '1' })],
    { vendor: [[5, '(?i)spotify', 'SPOTIFY', 'Spotify'], [10, '(?i)paypal', 'PAYPAL', 'PayPal'], [1, '(([', 'BROKEN', 'x']] });
  eq(tx[0].vendor, 'SPOTIFY'); eq(errors.length, 1, 'Fehler');
});

test('Kategorie: Betragsgrenzen, Zweck, IsReview', () => {
  const { tx } = run([
    row('01.01.2026', 'Amazon', 'kauf', '-20.00', { ID: '1' }),
    row('02.01.2026', 'Amazon', 'Prime Abo', '-250.00', { ID: '2' }),
    row('03.01.2026', 'Amazon', 'kauf', '-250.00', { ID: '3' }),
    row('04.01.2026', 'Other Shop', 'x', '-1.00', { ID: '4' }),
  ], { vendor: [[10, '(?i)amazon', 'AMAZON', 'Amazon'], [10, '(?i)other shop', 'OTHER', 'Other']],
       cat: [[10, 'AMAZON', 'SMALL', { MaxAmount: '100' }], [20, 'AMAZON', 'PRIME', { PurposePattern: 'prime' }], [50, 'AMAZON', 'BIG', { IsReview: '1' }]] });
  eq(tx.map(t => [t.cat, t.ruleReview]), [['SMALL', false], ['PRIME', false], ['BIG', true], ['REV.GOV.UNKNW', false]]);
});

test('Kategorie: negative Grenze vergleicht mit Vorzeichen', () => {
  const { tx } = run([row('01.01.2026', 'Bank', 'Abschluss', '-3.50', { ID: '1' }), row('01.04.2026', 'Bank', 'Abschluss', '3.50', { ID: '2' })],
    { vendor: [[10, '(?i)^bank', 'BANK', 'Bank']], cat: [[10, 'BANK', 'FEES', { MaxAmount: '-0,01' }], [20, 'BANK', 'INTEREST']] });
  eq(tx.map(t => t.cat), ['FEES', 'INTEREST']);
});

// ---- Konsolidierung
test('Notar: zwei Unbekannte nur am selben Tag mit gleichem Zweck', () => {
  const { tx, cons } = run([
    row('01.01.2026', 'Ich', 'Umbuchung', '100.00', { ID: '1' }),
    row('01.01.2026', 'Ich', 'Umbuchung', '-100.00', { ID: '2' }),
    row('01.01.2026', 'Ich', 'Umbuchung', '-100.00', { ID: '3' }),
    row('02.01.2026', 'Ich', 'Umbuchung', '-100.00', { ID: '4' }),
  ]);
  eq(cons.pairs, 1); eq(tx.map(t => t.vendor), ['SELF_TRANSFER', 'SELF_TRANSFER', 'UNKNOWN', 'UNKNOWN']);
});

test('Paar über Konten im Zeitfenster; ohne Gegenbuchung → REV.TRF.OPEN', () => {
  const { tx, cons } = run([
    row('01.01.2026', 'Konto Spar', 'Übertrag', '-500.00', acc('Giro', 'DE01', { OtherIBAN: 'DE02', ID: '1' })),
    row('03.01.2026', 'Alex', 'Einlage', '500.00', acc('Spar', 'DE02', { ID: '2' })),          // Personen-Regel, 2 Tage später
    row('01.01.2026', 'Alex', 'Entnahme', '-80.00', acc('Giro', 'DE01', { ID: '3' })),          // echte Entnahme
    row('10.01.2026', 'Konto Spar', 'Übertrag', '-50.00', acc('Giro', 'DE01', { OtherIBAN: 'DE02', ID: '4' })),   // Gegenbuchung fehlt
    row('10.01.2026', 'REWE Markt', 'Einkauf', '-50.00', acc('Spar', 'DE02', { ID: '5' })),     // kein Kandidat
  ], { ...PERSON_A, vendor: [...PERSON_A.vendor, [10, '(?i)rewe', 'REWE', 'Rewe']], cat: [...PERSON_A.cat, [10, 'REWE', 'FOOD']], ibans: [{ IBAN: 'DE02', Name: 'Spar' }] });
  eq(cons.pairs, 1);
  eq(tx.map(t => t.cat), ['TRF.INT.ACCNT', 'TRF.INT.ACCNT', 'PRV.PERS.A', 'REV.TRF.OPEN', 'FOOD']);
  eq(tx[1].vendor, 'SELF_TRANSFER');
});

test('Kein Paar im selben Konto oder nach mehr als 3 Tagen', () => {
  const { tx, cons } = run([
    row('01.01.2026', 'Alex', 'Geld', '-20.00', acc('Giro', 'DE01', { ID: '1' })),
    row('01.01.2026', 'Alex', 'Geld', '20.00', acc('Giro', 'DE01', { ID: '2' })),     // gleiches Konto
    row('09.01.2026', 'Alex', 'Geld', '20.00', acc('Spar', 'DE02', { ID: '3' })),     // 8 Tage
  ], PERSON_A);
  eq(cons.pairs, 0); eq(tx.every(t => t.cat.startsWith('PRV')), true);
});

test('Partner passend zur Gegen-IBAN wird bevorzugt', () => {
  const { tx } = run([
    row('01.01.2026', 'Konto Kost', 'Übertrag', '-100.00', acc('Giro', 'DE01', { OtherIBAN: 'DE03', ID: '1' })),
    row('01.01.2026', 'Alex', 'Einlage', '100.00', acc('Spar', 'DE02', { ID: '2' })),
    row('02.01.2026', 'Alex', 'Einlage', '100.00', acc('Kost', 'DE03', { ID: '3' })),
  ], { ...PERSON_A, ibans: [{ IBAN: 'DE03', Name: 'Kost' }] });
  eq(tx.map(t => t.cat), ['TRF.INT.ACCNT', 'PRV.PERS.A', 'TRF.INT.ACCNT']);
});

// Kontoumlauf („Wandertaui“): Gemeinschaftskonto → Alex → Bea → Gemeinschaftskonto, Zweck „Roundhouse“
const CIRC_R = {
  vendor: [[1, '(?i)^ALEX', 'PERSON_A', 'Alex'], [1, '(?i)^BEA', 'PERSON_B', 'Bea']],
  cat: [[5, 'PERSON_A', 'PRV.CIRC.ROUND', { PurposePattern: '(?i)ROUNDHOUSE' }], [5, 'PERSON_B', 'PRV.CIRC.ROUND', { PurposePattern: '(?i)ROUNDHOUSE' }],
        [10, 'PERSON_A', 'PRV.PERS.A'], [10, 'PERSON_B', 'PRV.PERS.B']],
};
test('Kontoumlauf geht auf: eliminiert, auch über das Monatsende', () => {
  const { tx, cons } = run([
    row('30.01.2026', 'Alex', 'Roundhouse', '-1000.00', acc('Gemeinsam', 'DE01', { ID: '1' })),
    row('02.02.2026', 'Bea', 'Roundhouse', '1000.00', acc('Gemeinsam', 'DE01', { ID: '2' })),
  ], CIRC_R);
  eq(tx.map(t => t.cat), ['TRF.INT.ACCNT', 'TRF.INT.ACCNT']); eq(tx.map(t => t.src), ['circ', 'circ']);
  eq([cons.circ, cons.circDiff, cons.open], [1, 0, 0]); eq(tx[0].pair === tx[1], true);
});
test('Kontoumlauf mit Differenz: beide Teile bei der Person, die zurücküberwiesen hat', () => {
  const { tx, cons } = run([
    row('01.03.2026', 'Alex', 'Roundhouse', '-1000.00', acc('Gemeinsam', 'DE01', { ID: '1' })),
    row('03.03.2026', 'Bea', 'Roundhouse', '950.00', acc('Gemeinsam', 'DE01', { ID: '2' })),
    row('20.03.2026', 'Alex', 'Roundhouse', '-500.00', acc('Gemeinsam', 'DE01', { ID: '3' })),   // Rückbuchung fehlt
  ], CIRC_R);
  eq(tx.map(t => t.cat), ['PRV.PERS.B', 'PRV.PERS.B', 'PRV.CIRC.ROUND']);
  eq([cons.circ, cons.circDiff], [0, 1]);
  near(tx.filter(t => t.cat === 'PRV.PERS.B').reduce((a, t) => a + t.amount, 0), -50, 'Entnahme Bea');
});

test('Offene Überträge erst ab Konsolidierungsbeginn', () => {
  const { tx } = run([
    row('01.01.2025', 'Extern', 'Übertrag', '-10.00', acc('Giro', 'DE01', { OtherIBAN: 'DE09', ID: '1' })),   // Altdaten
    row('01.06.2025', 'Bank', 'Zinsen', '1.00', acc('Spar', 'DE02', { ID: '2' })),
    row('01.07.2025', 'Extern', 'Übertrag', '-10.00', acc('Giro', 'DE01', { OtherIBAN: 'DE09', ID: '3' })),
  ], { vendor: [[10, '(?i)^bank', 'BANK', 'Bank']], cat: [[10, 'BANK', 'INC']], ibans: [{ IBAN: 'DE09', Name: 'Extern' }] });
  eq(tx.map(t => t.cat), ['TRF.INT.ACCNT', 'INC', 'REV.TRF.OPEN']);
});

test('Zweck-Abgleich nur für ungepaarte Abgänge an Personen', () => {
  const { tx, cons } = run([
    row('01.01.2026', 'Alex', 'Sparplan Trade Republic', '-150.00', acc('Giro', 'DE01', { ID: '1' })),
    row('02.01.2026', 'Alex', 'Ausgleich Paypal', '-20.00', acc('Giro', 'DE01', { ID: '2' })),
    row('03.01.2026', 'Alex', 'Trade Republic Rückzahlung', '500.00', acc('Giro', 'DE01', { ID: '3' })),   // Einlage bleibt
    row('04.01.2026', 'Alex', 'Geschenk', '-30.00', acc('Giro', 'DE01', { ID: '4' })),                     // nichts erkannt
  ], { vendor: [[1, '(?i)^ALEX', 'PERSON_T', 'Alex'], [5, '(?i)trade.?republic', 'TR', 'Trade Republic'], [900, '(?i)paypal', 'PAYPAL', 'PayPal']],
       cat: [[10, 'TR', 'INV.ASSET.DEPOT'], [10, 'PAYPAL', 'TRF.INT.PROC'], [10, 'PERSON_T', 'PRV.PERS.T']] });
  eq(cons.purpose, 2);
  eq(tx.map(t => t.cat), ['INV.ASSET.DEPOT', 'WNT.SHOP.MISC', 'PRV.PERS.T', 'PRV.PERS.T']);
  eq(tx[0].vname, 'Trade Republic (über Alex)');
});

// ---- Darlehen
test('Kreditrate: Aufteilung aus dem Zweck, sonst laut Plan', () => {
  const { tx, loans } = run([
    row('01.07.2026', 'Bank A', 'Stamm-Nr. 1 tilg 700 ,00 Zins 500,00', '-1200.00', { ID: '1' }),   // Zweck
    row('02.08.2026', 'Bank B', 'Vertrag 42 Faelligkeit: 31. 07.2026', '-400.00', { ID: '2' }),      // Plan per Fälligkeit
    row('02.09.2026', 'Bank B', 'Vertrag 42', '-400.00', { ID: '3' }),                               // Plan per Datum − Verzug
    row('02.10.2026', 'Bank B', 'Vertrag 42', '-400.00', { ID: '4' }),                               // kein Plan-Monat
    row('05.10.2026', 'Bank B', 'Vertrag 99', '-50.00', { ID: '5' }),                                // anderer Vertrag
  ], { vendor: [[10, '(?i)bank a', 'HAN', 'Bank A'], [10, '(?i)bank b', 'BANKB', 'Bank B']],
       cat: [[10, 'HAN', 'NDS.HOUSE.RENT'], [10, 'BANKB', 'NDS.HOUSE.RENT']],
       loans: [{ LoanId: 'H', Name: 'Hypothek', VendorCanon: 'HAN', MatchPattern: '\\btilg', Principal: '300000', LagDays: '0' },
               { LoanId: 'K', Name: 'KfW', VendorCanon: 'BANKB', MatchPattern: 'Vertrag 42', Principal: '80000', LagDays: '7' }],
       schedule: [{ LoanId: 'K', Month: '2026-07', Interest: '120,17', Balance: '80000' }, { LoanId: 'K', Month: '2026-08', Interest: '120,00', Balance: '79720' }] });
  const st = id => loans.find(s => s.L.id === id);
  eq([st('H').zins, st('H').tilg], [50000, 70000]);
  eq([st('K').n, st('K').plan, st('K').miss, st('K').last], [2, 2, 1, '2026-08']);
  const out = E.expandLoans(tx);
  eq(out.slice(0, 6).map(t => t.key), ['MM_1#ZINS', 'MM_1#TILG', 'MM_2#ZINS', 'MM_2#TILG', 'MM_3#ZINS', 'MM_3#TILG']);
  eq(out.slice(0, 2).map(t => t.cat), ['NDS.HOUSE.INTEREST', 'INV.LOAN.REPAY']);
  near(out.reduce((a, t) => a + t.amount, 0), tx.reduce((a, t) => a + t.amount, 0), 'Summe bleibt gleich');
  eq(out.slice(4, 6).map(t => t.amount), [-120, -280]);
  eq(out.slice(-2).map(t => t.cat), ['NDS.HOUSE.RENT', 'NDS.HOUSE.RENT']);
});

// ---- PayPal
test('PayPal-Konten benennen nur Zahlungen der Haushaltskonten', () => {
  const home = csv([
    row('02.03.2026', 'PayPal Europe', 'PP.1 Ihr Einkauf', '-24.99', acc('Gemeinsam', '', { ID: 'T0' })),
    row('05.03.2026', 'PayPal Europe', 'PP.2 Ihr Einkauf', '-9.00', acc('Gemeinsam', '', { ID: 'T1' })),
  ]);
  const pp = csv([
    row('03.03.2026', 'Musterladen', 'Zahlung', '-24.99', acc('PayPal A', '', { ID: 'T2' })),   // 1 Tag später
    row('03.03.2026', 'Bankkonto', 'Bankeinzug', '24.99', acc('PayPal A', '', { ID: 'T3' })),
    row('04.03.2026', 'Privatshop', 'Zahlung', '-50.00', acc('PayPal B', '', { ID: 'T4' })),
  ]);
  const { tx, info } = E.loadTransactions([home, pp], ['Haushalt.csv', 'PayPal.csv']);
  eq(tx.map(t => t.nameC), ['Musterladen', 'PayPal Europe']);
  eq(tx.map(t => t.raw.Name), ['PayPal Europe', 'PayPal Europe']);   // Original bleibt erhalten
  eq([info.pp.side, info.pp.bank, info.pp.linked], [3, 2, 1]);
});

// ---- Export
test('Export CSV: Betrag mit zwei Nachkommastellen, Zahlen wie in dim_category', () => {
  const { tx } = run([
    row('05.01.2026', 'REWE Markt', 'Einkauf', '-5.5', acc('Giro', 'DE01', { ID: '7' })),
    row('06.01.2026', 'Unbekannt', 'x', '12', acc('Giro', 'DE01', { ID: '8' })),
  ], { vendor: [[10, '(?i)rewe', 'REWE', 'Rewe']], cat: [[10, 'REWE', 'NDS.FOOD.GROC']] });
  const dim = table(['CatCode', 'FixVar', 'SortOrder', 'IsTransfer', 'IsReview', 'L1', 'L2', 'L3', 'L1_DE', 'L2_DE', 'L3_DE', 'L1_Sort', 'L2_Sort', 'L3_Sort', 'Sign'],
    [{ CatCode: 'NDS.FOOD.GROC', FixVar: 'VAR', SortOrder: '10', IsTransfer: '0', IsReview: '0', L1: 'NEEDS', L2: 'FOOD', L3: 'GROC',
       L1_DE: 'Lebenshaltung', L2_DE: 'Essen', L3_DE: 'Lebensmittel', L1_Sort: '20', L2_Sort: '30', L3_Sort: '10', Sign: '-1' }]);
  const lines = E.exportEnriched(tx, dim).trim().split('\n').map(l => l.split(';'));
  const col = (i, c) => lines[i][lines[0].indexOf(c)];
  eq(['AmountFloat', 'Year', 'Month', 'Quarter', 'SortOrder', 'L3_DE'].map(c => col(1, c)), ['-5,50', '2026', '1', '1', '10', 'Lebensmittel']);
  eq(['AmountFloat', 'CatCode', 'SortOrder'].map(c => col(2, c)), ['12,00', 'REV.GOV.UNKNW', '']);   // ohne Eintrag in dim_category: leer
});

// ---- Verträge
const dayN = s => { const [d, m, y] = s.split('.').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const pay = (date, amt, x = {}) => { const [d, m, y] = date.split('.').map(Number); return { d: { d, m, y }, amount: -amt, vendor: 'V', vkey: 'V', cat: 'NDS.X', fix: true, transfer: false, ownAccount: 'Giro', ...x }; };
const monthly = (n, amt, x = {}, dd = 5) => Array.from({ length: n }, (_, i) => pay(`${dd}.${i % 12 + 1}.${2025 + Math.floor(i / 12)}`, typeof amt === 'function' ? amt(i) : amt, x));
const old = pay('01.01.2024', 1, { vkey: 'ALT', vendor: 'ALT' });
const found = (tx, asOf, o) => E.contracts(tx, dayN(asOf), o);

test('Verträge: Erhöhung bleibt nach der nächsten Abbuchung sichtbar, nach 90 Tagen nicht mehr', () => {
  const tx = monthly(12, i => i < 8 ? 40 : 45);   // teurer ab 05.09.
  const at = (n, d) => found(tx.slice(0, n), d)[0];
  eq([at(8, '20.08.2025').step, at(9, '10.09.2025').step.delta, at(10, '20.10.2025').step.delta, at(12, '20.12.2025').step], [null, 5, 5, null]);
  const c = at(10, '20.10.2025');
  eq([c.rhythm, c.status, c.year, c.step.year, c.step.day, c.next], ['m', 'ok', 540, 60, dayN('05.09.2025'), dayN('05.11.2025')]);
});
test('Verträge: einmalige Nachzahlung verschwindet, schwankende und winzige Änderungen warnen nicht', () => {
  eq(found(monthly(9, i => i === 7 ? 60 : 40), '10.09.2025')[0].step, null);
  eq(found(monthly(9, i => 30 + i * 7 % 5), '10.09.2025')[0].step, null);
  eq(found(monthly(9, i => i < 8 ? 10 : 10.5), '10.09.2025')[0].step, null);   // 6 €/Jahr
  eq(found(monthly(9, i => i < 8 ? 40 : 35), '10.09.2025')[0].step.delta, -5);
});
test('Verträge: zwei Policen am selben Tag sind ein Termin, zwei Abos mit anderem Betrag zwei Verträge', () => {
  const two = found([...monthly(6, 20), ...monthly(6, 30, {}, 6)], '10.06.2025');
  eq(two.map(c => [c.amount, c.n]), [[50, 6]]);
  eq(found([...monthly(6, 10), ...monthly(6, 30, {}, 18)], '20.06.2025').map(c => c.amount).sort((a, b) => a - b), [10, 30]);
  const three = [...monthly(6, 20), ...monthly(6, 30, {}, 6), pay('07.06.2025', 25)];
  eq(found(three, '10.06.2025')[0].step, null);   // eine Zahlung mehr ist keine Erhöhung
});
test('Verträge: ausgesetzter Monat, jährlich mit zwei Zahlungen, Monatsende', () => {
  eq(found(monthly(9, 20).filter((_, i) => i !== 4), '10.09.2025').map(c => [c.rhythm, c.n]), [['m', 8]]);
  eq(found([pay('10.02.2024', 100), pay('12.02.2025', 110)], '01.06.2025').map(c => [c.rhythm, c.next]), [['j', dayN('12.02.2026')]]);
  eq(found([pay('30.11.2024', 9), pay('31.12.2024', 9), pay('31.01.2025', 9)], '02.02.2025')[0].next, dayN('28.02.2025'));
});
test('Verträge: variable Kategorien brauchen mehr, Umbuchungen, Privates und Kredite zählen nicht', () => {
  const v = { fix: false };
  eq(found([pay('10.02.2025', 50, v), pay('12.08.2025', 50.5, v)], '01.09.2025').length, 0);   // zwei ähnliche Baumarktkäufe
  eq([found(monthly(3, 38, v), '10.03.2025').length, found(monthly(5, 38, v), '10.05.2025').length, found(monthly(8, i => 20 + i * 9 % 31, v), '10.08.2025').length], [0, 1, 0]);
  eq([{ transfer: true }, { cat: 'PRV.PERS.A' }, { cat: 'REV.GOV.UNKNW' }, { cat: E.LOAN_ZINS }, { cat: E.LOAN_TILG }, { vendor: E.UNKNOWN }].map(x => found(monthly(6, 20, x), '10.06.2025').length), [0, 0, 0, 0, 0, 0]);
});
test('Verträge: überfällig, Exportlücke, beendet, vorgemerkt, älterer Export eines Kontos', () => {
  const tx = monthly(6, 20), gaps = [{ acct: 'Giro', from: dayN('28.06.2025'), to: dayN('20.07.2025') }];
  eq(['10.07.2025', '25.07.2025', '15.09.2025'].map(d => found(tx, d).map(c => c.status)), [['ok'], ['late'], []]);
  eq(found(tx, '25.07.2025', { gaps })[0].status, 'gap');
  eq(found(tx, '25.07.2025', { acct: new Map([['Giro', dayN('06.07.2025')]]) })[0].status, 'ok');
  eq(found([...tx, pay('05.07.2025', 99)], '01.07.2025').map(c => [c.amount, c.last]), [[20, dayN('05.06.2025')]]);
});
test('Verträge: Preissprung über 15 % bei zwei Abos desselben Händlers ist teurer, nicht überfällig', () => {
  const c = found([...monthly(9, i => i < 8 ? 10 : 14), ...monthly(9, 30, {}, 18)], '20.09.2025').sort((a, b) => a.amount - b.amount);
  eq(c.map(x => [x.amount, x.status, x.step && x.step.delta]), [[14, 'ok', 4], [30, 'ok', null]]);
});
test('Verträge: neu nur, wenn der Export weiter zurückreicht', () => {
  eq([found(monthly(4, 20), '10.04.2025')[0].isNew, found([old, ...monthly(4, 20)], '10.04.2025')[0].isNew, found([old, ...monthly(9, 20)], '10.09.2025')[0].isNew], [false, true, false]);
});

// Entscheidungen (contracts.csv)
const keyed = (tx, p = 'K') => tx.map((t, i) => ({ ...t, key: p + i }));
const dec = (TransactionKey, Status, x = {}) => ({ TransactionKey, VendorCanon: 'V', CatCode: 'NDS.X', Amount: '40,00', Status, SeenUntil: '', ...x });
test('Entscheidungen: Erhöhung bleibt bis „Gesehen“, die nächste meldet sich wieder', () => {
  const tx = keyed(monthly(20, i => i < 8 ? 40 : i < 15 ? 45 : 50));   // teurer am 05.09.2025 und 05.04.2026
  const at = (n, d, seen) => found(tx.slice(0, n), d, { decisions: [dec('K3', 'ja', { SeenUntil: seen })] })[0];
  eq([at(15, '20.03.2026', '2025-06-01').step.delta, at(15, '20.03.2026', '2025-09-05').step, at(16, '20.04.2026', '2025-09-05').step.delta], [5, null, 5]);
  eq(at(15, '20.03.2026', '01.06.2025').step.delta, 5);   // Datum von Excel umgeschrieben
  eq(found(tx.slice(0, 15), '20.03.2026')[0].step, null);   // ohne Entscheidung: 90 Tage
  const down = keyed(monthly(15, i => i < 8 ? 40 : 35));
  eq(found(down, '20.03.2026', { decisions: [dec('K3', 'ja', { SeenUntil: '2025-06-01' })] })[0].step, null);   // Senkungen laufen ab
});
test('Entscheidungen: hängen an der Buchung, nicht an Preis, Händler-Code oder Kategorie', () => {
  const two = [...keyed(monthly(9, i => i < 8 ? 10 : 14), 'A'), ...keyed(monthly(9, 30, {}, 18), 'B')];
  const r = found(two, '20.09.2025', { decisions: [dec('A2', 'ja'), dec('B2', 'nein')] }).sort((a, b) => a.amount - b.amount);
  eq(r.map(c => [c.amount, c.state]), [[14, 'ja'], [30, 'nein']]);
  eq(found(keyed(monthly(6, 20, { vkey: 'NEU', cat: 'WNT.Y' })), '10.06.2025', { decisions: [dec('K2', 'nein')] })[0].state, 'nein');
  eq(r[0].key, 'A8');
});
test('Entscheidungen: ein „Nein“ gilt nicht für einen anderen Vertrag desselben Händlers', () => {
  const other = dec('FREMD', 'nein', { Amount: '99,00' }), c = o => found(keyed(monthly(6, 20)), '10.06.2025', { decisions: [o] })[0].state;
  eq([c(other), c({ ...other, Amount: '21,00' }), c({ ...other, Status: 'quatsch', Amount: '20' })], ['', 'nein', '']);
});
test('Entscheidungen: sehr alte Buchung gilt weiter für den einzigen Vertrag', () => {
  const tx = keyed(Array.from({ length: 48 }, (_, i) => pay(`5.${i % 12 + 1}.${2021 + Math.floor(i / 12)}`, 20 + i)));
  eq(found(tx, '10.12.2024', { decisions: [dec('K1', 'ja', { Amount: '21,00' })] }).map(c => c.state), ['ja']);
});

// ---- Überträge und Termine
const tr = (date, amt, vk = 'V|NDS.X') => ({ day: dayN(date), amt, vk });
const trs = (n, amt, vk, dd = 4) => Array.from({ length: n }, (_, i) => tr(`${dd}.${i % 12 + 1}.${2025 + Math.floor(i / 12)}`, typeof amt === 'function' ? amt(i) : amt, vk));
const cover = (tx, t, d) => { const l = found(tx, d); E.coverTransfers(l, t, dayN(d)); return l.sort((a, b) => a.amount - b.amount).map(c => [c.cover.kind, c.cover.have, c.cover.need]); };
test('Überträge: Preiserhöhung fällt beim ersten Termin auf, alte Abweichungen nicht mehr', () => {
  const tx = monthly(9, i => i < 8 ? 40 : 45);
  eq(cover(tx, trs(9, 40), '20.09.2025'), [['diff', 40, 45]]);
  eq(cover(tx, trs(9, i => i < 8 ? 30 : 45), '20.09.2025'), [['ok', 45, 45]]);   // früher zu wenig, heute richtig
  eq(cover(tx, trs(9, i => i < 8 ? 40 : 45.3), '20.09.2025')[0][0], 'ok');      // Rundung
});
test('Überträge: fehlt, gab es nie, oder kann noch kommen', () => {
  const tx = monthly(9, 40);
  eq(cover(tx, trs(7, 40), '20.09.2025')[0][0], 'missing');
  eq(cover(tx, [], '20.09.2025')[0][0], 'none');
  eq(cover(tx, trs(8, 40), '07.09.2025')[0][0], 'ok');       // am 5. abgebucht, am 7. exportiert
  eq(cover(tx, trs(9, 40, null), '20.09.2025')[0][0], 'ok');   // ohne Namen im Zweck, aber centgenau
  eq(cover(tx, trs(9, 39, null), '20.09.2025')[0][0], 'none');
});
test('Überträge: zwei gleiche Verträge brauchen zwei, geteilte Überträge zählen zusammen', () => {
  const two = [...monthly(6, 10), ...monthly(6, 30, {}, 18)];
  eq(cover(two, [...trs(6, 10), ...trs(6, 30, 'V|NDS.X', 17)], '28.06.2025'), [['ok', 10, 10], ['ok', 30, 30]]);
  eq(cover(two, trs(6, 30, 'V|NDS.X', 17), '28.06.2025').map(x => x[0]), ['missing', 'ok']);
  eq(cover(monthly(6, 50), [...trs(6, 20), ...trs(6, 30, 'V|NDS.X', 6)], '28.06.2025'), [['ok', 50, 50]]);
});
test('Überträge: schwankende Beträge zählen im Schnitt', () => {
  const tx = monthly(9, i => 30 + i * 7 % 20), k = n => cover(tx, trs(9, n), '20.09.2025')[0][0];
  eq([k(45), k(25)], ['ok', 'diff']);
  eq(cover(monthly(9, i => i === 4 || i === 5 ? 80 : 40), trs(9, 40), '20.09.2025'), [['ok', 40, 40]]);   // zwei doppelte Abbuchungen, seitdem wieder normal
});
test('Termine und Ansparen: Jahresbeitrag muss am Fälligkeitstag angespart sein', () => {
  const c = found(monthly(6, 20), '20.06.2025')[0];
  eq(E.dueDates(c, dayN('20.06.2025'), dayN('20.08.2025')), [dayN('05.07.2025'), dayN('05.08.2025')]);
  eq(E.dueDates(c, dayN('10.07.2025'), dayN('10.08.2025')), [dayN('05.08.2025')]);
  const d0 = dayN('20.06.2025'), inn = [{ next: dayN('01.07.2025'), amt: 100 }], out = [{ day: dayN('15.09.2025'), amt: 600 }];
  eq([E.runway(200, d0, inn, out).min, E.runway(200, d0, inn, out).day, E.runway(400, d0, inn, out).min], [-100, dayN('15.09.2025'), 100]);
});

test('Rhythmus von Hand: Jahresbeitrag mit einer Zahlung, Folgezahlung, falsch erkannter Rhythmus', () => {
  const one = keyed([pay('10.03.2025', 120)]), d = x => ({ decisions: [dec('K0', 'ja', { Rhythm: 'j', ...x })] });
  eq(found(one, '01.06.2025').length, 0);
  eq(found(one, '01.06.2025', d()).map(c => [c.rhythm, c.manual, c.status, c.state, c.next, c.year]), [['j', true, 'ok', 'ja', dayN('10.03.2026'), 120]]);
  eq(found(one, '01.06.2025', d({ Status: 'nein' })).length, 0);
  eq(found(one, '01.08.2026', d()).length, 0);   // ausgeblieben: beendet
  const two = [...one, { ...pay('12.03.2026', 140), key: 'K1' }, { ...pay('01.04.2026', 15), key: 'K2' }];
  eq(found(two, '01.06.2026', d()).map(c => [c.amount, c.n, c.step && c.step.delta]), [[140, 2, 20]]);
  const q = found(keyed(monthly(6, 20)), '20.06.2025', { decisions: [dec('K5', 'ja', { Rhythm: 'q' })] })[0];
  eq([q.rhythm, q.next], ['q', dayN('05.09.2025')]);
  const keys = new Set(); found(keyed(monthly(6, 20)), '20.12.2025', { keys }); eq(keys.size, 6);   // beendeter Vertrag wird nicht neu vorgeschlagen
});

print(results.join('\n'));
