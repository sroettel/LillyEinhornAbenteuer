# Lillys Einhorn Abenteuer

Ein kleines, responsives Browser-Spiel, in dem Lilly mit ihrem Regenbogeneinhorn Schätze sammelt und neue Welten sowie Schmuck freischaltet.

**[Jetzt spielen](https://sroettel.github.io/LillyEinhornAbenteuer/)**

## Veröffentlichung mit GitHub Pages

Das Spiel wird unter https://sroettel.github.io/LillyEinhornAbenteuer/ bereitgestellt.

Jeder Push auf `main` startet den Workflow **Deploy to GitHub Pages**. Er installiert die Abhängigkeiten mit `npm ci`, erstellt den Produktions-Build und veröffentlicht ausschließlich den Inhalt von `dist`. Unter **Actions > Deploy to GitHub Pages > Run workflow** kann die Veröffentlichung auch manuell gestartet werden.

In den Repository-Einstellungen muss unter **Settings > Pages > Build and deployment > Source** die Option **GitHub Actions** ausgewählt bleiben. Die relativen Asset-Pfade sind bereits für das Pages-Unterverzeichnis konfiguriert.

## Spielprinzip

Das Einhorn bewegt sich ohne Unterbrechung durch die aktuelle Welt und hinterlässt eine Regenbogenspur. Sammle zehn Schätze, um die Welt abzuschließen. Wird die eigene Regenbogenspur gekreuzt, endet die Runde und kann direkt neu gestartet werden.

Das Abenteuer besteht aus vier aufeinanderfolgenden Welten:

1. **Wiese** - schaltet die Flügel frei
2. **Wolken** - schaltet die Krone frei
3. **Zuckerland** - schaltet Sternenland und die Zauberspur frei: Regenbogen, Zuckerstreifen oder Sternenfunkeln
4. **Sternenland** - schaltet den Sternchen-Freund frei, der neben dem Einhorn herfliegt und bei jedem Schatz jubelt

Nach jeder geschafften Welt führt **Anprobieren** direkt zur passenden Belohnung, auch bei einer Wiederholung. Die Freischaltung wird nur beim ersten Erhalt gefeiert. Im Hauptmenü zeigt **Einhorn schmücken** weiterhin alle Belohnungen. Bereits abgeschlossene Welten zählen auch bei älteren Spielständen. Die Belohnungen ändern nur das Aussehen und haben keinen Einfluss auf Kollisionen oder Tempo. Fortschritt, Audioeinstellung und Schmuckauswahl werden lokal im Browser gespeichert.

## Bedienung

- **Tastatur:** Pfeiltasten
- **Touch oder Maus:** Richtungstasten am rechten unteren Rand
- **Pause:** Pause-Schaltfläche während des Spiels
- **Ton:** Lautsprecher-Schaltfläche im Menü oder während des Spiels

Eine direkte Kehrtwende in die entgegengesetzte Richtung ist nicht möglich.

Auf kleinen Smartphone-Bildschirmen sind Einhorn, Zubehör und Regenbogenspur im Hoch- und Querformat auf 75 % skaliert. Das Einhorn bewegt sich dort entsprechend langsamer; die Richtungstasten bleiben gleich groß. Beim Drehen passen sich Spielfläche und Richtungstasten im laufenden Spiel an. Falls das Einhorn sonst außerhalb der neuen Spielfläche läge, wird es zusammen mit seiner Spur in den sichtbaren Bereich verschoben. Auf Tablets und PCs ändert sich die Skalierung nicht.

## Als App auf dem Tablet ablegen

Die über HTTPS bereitgestellte Seite kann mit dem bereitgestellten PNG als Symbol zum Home-Bildschirm hinzugefügt werden:

- **iPad (Safari):** Teilen-Menü öffnen und **Zum Home-Bildschirm** wählen; falls angeboten, **Als Web-App öffnen** aktivieren.
- **Samsung-/Android-Tablet (Chrome oder Samsung Internet):** Browser-Menü öffnen und **Zum Startbildschirm hinzufügen** beziehungsweise **App installieren** wählen.

Die Verknüpfung startet das Spiel in einer eigenständigen Ansicht ohne die normale Browserleiste. Das Apple-Touch-Icon und die Android-Icons verwenden das vollständige Bild ohne Beschnitt. Manifest und Icon-Pfade funktionieren auch im Unterverzeichnis von GitHub Pages.

Eine Offline-Funktion ist damit nicht verbunden; zum Laden des Spiels wird weiterhin eine Internetverbindung benötigt. Nach einem späteren Symbolwechsel muss eine vorhandene Verknüpfung gegebenenfalls entfernt und neu hinzugefügt werden.

## Elternbereich

Beim ersten Start wird eine vierstellige PIN eingerichtet. Darüber kann eine Spielzeit von 5, 10, 15 oder 20 Minuten festgelegt oder das Zeitlimit deaktiviert werden. Nach Ablauf der Zeit erscheint eine Pausenansicht, die nur über den Elternbereich aufgehoben werden kann.

Mit **Steigendes Tempo** wird das Einhorn ab der zweiten Welt mit jeder Welt etwas schneller. Die Option ist standardmäßig aus und wird lokal gespeichert. Ohne sie bleibt das Tempo in allen Welten gleich.

Die PIN-Eingabe ist standardmäßig verdeckt. Mit dem Auge neben dem Eingabefeld lässt sie sich zur Kontrolle ein- und wieder ausblenden. Die PIN wird nicht im Klartext gespeichert. Der Browser speichert ausschließlich einen lokal erzeugten Salt und einen SHA-256-Hash. Es werden keine Spiel- oder PIN-Daten an einen Server übertragen.

## Lokale Entwicklung

Voraussetzungen:

- Node.js 20.19 oder neuer beziehungsweise 22.12 oder neuer
- npm

```bash
git clone https://github.com/sroettel/LillyEinhornAbenteuer.git
cd LillyEinhornAbenteuer
npm install
npm run dev
```

Vite zeigt anschließend die lokale URL im Terminal an.

Für die End-to-End-Tests wird einmalig Chromium benötigt:

```bash
npx playwright install chromium
```

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver starten |
| `npm run build` | TypeScript prüfen und Produktions-Build erstellen |
| `npm run preview` | Produktions-Build lokal anzeigen |
| `npm test` | Unit-Tests mit Vitest ausführen |
| `npm run test:e2e` | Browser-Tests mit Playwright ausführen |

## Technik

- [Phaser](https://phaser.io/) für Rendering, Szenen und Arcade-Physik
- [TypeScript](https://www.typescriptlang.org/) und [Vite](https://vite.dev/) für Entwicklung und Build
- [Lucide](https://lucide.dev/) für UI-Symbole
- [Vitest](https://vitest.dev/) und [Playwright](https://playwright.dev/) für automatisierte Tests
- `localStorage` für Spielfortschritt und Einstellungen
- `sessionStorage` für das aktuelle Spielzeitlimit

Wichtige Verzeichnisse:

```text
public/assets/        Bilder und Hintergrundmusik
src/config/           Welten und Spielparameter
src/game/scenes/      Boot-, Menü- und Spielszene
src/game/systems/     Audio-System
src/state/            Spielstand, PIN und Sitzungszeit
src/ui/               Menüs, HUD und Elternbereich
tests/e2e/            Playwright-Browsertests
```

## Credits und Lizenzen

**Musik:** “Morning” Kevin MacLeod ([incompetech.com](https://incompetech.com/music/royalty-free/music.html)). Lizenziert unter [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Die Aufnahme wird unverändert als Hintergrundmusik verwendet.

**Bilder:** `Einhorn.png` und `LillyReady.png` wurden vom Projektinhaber mit Copilot-KI-Bildgenerierung erstellt, ausgewählt und für dieses private Projekt eingebunden.

**Schrift:** Der Menütitel verwendet [Fredoka](https://fonts.google.com/specimen/Fredoka) unter der SIL Open Font License 1.1. Die Webfont wird zusammen mit dem Spiel ausgeliefert, nicht von einem externen Font-Dienst geladen. Damit verwendet der Titel auf Windows, macOS und iPadOS dieselbe Schrift, unabhängig von installierten Systemschriften.

Die vollständigen Hinweise und Lizenztexte für Fredoka, Phaser, EventEmitter3, Lucide/Feather und die Musik stehen in [`public/THIRD_PARTY_NOTICES.txt`](public/THIRD_PARTY_NOTICES.txt). Sie sind außerdem über den Info-Button im Spiel erreichbar.

## Rechte

Copyright (c) 2026 Sebastian Roettel. Alle Rechte vorbehalten. Es wird keine allgemeine Lizenz zur Wiederverwendung des ursprünglichen Quellcodes oder der ursprünglichen Projektinhalte erteilt. Ausgenommen sind ausdrücklich gekennzeichnete Drittanbieter-Komponenten und die Musik; für sie gelten ihre jeweiligen Lizenzen. Einzelheiten stehen in [`LICENSE`](LICENSE).

Die mit Copilot erstellten Bilder werden transparent als KI-generiert ausgewiesen. Es wird keine Garantie exklusiver Rechte an den generierten Bildelementen erklärt.

## Hinweis

Das Projekt ist als persönliches, nichtkommerzielles Spiel angelegt. GitHub Pages stellt es dennoch öffentlich bereit; die Lizenz- und Attributionshinweise werden deshalb zusammen mit der Anwendung ausgeliefert.
