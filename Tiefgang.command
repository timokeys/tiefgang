#!/bin/zsh
# Tiefgang – Startskript (Doppelklick im Finder)
cd -- "$(dirname -- "$0")"

# Python-Umgebung je Mac lokal: „.nosync“ hält iCloud raus (sonst Konfliktkopien „venv 2“, „venv 3“ zwischen den Macs)
[[ -d venv && ! -d venv.nosync ]] && mv venv venv.nosync
if [[ ! -x "venv.nosync/bin/python3" ]]; then
  echo "🔧 Erster Start: richte Python-Umgebung ein (dauert ca. 1 Minute)…"
  python3 -m venv venv.nosync || { echo "❌ python3 nicht gefunden – bitte Python 3.11+ installieren."; read -k1; exit 1; }
fi

# Abhängigkeiten nur bei Änderung der requirements.txt (neu) installieren
STAMP="venv.nosync/.requirements.stamp"
if [[ ! -f "$STAMP" || "system/requirements.txt" -nt "$STAMP" ]]; then
  echo "📦 Installiere Abhängigkeiten…"
  ./venv.nosync/bin/python3 -m pip install -q --upgrade pip && \
  ./venv.nosync/bin/python3 -m pip install -q -r system/requirements.txt && touch "$STAMP" || \
  { echo "❌ Installation fehlgeschlagen."; read -k1; exit 1; }
fi

# Öffentliche Version: beim ersten Start den allgemeinen Regelsatz übernehmen (danach gilt nur rules/)
if [[ ! -d rules && -d rules_start ]]; then
  cp -R rules_start rules && echo "📋 Regelsatz aus rules_start/ nach rules/ kopiert."
fi

exec ./venv.nosync/bin/python3 system/main_menu.py
