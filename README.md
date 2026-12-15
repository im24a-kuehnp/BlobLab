# BlobLab – Evolution zum Zuschauen

BlobLab ist eine Webseite, auf der kleine Lebewesen («Blobs») auf einem kleinen 3D-Planeten leben.
Im Labor mischt man Chemikalien, stellt daraus eigene Blobs her und lässt sie auf dem Planeten frei.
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

### Ohne Server spielen

```bash
npm run build
```

Danach `frontend/dist/index.html` per Doppelklick im Browser öffnen. Der ganze Ordner `dist/` muss
zusammenbleiben. Nach Änderungen am Code den Build neu ausführen.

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
    │   └── ui/           Darstellung und Bedienung: Labor, 3D-Planet, Diagramme
    └── tests/            Automatische Tests
```

Die Simulation (`src/simulation`) kennt die Darstellung nicht. So kann sie unabhängig getestet
werden und die Oberfläche (`src/ui`) liest nur ihren Zustand aus.

## Bedienung

1. **Chemikalien** anklicken: Bis zu vier Portionen passen ins Becherglas, auch mehrmals die gleiche.
2. **Mischen** zeigt, welcher Blob entsteht, mit seinen Werten und Fähigkeiten.
3. **Herstellen** legt die gewählte Anzahl in den Vorrat.
4. Im **Vorrat** wählen, wie viele von jeder Sorte auf den Planeten kommen, und freilassen. Man kann
   jederzeit ins Labor zurück und weitere Blobs dazugeben, die Simulation pausiert so lange.

**Neustart** beginnt von vorne mit allen Blobs, die seit dem letzten Neustart freigelassen wurden.

- **Ziehen** dreht den Planeten, **Mausrad** oder zwei Finger zoomen. Aus der Nähe neigt sich die
  Kamera zum Horizont.
- Das Rezeptbuch merkt sich im Browser, welche Arten man schon entdeckt hat.

Alle 3D-Modelle entstehen im Code (`frontend/src/ui/globe/`), es gibt keine Modell-Dateien.

## Labor

Es gibt acht Chemikalien. Jede Portion verändert die Gene, mehr Portionen wirken stärker. Bestimmte
Paare reagieren miteinander und ergeben eine eigene Art. So entstehen 24 Arten, zum Beispiel:

| Mischung                      | Art            | Besonderheit                              |
| ----------------------------- | -------------- | ----------------------------------------- |
| Zornium                       | Fiesling       | Jagt und frisst kleinere Blobs            |
| Zornium + Riesolin            | Monster        | Räuber, der nicht gefressen werden kann   |
| Metallit + Magmat             | Goldblob       | Holt mehr Energie aus jeder Beere         |
| Glibberin + Frostin           | Wasserblob     | Kann schwimmen                            |
| Glibberin + Riesolin          | Pflanzenblob   | Braucht viel weniger Energie              |
| Vier verschiedene Chemikalien | Regenbogenblob | Nachwuchs verändert sich dreimal so stark |

Alle Arten und Fähigkeiten stehen in `frontend/src/simulation/blobTypes.js`, die Chemikalien und
Reaktionen in `mixing.js` im gleichen Ordner. Das Aussehen ist in
`frontend/src/ui/globe/blobModels.js`.

## Regeln der Simulation

- Blobs leben auf der grössten Landmasse des Planeten. Ausser Wasserblobs kann niemand
  schwimmen, Futter hinter Wasser ignorieren sie.
- Blobs laufen zum nächsten Futter in ihrer Sichtweite, sonst wandern sie zufällig umher.
- Ab 100 Energie teilt sich ein Blob. Der Nachwuchs bekommt die Hälfte der Energie, die Art und
  die Gene des Elternteils, jedes Gen um höchstens ±15 % verändert. Bei 0 Energie stirbt ein Blob.
- Räuber fressen andere Arten, die höchstens 10 % grösser sind als sie selbst. Danach sind sie eine
  Weile satt. Beute läuft weg, wenn sie einen hungrigen Räuber sieht.
- Jede Eigenschaft hat Vor- und Nachteile:

| Gen             | Vorteil                          | Nachteil                          |
| --------------- | -------------------------------- | --------------------------------- |
| Geschwindigkeit | Ist zuerst beim Futter           | Bewegung kostet viel mehr Energie |
| Grösse          | Erreicht mehr, hält Wärme besser | Bewegung kostet mehr Energie      |
| Sichtweite      | Findet Futter von weiter weg     | Kostet dauernd Energie            |

Alle Standardwerte stehen in `frontend/src/simulation/config.js`. Sie sind so gewählt, dass die
Population stabil bleibt und die Umgebung die Gene formt: In unseren Testläufen wurden Blobs bei
wenig Futter kleiner und weitsichtiger als bei viel Futter. Nach
Änderungen an den Werten `npm test` ausführen, die Tests prüfen das Gleichgewicht.

## Projektplanung

Die Arbeitspakete sind als [GitHub Issues](https://github.com/im24a-kuehnp/BlobLab/issues)
erfasst und nach Priorität (Must / Should / Could) in Milestones eingeteilt.
