# BlobLab – Evolution zum Zuschauen

BlobLab ist eine Webseite, auf der kleine Lebewesen («Blobs») auf einem kleinen 3D-Planeten leben.
Jeder Blob hat Gene wie **Geschwindigkeit**, **Grösse** und **Sichtweite**. Die Blobs suchen
Futter, wer genug frisst, bekommt Nachwuchs. Der Nachwuchs erbt die Gene der Eltern mit kleinen
zufälligen Änderungen (Mutationen). So sieht man live, welche Eigenschaften sich über viele
Generationen durchsetzen.

## Team

| Name         | Hauptverantwortung                                           |
| ------------ | ------------------------------------------------------------ |
| Paul Kühn    | Simulation und Logik (Gene, Mutation, Regeln)                |
| Aaron Wulkan | Darstellung und Bedienung (Grafik, Diagramme, Einstellungen) |

## Technik

- JavaScript (ES-Module), läuft direkt im Browser
- [Vite](https://vite.dev) als Entwicklungsserver und für den Build
- [Three.js](https://threejs.org) für die 3D-Ansicht im Comic-Stil (WebGL)
- [simplex-noise](https://github.com/jwagner/simplex-noise.js) für Land, Meer und Berge
- Schrift [Fredoka](https://fontsource.org/fonts/fredoka) (freie Lizenz OFL)
- [uPlot](https://github.com/leeoniya/uPlot) für Diagramme: klein, kostenlos (MIT) und schnell genug
  für Werte, die sich laufend ändern
- Statische Webseite, veröffentlicht über GitHub Pages
- Kein Server, keine Datenbank

## Lokal starten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 22.12.

```bash
cd frontend
npm install
npm run dev
```

Danach die angezeigte Adresse öffnen (normalerweise <http://localhost:5173>).

| Befehl                 | Zweck                                        |
| ---------------------- | -------------------------------------------- |
| `npm run dev`          | Entwicklungsserver starten                   |
| `npm run build`        | Fertige Webseite im Ordner `dist/` erstellen |
| `npm run preview`      | Fertige Webseite lokal ansehen               |
| `npm test`             | Automatische Tests ausführen                 |
| `npm run lint-check`   | Code mit ESLint prüfen (`lint` korrigiert)   |
| `npm run format-check` | Format mit Prettier prüfen (`format` ändert) |

## Aufbau des Repositorys

```text
BlobLab/
├── docs/                 Projektdokumentation (z. B. Projektantrag)
└── frontend/             Die Webseite
    ├── index.html        Einstiegsseite
    ├── public/           Statische Dateien (Bilder, Icons)
    ├── src/
    │   ├── main.js       Verbindet Simulation und Darstellung
    │   ├── simulation/   Simulation und Logik: Blobs, Gene, Energie, Mutation
    │   └── ui/           Darstellung und Bedienung: 3D-Planet, Diagramme, Einstellungen
    └── tests/            Automatische Tests
```

Die Simulation (`src/simulation`) kennt die Darstellung nicht. So kann sie unabhängig getestet
werden und die Oberfläche (`src/ui`) liest nur ihren Zustand aus.

## Bedienung

- **Ziehen** dreht den Planeten, **Mausrad** oder zwei Finger zoomen. Aus der Nähe neigt sich die
  Kamera zum Horizont.
- Die Farbe eines Blobs zeigt seine Geschwindigkeit: blau = langsam, gelb = schnell.

Alle 3D-Modelle entstehen im Code (`frontend/src/ui/globe/`), es gibt keine Modell-Dateien.

## Regeln der Simulation

- Blobs leben auf der grössten Landmasse des Planeten. Schwimmen können sie nicht, Futter hinter
  Wasser ignorieren sie.

- Blobs laufen zum nächsten Futter in ihrer Sichtweite, sonst wandern sie zufällig umher.
- Ab 100 Energie teilt sich ein Blob. Der Nachwuchs bekommt die Hälfte der Energie und die Gene des
  Elternteils, jedes um höchstens ±15 % verändert. Bei 0 Energie stirbt ein Blob.
- Jede Eigenschaft hat Vor- und Nachteile:

| Gen             | Vorteil                          | Nachteil                          |
| --------------- | -------------------------------- | --------------------------------- |
| Geschwindigkeit | Ist zuerst beim Futter           | Bewegung kostet viel mehr Energie |
| Grösse          | Erreicht mehr, hält Wärme besser | Bewegung kostet mehr Energie      |
| Sichtweite      | Findet Futter von weiter weg     | Kostet dauernd Energie            |

Alle Standardwerte stehen in `frontend/src/simulation/config.js`. Sie sind so gewählt, dass die
Population stabil bleibt und die Umgebung die Gene formt: In unseren Testläufen wurden Blobs bei
wenig Futter klein, schnell und weitsichtig, bei viel Futter gross, langsam und kurzsichtig. Nach
Änderungen an den Werten `npm test` ausführen, die Tests prüfen das Gleichgewicht.

## Projektplanung

Die Arbeitspakete sind als [GitHub Issues](https://github.com/im24a-kuehnp/BlobLab/issues)
erfasst und nach Priorität (Must / Should / Could) in Milestones eingeteilt.
