# ChargeTracker

Track the battery charges of my gadgets, the battery changes of my devices, and the refuelling and
charging of my vehicles. The user interface is in German.

Erfasst Ladungen, Batteriewechsel, Tank- und Ladevorgänge. Die App läuft ganz im Browser: ohne
Konto, ohne Server, alle Daten liegen lokal in IndexedDB.

## Was sie kann

| Art | Ereignisse | Anzeige |
|---|---|---|
| Gadget mit Akku | Ladung | nächster Ladetermin |
| Gerät mit Batterien | Wechsel mit Marke | letzter Wechsel |
| Benzinauto | Liter, Preis pro Liter, Kilometerstand (optional) | letztes Tanken |
| E-Motorrad | Ladung (Kilometerstand, Dauer, kWh, vollgeladen) und Stand | geschätzter Ladestand und Reichweite |
| Gerät ohne Akku | keine eigenen | sein Verbrauchsmaterial |
| Verbrauchsmaterial | Nachfüllen oder Tausch, nur mit Datum | zuletzt und durchschnittlicher Abstand |

Verbrauchsmaterial gehört immer zu einem Gerät und steht dort, etwa die Seife beim Seifenspender oder
die Kartusche beim Sprudler. Wird das Gerät gelöscht, verschwindet es mit.

Geräte lassen sich zu einer Gruppe zusammenfassen, etwa iPad und Apple Pencil. Die
Gruppe ordnet nur die Übersicht: Jedes Gerät gehört zu höchstens einer Gruppe und behält seine
eigenen Ereignisse. Gespeichert wird sie als Name am Gerät, sie verschwindet mit ihrem letzten Gerät.

Unter „Daten“ lässt sich alles als JSON exportieren und wieder importieren, entweder
zusammengeführt mit dem vorhandenen Bestand oder als Ersatz dafür. Beim Zusammenführen werden
Löschungen nicht übertragen.

### Ladestand des E-Motorrads

    neuer Stand = alter Stand − gefahrene km ÷ Reichweite + kWh × (1 − Ladeverlust) ÷ Akkukapazität

Fehlen die gemessenen kWh, rechnet die App mit Ladedauer × üblicher Ladeleistung. „Vollgeladen“
setzt den Stand auf 100 %, eine Korrektur auf den eingegebenen Wert. Die Schätzung wird immer aus
allen Ereignissen neu berechnet, deshalb wirkt jede nachträgliche Änderung sofort.

## Entwickeln

Voraussetzung ist Node.js 22.22 oder neuer.

```sh
npm install
npm run dev     # Entwicklungsserver
npm test        # Tests
npm run lint
npm run build   # Typprüfung und Build nach dist/
```

Jeder Push auf `main` wird geprüft und auf GitHub Pages veröffentlicht. Dafür muss in den
Repo-Einstellungen unter Pages als Quelle „GitHub Actions“ eingestellt sein.

## Aufbau

- `src/domain`: Datenmodell und Berechnungen, ohne React und ohne Browser
- `src/storage`: Interface `TrackerStore` und die Umsetzung mit IndexedDB
- `src/TrackerContext.tsx`: lädt die Daten und stellt sie allen Komponenten bereit
- `src/pages`, `src/components`: Oberfläche

## Lizenz

[MIT](LICENSE)
