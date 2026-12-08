# BlobLab – Evolution zum Zuschauen

BlobLab ist eine Webseite, auf der kleine Lebewesen («Blobs») in einer einfachen 2D-Welt leben.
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

- JavaScript / TypeScript, läuft direkt im Browser
- HTML-Canvas für die Darstellung der Welt
- Statische Webseite, veröffentlicht über GitHub Pages
- Kein Server, keine Datenbank

## Aufbau des Repositorys

```text
BlobLab/
├── docs/                 Projektdokumentation (z. B. Projektantrag)
└── frontend/             Die Webseite
    ├── public/           Statische Dateien (Bilder, Icons)
    ├── src/
    │   ├── simulation/   Simulation und Logik: Blobs, Gene, Energie, Mutation
    │   └── ui/           Darstellung und Bedienung: Canvas, Diagramme, Einstellungen
    └── tests/            Automatische Tests
```

Die Simulation (`src/simulation`) kennt die Darstellung nicht. So kann sie unabhängig getestet
werden und die Oberfläche (`src/ui`) liest nur ihren Zustand aus.

## Projektplanung

Die Arbeitspakete sind als [GitHub Issues](https://github.com/im24a-kuehnp/BlobLab/issues)
erfasst und nach Priorität (Must / Should / Could) in Milestones eingeteilt.
