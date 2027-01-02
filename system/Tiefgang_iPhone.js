// Tiefgang am iPhone – Skript für die App "Scriptable".
// Öffnet Tiefgang.html aus dem iCloud-Ordner bildschirmfüllend (mit JavaScript).
// Nur lesen, kein Netz: die Datei selbst blockiert jeden Netzzugriff.
//
// Einmalig einrichten (Handbuch, Abschnitt 5.1):
//   Scriptable → Einstellungen → File Bookmarks → + → Ordner "FinanceEnricher" wählen
//   → Name genau: Tiefgang   (eine ältere Freigabe auf "FinanceEnricher/output" geht weiter, mit Tiefgang_iOS.html)
// Die Ansicht startet immer in Slim. Zweites Icon, das gleich in Tiefgang startet: Kurzbefehl mit URL scriptable:///run/Tiefgang?mode=pro

const BOOKMARKS = ['Tiefgang', 'MoneyMap'];   // 'MoneyMap' = Freigabe aus der Zeit vor der Umbenennung, gilt weiter
const FILES = ['Tiefgang.html', 'Tiefgang_iOS.html'];   // zweite Datei: Freigabe zeigt noch auf output/
const MODE = (args.queryParameters || {}).mode;   // slim | pro aus dem Kurzbefehl, sonst Slim

async function fail(msg) {
  const a = new Alert();
  a.title = 'Tiefgang';
  a.message = msg;
  a.addAction('OK');
  await a.present();
  Script.complete();
}

const fm = FileManager.local();
const BOOKMARK = BOOKMARKS.find(b => fm.bookmarkExists(b));
if (!BOOKMARK) {
  await fail('Ordner-Freigabe fehlt.\n\nScriptable → Einstellungen → File Bookmarks → + → Ordner "FinanceEnricher" wählen und "' + BOOKMARKS[0] + '" nennen.');
} else {
  const path = FILES.map(f => fm.joinPath(fm.bookmarkedPath(BOOKMARK), f)).find(p => fm.fileExists(p));
  if (!path) {
    await fail(FILES[0] + ' nicht gefunden.\n\nAm Mac Tiefgang öffnen und auf „Bearbeiten“ klicken, dann kurz warten, bis iCloud sie geladen hat.');
  } else {
    try { await fm.downloadFileFromiCloud(path); } catch (e) { /* liegt schon lokal */ }
    const wv = new WebView();
    let html = fm.readString(path);
    if (MODE === 'slim' || MODE === 'pro') html = html.replace(/<html\b/i, '<html data-mode="' + MODE + '"');
    await wv.loadHTML(html);
    await wv.present(true);
    Script.complete();
  }
}
