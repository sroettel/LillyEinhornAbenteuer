# Lillys Einhorn Abenteuer

Ein kleines, responsives Browser-Spiel, in dem Lilly mit ihrem Regenbogeneinhorn Schätze sammelt und neue Welten sowie Schmuck freischaltet.

![Lilly freut sich auf ihr Einhorn-Abenteuer](public/assets/LillyReady.png)

## Spielprinzip

Das Einhorn bewegt sich ohne Unterbrechung durch die aktuelle Welt und hinterlässt eine Regenbogenspur. Sammle zehn Schätze, um die Welt abzuschließen. Wird die eigene Regenbogenspur gekreuzt, endet die Runde und kann direkt neu gestartet werden.

Das Abenteuer besteht aus drei aufeinanderfolgenden Welten:

1. **Wiese** - schaltet die Flügel frei
2. **Wolken** - schaltet die Krone frei
3. **Zuckerland** - schließt das Abenteuer ab

Freigeschaltete Flügel und Kronen können im Menü angelegt werden. Fortschritt, Audioeinstellung und Schmuckauswahl werden lokal im Browser gespeichert.

## Bedienung

- **Tastatur:** Pfeiltasten
- **Touch oder Maus:** Richtungstasten am rechten unteren Rand
- **Pause:** Pause-Schaltfläche während des Spiels
- **Ton:** Lautsprecher-Schaltfläche im Menü oder während des Spiels

Eine direkte Kehrtwende in die entgegengesetzte Richtung ist nicht möglich.

## Elternbereich

Beim ersten Start wird eine vierstellige PIN eingerichtet. Darüber kann eine Spielzeit von 5, 10, 15 oder 20 Minuten festgelegt oder das Zeitlimit deaktiviert werden. Nach Ablauf der Zeit erscheint eine Pausenansicht, die nur über den Elternbereich aufgehoben werden kann.

Die PIN wird nicht im Klartext gespeichert. Der Browser speichert ausschließlich einen lokal erzeugten Salt und einen SHA-256-Hash. Es werden keine Spiel- oder PIN-Daten an einen Server übertragen.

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

## Musik

Die Hintergrundmusik `Morning.mp3` stammt aus dem Katalog von [incompetech Music](https://incompetech.com/music/royalty-free/music.html).

## Hinweis

Das Projekt ist als persönliches, nichtkommerzielles Spiel angelegt. Für eine Weitergabe oder andere Nutzung müssen die Lizenzbedingungen aller enthaltenen Medien und Abhängigkeiten separat beachtet werden.